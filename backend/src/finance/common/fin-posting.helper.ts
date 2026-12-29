import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  assertBalancedLines,
  paiseToNumber,
  toPaise,
} from './fin-money.util';
import { FinAuditHelper } from './fin-audit.helper';

export interface JournalLineInput {
  accountId: string;
  branchId?: string | null;
  costCenterId?: string | null;
  description?: string | null;
  debitAmount?: number | string;
  creditAmount?: number | string;
  partyType?: string | null;
  partyId?: string | null;
  partyName?: string | null;
  taxComponent?: string | null;
}

export interface CreateJournalTxInput {
  journalDate: Date;
  voucherType?: string;
  narration: string;
  referenceNumber?: string | null;
  sourceModule?: string;
  sourceDocumentId?: string | null;
  branchId?: string | null;
  supportingDocUrl?: string | null;
  lines: JournalLineInput[];
  postImmediately?: boolean;
  submitForApproval?: boolean;
  reversalOfId?: string | null;
  user?: any;
  workspaceId?: string | null;
  ipAddress?: string | null;
}

@Injectable()
export class FinPostingHelper {
  constructor(private readonly auditHelper: FinAuditHelper) {}

  async resolveOpenPeriod(tx: any, entryDate: Date, allowLocked = false) {
    const dt = new Date(entryDate);
    if (Number.isNaN(dt.getTime())) {
      throw new BadRequestException('Invalid transaction date');
    }

    const period = await tx.finAccountingPeriod.findFirst({
      where: {
        startDate: { lte: dt },
        endDate: { gte: dt },
      },
      include: { fiscalYear: true },
    });

    if (!period) {
      throw new BadRequestException(
        `No accounting period found covering date ${dt.toISOString().slice(0, 10)}. Create the corresponding Indian Financial Year first.`,
      );
    }

    if (!allowLocked) {
      if (period.fiscalYear?.status !== 'OPEN') {
        throw new BadRequestException(
          `Fiscal Year '${period.fiscalYear?.code}' is ${period.fiscalYear?.status}. Posting is forbidden.`,
        );
      }
      if (period.status !== 'OPEN') {
        throw new BadRequestException(
          `Accounting period '${period.name}' is ${period.status}. Unlock/reopen with authorization before posting.`,
        );
      }
    }

    return period;
  }

  async nextDocumentNumber(
    tx: any,
    delegateName: 'finJournal' | 'finVoucher',
    numberField: 'journalNumber' | 'voucherNumber',
    prefix: string,
    date: Date,
  ): Promise<string> {
    const yr = new Date(date).getUTCFullYear();
    const count = await tx[delegateName].count();
    let seq = count + 1;
    for (let attempt = 0; attempt < 15; attempt++) {
      const candidate = `${prefix}${yr}-${String(seq + attempt).padStart(4, '0')}`;
      const existing = await tx[delegateName].findUnique({
        where: { [numberField]: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }
    return `${prefix}${yr}-${Date.now().toString().slice(-6)}`;
  }

  async validatePostingAccounts(tx: any, lines: JournalLineInput[]) {
    const uniqueIds = [...new Set(lines.map((l) => l.accountId).filter(Boolean))];
    if (uniqueIds.length === 0) {
      throw new BadRequestException('Journal lines must reference Chart of Accounts IDs');
    }
    const accounts = await tx.finChartOfAccount.findMany({
      where: { id: { in: uniqueIds }, isDeleted: false },
    });
    const map = new Map<string, any>();
    for (const a of accounts) map.set(a.id, a);

    for (let i = 0; i < lines.length; i++) {
      const acc = map.get(lines[i].accountId);
      if (!acc) {
        throw new BadRequestException(`Line ${i + 1}: Account '${lines[i].accountId}' does not exist.`);
      }
      if (!acc.isActive) {
        throw new BadRequestException(`Line ${i + 1}: Account '${acc.code} - ${acc.name}' is inactive.`);
      }
      if (!acc.isPostable) {
        throw new BadRequestException(
          `Line ${i + 1}: Account '${acc.code} - ${acc.name}' is a summary header account and cannot be posted directly.`,
        );
      }
    }
    return map;
  }

  async createJournal(tx: any, input: CreateJournalTxInput) {
    const sourceModule = input.sourceModule || 'MANUAL';
    if (input.sourceDocumentId) {
      const duplicate = await tx.finJournal.findFirst({
        where: {
          sourceModule,
          sourceDocumentId: input.sourceDocumentId,
        },
        select: { id: true, journalNumber: true },
      });
      if (duplicate) {
        throw new ConflictException(
          `Duplicate accounting prevention: ${sourceModule} document '${input.sourceDocumentId}' is already linked to journal ${duplicate.journalNumber}.`,
        );
      }
    }

    const { totalDebitPaise, totalCreditPaise } = assertBalancedLines(input.lines);
    await this.validatePostingAccounts(tx, input.lines);

    const period = await this.resolveOpenPeriod(tx, input.journalDate);
    const settings = await tx.finSettings.findFirst({
      where: { workspaceId: input.workspaceId ?? null },
    });

    const prefixMap: Record<string, string> = {
      JOURNAL: settings?.journalPrefix || 'JV-',
      PAYMENT: settings?.paymentVoucherPrefix || 'PV-',
      RECEIPT: settings?.receiptVoucherPrefix || 'RV-',
      CONTRA: settings?.contraVoucherPrefix || 'CV-',
      DEBIT_NOTE: settings?.debitNotePrefix || 'DN-',
      CREDIT_NOTE: settings?.creditNotePrefix || 'CN-',
    };
    const vType = input.voucherType || 'JOURNAL';
    const prefix = prefixMap[vType] || settings?.journalPrefix || 'JV-';
    const journalNumber = await this.nextDocumentNumber(
      tx,
      'finJournal',
      'journalNumber',
      prefix,
      input.journalDate,
    );

    const actorId = input.user?.id ?? input.user?.userId ?? null;
    const status = input.postImmediately
      ? 'POSTED'
      : input.submitForApproval
        ? 'PENDING_APPROVAL'
        : 'DRAFT';

    const journal = await tx.finJournal.create({
      data: {
        journalNumber,
        journalDate: new Date(input.journalDate),
        fiscalYearId: period.fiscalYearId,
        periodId: period.id,
        voucherType: vType,
        narration: input.narration.trim(),
        referenceNumber: input.referenceNumber || null,
        sourceModule,
        sourceDocumentId: input.sourceDocumentId || null,
        branchId: input.branchId || null,
        totalDebit: paiseToNumber(totalDebitPaise),
        totalCredit: paiseToNumber(totalCreditPaise),
        status,
        reversalOfId: input.reversalOfId || null,
        supportingDocUrl: input.supportingDocUrl || null,
        submittedBy: status === 'PENDING_APPROVAL' || status === 'POSTED' ? actorId : null,
        postedBy: status === 'POSTED' ? actorId : null,
        postedAt: status === 'POSTED' ? new Date() : null,
        createdBy: actorId,
        updatedBy: actorId,
        workspaceId: input.workspaceId ?? input.user?.activeWorkspaceId ?? null,
        entries: {
          create: input.lines.map((line, idx) => ({
            lineOrder: idx + 1,
            accountId: line.accountId,
            branchId: line.branchId || input.branchId || null,
            costCenterId: line.costCenterId || null,
            description: line.description || input.narration.trim(),
            debitAmount: paiseToNumber(toPaise(line.debitAmount ?? 0)),
            creditAmount: paiseToNumber(toPaise(line.creditAmount ?? 0)),
            partyType: line.partyType || null,
            partyId: line.partyId || null,
            partyName: line.partyName || null,
            taxComponent: line.taxComponent || 'NONE',
            entryDate: new Date(input.journalDate),
          })),
        },
      },
      include: {
        entries: { include: { account: true, costCenter: true, branch: true }, orderBy: { lineOrder: 'asc' } },
        fiscalYear: true,
        period: true,
        branch: true,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: status === 'POSTED' ? 'POST' : status === 'PENDING_APPROVAL' ? 'SUBMIT' : 'CREATE',
      transactionType: 'JOURNAL',
      transactionNumber: journal.journalNumber,
      entityId: journal.id,
      user: input.user,
      workspaceId: journal.workspaceId,
      ipAddress: input.ipAddress,
      updatedValues: {
        status,
        voucherType: vType,
        totalDebit: journal.totalDebit,
        totalCredit: journal.totalCredit,
        sourceModule,
        sourceDocumentId: input.sourceDocumentId ?? null,
      },
      tx,
    });

    return journal;
  }

  async approveJournal(tx: any, journalId: string, user: any, postAfterApproval = true) {
    const journal = await tx.finJournal.findUnique({
      where: { id: journalId },
      include: { entries: true },
    });
    if (!journal) throw new NotFoundException('Journal entry not found');
    if (journal.status !== 'DRAFT' && journal.status !== 'PENDING_APPROVAL') {
      throw new BadRequestException(
        `Journal '${journal.journalNumber}' cannot be approved in status '${journal.status}'.`,
      );
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const settings = await tx.finSettings.findFirst({
      where: { workspaceId: journal.workspaceId ?? null },
    });

    if (
      settings?.enforceMakerChecker &&
      journal.createdBy &&
      actorId &&
      journal.createdBy === actorId &&
      journal.sourceModule === 'MANUAL'
    ) {
      throw new ForbiddenException(
        'Maker-Checker control: The creator of a manual journal cannot approve it.',
      );
    }

    await this.resolveOpenPeriod(tx, journal.journalDate);
    assertBalancedLines(journal.entries);
    await this.validatePostingAccounts(tx, journal.entries);

    const nextStatus = postAfterApproval ? 'POSTED' : 'APPROVED';
    const updated = await tx.finJournal.update({
      where: { id: journal.id },
      data: {
        status: nextStatus,
        approvedBy: actorId,
        approvedAt: new Date(),
        postedBy: postAfterApproval ? actorId : null,
        postedAt: postAfterApproval ? new Date() : null,
        updatedBy: actorId,
      },
      include: {
        entries: { include: { account: true, costCenter: true, branch: true }, orderBy: { lineOrder: 'asc' } },
        fiscalYear: true,
        period: true,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: postAfterApproval ? 'APPROVE_AND_POST' : 'APPROVE',
      transactionType: 'JOURNAL',
      transactionNumber: updated.journalNumber,
      entityId: updated.id,
      user,
      workspaceId: updated.workspaceId,
      previousValues: { status: journal.status },
      updatedValues: { status: nextStatus },
      approvalInfo: { approvedBy: actorId, approvedAt: updated.approvedAt },
      tx,
    });

    return updated;
  }

  async postJournal(tx: any, journalId: string, user: any) {
    const journal = await tx.finJournal.findUnique({
      where: { id: journalId },
      include: { entries: true },
    });
    if (!journal) throw new NotFoundException('Journal entry not found');
    if (journal.status === 'POSTED' || journal.status === 'REVERSED') {
      throw new BadRequestException(`Journal '${journal.journalNumber}' is already ${journal.status}.`);
    }
    if (journal.status === 'CANCELLED' || journal.status === 'REJECTED') {
      throw new BadRequestException(`Cannot post ${journal.status} journal '${journal.journalNumber}'.`);
    }

    const settings = await tx.finSettings.findFirst({
      where: { workspaceId: journal.workspaceId ?? null },
    });
    if (settings?.requireJournalApproval && journal.status === 'DRAFT' && journal.sourceModule === 'MANUAL') {
      throw new BadRequestException(
        'Workflow policy requires approval before posting manual draft journals.',
      );
    }

    await this.resolveOpenPeriod(tx, journal.journalDate);
    assertBalancedLines(journal.entries);
    await this.validatePostingAccounts(tx, journal.entries);

    const actorId = user?.id ?? user?.userId ?? null;
    const updated = await tx.finJournal.update({
      where: { id: journal.id },
      data: {
        status: 'POSTED',
        postedBy: actorId,
        postedAt: new Date(),
        updatedBy: actorId,
      },
      include: {
        entries: { include: { account: true, costCenter: true, branch: true }, orderBy: { lineOrder: 'asc' } },
        fiscalYear: true,
        period: true,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'POST',
      transactionType: 'JOURNAL',
      transactionNumber: updated.journalNumber,
      entityId: updated.id,
      user,
      workspaceId: updated.workspaceId,
      previousValues: { status: journal.status },
      updatedValues: { status: 'POSTED', totalDebit: updated.totalDebit },
      tx,
    });

    return updated;
  }

  async reversePostedJournal(
    tx: any,
    journalId: string,
    reason: string,
    user: any,
    reversalDate?: Date,
  ) {
    const original = await tx.finJournal.findUnique({
      where: { id: journalId },
      include: { entries: { orderBy: { lineOrder: 'asc' } } },
    });
    if (!original) throw new NotFoundException('Journal entry not found');
    if (original.status !== 'POSTED') {
      throw new BadRequestException(
        `Only POSTED journals can be reversed (current status: ${original.status}).`,
      );
    }
    if (original.reversedByJournalId) {
      throw new ConflictException('Journal has already been reversed.');
    }

    const revDate = reversalDate ? new Date(reversalDate) : new Date();
    const reversedLines: JournalLineInput[] = original.entries.map((e: any) => ({
      accountId: e.accountId,
      branchId: e.branchId,
      costCenterId: e.costCenterId,
      description: `Reversal of ${original.journalNumber}: ${e.description || reason}`,
      debitAmount: Number(e.creditAmount),
      creditAmount: Number(e.debitAmount),
      partyType: e.partyType,
      partyId: e.partyId,
      partyName: e.partyName,
      taxComponent: e.taxComponent,
    }));

    const counterJournal = await this.createJournal(tx, {
      journalDate: revDate,
      voucherType: original.voucherType,
      narration: `REVERSAL [${original.journalNumber}]: ${reason || original.narration}`,
      referenceNumber: original.journalNumber,
      sourceModule: 'REVERSAL',
      sourceDocumentId: `REV-${original.id}`,
      branchId: original.branchId,
      lines: reversedLines,
      postImmediately: true,
      reversalOfId: original.id,
      user,
      workspaceId: original.workspaceId,
    });

    await tx.finJournal.update({
      where: { id: original.id },
      data: {
        status: 'REVERSED',
        reversedByJournalId: counterJournal.id,
        updatedBy: user?.id ?? user?.userId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'REVERSE',
      transactionType: 'JOURNAL',
      transactionNumber: original.journalNumber,
      entityId: original.id,
      user,
      workspaceId: original.workspaceId,
      previousValues: { status: 'POSTED' },
      updatedValues: { status: 'REVERSED', reversedByJournalId: counterJournal.id, reason },
      reversalReference: counterJournal.journalNumber,
      tx,
    });

    return { originalId: original.id, reversalJournal: counterJournal };
  }
}
