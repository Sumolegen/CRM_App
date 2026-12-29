import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  addPaise,
  decryptSensitive,
  encryptSensitive,
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  JournalLineInput,
  maskBankAccount,
  paiseToNumber,
  subPaise,
  toPaise,
  validateIndianIfsc,
} from '../common';
import {
  CreateBankAccountDto,
  CreateCashAccountDto,
  CreateChequeDto,
  RecordBankTransactionDto,
  UpdateChequeStatusDto,
} from './dto/banking.dto';

@Injectable()
export class FinBankingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private sanitizeBankAccount(acc: any) {
    if (!acc) return acc;
    const { accountNumberEncrypted: _enc, ...rest } = acc;
    return rest;
  }

  private async nextTxnSequence(tx: any) {
    const yr = new Date().getUTCFullYear();
    const count = await tx.finBankTransaction.count();
    for (let i = 1; i <= 15; i++) {
      const candidate = `BTX-${yr}-${String(count + i).padStart(4, '0')}`;
      const existing = await tx.finBankTransaction.findUnique({
        where: { transactionNumber: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }
    return `BTX-${yr}-${Date.now().toString().slice(-6)}`;
  }

  // ---- BANK ACCOUNTS ----

  async listBankAccounts(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const rows = await this.prisma.finBankAccount.findMany({
      where: { isDeleted: false },
      include: {
        coaAccount: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
      },
      orderBy: { accountName: 'asc' },
    });
    return { data: rows.map((r: any) => this.sanitizeBankAccount(r)) };
  }

  async revealBankAccountNumber(id: string, user?: any) {
    const acc = await this.prisma.finBankAccount.findUnique({ where: { id } });
    if (!acc || acc.isDeleted) throw new NotFoundException('Bank account not found');
    const decrypted = decryptSensitive(acc.accountNumberEncrypted);

    await this.auditHelper.logFinancialEvent({
      action: 'UNMASK_BANK_ACCOUNT',
      transactionType: 'BANK_ACCOUNT',
      transactionNumber: acc.accountNumberMasked,
      entityId: acc.id,
      user,
      updatedValues: { accountName: acc.accountName, bankName: acc.bankName },
    });

    return {
      id: acc.id,
      accountNumber: decrypted,
      accountNumberMasked: acc.accountNumberMasked,
    };
  }

  async createBankAccount(dto: CreateBankAccountDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const ifsc = validateIndianIfsc(dto.ifscCode);
    const cleanAccNum = dto.accountNumber.replace(/\s+/g, '');
    if (cleanAccNum.length < 6 || cleanAccNum.length > 24) {
      throw new BadRequestException('Invalid bank account number length (expected 6 to 24 characters).');
    }

    const encrypted = encryptSensitive(cleanAccNum) || cleanAccNum;
    const masked = maskBankAccount(cleanAccNum) || 'XXXX';

    const settings = await this.prisma.finSettings.findFirst({ where: { workspaceId } });
    const coaAccountId = dto.coaAccountId || settings?.defaultBankAccountId;
    if (!coaAccountId) {
      throw new BadRequestException('Target Chart of Accounts Bank ledger is required.');
    }

    const openBal = paiseToNumber(toPaise(dto.openingBalance || 0));
    const created = await this.prisma.finBankAccount.create({
      data: {
        accountName: dto.accountName.trim(),
        bankName: dto.bankName.trim(),
        accountNumberEncrypted: encrypted,
        accountNumberMasked: masked,
        ifscCode: ifsc,
        bankBranch: dto.bankBranch || null,
        accountType: dto.accountType || 'CURRENT',
        coaAccountId,
        branchId: dto.branchId || null,
        openingBalance: openBal,
        currentBookBalance: openBal,
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId,
      },
      include: {
        coaAccount: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE',
      transactionType: 'BANK_ACCOUNT',
      transactionNumber: masked,
      entityId: created.id,
      user,
      updatedValues: {
        accountName: created.accountName,
        bankName: created.bankName,
        ifscCode: created.ifscCode,
        openingBalance: openBal,
      },
    });

    return this.sanitizeBankAccount(created);
  }

  // ---- CASH ACCOUNTS ----

  async listCashAccounts(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const data = await this.prisma.finCashAccount.findMany({
      where: { isDeleted: false },
      include: {
        coaAccount: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        custodianEmployee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: { code: 'asc' },
    });
    return { data };
  }

  async createCashAccount(dto: CreateCashAccountDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.finCashAccount.findUnique({ where: { code } });
    if (existing) throw new ConflictException(`Cash account '${code}' already exists.`);

    const settings = await this.prisma.finSettings.findFirst({ where: { workspaceId } });
    const coaAccountId = dto.coaAccountId || settings?.defaultCashAccountId;
    if (!coaAccountId) {
      throw new BadRequestException('Cash COA ledger must be configured.');
    }

    const openBal = paiseToNumber(toPaise(dto.openingBalance || 0));
    const created = await this.prisma.finCashAccount.create({
      data: {
        code,
        name: dto.name.trim(),
        coaAccountId,
        branchId: dto.branchId || null,
        custodianEmployeeId: dto.custodianEmployeeId || null,
        openingBalance: openBal,
        currentBalance: openBal,
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId,
      },
      include: {
        coaAccount: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        custodianEmployee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE',
      transactionType: 'CASH_ACCOUNT',
      transactionNumber: created.code,
      entityId: created.id,
      user,
      updatedValues: { code, name: created.name, openingBalance: openBal },
    });

    return created;
  }

  // ---- BANK TRANSACTIONS, TRANSFERS & TREASURY GL POSTING ----

  async listBankTransactions(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.bankAccountId) where.bankAccountId = query.bankAccountId;
    if (query?.transactionType && query.transactionType !== 'ALL') {
      where.transactionType = query.transactionType;
    }
    if (query?.isReconciled === 'true') where.isReconciled = true;
    if (query?.isReconciled === 'false') where.isReconciled = false;

    const data = await this.prisma.finBankTransaction.findMany({
      where,
      include: {
        bankAccount: { select: { id: true, accountName: true, bankName: true, accountNumberMasked: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
    return { data };
  }

  async recordTransaction(dto: RecordBankTransactionDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const amtPaise = toPaise(dto.amount);
    if (amtPaise <= 0) throw new BadRequestException('Transaction amount must be positive.');

    return this.prisma.$transaction(async (tx) => {
      const bank = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
      if (!bank || bank.isDeleted) throw new NotFoundException('Bank account not found');

      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const txnDate = new Date(dto.transactionDate);
      const txnNumber = await this.nextTxnSequence(tx);
      const actorId = user?.id ?? user?.userId ?? null;

      // Inter-bank Transfer creates paired OUTFLOW + INFLOW and single Contra Journal
      if (dto.transactionType === 'BANK_TRANSFER') {
        if (!dto.destinationBankAccountId || dto.destinationBankAccountId === bank.id) {
          throw new BadRequestException('Valid distinct destination bank account is required for Bank Transfer.');
        }
        const destBank = await tx.finBankAccount.findUnique({ where: { id: dto.destinationBankAccountId } });
        if (!destBank || destBank.isDeleted) {
          throw new NotFoundException('Destination bank account not found');
        }

        let journalId: string | null = null;
        if (destBank.coaAccountId !== bank.coaAccountId) {
          const j = await this.postingHelper.createJournal(tx, {
            journalDate: txnDate,
            voucherType: 'CONTRA',
            narration: `${txnNumber} Transfer: ${bank.accountName} → ${destBank.accountName}: ${dto.description}`,
            referenceNumber: dto.referenceNumber || txnNumber,
            sourceModule: 'BANK_TRANSFER',
            sourceDocumentId: txnNumber,
            branchId: bank.branchId,
            lines: [
              { accountId: destBank.coaAccountId, description: `Transfer in - ${destBank.accountName}`, debitAmount: paiseToNumber(amtPaise), creditAmount: 0 },
              { accountId: bank.coaAccountId, description: `Transfer out - ${bank.accountName}`, debitAmount: 0, creditAmount: paiseToNumber(amtPaise) },
            ],
            postImmediately: true,
            user,
            workspaceId,
          });
          journalId = j.id;
        }

        const outTxn = await tx.finBankTransaction.create({
          data: {
            transactionNumber: txnNumber,
            bankAccountId: bank.id,
            transactionDate: txnDate,
            transactionType: 'BANK_TRANSFER',
            direction: 'OUTFLOW',
            amount: paiseToNumber(amtPaise),
            counterAccountId: destBank.coaAccountId,
            referenceNumber: dto.referenceNumber || null,
            description: `Transfer to ${destBank.accountName}: ${dto.description}`,
            journalId,
            createdBy: actorId,
            workspaceId,
          },
        });

        const inTxnNumber = await this.nextTxnSequence(tx);
        await tx.finBankTransaction.create({
          data: {
            transactionNumber: inTxnNumber,
            bankAccountId: destBank.id,
            transactionDate: txnDate,
            transactionType: 'BANK_TRANSFER',
            direction: 'INFLOW',
            amount: paiseToNumber(amtPaise),
            counterAccountId: bank.coaAccountId,
            referenceNumber: dto.referenceNumber || txnNumber,
            description: `Transfer from ${bank.accountName}: ${dto.description}`,
            journalId,
            createdBy: actorId,
            workspaceId,
          },
        });

        await tx.finBankAccount.update({
          where: { id: bank.id },
          data: { currentBookBalance: paiseToNumber(subPaise(toPaise(bank.currentBookBalance), amtPaise)) },
        });
        await tx.finBankAccount.update({
          where: { id: destBank.id },
          data: { currentBookBalance: paiseToNumber(addPaise(toPaise(destBank.currentBookBalance), amtPaise)) },
        });

        await this.auditHelper.logFinancialEvent({
          action: 'BANK_TRANSFER',
          transactionType: 'BANK_TRANSACTION',
          transactionNumber: txnNumber,
          entityId: outTxn.id,
          user,
          updatedValues: { fromBank: bank.accountName, toBank: destBank.accountName, amount: paiseToNumber(amtPaise) },
          tx,
        });

        return outTxn;
      }

      const isInflow =
        dto.transactionType === 'DEPOSIT' || dto.transactionType === 'INTEREST_RECEIVED';

      const defaultCounter =
        dto.transactionType === 'BANK_CHARGES'
          ? settings?.defaultBankChargesAccountId
          : dto.transactionType === 'INTEREST_RECEIVED'
            ? settings?.defaultInterestIncomeAccountId
            : dto.transactionType === 'DEPOSIT' || dto.transactionType === 'WITHDRAWAL'
              ? settings?.defaultCashAccountId
              : null;

      const counterAccId = dto.counterAccountId || defaultCounter;
      if (!counterAccId) {
        throw new BadRequestException(
          `Counterparty COA ledger is required for ${dto.transactionType}.`,
        );
      }

      const lines: JournalLineInput[] = isInflow
        ? [
            { accountId: bank.coaAccountId, branchId: bank.branchId, description: dto.description, debitAmount: paiseToNumber(amtPaise), creditAmount: 0 },
            { accountId: counterAccId, branchId: bank.branchId, description: dto.description, debitAmount: 0, creditAmount: paiseToNumber(amtPaise) },
          ]
        : [
            { accountId: counterAccId, branchId: bank.branchId, description: dto.description, debitAmount: paiseToNumber(amtPaise), creditAmount: 0 },
            { accountId: bank.coaAccountId, branchId: bank.branchId, description: dto.description, debitAmount: 0, creditAmount: paiseToNumber(amtPaise) },
          ];

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: txnDate,
        voucherType:
          dto.transactionType === 'DEPOSIT' || dto.transactionType === 'WITHDRAWAL'
            ? 'CONTRA'
            : 'JOURNAL',
        narration: `${txnNumber} (${dto.transactionType}): ${dto.description}`,
        referenceNumber: dto.referenceNumber || txnNumber,
        sourceModule: 'BANK_TXN',
        sourceDocumentId: txnNumber,
        branchId: bank.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId,
      });

      const createdTxn = await tx.finBankTransaction.create({
        data: {
          transactionNumber: txnNumber,
          bankAccountId: bank.id,
          transactionDate: txnDate,
          transactionType: dto.transactionType,
          direction: isInflow ? 'INFLOW' : 'OUTFLOW',
          amount: paiseToNumber(amtPaise),
          counterAccountId: counterAccId,
          referenceNumber: dto.referenceNumber || null,
          description: dto.description.trim(),
          journalId: journal.id,
          createdBy: actorId,
          workspaceId,
        },
        include: { bankAccount: true, journal: true },
      });

      const nextBankPaise = isInflow
        ? addPaise(toPaise(bank.currentBookBalance), amtPaise)
        : subPaise(toPaise(bank.currentBookBalance), amtPaise);

      await tx.finBankAccount.update({
        where: { id: bank.id },
        data: { currentBookBalance: paiseToNumber(nextBankPaise) },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_BANK_TRANSACTION',
        transactionType: 'BANK_TRANSACTION',
        transactionNumber: createdTxn.transactionNumber,
        entityId: createdTxn.id,
        user,
        updatedValues: {
          type: createdTxn.transactionType,
          direction: createdTxn.direction,
          amount: createdTxn.amount,
          journalNumber: journal.journalNumber,
        },
        tx,
      });

      return createdTxn;
    });
  }

  // ---- CHEQUE MANAGEMENT ----

  async listCheques(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.bankAccountId) where.bankAccountId = query.bankAccountId;
    if (query?.direction && query.direction !== 'ALL') where.direction = query.direction;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const data = await this.prisma.finCheque.findMany({
      where,
      include: {
        bankAccount: { select: { id: true, accountName: true, bankName: true, accountNumberMasked: true } },
      },
      orderBy: [{ chequeDate: 'desc' }, { createdAt: 'desc' }],
    });
    return { data };
  }

  async createCheque(dto: CreateChequeDto, user?: any) {
    const bank = await this.prisma.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
    if (!bank || bank.isDeleted) throw new NotFoundException('Bank account not found');

    const chqNum = dto.chequeNumber.trim();
    const dup = await this.prisma.finCheque.findUnique({
      where: {
        bankAccountId_chequeNumber_direction: {
          bankAccountId: bank.id,
          chequeNumber: chqNum,
          direction: dto.direction,
        },
      },
    });
    if (dup) {
      throw new ConflictException(`Cheque #${chqNum} (${dto.direction}) already recorded for this bank.`);
    }

    const created = await this.prisma.finCheque.create({
      data: {
        chequeNumber: chqNum,
        direction: dto.direction,
        bankAccountId: bank.id,
        partyType: dto.partyType || 'OTHER',
        partyId: dto.partyId || null,
        partyName: dto.partyName.trim(),
        chequeDate: new Date(dto.chequeDate),
        amount: paiseToNumber(toPaise(dto.amount)),
        status: dto.direction === 'RECEIVED' ? 'DEPOSITED' : 'ISSUED',
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: {
        bankAccount: { select: { id: true, accountName: true, bankName: true, accountNumberMasked: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE_CHEQUE',
      transactionType: 'CHEQUE',
      transactionNumber: created.chequeNumber,
      entityId: created.id,
      user,
      updatedValues: { direction: created.direction, partyName: created.partyName, amount: created.amount },
    });

    return created;
  }

  async updateChequeStatus(id: string, dto: UpdateChequeStatusDto, user?: any) {
    const chq = await this.prisma.finCheque.findUnique({ where: { id } });
    if (!chq) throw new NotFoundException('Cheque record not found');
    if (dto.status === 'BOUNCED' && !dto.bounceReason?.trim()) {
      throw new BadRequestException('Bounce reason is mandatory when marking cheque BOUNCED.');
    }

    const updated = await this.prisma.finCheque.update({
      where: { id },
      data: {
        status: dto.status,
        clearedDate: dto.status === 'CLEARED' ? new Date(dto.clearedDate || Date.now()) : chq.clearedDate,
        bounceReason: dto.bounceReason || chq.bounceReason,
      },
      include: {
        bankAccount: { select: { id: true, accountName: true, bankName: true, accountNumberMasked: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: `CHEQUE_${dto.status}`,
      transactionType: 'CHEQUE',
      transactionNumber: chq.chequeNumber,
      entityId: chq.id,
      user,
      previousValues: { status: chq.status },
      updatedValues: { status: dto.status, bounceReason: dto.bounceReason || null },
    });

    return updated;
  }

  // ---- REAL-TIME CASH FLOW SUMMARY ----

  async getCashFlowSummary(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const where: any = {};
    if (query?.fromDate || query?.toDate) {
      where.transactionDate = {};
      if (query?.fromDate) where.transactionDate.gte = new Date(query.fromDate);
      if (query?.toDate) {
        const end = new Date(query.toDate);
        end.setHours(23, 59, 59, 999);
        where.transactionDate.lte = end;
      }
    }

    const [txns, banks, cashAccounts] = await Promise.all([
      this.prisma.finBankTransaction.findMany({ where, orderBy: { transactionDate: 'desc' } }),
      this.prisma.finBankAccount.findMany({ where: { isDeleted: false, status: 'ACTIVE' } }),
      this.prisma.finCashAccount.findMany({ where: { isDeleted: false, status: 'ACTIVE' } }),
    ]);

    let inflowPaise = 0;
    let outflowPaise = 0;
    const byType: Record<string, { inflow: number; outflow: number }> = {};

    for (const t of txns) {
      const amt = toPaise(t.amount);
      if (!byType[t.transactionType]) byType[t.transactionType] = { inflow: 0, outflow: 0 };
      if (t.direction === 'INFLOW') {
        inflowPaise += amt;
        byType[t.transactionType].inflow = paiseToNumber(
          toPaise(byType[t.transactionType].inflow) + amt,
        );
      } else {
        outflowPaise += amt;
        byType[t.transactionType].outflow = paiseToNumber(
          toPaise(byType[t.transactionType].outflow) + amt,
        );
      }
    }

    const totalBankBal = paiseToNumber(banks.reduce((s: number, b: any) => s + toPaise(b.currentBookBalance), 0));
    const totalCashBal = paiseToNumber(cashAccounts.reduce((s: number, c: any) => s + toPaise(c.currentBalance), 0));

    return {
      totalBankBalance: totalBankBal,
      totalCashBalance: totalCashBal,
      totalLiquidity: paiseToNumber(toPaise(totalBankBal) + toPaise(totalCashBal)),
      periodInflow: paiseToNumber(inflowPaise),
      periodOutflow: paiseToNumber(outflowPaise),
      netCashFlow: paiseToNumber(inflowPaise - outflowPaise),
      breakdownByType: byType,
    };
  }
}
