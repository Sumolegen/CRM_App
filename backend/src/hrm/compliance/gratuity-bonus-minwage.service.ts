import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import {
  computeGratuity,
  computeStatutoryBonus,
  roundRupees,
} from '../common/indian-payroll-calculator';
import {
  ComputeBonusBatchDto,
  ComputeGratuityDto,
  PayGratuityDto,
  RunMinWageAuditDto,
} from './dto/compliance.dto';

@Injectable()
export class HrmBenefitsComplianceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  // ==================== GRATUITY MANAGEMENT (CODE ON SOCIAL SECURITY 2020) ====================

  async listGratuityRecords(query?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const rows = await this.prisma.hrmGratuityRecord.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            branch: { select: { name: true, state: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: [{ status: 'desc' }, { calculationDate: 'desc' }],
    });

    const formatted = rows.map((g) => ({
      ...g,
      employeeName: `${g.employee.firstName} ${g.employee.lastName}`.trim(),
      employeeNumber: g.employee.employeeNumber,
      departmentName: g.employee.department?.name || null,
      branchName: g.employee.branch?.name || null,
    }));

    return {
      data: formatted,
      summary: {
        totalRecords: formatted.length,
        eligibleCount: formatted.filter((g) => g.isEligible).length,
        totalLiability: roundRupees(
          formatted.filter((g) => g.status !== 'PAID').reduce((s, g) => s + g.gratuityAmount, 0),
        ),
        totalPaid: roundRupees(
          formatted.filter((g) => g.status === 'PAID').reduce((s, g) => s + g.gratuityAmount, 0),
        ),
      },
      meta: { total: formatted.length },
    };
  }

  async calculateGratuityForEmployee(dto: ComputeGratuityDto, user?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }] },
      include: {
        salaryStructures: { where: { isActive: true }, orderBy: { effectiveFrom: 'desc' }, take: 1 },
        nominees: { where: { nominationFor: { in: ['GRATUITY', 'ALL'] } } },
      },
    });
    if (!emp) throw new NotFoundException(`Employee ${dto.employeeId} not found`);

    const joiningDate = emp.joiningDate || emp.createdAt;
    const calcDate = dto.exitDate
      ? new Date(dto.exitDate)
      : dto.calculationDate
        ? new Date(dto.calculationDate)
        : new Date();

    const activeStruct = emp.salaryStructures?.[0];
    const lastDrawnWages = activeStruct
      ? roundRupees(Math.max(activeStruct.basicPay + activeStruct.daPay, activeStruct.statutoryWageBase))
      : roundRupees(((emp.salary || 0) / 12) * 0.5);

    const rule = await this.statutoryRules.resolveRule(
      { statutoryCategory: 'GRATUITY', asOfDate: calcDate.toISOString() },
      emp.workspaceId || undefined,
    );

    const calc = computeGratuity(
      {
        joiningDate,
        calculationDate: calcDate,
        lastDrawnWages,
        employmentCategory: emp.employmentCategory || 'PERMANENT',
        reason: dto.reason || 'ACCRUAL',
        isFiveDayWeek: Boolean(dto.isFiveDayWeek),
      },
      rule,
    );

    const nomineeName = emp.nominees?.[0]?.name || null;
    const targetStatus = dto.markPayable && calc.isEligible ? 'PAYABLE' : 'ACCRUED';

    // Update existing ACCRUED row if recalculating valuation; create new row for PAYABLE settlements
    const existingAccrued =
      targetStatus === 'ACCRUED'
        ? await this.prisma.hrmGratuityRecord.findFirst({
            where: { employeeId: emp.id, status: 'ACCRUED' },
          })
        : null;

    const recordData = {
      employeeId: emp.id,
      employmentCategory: emp.employmentCategory || 'PERMANENT',
      joiningDate,
      calculationDate: calcDate,
      exitDate: dto.exitDate ? new Date(dto.exitDate) : null,
      serviceYearsExact: calc.serviceYearsExact,
      completedYearsCount: calc.completedYearsForGratuity,
      isEligible: calc.isEligible,
      eligibilityRuleUsed: calc.eligibilityRuleUsed,
      lastDrawnWages,
      gratuityAmount: calc.cappedAmount,
      statutoryCapApplied: calc.statutoryCapApplied,
      nomineeName,
      status: targetStatus,
      appliedRuleId: rule?.id || null,
      workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
    };

    const saved = existingAccrued
      ? await this.prisma.hrmGratuityRecord.update({
          where: { id: existingAccrued.id },
          data: recordData,
        })
      : await this.prisma.hrmGratuityRecord.create({ data: recordData });

    await this.auditHelper.logAction({
      action: 'COMPUTE_GRATUITY',
      entityType: 'HrmGratuityRecord',
      entityId: saved.id,
      entityName: `${emp.employeeNumber} ₹${saved.gratuityAmount} (${saved.eligibilityRuleUsed})`,
      user,
    });

    return {
      ...saved,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
      employeeNumber: emp.employeeNumber,
    };
  }

  async valuateAllActiveGratuity(user?: any) {
    const employees = await this.prisma.hrmEmployee.findMany({
      where: {
        isDeleted: false,
        status: { in: ['ACTIVE', 'ON_LEAVE'] },
        gratuityEligible: true,
      },
      select: { id: true },
    });

    let updatedCount = 0;
    let totalAccruedLiability = 0;
    let eligibleEmployees = 0;

    for (const emp of employees) {
      const rec = await this.calculateGratuityForEmployee(
        { employeeId: emp.id, reason: 'ACCRUAL' },
        user,
      );
      updatedCount++;
      if (rec.isEligible) eligibleEmployees++;
      totalAccruedLiability += rec.gratuityAmount;
    }

    return {
      message: `Gratuity actuarial valuation completed across ${updatedCount} active employees`,
      evaluatedCount: updatedCount,
      eligibleEmployees,
      totalAccruedLiability: roundRupees(totalAccruedLiability),
    };
  }

  async markGratuityPaid(id: string, dto: PayGratuityDto, user?: any) {
    const existing = await this.prisma.hrmGratuityRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Gratuity record ${id} not found`);

    const updated = await this.prisma.hrmGratuityRecord.update({
      where: { id },
      data: {
        status: 'PAID',
        paymentRef: dto.paymentRef,
        paidDate: dto.paidDate ? new Date(dto.paidDate) : new Date(),
      },
    });
    await this.auditHelper.logAction({
      action: 'PAY_GRATUITY',
      entityType: 'HrmGratuityRecord',
      entityId: id,
      entityName: dto.paymentRef,
      user,
    });
    return updated;
  }

  // ==================== STATUTORY BONUS MANAGEMENT ====================

  async listBonusRecords(query?: any) {
    const where: any = {};
    if (query?.financialYear) where.financialYear = query.financialYear;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.employeeId) where.employeeId = query.employeeId;

    const rows = await this.prisma.hrmBonusRecord.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: [{ financialYear: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: rows.map((b) => ({
        ...b,
        employeeName: `${b.employee.firstName} ${b.employee.lastName}`.trim(),
        employeeNumber: b.employee.employeeNumber,
      })),
      meta: { total: rows.length },
    };
  }

  async computeBonusBatch(dto: ComputeBonusBatchDto, user?: any) {
    const fy = dto.financialYear;
    const bonusPct = Number(dto.bonusPercentage ?? 8.33);
    const fyStartYear = parseInt(String(fy).split('-')[0], 10) || new Date().getFullYear();
    const fyStart = new Date(Date.UTC(fyStartYear, 3, 1));
    const fyEnd = new Date(Date.UTC(fyStartYear + 1, 2, 31, 23, 59, 59));

    const bonusRule = await this.statutoryRules.resolveRule(
      { statutoryCategory: 'BONUS', asOfDate: fyEnd.toISOString() },
      user?.activeWorkspaceId,
    );

    const employees = await this.prisma.hrmEmployee.findMany({
      where: {
        isDeleted: false,
        status: { in: ['ACTIVE', 'ON_LEAVE'] },
        ...(dto.employeeId ? { id: dto.employeeId } : {}),
      },
      include: {
        branch: true,
        salaryStructures: { where: { isActive: true }, orderBy: { effectiveFrom: 'desc' }, take: 1 },
      },
    });

    const createdRecords: any[] = [];

    for (const emp of employees) {
      const state = emp.branch?.state || 'Tamil Nadu';
      const mwRule = await this.statutoryRules.resolveRule(
        { statutoryCategory: 'MINIMUM_WAGE', state, skillCategory: emp.skillCategory || 'SKILLED' },
        emp.workspaceId || undefined,
      );

      const struct = emp.salaryStructures?.[0];
      const monthlyWages = struct
        ? roundRupees(struct.basicPay + struct.daPay)
        : roundRupees(((emp.salary || 0) / 12) * 0.5);

      const joinDt = emp.joiningDate || fyStart;
      const effectiveStart = joinDt > fyStart ? joinDt : fyStart;
      const daysInFy =
        effectiveStart <= fyEnd
          ? Math.min(300, Math.max(0, Math.round((fyEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24) * (300 / 365))))
          : 0;

      const calc = computeStatutoryBonus(
        monthlyWages,
        daysInFy,
        mwRule ? Number(mwRule.minimumLimit ?? 0) : 0,
        bonusPct,
        bonusRule,
      );

      const rec = await this.prisma.hrmBonusRecord.create({
        data: {
          employeeId: emp.id,
          financialYear: fy,
          bonusType: dto.bonusType || 'STATUTORY_BONUS',
          daysWorked: daysInFy,
          applicableWages: monthlyWages,
          wageCeilingApplied: calc.bonusWageBase,
          bonusPercentage: calc.bonusPercentageApplied,
          calculatedAmount: calc.bonusAmount,
          allocableSurplus: dto.allocableSurplus ?? null,
          notes: dto.notes || calc.reason,
          status: 'COMPUTED',
          appliedRuleId: bonusRule?.id || null,
          workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
        },
      });
      createdRecords.push({
        ...rec,
        employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
        employeeNumber: emp.employeeNumber,
        isEligible: calc.isEligible,
      });
    }

    await this.auditHelper.logAction({
      action: 'COMPUTE_BONUS_BATCH',
      entityType: 'HrmBonusRecord',
      entityId: fy,
      entityName: `FY ${fy} (${createdRecords.length} employees @ ${bonusPct}%)`,
      user,
    });

    return {
      financialYear: fy,
      bonusPercentage: bonusPct,
      eligibleCount: createdRecords.filter((r) => r.calculatedAmount > 0).length,
      totalBonusPayable: roundRupees(createdRecords.reduce((s, r) => s + r.calculatedAmount, 0)),
      data: createdRecords,
    };
  }

  async approveOrPayBonus(id: string, status: 'APPROVED' | 'PAID', user?: any) {
    const existing = await this.prisma.hrmBonusRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Bonus record ${id} not found`);
    const updated = await this.prisma.hrmBonusRecord.update({
      where: { id },
      data: { status, ...(status === 'PAID' ? { paidDate: new Date() } : {}) },
    });
    await this.auditHelper.logAction({
      action: status,
      entityType: 'HrmBonusRecord',
      entityId: id,
      user,
    });
    return updated;
  }

  // ==================== MINIMUM WAGES COMPLIANCE AUDIT ====================

  async listMinimumWageChecks(query?: any) {
    const where: any = {};
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (query?.isCompliant === 'false') where.isCompliant = false;
    if (query?.alertStatus && query.alertStatus !== 'ALL') where.alertStatus = query.alertStatus;

    const checks = await this.prisma.hrmMinimumWageCheck.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
        branch: { select: { id: true, name: true, state: true } },
      },
      orderBy: [{ isCompliant: 'asc' }, { checkedAt: 'desc' }],
    });

    const formatted = checks.map((c) => ({
      ...c,
      employeeName: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
      employeeNumber: c.employee.employeeNumber,
      branchName: c.branch?.name || null,
    }));

    return {
      data: formatted,
      summary: {
        totalAudited: formatted.length,
        nonCompliantCount: formatted.filter((c) => !c.isCompliant).length,
        openAlertsCount: formatted.filter((c) => !c.isCompliant && c.alertStatus === 'OPEN').length,
      },
      meta: { total: formatted.length },
    };
  }

  async runMinimumWageAudit(dto: RunMinWageAuditDto, user?: any) {
    const now = new Date();
    const month = dto.month || now.getMonth() + 1;
    const year = dto.year || now.getFullYear();

    const employees = await this.prisma.hrmEmployee.findMany({
      where: {
        isDeleted: false,
        status: { in: ['ACTIVE', 'ON_LEAVE'] },
        ...(dto.branchId ? { branchId: dto.branchId } : {}),
      },
      include: {
        branch: true,
        salaryStructures: { where: { isActive: true }, orderBy: { effectiveFrom: 'desc' }, take: 1 },
      },
    });

    if (employees.length === 0) {
      throw new BadRequestException('No active employees found to audit minimum wages');
    }

    const auditRows: any[] = [];
    for (const emp of employees) {
      const state = emp.branch?.state || 'Tamil Nadu';
      const skillCategory = emp.skillCategory || 'SKILLED';
      const mwRule = await this.statutoryRules.resolveRule(
        {
          statutoryCategory: 'MINIMUM_WAGE',
          state,
          skillCategory,
          asOfDate: new Date(Date.UTC(year, month - 1, 28)).toISOString(),
        },
        emp.workspaceId || undefined,
      );

      if (!mwRule) continue;

      const cfg = (mwRule.formulaConfig as any) || {};
      const notifiedBasic = Number(cfg.basicMonthly ?? mwRule.minimumLimit ?? 0);
      const notifiedVda = Number(cfg.vdaMonthly ?? 0);
      const notifiedTotal = Number(mwRule.minimumLimit ?? notifiedBasic + notifiedVda);

      const struct = emp.salaryStructures?.[0];
      const applicableWage = struct
        ? roundRupees(struct.grossSalary)
        : roundRupees(((emp.salary || 0) / 12) * 0.9);
      const variance = roundRupees(applicableWage - notifiedTotal);
      const isCompliant = applicableWage >= notifiedTotal;

      const check = await this.prisma.hrmMinimumWageCheck.create({
        data: {
          employeeId: emp.id,
          branchId: emp.branchId || null,
          state,
          industry: mwRule.industry || 'Shops & Establishments / IT',
          skillCategory,
          month,
          year,
          employeeApplicableWage: applicableWage,
          notifiedBasic,
          notifiedVda,
          notifiedTotalMinWage: notifiedTotal,
          variance,
          isCompliant,
          alertStatus: isCompliant ? 'RESOLVED' : 'OPEN',
          appliedRuleId: mwRule.id,
          workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
        },
      });
      auditRows.push({
        ...check,
        employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
        employeeNumber: emp.employeeNumber,
      });
    }

    await this.auditHelper.logAction({
      action: 'RUN_MINIMUM_WAGE_AUDIT',
      entityType: 'HrmMinimumWageCheck',
      entityId: `${year}-${month}`,
      entityName: `Audited ${auditRows.length} employees (${auditRows.filter((r) => !r.isCompliant).length} non-compliant)`,
      user,
    });

    return {
      month,
      year,
      auditedCount: auditRows.length,
      nonCompliantCount: auditRows.filter((r) => !r.isCompliant).length,
      data: auditRows,
    };
  }

  async updateMinWageAlert(id: string, alertStatus: 'ACKNOWLEDGED' | 'RESOLVED', user?: any) {
    const existing = await this.prisma.hrmMinimumWageCheck.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Minimum wage check ${id} not found`);
    const updated = await this.prisma.hrmMinimumWageCheck.update({
      where: { id },
      data: { alertStatus },
    });
    await this.auditHelper.logAction({
      action: 'ALERT_UPDATE',
      entityType: 'HrmMinimumWageCheck',
      entityId: id,
      details: { alertStatus },
      user,
    });
    return updated;
  }
}
