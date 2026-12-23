import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import {
  computeEpfBreakdown,
  computeEsiBreakdown,
  computeSocialSecurityWages,
  roundRupees,
} from '../common/indian-payroll-calculator';
import {
  CreateLoanAdvanceDto,
  CreateSalaryComponentDto,
  CreateSalaryStructureDto,
  PreviewCtcBreakupDto,
} from './dto/payroll.dto';

export const DEFAULT_INDIAN_SALARY_COMPONENTS = [
  { code: 'BASIC', name: 'Basic Salary', componentType: 'EARNING', calculationType: 'PERCENT_OF_CTC', defaultPercentage: 50, isTaxable: true, isPartOfPfWage: true, isPartOfEsiWage: true, isPartOfPtWage: true, isPartOfGratuityWage: true, isPartOfSocialSecurityWage: true, isStatutory: false, displayOrder: 1 },
  { code: 'DA', name: 'Dearness Allowance (DA)', componentType: 'EARNING', calculationType: 'FIXED', isTaxable: true, isPartOfPfWage: true, isPartOfEsiWage: true, isPartOfPtWage: true, isPartOfGratuityWage: true, isPartOfSocialSecurityWage: true, isStatutory: false, displayOrder: 2 },
  { code: 'HRA', name: 'House Rent Allowance (HRA)', componentType: 'EARNING', calculationType: 'PERCENT_OF_BASIC', defaultPercentage: 40, isTaxable: true, isPartOfPfWage: false, isPartOfEsiWage: true, isPartOfPtWage: true, isPartOfGratuityWage: false, isPartOfSocialSecurityWage: false, isStatutory: false, displayOrder: 3 },
  { code: 'CONVEYANCE', name: 'Conveyance Allowance', componentType: 'EARNING', calculationType: 'FIXED', isTaxable: true, isPartOfPfWage: false, isPartOfEsiWage: true, isPartOfPtWage: true, isStatutory: false, displayOrder: 4 },
  { code: 'MEDICAL', name: 'Medical Allowance', componentType: 'EARNING', calculationType: 'FIXED', isTaxable: true, isPartOfPfWage: false, isPartOfEsiWage: true, isPartOfPtWage: true, isStatutory: false, displayOrder: 5 },
  { code: 'SPECIAL_ALLOWANCE', name: 'Special Allowance', componentType: 'EARNING', calculationType: 'FIXED', isTaxable: true, isPartOfPfWage: false, isPartOfEsiWage: true, isPartOfPtWage: true, isStatutory: false, displayOrder: 6 },
  { code: 'OVERTIME', name: 'Overtime Wages (2x)', componentType: 'EARNING', calculationType: 'FORMULA', isTaxable: true, isPartOfEsiWage: true, isPartOfPtWage: true, isStatutory: true, displayOrder: 7 },
  { code: 'STATUTORY_BONUS', name: 'Statutory Bonus / Ex-Gratia', componentType: 'EARNING', calculationType: 'FORMULA', isTaxable: true, isPartOfPtWage: true, isStatutory: true, displayOrder: 8 },
  { code: 'ARREARS', name: 'Salary Arrears', componentType: 'EARNING', calculationType: 'FIXED', isTaxable: true, isPartOfPfWage: true, isPartOfEsiWage: true, isPartOfPtWage: true, isStatutory: false, displayOrder: 9 },
  { code: 'REIMBURSEMENT', name: 'Expense Reimbursements', componentType: 'REIMBURSEMENT', calculationType: 'FIXED', isTaxable: false, isStatutory: false, displayOrder: 10 },
  { code: 'EE_EPF', name: 'Employee Provident Fund (12%)', componentType: 'DEDUCTION', calculationType: 'STATUTORY', defaultPercentage: 12, isTaxable: false, isStatutory: true, displayOrder: 11 },
  { code: 'EE_ESI', name: 'Employee ESI Contribution (0.75%)', componentType: 'DEDUCTION', calculationType: 'STATUTORY', defaultPercentage: 0.75, isTaxable: false, isStatutory: true, displayOrder: 12 },
  { code: 'PT', name: 'Professional Tax', componentType: 'DEDUCTION', calculationType: 'STATUTORY', isTaxable: false, isStatutory: true, displayOrder: 13 },
  { code: 'LWF', name: 'Labour Welfare Fund (EE)', componentType: 'DEDUCTION', calculationType: 'STATUTORY', isTaxable: false, isStatutory: true, displayOrder: 14 },
  { code: 'TDS', name: 'Income Tax / TDS', componentType: 'DEDUCTION', calculationType: 'STATUTORY', isTaxable: false, isStatutory: true, displayOrder: 15 },
  { code: 'ER_EPF', name: 'Employer EPF / EPS / EDLI', componentType: 'EMPLOYER_CONTRIBUTION', calculationType: 'STATUTORY', defaultPercentage: 12, isTaxable: false, isStatutory: true, displayOrder: 16 },
  { code: 'ER_ESI', name: 'Employer ESI Contribution (3.25%)', componentType: 'EMPLOYER_CONTRIBUTION', calculationType: 'STATUTORY', defaultPercentage: 3.25, isTaxable: false, isStatutory: true, displayOrder: 17 },
];

@Injectable()
export class HrmSalaryStructuresService implements OnModuleInit {
  private readonly logger = new Logger(HrmSalaryStructuresService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async onModuleInit() {
    this.ensureDefaultComponents().catch((err) =>
      this.logger.warn(`Deferred salary component seed notice: ${err?.message}`),
    );
  }

  async ensureDefaultComponents() {
    const count = await this.prisma.hrmSalaryComponent.count();
    if (count === 0) {
      for (const comp of DEFAULT_INDIAN_SALARY_COMPONENTS) {
        await this.prisma.hrmSalaryComponent.upsert({
          where: { code: comp.code },
          update: {},
          create: comp,
        });
      }
      this.logger.log(`Seeded ${DEFAULT_INDIAN_SALARY_COMPONENTS.length} Indian Salary Components`);
    }
  }

  async getComponents() {
    const items = await this.prisma.hrmSalaryComponent.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    });
    return { data: items, meta: { total: items.length } };
  }

  async createComponent(dto: CreateSalaryComponentDto, user?: any) {
    const created = await this.prisma.hrmSalaryComponent.create({
      data: {
        ...dto,
        code: dto.code.trim().toUpperCase(),
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmSalaryComponent',
      entityId: created.id,
      entityName: created.code,
      user,
    });
    return created;
  }

  async previewCtcBreakup(dto: PreviewCtcBreakupDto, workspaceId?: string) {
    let emp: any = null;
    if (dto.employeeId) {
      emp = await this.prisma.hrmEmployee.findFirst({
        where: {
          isDeleted: false,
          OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }],
        },
        include: { branch: true },
      });
    }

    const asOf = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const state = emp?.branch?.state || 'Tamil Nadu';
    const [epfRule, esiRule, minWageRule] = await Promise.all([
      this.statutoryRules.resolveRule(
        { statutoryCategory: 'EPF', asOfDate: asOf.toISOString() },
        emp?.workspaceId || workspaceId,
      ),
      this.statutoryRules.resolveRule(
        { statutoryCategory: 'ESI', asOfDate: asOf.toISOString() },
        emp?.workspaceId || workspaceId,
      ),
      this.statutoryRules.resolveRule(
        {
          statutoryCategory: 'MINIMUM_WAGE',
          state,
          skillCategory: emp?.skillCategory || 'SKILLED',
          asOfDate: asOf.toISOString(),
        },
        emp?.workspaceId || workspaceId,
      ),
    ]);

    let basicPay = Number(dto.basicPay ?? 0);
    let daPay = Number(dto.daPay ?? 0);
    let hraPay = Number(dto.hraPay ?? 0);
    let conveyancePay = Number(dto.conveyancePay ?? 0);
    let medicalPay = Number(dto.medicalPay ?? 0);
    let specialAllowance = Number(dto.specialAllowance ?? 0);
    let otherAllowances = Number(dto.otherAllowances ?? 0);

    // If caller supplied annualCtc and no manual component breakup, derive compliant 50% Social Security breakup
    const manualSum =
      basicPay + daPay + hraPay + conveyancePay + medicalPay + specialAllowance + otherAllowances;

    if (manualSum <= 0 && dto.annualCtc && dto.annualCtc > 0) {
      const targetMonthlyCtc = dto.annualCtc / 12;
      const pfCap = Number(epfRule?.wageCeiling ?? 25000);
      const estBasic = roundRupees(targetMonthlyCtc * 0.45);
      const estPfWages = emp?.pfApplicable === false ? 0 : Math.min(estBasic, pfCap);
      const estErPf = emp?.pfApplicable === false ? 0 : roundRupees(estPfWages * 0.13); // 12% + EDLI/Admin
      const esiCeiling = emp?.isPersonWithDisability
        ? Number((esiRule?.formulaConfig as any)?.pwdWageCeiling ?? 25000)
        : Number(esiRule?.wageCeiling ?? 21000);

      // Estimate gross before employer statutory cost
      let grossEst = Math.max(0, roundRupees(targetMonthlyCtc - estErPf - roundRupees(estBasic * 0.0481)));
      if (grossEst <= esiCeiling && targetMonthlyCtc <= esiCeiling * 1.15) {
        const erEsiEst = Math.ceil(grossEst * 0.0325);
        grossEst = Math.max(0, grossEst - erEsiEst);
      }

      // Apply 50% wage rule directly: Basic = 50% of Monthly Gross
      basicPay = roundRupees(grossEst * 0.5);
      daPay = 0;
      hraPay = roundRupees(basicPay * 0.4); // 40% of Basic (50% in metro)
      conveyancePay = grossEst >= 15000 ? 1600 : 0;
      medicalPay = grossEst >= 15000 ? 1250 : 0;
      specialAllowance = Math.max(
        0,
        roundRupees(grossEst - (basicPay + daPay + hraPay + conveyancePay + medicalPay)),
      );
      otherAllowances = 0;
    }

    const grossSalary = roundRupees(
      basicPay + daPay + hraPay + conveyancePay + medicalPay + specialAllowance + otherAllowances,
    );

    const wageCheck = computeSocialSecurityWages(
      { basicPay, daPay, hraPay, conveyancePay, medicalPay, specialAllowance, otherAllowances },
      true,
    );

    const epf = computeEpfBreakdown(wageCheck.statutoryWageBase, epfRule, {
      pfApplicable: emp ? emp.pfApplicable : true,
      pfOnActualWages: emp ? emp.pfOnActualWages : false,
      vpfPercent: emp ? emp.vpfPercent : 0,
    });

    const esi = computeEsiBreakdown(grossSalary, asOf.getMonth() + 1, esiRule, {
      esiApplicable: emp ? emp.esiApplicable || grossSalary <= (emp?.isPersonWithDisability ? 25000 : 21000) : grossSalary <= 21000,
      isPersonWithDisability: emp?.isPersonWithDisability,
    });

    // Monthly employer Gratuity accrual provision (4.81% = 15/26/12 of Basic + DA)
    const employerGratuityProvision = emp?.gratuityEligible === false ? 0 : roundRupees((basicPay + daPay) * 0.0481);

    const monthlyCtc = roundRupees(
      grossSalary + epf.totalEmployerCost + esi.erEsi + employerGratuityProvision,
    );
    const annualCtc = roundRupees(monthlyCtc * 12);
    const netTakeHomeEstimate = Math.max(0, roundRupees(grossSalary - epf.totalEmployeeDeduction - esi.eeEsi));

    // State Minimum Wage Check (Module 14 preview)
    const notifiedMin = minWageRule ? Number(minWageRule.minimumLimit ?? 0) : 0;
    const applicableForMinWage = basicPay + daPay + specialAllowance;
    const minimumWageCompliant = notifiedMin > 0 ? grossSalary >= notifiedMin : true;
    const minimumWageAlert = !minimumWageCompliant
      ? `Monthly Gross ₹${grossSalary.toLocaleString('en-IN')} is below notified ${state} (${emp?.skillCategory || 'SKILLED'}) minimum wage ₹${notifiedMin.toLocaleString('en-IN')}`
      : null;

    return {
      basicPay,
      daPay,
      hraPay,
      conveyancePay,
      medicalPay,
      specialAllowance,
      otherAllowances,
      grossSalary,
      statutoryWageBase: wageCheck.statutoryWageBase,
      codeRuleApplied: wageCheck.codeRuleApplied,
      addedBackExcess: wageCheck.addedBackExcess,
      employeePf: epf.eeEpf12,
      vpfAmount: epf.vpfAmount,
      employerPf: epf.totalEmployerCost,
      employeeEsi: esi.eeEsi,
      employerEsi: esi.erEsi,
      esiEligible: esi.isEligible,
      employerGratuityProvision,
      monthlyCtc,
      annualCtc,
      netTakeHomeEstimate,
      minimumWageCompliant,
      minimumWageAlert,
      notifiedMinWage: notifiedMin,
      minWageCompareBase: applicableForMinWage,
    };
  }

  async listStructures(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.activeOnly === 'true') where.isActive = true;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const items = await this.prisma.hrmSalaryStructure.findMany({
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
        items: { include: { component: true } },
      },
      orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: items.map((s) => ({
        ...s,
        employeeName: s.employee ? `${s.employee.firstName} ${s.employee.lastName}`.trim() : null,
        employeeNumber: s.employee?.employeeNumber || null,
        branchState: s.employee?.branch?.state || null,
        departmentName: s.employee?.department?.name || null,
      })),
      meta: { total: items.length },
    };
  }

  async createStructure(dto: CreateSalaryStructureDto, user?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: {
        isDeleted: false,
        OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }],
      },
      include: { branch: true },
    });
    if (!emp) throw new NotFoundException(`Employee ${dto.employeeId} not found`);

    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();
    const useAuto = dto.autoComputeBreakup !== false;
    const preview = await this.previewCtcBreakup(
      {
        employeeId: emp.id,
        annualCtc: useAuto ? dto.annualCtc : undefined,
        basicPay: dto.basicPay,
        daPay: dto.daPay,
        hraPay: dto.hraPay,
        conveyancePay: dto.conveyancePay,
        medicalPay: dto.medicalPay,
        specialAllowance: dto.specialAllowance,
        otherAllowances: dto.otherAllowances,
        effectiveDate: effectiveFrom.toISOString(),
      },
      user?.activeWorkspaceId || emp.workspaceId || undefined,
    );

    if (preview.grossSalary <= 0) {
      throw new BadRequestException('Salary structure must have positive gross earnings or annualCtc');
    }

    const components = await this.prisma.hrmSalaryComponent.findMany();
    const compMap = new Map(components.map((c) => [c.code, c]));

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.hrmSalaryStructure.updateMany({
        where: { employeeId: emp.id, isActive: true },
        data: { isActive: false, effectiveTo: effectiveFrom },
      });

      const autoItems: Array<{ componentId: string; amountMonthly: number; amountAnnual: number }> = [];
      const mapping: Array<[string, number]> = [
        ['BASIC', preview.basicPay],
        ['DA', preview.daPay],
        ['HRA', preview.hraPay],
        ['CONVEYANCE', preview.conveyancePay],
        ['MEDICAL', preview.medicalPay],
        ['SPECIAL_ALLOWANCE', preview.specialAllowance],
        ['EE_EPF', preview.employeePf],
        ['EE_ESI', preview.employeeEsi],
        ['ER_EPF', preview.employerPf],
        ['ER_ESI', preview.employerEsi],
      ];
      for (const [code, amt] of mapping) {
        const c = compMap.get(code);
        if (c && amt > 0) {
          autoItems.push({ componentId: c.id, amountMonthly: amt, amountAnnual: roundRupees(amt * 12) });
        }
      }

      const structure = await tx.hrmSalaryStructure.create({
        data: {
          employeeId: emp.id,
          structureName: dto.structureName || 'Standard Indian CTC Structure',
          effectiveFrom,
          annualCtc: preview.annualCtc,
          monthlyCtc: preview.monthlyCtc,
          basicPay: preview.basicPay,
          daPay: preview.daPay,
          hraPay: preview.hraPay,
          conveyancePay: preview.conveyancePay,
          medicalPay: preview.medicalPay,
          specialAllowance: preview.specialAllowance,
          otherAllowances: preview.otherAllowances,
          grossSalary: preview.grossSalary,
          statutoryWageBase: preview.statutoryWageBase,
          employerPf: preview.employerPf,
          employerEsi: preview.employerEsi,
          employerGratuityProvision: preview.employerGratuityProvision,
          netTakeHomeEstimate: preview.netTakeHomeEstimate,
          minimumWageCompliant: preview.minimumWageCompliant,
          minimumWageAlert: preview.minimumWageAlert,
          revisionReason: dto.revisionReason || 'Compensation revision',
          approvedBy: user?.email || user?.name || 'Payroll Admin',
          isActive: true,
          workspaceId: user?.activeWorkspaceId || emp.workspaceId || null,
          items: { create: autoItems },
        },
        include: { items: { include: { component: true } } },
      });

      await tx.hrmEmployee.update({
        where: { id: emp.id },
        data: {
          salary: preview.annualCtc,
          esiApplicable: preview.esiEligible || emp.esiApplicable,
        },
      });

      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'SALARY_REVISION',
          description: dto.revisionReason || `Assigned ${structure.structureName}`,
          previousValue: emp.salary ? `₹${emp.salary}` : null,
          newValue: `₹${preview.annualCtc} CTC (Gross ₹${preview.grossSalary}/mo)`,
          effectiveDate: effectiveFrom,
          changedByUserId: user?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });

      return structure;
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmSalaryStructure',
      entityId: created.id,
      entityName: `${emp.employeeNumber} ₹${preview.annualCtc}`,
      user,
    });

    return {
      ...created,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
      employeeNumber: emp.employeeNumber,
    };
  }

  // ==================== LOANS & SALARY ADVANCES ====================

  async listLoansAdvances(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const items = await this.prisma.hrmEmployeeLoanAdvance.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: items.map((l) => ({
        ...l,
        employeeName: l.employee ? `${l.employee.firstName} ${l.employee.lastName}`.trim() : null,
        employeeNumber: l.employee?.employeeNumber || null,
      })),
      meta: { total: items.length },
    };
  }

  async createLoanAdvance(dto: CreateLoanAdvanceDto, user?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }] },
    });
    if (!emp) throw new NotFoundException(`Employee ${dto.employeeId} not found`);

    const tenure = Math.max(1, dto.tenureMonths || 1);
    const interest = Math.max(0, dto.interestRate || 0);
    const totalPayable = roundRupees(dto.principalAmount * (1 + (interest / 100) * (tenure / 12)));
    const emiAmount = roundRupees(totalPayable / tenure);

    const created = await this.prisma.hrmEmployeeLoanAdvance.create({
      data: {
        employeeId: emp.id,
        type: dto.type || 'SALARY_ADVANCE',
        principalAmount: dto.principalAmount,
        interestRate: interest,
        tenureMonths: tenure,
        emiAmount,
        totalRepaid: 0,
        remainingBalance: totalPayable,
        startMonth: dto.startMonth,
        status: 'ACTIVE',
        reason: dto.reason || null,
        approvedBy: user?.email || user?.name || 'Payroll Admin',
        workspaceId: user?.activeWorkspaceId || emp.workspaceId || null,
      },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmEmployeeLoanAdvance',
      entityId: created.id,
      entityName: `${emp.employeeNumber} ${created.type} ₹${dto.principalAmount}`,
      user,
    });

    return {
      ...created,
      employeeName: `${created.employee.firstName} ${created.employee.lastName}`.trim(),
      employeeNumber: created.employee.employeeNumber,
    };
  }

  async cancelLoanAdvance(id: string, user?: any) {
    const existing = await this.prisma.hrmEmployeeLoanAdvance.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Loan/Advance ${id} not found`);
    const updated = await this.prisma.hrmEmployeeLoanAdvance.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    await this.auditHelper.logAction({
      action: 'CANCEL',
      entityType: 'HrmEmployeeLoanAdvance',
      entityId: id,
      user,
    });
    return updated;
  }
}
