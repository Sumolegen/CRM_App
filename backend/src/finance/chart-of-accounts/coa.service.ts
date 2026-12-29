import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FinAuditHelper,
  FinBootstrapService,
  paiseToFixedString,
  paiseToNumber,
  toPaise,
} from '../common';
import {
  CreateAccountGroupDto,
  CreateChartOfAccountDto,
  SaveOpeningBalancesDto,
  UpdateChartOfAccountDto,
  UpsertCostCenterDto,
} from './dto/coa.dto';

@Injectable()
export class FinCoaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
  ) {}

  async listGroups(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const data = await this.prisma.finAccountGroup.findMany({
      where: { isDeleted: false },
      include: { parent: { select: { id: true, code: true, name: true } } },
      orderBy: [{ classification: 'asc' }, { code: 'asc' }],
    });
    return { data };
  }

  async createGroup(dto: CreateAccountGroupDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.finAccountGroup.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Account group '${code}' already exists.`);
    }

    const created = await this.prisma.finAccountGroup.create({
      data: {
        code,
        name: dto.name.trim(),
        classification: dto.classification,
        normalBalance: dto.normalBalance,
        parentId: dto.parentId || null,
        scheduleRef: dto.scheduleRef || null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE',
      transactionType: 'ACCOUNT_GROUP',
      transactionNumber: created.code,
      entityId: created.id,
      user,
      updatedValues: { code, name: created.name, classification: created.classification },
    });

    return created;
  }

  async listAccounts(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const where: any = { isDeleted: false };
    if (query?.classification && query.classification !== 'ALL') {
      where.classification = query.classification;
    }
    if (query?.branchId) {
      where.branchId = query.branchId;
    }
    if (query?.costCenterId) {
      where.costCenterId = query.costCenterId;
    }
    if (query?.isActive === 'true') where.isActive = true;
    if (query?.isActive === 'false') where.isActive = false;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { code: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [accounts, postedEntries, activeFy] = await Promise.all([
      this.prisma.finChartOfAccount.findMany({
        where,
        include: {
          group: { select: { id: true, code: true, name: true, scheduleRef: true } },
          parent: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, code: true, name: true } },
          costCenter: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ code: 'asc' }],
      }),
      this.prisma.finJournalEntry.findMany({
        where: {
          journal: { status: 'POSTED' },
          ...(query?.branchId ? { branchId: query.branchId } : {}),
        },
        select: { accountId: true, debitAmount: true, creditAmount: true },
      }),
      this.prisma.finFiscalYear.findFirst({
        where: { isCurrent: true },
        select: { id: true, code: true },
      }),
    ]);

    const openingRows = activeFy
      ? await this.prisma.finOpeningBalance.findMany({
          where: { fiscalYearId: activeFy.id },
          select: { accountId: true, debitAmount: true, creditAmount: true },
        })
      : [];

    const obPaise = new Map<string, { dr: number; cr: number }>();
    for (const r of openingRows) {
      const cur = obPaise.get(r.accountId) || { dr: 0, cr: 0 };
      cur.dr += toPaise(r.debitAmount);
      cur.cr += toPaise(r.creditAmount);
      obPaise.set(r.accountId, cur);
    }

    const txnPaise = new Map<string, { dr: number; cr: number }>();
    for (const e of postedEntries) {
      const cur = txnPaise.get(e.accountId) || { dr: 0, cr: 0 };
      cur.dr += toPaise(e.debitAmount);
      cur.cr += toPaise(e.creditAmount);
      txnPaise.set(e.accountId, cur);
    }

    const enriched = accounts.map((acc: any) => {
      const ob = obPaise.get(acc.id) || {
        dr: acc.openingBalanceType === 'DEBIT' ? toPaise(acc.openingBalance) : 0,
        cr: acc.openingBalanceType === 'CREDIT' ? toPaise(acc.openingBalance) : 0,
      };
      const tx = txnPaise.get(acc.id) || { dr: 0, cr: 0 };
      const netPaise = ob.dr - ob.cr + (tx.dr - tx.cr);
      const balanceSide = netPaise >= 0 ? 'DEBIT' : 'CREDIT';
      const signedNaturalPaise = acc.normalBalance === 'DEBIT' ? netPaise : -netPaise;

      return {
        ...acc,
        openingDebit: paiseToNumber(ob.dr),
        openingCredit: paiseToNumber(ob.cr),
        periodDebit: paiseToNumber(tx.dr),
        periodCredit: paiseToNumber(tx.cr),
        closingBalanceAbs: paiseToNumber(Math.abs(netPaise)),
        closingBalanceSigned: paiseToNumber(signedNaturalPaise),
        closingBalanceSide: balanceSide,
      };
    });

    return { data: enriched };
  }

  async createAccount(dto: CreateChartOfAccountDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.finChartOfAccount.findUnique({ where: { code } });
    if (existing && !existing.isDeleted) {
      throw new ConflictException(`Account code '${code}' already exists.`);
    }

    const group = await this.prisma.finAccountGroup.findUnique({ where: { id: dto.groupId } });
    if (!group) throw new NotFoundException('Account group not found');
    if (group.classification !== dto.classification) {
      throw new BadRequestException(
        `Account classification '${dto.classification}' must match selected group's classification '${group.classification}'.`,
      );
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const created = await this.prisma.finChartOfAccount.create({
      data: {
        code,
        name: dto.name.trim(),
        groupId: dto.groupId,
        parentId: dto.parentId || null,
        classification: dto.classification,
        accountSubType: dto.accountSubType || 'GENERAL',
        normalBalance: dto.normalBalance,
        openingBalance: paiseToNumber(toPaise(dto.openingBalance ?? 0)),
        openingBalanceType: dto.openingBalanceType || dto.normalBalance,
        branchId: dto.branchId || null,
        costCenterId: dto.costCenterId || null,
        description: dto.description || null,
        isPostable: dto.isPostable ?? true,
        isActive: dto.isActive ?? true,
        createdBy: actorId,
        updatedBy: actorId,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: {
        group: true,
        parent: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE',
      transactionType: 'CHART_OF_ACCOUNT',
      transactionNumber: created.code,
      entityId: created.id,
      user,
      updatedValues: { code: created.code, name: created.name, classification: created.classification },
    });

    return created;
  }

  async updateAccount(id: string, dto: UpdateChartOfAccountDto, user?: any) {
    const existing = await this.prisma.finChartOfAccount.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) {
      throw new NotFoundException('Account not found');
    }

    if (dto.isPostable === false) {
      const entryCount = await this.prisma.finJournalEntry.count({ where: { accountId: id } });
      if (entryCount > 0) {
        throw new BadRequestException(
          'Cannot mark account as non-postable summary header after journal entries exist.',
        );
      }
    }

    if (dto.isActive === false && existing.isSystem) {
      throw new BadRequestException(
        `System control account '${existing.code} - ${existing.name}' cannot be deactivated.`,
      );
    }

    const updated = await this.prisma.finChartOfAccount.update({
      where: { id },
      data: {
        ...dto,
        openingBalance:
          dto.openingBalance !== undefined
            ? paiseToNumber(toPaise(dto.openingBalance))
            : undefined,
        updatedBy: user?.id ?? user?.userId ?? null,
      },
      include: {
        group: true,
        parent: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'UPDATE',
      transactionType: 'CHART_OF_ACCOUNT',
      transactionNumber: updated.code,
      entityId: updated.id,
      user,
      previousValues: { name: existing.name, isActive: existing.isActive },
      updatedValues: { name: updated.name, isActive: updated.isActive },
    });

    return updated;
  }

  async deleteAccount(id: string, user?: any) {
    const existing = await this.prisma.finChartOfAccount.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) throw new NotFoundException('Account not found');
    if (existing.isSystem) {
      throw new BadRequestException(
        `System control account '${existing.code}' cannot be deleted.`,
      );
    }
    const entries = await this.prisma.finJournalEntry.count({ where: { accountId: id } });
    if (entries > 0) {
      throw new BadRequestException(
        `Account '${existing.code}' has ${entries} posted/draft journal line(s) and cannot be deleted.`,
      );
    }

    await this.prisma.finChartOfAccount.update({
      where: { id },
      data: { isDeleted: true, isActive: false, deletedAt: new Date() },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'SOFT_DELETE',
      transactionType: 'CHART_OF_ACCOUNT',
      transactionNumber: existing.code,
      entityId: existing.id,
      user,
    });

    return { deleted: true, id };
  }

  // ---- REUSED CRM/HRM COST CENTRES (Zero Duplicate Table) ----

  async listCostCenters(user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? undefined;
    const data = await this.prisma.hrmCostCenter.findMany({
      where: { isDeleted: false, ...(workspaceId ? { workspaceId } : {}) },
      include: {
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, code: true, name: true } },
      },
      orderBy: { code: 'asc' },
    });
    return { data };
  }

  async createCostCenter(dto: UpsertCostCenterDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.hrmCostCenter.findFirst({
      where: { code, isDeleted: false },
    });
    if (existing) {
      throw new ConflictException(`Cost centre code '${code}' already exists.`);
    }

    const created = await this.prisma.hrmCostCenter.create({
      data: {
        code,
        name: dto.name.trim(),
        branchId: dto.branchId || null,
        departmentId: dto.departmentId || null,
        budgetAmount: Number(dto.budgetAmount || 0),
        status: dto.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: {
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, code: true, name: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE',
      transactionType: 'COST_CENTRE',
      transactionNumber: created.code,
      entityId: created.id,
      user,
      updatedValues: { code, name: created.name, budgetAmount: created.budgetAmount },
    });

    return created;
  }

  async updateCostCenter(id: string, dto: Partial<UpsertCostCenterDto>, user?: any) {
    const existing = await this.prisma.hrmCostCenter.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) throw new NotFoundException('Cost centre not found');

    const updated = await this.prisma.hrmCostCenter.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        branchId: dto.branchId !== undefined ? dto.branchId || null : undefined,
        departmentId: dto.departmentId !== undefined ? dto.departmentId || null : undefined,
        budgetAmount: dto.budgetAmount !== undefined ? Number(dto.budgetAmount) : undefined,
        status: dto.status,
      },
      include: {
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, code: true, name: true } },
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'UPDATE',
      transactionType: 'COST_CENTRE',
      transactionNumber: updated.code,
      entityId: updated.id,
      user,
      previousValues: { name: existing.name, budgetAmount: existing.budgetAmount },
      updatedValues: { name: updated.name, budgetAmount: updated.budgetAmount },
    });

    return updated;
  }

  // ---- OPENING BALANCES ----

  async getOpeningBalances(fiscalYearId?: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    let fyId = fiscalYearId;
    if (!fyId) {
      const currentFy = await this.prisma.finFiscalYear.findFirst({
        where: { isCurrent: true },
        orderBy: { startDate: 'desc' },
      });
      fyId = currentFy?.id;
    }
    if (!fyId) return { fiscalYearId: null, data: [], totals: { totalDebit: 0, totalCredit: 0, isBalanced: true } };

    const rows = await this.prisma.finOpeningBalance.findMany({
      where: { fiscalYearId: fyId },
      include: {
        account: { select: { id: true, code: true, name: true, classification: true, normalBalance: true } },
        branch: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
      orderBy: { account: { code: 'asc' } },
    });

    let totalDr = 0;
    let totalCr = 0;
    for (const r of rows) {
      totalDr += toPaise(r.debitAmount);
      totalCr += toPaise(r.creditAmount);
    }

    return {
      fiscalYearId: fyId,
      data: rows,
      totals: {
        totalDebit: paiseToNumber(totalDr),
        totalCredit: paiseToNumber(totalCr),
        difference: paiseToNumber(totalDr - totalCr),
        isBalanced: totalDr === totalCr,
      },
    };
  }

  async saveOpeningBalances(dto: SaveOpeningBalancesDto, user?: any) {
    const fy = await this.prisma.finFiscalYear.findUnique({ where: { id: dto.fiscalYearId } });
    if (!fy) throw new NotFoundException('Fiscal Year not found');
    if (fy.status === 'CLOSED') {
      throw new BadRequestException(`Fiscal Year '${fy.code}' is CLOSED.`);
    }

    let totalDrPaise = 0;
    let totalCrPaise = 0;

    for (let i = 0; i < dto.lines.length; i++) {
      const dr = toPaise(dto.lines[i].debitAmount);
      const cr = toPaise(dto.lines[i].creditAmount);
      if (dr > 0 && cr > 0) {
        throw new BadRequestException(`Opening line ${i + 1}: cannot hold both Debit and Credit.`);
      }
      totalDrPaise += dr;
      totalCrPaise += cr;
    }

    if (totalDrPaise !== totalCrPaise) {
      throw new BadRequestException(
        `Opening Trial Balance does not tally: Total Debit (${paiseToFixedString(totalDrPaise)}) vs Total Credit (${paiseToFixedString(totalCrPaise)}). Adjust Capital / Opening Equity offset so books balance.`,
      );
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const workspaceId = user?.activeWorkspaceId ?? null;

    await this.prisma.$transaction(async (tx) => {
      await tx.finOpeningBalance.deleteMany({ where: { fiscalYearId: fy.id } });

      for (const l of dto.lines) {
        const dr = toPaise(l.debitAmount);
        const cr = toPaise(l.creditAmount);
        if (dr === 0 && cr === 0) continue;

        await tx.finOpeningBalance.create({
          data: {
            fiscalYearId: fy.id,
            accountId: l.accountId,
            branchId: l.branchId || null,
            costCenterId: l.costCenterId || null,
            debitAmount: paiseToNumber(dr),
            creditAmount: paiseToNumber(cr),
            asOfDate: fy.startDate,
            notes: l.notes || `Opening Balance ${fy.code}`,
            createdBy: actorId,
            updatedBy: actorId,
            workspaceId,
          },
        });
      }

      await this.auditHelper.logFinancialEvent({
        action: 'UPDATE',
        transactionType: 'OPENING_BALANCES',
        transactionNumber: fy.code,
        entityId: fy.id,
        user,
        workspaceId,
        updatedValues: {
          lineCount: dto.lines.length,
          totalDebit: paiseToNumber(totalDrPaise),
          totalCredit: paiseToNumber(totalCrPaise),
        },
        tx,
      });
    });

    return this.getOpeningBalances(fy.id, user);
  }
}
