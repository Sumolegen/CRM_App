import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FinAuditHelper,
  FinBootstrapService,
  paiseToNumber,
  subPaise,
  toPaise,
} from '../common';
import { CreateBudgetDto, ReviseBudgetDto } from './dto/budgets.dto';

@Injectable()
export class FinBudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
  ) {}

  private async nextBudgetCode(tx: any, scope: string) {
    const yr = new Date().getUTCFullYear();
    const count = await tx.finBudget.count();
    const tag = (scope || 'ANN').slice(0, 3).toUpperCase();
    for (let i = 1; i <= 15; i++) {
      const cand = `BDG-${yr}-${tag}-${String(count + i).padStart(3, '0')}`;
      const exists = await tx.finBudget.findUnique({ where: { budgetCode: cand }, select: { id: true } });
      if (!exists) return cand;
    }
    return `BDG-${yr}-${tag}-${Date.now().toString().slice(-5)}`;
  }

  async listBudgets(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.budgetScope && query.budgetScope !== 'ALL') where.budgetScope = query.budgetScope;
    if (query?.fiscalYearId) where.fiscalYearId = query.fiscalYearId;
    if (query?.branchId) where.branchId = query.branchId;
    if (query?.departmentId) where.departmentId = query.departmentId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const data = await this.prisma.finBudget.findMany({
      where,
      include: {
        fiscalYear: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
        entries: {
          include: { account: { select: { id: true, code: true, name: true, classification: true } } },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 200,
    });
    return { data };
  }

  async createBudget(dto: CreateBudgetDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    if (!dto.entries?.length) {
      throw new BadRequestException('Budget requires at least one COA allocation line.');
    }

    const fy = await this.prisma.finFiscalYear.findUnique({ where: { id: dto.fiscalYearId } });
    if (!fy) throw new NotFoundException('Fiscal Year not found');

    const totalPaise = dto.entries.reduce(
      (s, e) => s + toPaise(e.revisedAmt ?? e.allocatedAmt),
      0,
    );
    if (totalPaise <= 0) {
      throw new BadRequestException('Total budget amount must be positive.');
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const submitForApproval = dto.submitForApproval ?? true;
    const status = submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT';

    return this.prisma.$transaction(async (tx) => {
      const budgetCode =
        dto.budgetCode?.trim() || (await this.nextBudgetCode(tx, dto.budgetScope || 'ANNUAL'));
      const dup = await tx.finBudget.findUnique({ where: { budgetCode } });
      if (dup) throw new ConflictException(`Budget code '${budgetCode}' already exists.`);

      const created = await tx.finBudget.create({
        data: {
          budgetCode,
          name: dto.name.trim(),
          budgetScope: dto.budgetScope || 'ANNUAL',
          budgetType: dto.budgetType || 'EXPENSE',
          fiscalYearId: fy.id,
          branchId: dto.branchId || null,
          departmentId: dto.departmentId || null,
          costCenterId: dto.costCenterId || null,
          totalAmount: paiseToNumber(totalPaise),
          revisionNumber: 1,
          status,
          notes: dto.notes || null,
          createdBy: actorId,
          workspaceId: ws,
          entries: {
            create: dto.entries.map((e) => ({
              accountId: e.accountId,
              periodNumber: e.periodNumber ?? null,
              allocatedAmt: paiseToNumber(toPaise(e.allocatedAmt)),
              revisedAmt: e.revisedAmt !== undefined ? paiseToNumber(toPaise(e.revisedAmt)) : null,
              notes: e.notes || null,
            })),
          },
        },
        include: {
          fiscalYear: true,
          branch: true,
          department: true,
          costCenter: true,
          entries: { include: { account: true } },
        },
      });

      if (submitForApproval) {
        await tx.finApprovalRequest.create({
          data: {
            entityType: 'BUDGET',
            entityId: created.id,
            documentNumber: created.budgetCode,
            amount: created.totalAmount,
            requestedBy: actorId || 'SYSTEM',
            status: 'PENDING',
            workspaceId: ws,
          },
        });
      }

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_BUDGET',
        transactionType: 'BUDGET',
        transactionNumber: created.budgetCode,
        entityId: created.id,
        user,
        updatedValues: { totalAmount: created.totalAmount, scope: created.budgetScope },
        tx,
      });

      return created;
    });
  }

  async reviseBudget(id: string, dto: ReviseBudgetDto, user?: any) {
    if (!dto.entries?.length) {
      throw new BadRequestException('Revised budget requires at least one allocation line.');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.finBudget.findUnique({ where: { id }, include: { entries: true } });
      if (!existing) throw new NotFoundException('Budget not found');
      if (existing.status === 'ARCHIVED') {
        throw new BadRequestException('Cannot revise an archived budget.');
      }

      const totalPaise = dto.entries.reduce(
        (s, e) => s + toPaise(e.revisedAmt ?? e.allocatedAmt),
        0,
      );

      await tx.finBudgetEntry.deleteMany({ where: { budgetId: id } });
      const updated = await tx.finBudget.update({
        where: { id },
        data: {
          totalAmount: paiseToNumber(totalPaise),
          revisionNumber: { increment: 1 },
          notes: dto.notes ?? existing.notes,
          entries: {
            create: dto.entries.map((e) => ({
              accountId: e.accountId,
              periodNumber: e.periodNumber ?? null,
              allocatedAmt: paiseToNumber(toPaise(e.allocatedAmt)),
              revisedAmt: e.revisedAmt !== undefined ? paiseToNumber(toPaise(e.revisedAmt)) : null,
              notes: e.notes || null,
            })),
          },
        },
        include: { entries: { include: { account: true } }, fiscalYear: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'REVISE_BUDGET',
        transactionType: 'BUDGET',
        transactionNumber: updated.budgetCode,
        entityId: updated.id,
        user,
        previousValues: { totalAmount: existing.totalAmount, revisionNumber: existing.revisionNumber },
        updatedValues: { totalAmount: updated.totalAmount, revisionNumber: updated.revisionNumber },
        tx,
      });

      return updated;
    });
  }

  async approveBudget(id: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.finBudget.findUnique({ where: { id } });
      if (!b) throw new NotFoundException('Budget not found');
      if (b.status !== 'PENDING_APPROVAL' && b.status !== 'DRAFT') {
        throw new BadRequestException(`Budget '${b.budgetCode}' is already ${b.status}.`);
      }

      const actorId = user?.id ?? user?.userId ?? null;
      const rule = await tx.finApprovalWorkflowRule.findUnique({ where: { entityType: 'BUDGET' } });
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: b.workspaceId ?? null } });
      const enforce = rule ? rule.enforceMakerCheck && rule.isActive : Boolean(settings?.enforceMakerChecker);
      if (enforce && b.createdBy && actorId && b.createdBy === actorId) {
        throw new ForbiddenException('Maker-Checker control: Creator cannot approve their own budget.');
      }

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'BUDGET', entityId: id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedBy: actorId, reviewedAt: new Date() },
      });

      const updated = await tx.finBudget.update({
        where: { id },
        data: { status: 'ACTIVE', approvedBy: actorId, approvedAt: new Date() },
        include: { fiscalYear: true, branch: true, department: true, costCenter: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'APPROVE_BUDGET',
        transactionType: 'BUDGET',
        transactionNumber: updated.budgetCode,
        entityId: updated.id,
        user,
        updatedValues: { status: 'ACTIVE' },
        tx,
      });

      return updated;
    });
  }

  async rejectBudget(id: string, reason: string, user?: any) {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason is required.');
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.finBudget.findUnique({ where: { id } });
      if (!b) throw new NotFoundException('Budget not found');
      const actorId = user?.id ?? user?.userId ?? null;
      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'BUDGET', entityId: id, status: 'PENDING' },
        data: { status: 'REJECTED', reviewedBy: actorId, reviewedAt: new Date(), remarks: reason.trim() },
      });
      return tx.finBudget.update({ where: { id }, data: { status: 'REJECTED' } });
    });
  }

  // ---- BUDGET vs ACTUAL VARIANCE ENGINE ----

  async getBudgetVariance(budgetId: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const budget = await this.prisma.finBudget.findUnique({
      where: { id: budgetId },
      include: {
        fiscalYear: true,
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
        entries: {
          include: { account: { select: { id: true, code: true, name: true, classification: true } } },
        },
      },
    });
    if (!budget) throw new NotFoundException('Budget not found');

    const accountIds = Array.from(new Set(budget.entries.map((e: any) => e.accountId)));
    const postedLines = await this.prisma.finJournalEntry.findMany({
      where: {
        accountId: { in: accountIds },
        ...(budget.branchId ? { branchId: budget.branchId } : {}),
        ...(budget.costCenterId ? { costCenterId: budget.costCenterId } : {}),
        journal: {
          status: 'POSTED',
          fiscalYearId: budget.fiscalYearId,
        },
      },
      include: {
        journal: { select: { period: { select: { periodNumber: true } } } },
      },
    });

    // Aggregate actuals in paise per (accountId | accountId:periodNumber)
    const actualByAcc = new Map<string, number>();
    const actualByAccPeriod = new Map<string, number>();

    for (const line of postedLines) {
      const dr = toPaise(line.debitAmount);
      const cr = toPaise(line.creditAmount);
      const entry = budget.entries.find((e: any) => e.accountId === line.accountId);
      const isIncome = entry?.account?.classification === 'INCOME';
      const signed = isIncome ? subPaise(cr, dr) : subPaise(dr, cr);

      actualByAcc.set(line.accountId, (actualByAcc.get(line.accountId) || 0) + signed);
      const pNum = line.journal?.period?.periodNumber;
      if (pNum) {
        const k = `${line.accountId}:${pNum}`;
        actualByAccPeriod.set(k, (actualByAccPeriod.get(k) || 0) + signed);
      }
    }

    let totalBudgetP = 0;
    let totalActualP = 0;

    const lines = budget.entries.map((e: any) => {
      const budgetP = toPaise(e.revisedAmt ?? e.allocatedAmt);
      const actualP = e.periodNumber
        ? actualByAccPeriod.get(`${e.accountId}:${e.periodNumber}`) || 0
        : actualByAcc.get(e.accountId) || 0;

      const isIncome = e.account?.classification === 'INCOME';
      const varianceP = isIncome ? subPaise(actualP, budgetP) : subPaise(budgetP, actualP);
      const utilizationPct = budgetP > 0 ? Number(((actualP / budgetP) * 100).toFixed(2)) : 0;

      totalBudgetP += budgetP;
      totalActualP += actualP;

      return {
        entryId: e.id,
        accountId: e.accountId,
        accountCode: e.account?.code,
        accountName: e.account?.name,
        classification: e.account?.classification,
        periodNumber: e.periodNumber,
        allocatedAmount: paiseToNumber(toPaise(e.allocatedAmt)),
        effectiveBudgetAmount: paiseToNumber(budgetP),
        actualAmount: paiseToNumber(actualP),
        varianceAmount: paiseToNumber(varianceP),
        utilizationPct,
        status: actualP > budgetP && !isIncome ? 'OVER_BUDGET' : 'WITHIN_BUDGET',
      };
    });

    const overallUtilizationPct =
      totalBudgetP > 0 ? Number(((totalActualP / totalBudgetP) * 100).toFixed(2)) : 0;

    return {
      budget: {
        id: budget.id,
        budgetCode: budget.budgetCode,
        name: budget.name,
        budgetScope: budget.budgetScope,
        budgetType: budget.budgetType,
        fiscalYear: budget.fiscalYear,
        branch: budget.branch,
        department: budget.department,
        costCenter: budget.costCenter,
        status: budget.status,
      },
      summary: {
        totalBudgeted: paiseToNumber(totalBudgetP),
        totalActual: paiseToNumber(totalActualP),
        totalVariance: paiseToNumber(subPaise(totalBudgetP, totalActualP)),
        utilizationPct: overallUtilizationPct,
      },
      lines,
    };
  }
}
