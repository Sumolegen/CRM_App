import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FinAuditHelper,
  FinBootstrapService,
  paiseToNumber,
  toPaise,
} from '../common';
import { FinBankingService } from '../banking/banking.service';
import {
  CreateBankReconciliationDto,
  LogBrsBankChargeDto,
  MatchStatementLineDto,
  StatementLineInputDto,
  UnmatchStatementLineDto,
} from './dto/brs.dto';

@Injectable()
export class FinBrsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly bankingService: FinBankingService,
  ) {}

  parseCsvLines(csvText: string): StatementLineInputDto[] {
    const rawLines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length <= 1) return [];

    const first = rawLines[0].toLowerCase();
    const startIdx =
      first.includes('date') || first.includes('debit') || first.includes('description') ? 1 : 0;

    const out: StatementLineInputDto[] = [];
    for (let i = startIdx; i < rawLines.length; i++) {
      const cols = rawLines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 2) continue;
      const txnDate = cols[0];
      const description = cols[1] || 'Bank Statement Entry';
      const referenceNumber = cols[2] || undefined;
      const debitAmount = Number(cols[3] || 0);
      const creditAmount = Number(cols[4] || 0);
      const balance = cols[5] !== undefined && cols[5] !== '' ? Number(cols[5]) : undefined;
      out.push({
        txnDate,
        description,
        referenceNumber,
        debitAmount: Number.isNaN(debitAmount) ? 0 : debitAmount,
        creditAmount: Number.isNaN(creditAmount) ? 0 : creditAmount,
        balance,
      });
    }
    return out;
  }

  async listReconciliations(bankAccountId?: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (bankAccountId) where.bankAccountId = bankAccountId;

    const data = await this.prisma.finBankReconciliation.findMany({
      where,
      include: {
        bankAccount: { select: { id: true, accountName: true, bankName: true, accountNumberMasked: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data };
  }

  async getReconciliationDetail(id: string) {
    const brs = await this.prisma.finBankReconciliation.findUnique({
      where: { id },
      include: {
        bankAccount: {
          select: {
            id: true,
            accountName: true,
            bankName: true,
            accountNumberMasked: true,
            currentBookBalance: true,
          },
        },
        statementLines: { orderBy: { txnDate: 'asc' } },
      },
    });
    if (!brs) throw new NotFoundException('Bank reconciliation statement not found');

    const bookTransactions = await this.prisma.finBankTransaction.findMany({
      where: {
        bankAccountId: brs.bankAccountId,
        transactionDate: { lte: brs.statementToDate },
        OR: [{ isReconciled: false }, { reconciliationId: brs.id }],
      },
      orderBy: { transactionDate: 'asc' },
    });

    return { ...brs, bookTransactions };
  }

  private async recalcSummary(tx: any, reconciliationId: string) {
    const brs = await tx.finBankReconciliation.findUnique({
      where: { id: reconciliationId },
      include: { statementLines: true, bankAccount: true },
    });
    if (!brs) return;

    const matchedCount = brs.statementLines.filter(
      (l: any) => l.matchStatus === 'MATCHED' || l.matchStatus === 'BANK_CHARGE_LOGGED',
    ).length;
    const unmatchedStatementCnt = brs.statementLines.filter(
      (l: any) => l.matchStatus === 'UNMATCHED',
    ).length;

    const unmatchedBook = await tx.finBankTransaction.findMany({
      where: {
        bankAccountId: brs.bankAccountId,
        isReconciled: false,
        transactionDate: { lte: brs.statementToDate },
      },
    });

    const matchedTxnIds = new Set(
      brs.statementLines.map((l: any) => l.matchedBankTxnId).filter(Boolean),
    );
    const trulyUnmatchedBook = unmatchedBook.filter((b: any) => !matchedTxnIds.has(b.id));

    let unclearedInflowPaise = 0;
    let unpresentedOutflowPaise = 0;
    for (const b of trulyUnmatchedBook) {
      const amt = toPaise(b.amount);
      if (b.direction === 'INFLOW') unclearedInflowPaise += amt;
      else unpresentedOutflowPaise += amt;
    }

    const bookBalPaise = toPaise(brs.bookClosingBal);
    const expectedBankClosingPaise = bookBalPaise - unclearedInflowPaise + unpresentedOutflowPaise;
    const diffPaise = toPaise(brs.statementClosingBal) - expectedBankClosingPaise;

    return tx.finBankReconciliation.update({
      where: { id: brs.id },
      data: {
        matchedCount,
        unmatchedStatementCnt,
        unmatchedBookCnt: trulyUnmatchedBook.length,
        reconciledDifference: paiseToNumber(diffPaise),
      },
    });
  }

  /**
   * Starts a Bank Reconciliation session, imports CSV/structured statement lines,
   * computes automatic matching suggestions against unreconciled book entries without altering GL!
   */
  async createReconciliation(dto: CreateBankReconciliationDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const bank = await this.prisma.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
    if (!bank || bank.isDeleted) throw new NotFoundException('Bank account not found');

    const rawLines =
      dto.lines && dto.lines.length > 0
        ? dto.lines
        : dto.csvText
          ? this.parseCsvLines(dto.csvText)
          : [];

    if (rawLines.length === 0) {
      throw new BadRequestException('Provide statement lines or valid CSV bank statement rows.');
    }

    const fromDate = new Date(dto.statementFromDate);
    const toDate = new Date(dto.statementToDate);
    toDate.setHours(23, 59, 59, 999);

    return this.prisma.$transaction(async (tx) => {
      const unreconciledBook = await tx.finBankTransaction.findMany({
        where: {
          bankAccountId: bank.id,
          isReconciled: false,
          transactionDate: { lte: toDate },
        },
        orderBy: { transactionDate: 'asc' },
      });

      const count = await tx.finBankReconciliation.count();
      const recNumber = `BRS-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, '0')}`;

      const brs = await tx.finBankReconciliation.create({
        data: {
          reconciliationNumber: recNumber,
          bankAccountId: bank.id,
          statementFromDate: fromDate,
          statementToDate: toDate,
          statementClosingBal: paiseToNumber(toPaise(dto.statementClosingBal)),
          bookClosingBal: paiseToNumber(toPaise(bank.currentBookBalance)),
          status: 'IN_PROGRESS',
          createdBy: user?.id ?? user?.userId ?? null,
          workspaceId,
        },
      });

      const usedBookIds = new Set<string>();
      for (const sLine of rawLines) {
        const drPaise = toPaise(sLine.debitAmount || 0);
        const crPaise = toPaise(sLine.creditAmount || 0);
        const sDateMs = new Date(sLine.txnDate).getTime();

        // Find best suggestion: matching direction & exact paise amount within +/- 7 days
        let suggested: any = null;
        for (const b of unreconciledBook) {
          if (usedBookIds.has(b.id)) continue;
          const bPaise = toPaise(b.amount);
          const dirMatches =
            (crPaise > 0 && b.direction === 'INFLOW' && crPaise === bPaise) ||
            (drPaise > 0 && b.direction === 'OUTFLOW' && drPaise === bPaise);
          if (!dirMatches) continue;
          const daysDiff = Math.abs(new Date(b.transactionDate).getTime() - sDateMs) / 86400000;
          if (daysDiff <= 7) {
            suggested = b;
            break;
          }
        }

        const refExact =
          suggested &&
          sLine.referenceNumber &&
          suggested.referenceNumber &&
          sLine.referenceNumber.trim().toLowerCase() === suggested.referenceNumber.trim().toLowerCase();

        const autoMatch = Boolean(dto.autoMatchSuggestions && suggested && refExact);
        if (suggested) usedBookIds.add(suggested.id);

        await tx.finBankStatementLine.create({
          data: {
            reconciliationId: brs.id,
            txnDate: new Date(sLine.txnDate),
            description: sLine.description,
            referenceNumber: sLine.referenceNumber || null,
            debitAmount: paiseToNumber(drPaise),
            creditAmount: paiseToNumber(crPaise),
            balance: sLine.balance !== undefined ? paiseToNumber(toPaise(sLine.balance)) : null,
            matchStatus: autoMatch ? 'MATCHED' : 'UNMATCHED',
            suggestedBankTxnId: suggested?.id ?? null,
            matchedBankTxnId: autoMatch ? suggested.id : null,
          },
        });
      }

      await this.recalcSummary(tx, brs.id);
      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_BRS',
        transactionType: 'BANK_RECONCILIATION',
        transactionNumber: brs.reconciliationNumber,
        entityId: brs.id,
        user,
        updatedValues: { lineCount: rawLines.length, statementClosingBal: brs.statementClosingBal },
        tx,
      });

      return brs.id;
    }).then((brsId) => this.getReconciliationDetail(brsId));
  }

  async matchLine(reconciliationId: string, dto: MatchStatementLineDto, user?: any) {
    await this.prisma.$transaction(async (tx) => {
      const brs = await tx.finBankReconciliation.findUnique({ where: { id: reconciliationId } });
      if (!brs) throw new NotFoundException('Bank reconciliation not found');
      if (brs.status === 'COMPLETED') {
        throw new BadRequestException('Completed reconciliation cannot be altered.');
      }

      const sLine = await tx.finBankStatementLine.findUnique({ where: { id: dto.statementLineId } });
      if (!sLine || sLine.reconciliationId !== brs.id) {
        throw new NotFoundException('Statement line not found in this reconciliation');
      }

      const bTxn = await tx.finBankTransaction.findUnique({ where: { id: dto.bankTransactionId } });
      if (!bTxn || bTxn.bankAccountId !== brs.bankAccountId) {
        throw new BadRequestException('Invalid book transaction for this bank account');
      }

      const linePaise = Math.max(toPaise(sLine.debitAmount), toPaise(sLine.creditAmount));
      if (linePaise !== toPaise(bTxn.amount)) {
        throw new BadRequestException('Statement amount does not match selected book transaction amount.');
      }

      await tx.finBankStatementLine.update({
        where: { id: sLine.id },
        data: {
          matchStatus: 'MATCHED',
          matchedBankTxnId: bTxn.id,
          notes: dto.notes || sLine.notes,
        },
      });

      await this.recalcSummary(tx, brs.id);
      await this.auditHelper.logFinancialEvent({
        action: 'BRS_MATCH_LINE',
        transactionType: 'BANK_RECONCILIATION',
        transactionNumber: brs.reconciliationNumber,
        entityId: brs.id,
        user,
        updatedValues: { statementLineId: sLine.id, bankTransactionId: bTxn.id },
        tx,
      });
    });

    return this.getReconciliationDetail(reconciliationId);
  }

  async unmatchLine(reconciliationId: string, dto: UnmatchStatementLineDto) {
    await this.prisma.$transaction(async (tx) => {
      const brs = await tx.finBankReconciliation.findUnique({ where: { id: reconciliationId } });
      if (!brs) throw new NotFoundException('Reconciliation not found');
      if (brs.status === 'COMPLETED') {
        throw new BadRequestException('Completed reconciliation cannot be modified.');
      }

      await tx.finBankStatementLine.update({
        where: { id: dto.statementLineId },
        data: { matchStatus: 'UNMATCHED', matchedBankTxnId: null },
      });
      await this.recalcSummary(tx, brs.id);
    });
    return this.getReconciliationDetail(reconciliationId);
  }

  /**
   * Explicit user action to book unrecorded Bank Charges or Bank Interest discovered on statement
   * as an official audited Bank Transaction + GL Journal, then match the statement line.
   */
  async logBankAdjustmentFromStatement(
    reconciliationId: string,
    dto: LogBrsBankChargeDto,
    user?: any,
  ) {
    const brs = await this.prisma.finBankReconciliation.findUnique({ where: { id: reconciliationId } });
    if (!brs) throw new NotFoundException('Bank reconciliation not found');
    if (brs.status === 'COMPLETED') throw new BadRequestException('Reconciliation is already completed.');

    const line = await this.prisma.finBankStatementLine.findUnique({ where: { id: dto.statementLineId } });
    if (!line || line.reconciliationId !== brs.id) {
      throw new NotFoundException('Statement line not found');
    }

    const amt = Math.max(Number(line.debitAmount || 0), Number(line.creditAmount || 0));
    const createdTxn = await this.bankingService.recordTransaction(
      {
        bankAccountId: brs.bankAccountId,
        transactionDate: new Date(line.txnDate).toISOString().slice(0, 10),
        transactionType: dto.transactionType,
        amount: amt,
        counterAccountId: dto.counterAccountId,
        referenceNumber: line.referenceNumber || brs.reconciliationNumber,
        description: `BRS Adjustment (${brs.reconciliationNumber}): ${line.description}`,
      },
      user,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.finBankStatementLine.update({
        where: { id: line.id },
        data: {
          matchStatus: 'BANK_CHARGE_LOGGED',
          matchedBankTxnId: createdTxn.id,
        },
      });
      await this.recalcSummary(tx, brs.id);
    });

    return this.getReconciliationDetail(reconciliationId);
  }

  async completeReconciliation(reconciliationId: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const brs = await tx.finBankReconciliation.findUnique({
        where: { id: reconciliationId },
        include: { statementLines: true },
      });
      if (!brs) throw new NotFoundException('Bank reconciliation not found');
      if (brs.status === 'COMPLETED') {
        throw new BadRequestException('Reconciliation is already completed.');
      }

      await this.recalcSummary(tx, brs.id);
      const matchedTxnIds = brs.statementLines
        .map((l: any) => l.matchedBankTxnId)
        .filter(Boolean);

      if (matchedTxnIds.length > 0) {
        await tx.finBankTransaction.updateMany({
          where: { id: { in: matchedTxnIds } },
          data: {
            isReconciled: true,
            reconciliationId: brs.id,
            reconciledAt: new Date(),
          },
        });
      }

      await tx.finBankAccount.update({
        where: { id: brs.bankAccountId },
        data: {
          lastReconciledBalance: brs.statementClosingBal,
          lastReconciledDate: brs.statementToDate,
        },
      });

      const updated = await tx.finBankReconciliation.update({
        where: { id: brs.id },
        data: {
          status: 'COMPLETED',
          completedBy: user?.id ?? user?.userId ?? null,
          completedAt: new Date(),
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'COMPLETE_BRS',
        transactionType: 'BANK_RECONCILIATION',
        transactionNumber: brs.reconciliationNumber,
        entityId: brs.id,
        user,
        updatedValues: {
          matchedTxns: matchedTxnIds.length,
          statementClosingBal: brs.statementClosingBal,
        },
        tx,
      });

      return updated;
    });
  }
}
