import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  assertBalancedLines,
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  hasFinPermission,
  paiseToNumber,
  toPaise,
} from '../common';
import {
  CreateJournalDto,
  RejectJournalDto,
  ReverseJournalDto,
  UpdateDraftJournalDto,
} from './dto/journal.dto';

@Injectable()
export class FinJournalsService {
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

    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.voucherType && query.voucherType !== 'ALL') where.voucherType = query.voucherType;
    if (query?.sourceModule && query.sourceModule !== 'ALL') where.sourceModule = query.sourceModule;
    if (query?.fiscalYearId) where.fiscalYearId = query.fiscalYearId;
    if (query?.periodId) where.periodId = query.periodId;
    if (query?.branchId) where.branchId = query.branchId;

    if (query?.fromDate || query?.toDate) {
      where.journalDate = {};
      if (query?.fromDate) where.journalDate.gte = new Date(query.fromDate);
      if (query?.toDate) {
        const end = new Date(query.toDate);
        end.setHours(23, 59, 59, 999);
        where.journalDate.lte = end;
      }
    }

    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { journalNumber: { contains: s, mode: 'insensitive' } },
        { narration: { contains: s, mode: 'insensitive' } },
        { referenceNumber: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.finJournal.findMany({
        where,
        include: {
          fiscalYear: { select: { id: true, code: true, name: true } },
          period: { select: { id: true, name: true, periodCode: true, status: true } },
          branch: { select: { id: true, code: true, name: true } },
          entries: {
            include: {
              account: { select: { id: true, code: true, name: true, classification: true } },
              costCenter: { select: { id: true, code: true, name: true } },
            },
            orderBy: { lineOrder: 'asc' },
          },
        },
        orderBy: [{ journalDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.finJournal.count({ where }),
    ]);

    return {
      data: rows,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async findOne(id: string) {
    const journal = await this.prisma.finJournal.findUnique({
      where: { id },
      include: {
        fiscalYear: true,
        period: true,
        branch: true,
        entries: {
          include: {
            account: true,
            branch: { select: { id: true, code: true, name: true } },
            costCenter: { select: { id: true, code: true, name: true } },
          },
          orderBy: { lineOrder: 'asc' },
        },
      },
    });
    if (!journal) throw new NotFoundException('Journal entry not found');

    const auditHistory = await this.prisma.finAuditLog.findMany({
      where: { entityId: id, transactionType: 'JOURNAL' },
      orderBy: { createdAt: 'desc' },
    });

    return { ...journal, auditHistory };
  }

  async create(dto: CreateJournalDto, user?: any, ipAddress?: string) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const canDirectPost =
      dto.postImmediately && hasFinPermission(user, 'fin.journal:post');

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      if (canDirectPost && settings?.requireJournalApproval && settings?.enforceMakerChecker) {
        // Respect workflow gate: auto-route to PENDING_APPROVAL if direct posting without approval is disallowed
        return this.postingHelper.createJournal(tx, {
          journalDate: new Date(dto.journalDate),
          voucherType: dto.voucherType || 'JOURNAL',
          narration: dto.narration,
          referenceNumber: dto.referenceNumber,
          sourceModule: 'MANUAL',
          branchId: dto.branchId,
          supportingDocUrl: dto.supportingDocUrl,
          lines: dto.lines,
          postImmediately: false,
          submitForApproval: true,
          user,
          workspaceId,
          ipAddress,
        });
      }

      return this.postingHelper.createJournal(tx, {
        journalDate: new Date(dto.journalDate),
        voucherType: dto.voucherType || 'JOURNAL',
        narration: dto.narration,
        referenceNumber: dto.referenceNumber,
        sourceModule: 'MANUAL',
        branchId: dto.branchId,
        supportingDocUrl: dto.supportingDocUrl,
        lines: dto.lines,
        postImmediately: Boolean(canDirectPost),
        submitForApproval: Boolean(dto.submitForApproval),
        user,
        workspaceId,
        ipAddress,
      });
    });
  }

  async updateDraft(id: string, dto: UpdateDraftJournalDto, user?: any) {
    const existing = await this.prisma.finJournal.findUnique({
      where: { id },
      include: { entries: true },
    });
    if (!existing) throw new NotFoundException('Journal entry not found');

    if (existing.status === 'POSTED' || existing.status === 'REVERSED') {
      throw new BadRequestException(
        `Posted or reversed journal '${existing.journalNumber}' cannot be edited directly. Use a Reversal entry instead.`,
      );
    }
    if (existing.status !== 'DRAFT' && existing.status !== 'REJECTED') {
      throw new BadRequestException(
        `Only DRAFT or REJECTED journals can be modified (current status: ${existing.status}).`,
      );
    }

    const linesToUse = dto.lines || existing.entries;
    const { totalDebitPaise, totalCreditPaise } = assertBalancedLines(linesToUse);
    const jDate = dto.journalDate ? new Date(dto.journalDate) : existing.journalDate;

    return this.prisma.$transaction(async (tx) => {
      const period = await this.postingHelper.resolveOpenPeriod(tx, jDate);
      if (dto.lines) {
        await this.postingHelper.validatePostingAccounts(tx, dto.lines);
        await tx.finJournalEntry.deleteMany({ where: { journalId: id } });
      }

      const updated = await tx.finJournal.update({
        where: { id },
        data: {
          journalDate: jDate,
          fiscalYearId: period.fiscalYearId,
          periodId: period.id,
          narration: dto.narration?.trim(),
          referenceNumber: dto.referenceNumber !== undefined ? dto.referenceNumber || null : undefined,
          branchId: dto.branchId !== undefined ? dto.branchId || null : undefined,
          totalDebit: paiseToNumber(totalDebitPaise),
          totalCredit: paiseToNumber(totalCreditPaise),
          status: 'DRAFT',
          updatedBy: user?.id ?? user?.userId ?? null,
          ...(dto.lines
            ? {
                entries: {
                  create: dto.lines.map((line, idx) => ({
                    lineOrder: idx + 1,
                    accountId: line.accountId,
                    branchId: line.branchId || dto.branchId || existing.branchId || null,
                    costCenterId: line.costCenterId || null,
                    description: line.description || dto.narration || existing.narration,
                    debitAmount: paiseToNumber(toPaise(line.debitAmount ?? 0)),
                    creditAmount: paiseToNumber(toPaise(line.creditAmount ?? 0)),
                    partyType: line.partyType || null,
                    partyId: line.partyId || null,
                    partyName: line.partyName || null,
                    taxComponent: line.taxComponent || 'NONE',
                    entryDate: jDate,
                  })),
                },
              }
            : {}),
        },
        include: {
          entries: { include: { account: true, costCenter: true }, orderBy: { lineOrder: 'asc' } },
          fiscalYear: true,
          period: true,
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'UPDATE',
        transactionType: 'JOURNAL',
        transactionNumber: updated.journalNumber,
        entityId: updated.id,
        user,
        previousValues: { totalDebit: existing.totalDebit, status: existing.status },
        updatedValues: { totalDebit: updated.totalDebit, status: updated.status },
        tx,
      });

      return updated;
    });
  }

  async submit(id: string, user?: any) {
    const j = await this.prisma.finJournal.findUnique({ where: { id }, include: { entries: true } });
    if (!j) throw new NotFoundException('Journal entry not found');
    if (j.status !== 'DRAFT' && j.status !== 'REJECTED') {
      throw new BadRequestException(`Journal '${j.journalNumber}' cannot be submitted in status '${j.status}'.`);
    }
    assertBalancedLines(j.entries);

    const updated = await this.prisma.finJournal.update({
      where: { id },
      data: {
        status: 'PENDING_APPROVAL',
        submittedBy: user?.id ?? user?.userId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'SUBMIT',
      transactionType: 'JOURNAL',
      transactionNumber: updated.journalNumber,
      entityId: id,
      user,
      previousValues: { status: j.status },
      updatedValues: { status: 'PENDING_APPROVAL' },
    });

    return updated;
  }

  async approve(id: string, user?: any, postImmediately = true) {
    return this.prisma.$transaction((tx) =>
      this.postingHelper.approveJournal(tx, id, user, postImmediately),
    );
  }

  async reject(id: string, dto: RejectJournalDto, user?: any) {
    const j = await this.prisma.finJournal.findUnique({ where: { id } });
    if (!j) throw new NotFoundException('Journal entry not found');
    if (j.status !== 'PENDING_APPROVAL' && j.status !== 'DRAFT') {
      throw new BadRequestException(`Journal '${j.journalNumber}' cannot be rejected in status '${j.status}'.`);
    }

    const updated = await this.prisma.finJournal.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectedBy: user?.id ?? user?.userId ?? null,
        rejectionReason: dto.reason,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'REJECT',
      transactionType: 'JOURNAL',
      transactionNumber: j.journalNumber,
      entityId: id,
      user,
      previousValues: { status: j.status },
      updatedValues: { status: 'REJECTED', reason: dto.reason },
    });

    return updated;
  }

  async post(id: string, user?: any) {
    return this.prisma.$transaction((tx) => this.postingHelper.postJournal(tx, id, user));
  }

  async reverse(id: string, dto: ReverseJournalDto, user?: any) {
    return this.prisma.$transaction((tx) =>
      this.postingHelper.reversePostedJournal(
        tx,
        id,
        dto.reason,
        user,
        dto.reversalDate ? new Date(dto.reversalDate) : undefined,
      ),
    );
  }

  async deleteDraft(id: string, user?: any) {
    const existing = await this.prisma.finJournal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Journal entry not found');
    if (existing.status === 'POSTED' || existing.status === 'REVERSED') {
      throw new BadRequestException(
        `Deleting posted or reversed journal '${existing.journalNumber}' is strictly forbidden. Use a Reversal entry.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.finJournalEntry.deleteMany({ where: { journalId: id } });
      await tx.finJournal.delete({ where: { id } });
      await this.auditHelper.logFinancialEvent({
        action: 'DELETE_DRAFT',
        transactionType: 'JOURNAL',
        transactionNumber: existing.journalNumber,
        entityId: id,
        user,
        previousValues: { status: existing.status, totalDebit: existing.totalDebit },
        tx,
      });
    });

    return { deleted: true, id };
  }
}
