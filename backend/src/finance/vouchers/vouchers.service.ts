import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  hasFinPermission,
  JournalLineInput,
  paiseToNumber,
  toPaise,
} from '../common';
import { CreateVoucherDto, ReverseVoucherDto } from './dto/voucher.dto';

@Injectable()
export class FinVouchersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  async findAll(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query?.limit || 20)));
    const where: any = {};

    if (query?.voucherType && query.voucherType !== 'ALL') where.voucherType = query.voucherType;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.branchId) where.branchId = query.branchId;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { voucherNumber: { contains: s, mode: 'insensitive' } },
        { narration: { contains: s, mode: 'insensitive' } },
        { partyName: { contains: s, mode: 'insensitive' } },
        { referenceNumber: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.finVoucher.findMany({
        where,
        include: {
          primaryAccount: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, code: true, name: true } },
          journal: { select: { id: true, journalNumber: true, status: true } },
          entries: {
            include: {
              account: { select: { id: true, code: true, name: true } },
              costCenter: { select: { id: true, code: true, name: true } },
            },
            orderBy: { lineOrder: 'asc' },
          },
        },
        orderBy: [{ voucherDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.finVoucher.count({ where }),
    ]);

    return {
      data: rows,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async findOne(id: string) {
    const voucher = await this.prisma.finVoucher.findUnique({
      where: { id },
      include: {
        primaryAccount: true,
        fiscalYear: true,
        period: true,
        branch: true,
        journal: {
          include: {
            entries: { include: { account: true }, orderBy: { lineOrder: 'asc' } },
          },
        },
        entries: {
          include: { account: true, costCenter: true, branch: true },
          orderBy: { lineOrder: 'asc' },
        },
      },
    });
    if (!voucher) throw new NotFoundException('Accounting voucher not found');
    return voucher;
  }

  private buildDoubleEntryLines(voucher: {
    voucherType: string;
    primaryAccountId?: string | null;
    tdsAccountId?: string | null;
    tdsAmount?: number;
    partyType?: string | null;
    partyId?: string | null;
    partyName?: string | null;
    narration: string;
    branchId?: string | null;
    entries: any[];
  }): JournalLineInput[] {
    // If voucher entries already carry balanced Debits and Credits, use them directly
    const explicitDr = voucher.entries.reduce((s, e) => s + toPaise(e.debitAmount || 0), 0);
    const explicitCr = voucher.entries.reduce((s, e) => s + toPaise(e.creditAmount || 0), 0);
    if (explicitDr > 0 && explicitDr === explicitCr) {
      return voucher.entries.map((e) => ({
        accountId: e.accountId,
        branchId: e.branchId || voucher.branchId || null,
        costCenterId: e.costCenterId || null,
        description: e.description || voucher.narration,
        debitAmount: Number(e.debitAmount),
        creditAmount: Number(e.creditAmount),
        partyType: voucher.partyType || null,
        partyId: voucher.partyId || null,
        partyName: voucher.partyName || null,
      }));
    }

    if (!voucher.primaryAccountId) {
      throw new BadRequestException(
        'Primary offsetting account (e.g. Bank/Cash or Control Account) is required unless voucher entries already contain balanced debits & credits.',
      );
    }

    const lines: JournalLineInput[] = [];
    const tdsPaise = toPaise(voucher.tdsAmount || 0);
    let sumDrPaise = 0;
    let sumCrPaise = 0;

    for (const e of voucher.entries) {
      const dr = toPaise(e.debitAmount || 0);
      const cr = toPaise(e.creditAmount || 0);
      sumDrPaise += dr;
      sumCrPaise += cr;
      lines.push({
        accountId: e.accountId,
        branchId: e.branchId || voucher.branchId || null,
        costCenterId: e.costCenterId || null,
        description: e.description || voucher.narration,
        debitAmount: paiseToNumber(dr),
        creditAmount: paiseToNumber(cr),
        partyType: voucher.partyType || null,
        partyId: voucher.partyId || null,
        partyName: voucher.partyName || null,
      });
    }

    // Standard Voucher offset rules:
    // PAYMENT / CONTRA(out) / CREDIT_NOTE: user lines are Debits; primary account is Credited for Net (= Total - TDS), TDS Payable Credited
    // RECEIPT / DEBIT_NOTE: user lines are Credits; primary account is Debited for Net
    if (sumDrPaise > 0 && sumCrPaise === 0) {
      const netPaise = sumDrPaise - tdsPaise;
      if (netPaise < 0) {
        throw new BadRequestException('TDS deducted cannot exceed gross voucher amount.');
      }
      if (tdsPaise > 0) {
        if (!voucher.tdsAccountId) {
          throw new BadRequestException('TDS Payable control account must be configured.');
        }
        lines.push({
          accountId: voucher.tdsAccountId,
          branchId: voucher.branchId || null,
          description: `TDS deducted on ${voucher.narration}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(tdsPaise),
          taxComponent: 'TDS',
        });
      }
      if (netPaise > 0) {
        lines.push({
          accountId: voucher.primaryAccountId,
          branchId: voucher.branchId || null,
          description: voucher.narration,
          debitAmount: 0,
          creditAmount: paiseToNumber(netPaise),
        });
      }
    } else if (sumCrPaise > 0 && sumDrPaise === 0) {
      const netPaise = sumCrPaise - tdsPaise;
      if (netPaise < 0) {
        throw new BadRequestException('TDS Receivable cannot exceed gross receipt amount.');
      }
      if (netPaise > 0) {
        lines.push({
          accountId: voucher.primaryAccountId,
          branchId: voucher.branchId || null,
          description: voucher.narration,
          debitAmount: paiseToNumber(netPaise),
          creditAmount: 0,
        });
      }
      if (tdsPaise > 0) {
        if (!voucher.tdsAccountId) {
          throw new BadRequestException('TDS Receivable control account must be configured.');
        }
        lines.push({
          accountId: voucher.tdsAccountId,
          branchId: voucher.branchId || null,
          description: `TDS deducted by party on ${voucher.narration}`,
          debitAmount: paiseToNumber(tdsPaise),
          creditAmount: 0,
          taxComponent: 'TDS',
        });
      }
    }

    return lines;
  }

  async create(dto: CreateVoucherDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    if (!Array.isArray(dto.entries) || dto.entries.length === 0) {
      throw new BadRequestException('Voucher must contain at least one line item.');
    }

    const vDate = new Date(dto.voucherDate);
    const defaultSideByType: Record<string, 'DEBIT' | 'CREDIT'> = {
      PAYMENT: 'DEBIT',
      CONTRA: 'DEBIT',
      CREDIT_NOTE: 'DEBIT',
      RECEIPT: 'CREDIT',
      DEBIT_NOTE: 'CREDIT',
      JOURNAL: 'DEBIT',
    };

    const normalizedEntries = dto.entries.map((e, idx) => {
      const amtPaise = toPaise(e.amount);
      if (amtPaise <= 0) {
        throw new BadRequestException(`Voucher line ${idx + 1}: amount must be positive.`);
      }
      const side = e.side || defaultSideByType[dto.voucherType] || 'DEBIT';
      return {
        lineOrder: idx + 1,
        accountId: e.accountId,
        branchId: e.branchId || dto.branchId || null,
        costCenterId: e.costCenterId || null,
        description: e.description || dto.narration,
        debitAmount: side === 'DEBIT' ? paiseToNumber(amtPaise) : 0,
        creditAmount: side === 'CREDIT' ? paiseToNumber(amtPaise) : 0,
        taxRate: Number(e.taxRate || 0),
        taxAmount: paiseToNumber(toPaise(e.taxAmount || 0)),
      };
    });

    const grossPaise = normalizedEntries.reduce(
      (s, e) => s + Math.max(toPaise(e.debitAmount), toPaise(e.creditAmount)),
      0,
    );
    const tdsPaise = toPaise(dto.tdsAmount || 0);
    const netPaise = Math.max(0, grossPaise - tdsPaise);

    return this.prisma.$transaction(async (tx) => {
      const period = await this.postingHelper.resolveOpenPeriod(tx, vDate);
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });

      const prefixMap: Record<string, string> = {
        PAYMENT: settings?.paymentVoucherPrefix || 'PV-',
        RECEIPT: settings?.receiptVoucherPrefix || 'RV-',
        CONTRA: settings?.contraVoucherPrefix || 'CV-',
        DEBIT_NOTE: settings?.debitNotePrefix || 'DN-',
        CREDIT_NOTE: settings?.creditNotePrefix || 'CN-',
        JOURNAL: settings?.journalPrefix || 'JV-',
      };

      const voucherNumber = await this.postingHelper.nextDocumentNumber(
        tx,
        'finVoucher',
        'voucherNumber',
        prefixMap[dto.voucherType] || 'PV-',
        vDate,
      );

      const tdsAccountId =
        dto.voucherType === 'RECEIPT'
          ? settings?.defaultTdsReceivableAccountId
          : settings?.defaultTdsPayableAccountId;

      const doubleEntryLines = this.buildDoubleEntryLines({
        voucherType: dto.voucherType,
        primaryAccountId: dto.primaryAccountId,
        tdsAccountId,
        tdsAmount: paiseToNumber(tdsPaise),
        partyType: dto.partyType,
        partyId: dto.partyId,
        partyName: dto.partyName,
        narration: dto.narration,
        branchId: dto.branchId,
        entries: normalizedEntries,
      });

      const canPost =
        Boolean(dto.postImmediately) &&
        hasFinPermission(user, 'fin.voucher:post') &&
        !settings?.requirePaymentApproval;

      const actorId = user?.id ?? user?.userId ?? null;

      let postedJournal: any = null;
      if (canPost) {
        postedJournal = await this.postingHelper.createJournal(tx, {
          journalDate: vDate,
          voucherType: dto.voucherType,
          narration: `${voucherNumber}: ${dto.narration}`,
          referenceNumber: dto.referenceNumber || voucherNumber,
          sourceModule: 'VOUCHER',
          sourceDocumentId: voucherNumber,
          branchId: dto.branchId,
          lines: doubleEntryLines,
          postImmediately: true,
          user,
          workspaceId,
        });
      }

      const voucher = await tx.finVoucher.create({
        data: {
          voucherNumber,
          voucherType: dto.voucherType,
          voucherDate: vDate,
          fiscalYearId: period.fiscalYearId,
          periodId: period.id,
          partyType: dto.partyType || null,
          partyId: dto.partyId || null,
          partyName: dto.partyName || null,
          primaryAccountId: dto.primaryAccountId || null,
          paymentMode: dto.paymentMode || 'BANK_TRANSFER',
          referenceNumber: dto.referenceNumber || null,
          chequeNumber: dto.chequeNumber || null,
          chequeDate: dto.chequeDate ? new Date(dto.chequeDate) : null,
          narration: dto.narration.trim(),
          totalAmount: paiseToNumber(grossPaise),
          tdsAmount: paiseToNumber(tdsPaise),
          netAmount: paiseToNumber(netPaise),
          branchId: dto.branchId || null,
          journalId: postedJournal?.id ?? null,
          status: canPost ? 'POSTED' : 'PENDING_APPROVAL',
          postedBy: canPost ? actorId : null,
          postedAt: canPost ? new Date() : null,
          createdBy: actorId,
          updatedBy: actorId,
          workspaceId,
          entries: { create: normalizedEntries },
        },
        include: {
          primaryAccount: true,
          branch: true,
          journal: true,
          entries: { include: { account: true, costCenter: true }, orderBy: { lineOrder: 'asc' } },
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: canPost ? 'CREATE_AND_POST' : 'CREATE',
        transactionType: 'VOUCHER',
        transactionNumber: voucher.voucherNumber,
        entityId: voucher.id,
        user,
        workspaceId,
        updatedValues: {
          voucherType: voucher.voucherType,
          totalAmount: voucher.totalAmount,
          status: voucher.status,
          journalNumber: postedJournal?.journalNumber ?? null,
        },
        tx,
      });

      return voucher;
    });
  }

  async approveAndPost(id: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const voucher = await tx.finVoucher.findUnique({
        where: { id },
        include: { entries: { orderBy: { lineOrder: 'asc' } } },
      });
      if (!voucher) throw new NotFoundException('Accounting voucher not found');
      if (voucher.status === 'POSTED' || voucher.status === 'REVERSED') {
        throw new BadRequestException(`Voucher '${voucher.voucherNumber}' is already ${voucher.status}.`);
      }

      const settings = await tx.finSettings.findFirst({
        where: { workspaceId: voucher.workspaceId ?? null },
      });
      const actorId = user?.id ?? user?.userId ?? null;
      if (
        settings?.enforceMakerChecker &&
        voucher.createdBy &&
        actorId &&
        voucher.createdBy === actorId
      ) {
        throw new BadRequestException(
          'Maker-Checker control: Voucher creator cannot self-approve & post.',
        );
      }

      const tdsAccountId =
        voucher.voucherType === 'RECEIPT'
          ? settings?.defaultTdsReceivableAccountId
          : settings?.defaultTdsPayableAccountId;

      const doubleEntryLines = this.buildDoubleEntryLines({
        voucherType: voucher.voucherType,
        primaryAccountId: voucher.primaryAccountId,
        tdsAccountId,
        tdsAmount: Number(voucher.tdsAmount || 0),
        partyType: voucher.partyType,
        partyId: voucher.partyId,
        partyName: voucher.partyName,
        narration: voucher.narration,
        branchId: voucher.branchId,
        entries: voucher.entries,
      });

      const postedJournal = await this.postingHelper.createJournal(tx, {
        journalDate: voucher.voucherDate,
        voucherType: voucher.voucherType,
        narration: `${voucher.voucherNumber}: ${voucher.narration}`,
        referenceNumber: voucher.referenceNumber || voucher.voucherNumber,
        sourceModule: 'VOUCHER',
        sourceDocumentId: voucher.voucherNumber,
        branchId: voucher.branchId,
        lines: doubleEntryLines,
        postImmediately: true,
        user,
        workspaceId: voucher.workspaceId,
      });

      const updated = await tx.finVoucher.update({
        where: { id: voucher.id },
        data: {
          status: 'POSTED',
          journalId: postedJournal.id,
          approvedBy: actorId,
          approvedAt: new Date(),
          postedBy: actorId,
          postedAt: new Date(),
          updatedBy: actorId,
        },
        include: {
          primaryAccount: true,
          journal: true,
          entries: { include: { account: true }, orderBy: { lineOrder: 'asc' } },
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'APPROVE_AND_POST',
        transactionType: 'VOUCHER',
        transactionNumber: updated.voucherNumber,
        entityId: updated.id,
        user,
        previousValues: { status: voucher.status },
        updatedValues: { status: 'POSTED', journalNumber: postedJournal.journalNumber },
        tx,
      });

      return updated;
    });
  }

  async reverse(id: string, dto: ReverseVoucherDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const voucher = await tx.finVoucher.findUnique({ where: { id } });
      if (!voucher) throw new NotFoundException('Voucher not found');
      if (voucher.status !== 'POSTED' || !voucher.journalId) {
        throw new BadRequestException('Only POSTED vouchers with GL postings can be reversed.');
      }

      const rev = await this.postingHelper.reversePostedJournal(
        tx,
        voucher.journalId,
        dto.reason,
        user,
      );

      const updated = await tx.finVoucher.update({
        where: { id: voucher.id },
        data: {
          status: 'REVERSED',
          updatedBy: user?.id ?? user?.userId ?? null,
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'REVERSE',
        transactionType: 'VOUCHER',
        transactionNumber: voucher.voucherNumber,
        entityId: voucher.id,
        user,
        previousValues: { status: 'POSTED' },
        updatedValues: { status: 'REVERSED', reason: dto.reason },
        reversalReference: rev.reversalJournal.journalNumber,
        tx,
      });

      return { voucher: updated, reversalJournal: rev.reversalJournal };
    });
  }
}
