import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import { isSelfServiceOnlyRole } from '../common/hrm-rbac';
import {
  computeAnnualAndMonthlyTax,
  computeEpfBreakdown,
  computeEsiBreakdown,
  computeLwfContribution,
  computeProfessionalTax,
  computeSocialSecurityWages,
  getEsiContributionPeriod,
  roundRupees,
} from '../common/indian-payroll-calculator';
import { PayrollWorkflowActionDto, ProcessPayrollDto } from './dto/payroll.dto';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

@Injectable()
export class HrmPayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  parsePayrollPeriod(dto: ProcessPayrollDto | string) {
    const input = typeof dto === 'string' ? { month: dto } : dto || {};
    let year = input.year;
    let monthNumber = input.monthNumber;

    const raw = String(input.month || '').trim();
    if ((!year || !monthNumber) && raw) {
      const isoMatch = raw.match(/^(\d{4})-(\d{1,2})$/);
      if (isoMatch) {
        year = parseInt(isoMatch[1], 10);
        monthNumber = parseInt(isoMatch[2], 10);
      } else {
        const textMatch = raw.match(/([a-zA-Z]+)\s+(\d{4})/);
        if (textMatch) {
          const idx = MONTH_NAMES.findIndex((m) =>
            m.toLowerCase().startsWith(textMatch[1].toLowerCase().slice(0, 3)),
          );
          if (idx >= 0) {
            monthNumber = idx + 1;
            year = parseInt(textMatch[2], 10);
          }
        }
      }
    }

    const now = new Date();
    const resolvedYear = year || now.getFullYear();
    const resolvedMonth = monthNumber && monthNumber >= 1 && monthNumber <= 12
      ? monthNumber
      : now.getMonth() + 1;

    const periodCode = `${resolvedYear}-${String(resolvedMonth).padStart(2, '0')}`;
    const monthLabel = `${MONTH_NAMES[resolvedMonth - 1]} ${resolvedYear}`;

    const fyStartYear = resolvedMonth >= 4 ? resolvedYear : resolvedYear - 1;
    const financialYear = `${fyStartYear}-${String(fyStartYear + 1).slice(2)}`;

    const quarter =
      resolvedMonth >= 4 && resolvedMonth <= 6
        ? 'Q1'
        : resolvedMonth >= 7 && resolvedMonth <= 9
          ? 'Q2'
          : resolvedMonth >= 10 && resolvedMonth <= 12
            ? 'Q3'
            : 'Q4';

    // Apr = 12 months remaining, Dec = 4, Jan = 3, Feb = 2, Mar = 1
    const remainingMonthsInFy = resolvedMonth >= 4 ? 16 - resolvedMonth : 4 - resolvedMonth;

    const payPeriodStart = new Date(Date.UTC(resolvedYear, resolvedMonth - 1, 1, 0, 0, 0, 0));
    const payPeriodEnd = new Date(Date.UTC(resolvedYear, resolvedMonth, 0, 23, 59, 59, 999));
    const totalCalendarDays = payPeriodEnd.getUTCDate();

    return {
      year: resolvedYear,
      monthNumber: resolvedMonth,
      periodCode,
      monthLabel,
      financialYear,
      quarter,
      remainingMonthsInFy,
      payPeriodStart,
      payPeriodEnd,
      totalCalendarDays,
    };
  }

  async getRuns(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.branchId) where.branchId = query.branchId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const runs = await this.prisma.hrmPayrollRun.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, state: true } },
        payslips: {
          select: {
            employee: {
              select: {
                branchId: true,
                branch: { select: { id: true, name: true, state: true } },
              },
            },
          },
        },
      },
      orderBy: [{ year: 'desc' }, { monthNumber: 'desc' }, { createdAt: 'desc' }],
    });

    const formatted = runs.map(({ payslips, ...run }) => {
      const branchMap = new Map<string, { id: string; name: string; state: string }>();
      let unassignedBranchCount = 0;

      if (run.branch) {
        branchMap.set(run.branch.id, run.branch);
      } else {
        for (const slip of payslips) {
          if (slip.employee?.branch) {
            branchMap.set(slip.employee.branch.id, slip.employee.branch);
          } else {
            unassignedBranchCount += 1;
          }
        }
      }

      return {
        ...run,
        branches: Array.from(branchMap.values()),
        unassignedBranchCount,
      };
    });

    return { data: formatted, meta: { total: formatted.length } };
  }

  async getRunDetails(id: string) {
    const run = await this.prisma.hrmPayrollRun.findFirst({
      where: { id, isDeleted: false },
      include: {
        branch: true,
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
                employeeNumber: true,
                firstName: true,
                lastName: true,
                department: { select: { name: true } },
                designation: { select: { title: true } },
                branch: { select: { name: true, state: true } },
                bankName: true,
              },
            },
          },
          orderBy: { employee: { employeeNumber: 'asc' } },
        },
      },
    });
    if (!run) throw new NotFoundException(`Payroll run ${id} not found`);

    return {
      ...run,
      payslips: run.payslips.map((s) => ({
        ...s,
        employeeName: `${s.employee.firstName} ${s.employee.lastName}`.trim(),
        employeeNumber: s.employee.employeeNumber,
        departmentName: s.employee.department?.name || null,
        designationName: s.employee.designation?.title || null,
        branchName: s.employee.branch?.name || null,
        branchState: s.employee.branch?.state || null,
      })),
    };
  }

  async getSlips(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.payrollRunId) where.payrollRunId = query.payrollRunId;
    if (query?.payPeriod) where.payPeriod = query.payPeriod;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { isDeleted: false, OR: orConds } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const dbSlips = await this.prisma.hrmPayslip.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
            branch: { select: { name: true, state: true } },
            bankName: true,
          },
        },
      },
      orderBy: [{ year: 'desc' }, { monthNumber: 'desc' }, { createdAt: 'desc' }],
    });

    const formatted = dbSlips.map((s) => ({
      ...s,
      employeeName: s.employee ? `${s.employee.firstName} ${s.employee.lastName}`.trim() : null,
      employeeNumber: s.employee?.employeeNumber || null,
      departmentName: s.employee?.department?.name || null,
      designationName: s.employee?.designation?.title || null,
      branchName: s.employee?.branch?.name || null,
      branchState: s.employee?.branch?.state || null,
    }));

    return { data: formatted, meta: { total: formatted.length } };
  }

  async getSlip(id: string, currentUser?: any) {
    const s = await this.prisma.hrmPayslip.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            userId: true,
            email: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
            branch: true,
            bankName: true,
            joiningDate: true,
          },
        },
        payrollRun: {
          select: { id: true, month: true, periodCode: true, financialYear: true, status: true },
        },
      },
    });
    if (!s) throw new NotFoundException('Payslip not found');

    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      s.employee.userId !== currentUser.id &&
      s.employee.email !== currentUser.email
    ) {
      throw new ForbiddenException('Employees may access only their own payslips');
    }

    return {
      ...s,
      employeeName: `${s.employee.firstName} ${s.employee.lastName}`.trim(),
      employeeNumber: s.employee.employeeNumber,
      departmentName: s.employee.department?.name || null,
      designationName: s.employee.designation?.title || null,
      branch: s.employee.branch || null,
      bankName: s.employee.bankName || null,
      joiningDate: s.employee.joiningDate || null,
    };
  }

  async processRun(dto: ProcessPayrollDto | string, currentUser?: any): Promise<any> {
    const period = this.parsePayrollPeriod(dto);
    const body = typeof dto === 'string' ? ({} as ProcessPayrollDto) : dto || {};

    // When no specific branch is selected, split payroll into separate runs per branch
    // so each branch appears individually instead of one combined "All Branches" row.
    if (!body.branchId) {
      const empScopeWhere: any = {
        isDeleted: false,
        ...(body.employeeIds?.length ? { id: { in: body.employeeIds } } : {}),
        ...(currentUser?.activeWorkspaceId
          ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
          : {}),
      };
      const candidates = await this.prisma.hrmEmployee.findMany({
        where: empScopeWhere,
        select: {
          id: true,
          branchId: true,
          joiningDate: true,
          lastWorkingDate: true,
          exitDate: true,
          status: true,
        },
      });
      const activeCandidates = candidates.filter((emp) => {
        if (emp.joiningDate && emp.joiningDate > period.payPeriodEnd) return false;
        const finalDate = emp.lastWorkingDate || emp.exitDate;
        if (finalDate && finalDate < period.payPeriodStart) return false;
        if (emp.status === 'TERMINATED' && !finalDate) return false;
        if (emp.status === 'INACTIVE' && !finalDate) return false;
        return true;
      });
      const distinctBranchIds = Array.from(
        new Set(activeCandidates.map((e) => e.branchId).filter((id): id is string => Boolean(id))),
      );
      const hasUnassigned = activeCandidates.some((e) => !e.branchId);

      if (distinctBranchIds.length > 1 || (distinctBranchIds.length === 1 && hasUnassigned)) {
        const branchRuns: any[] = [];
        for (const bid of distinctBranchIds) {
          const r = await this.processRun({ ...body, branchId: bid }, currentUser);
          branchRuns.push(r);
        }
        if (hasUnassigned) {
          const unassignedIds = activeCandidates.filter((e) => !e.branchId).map((e) => e.id);
          const r = await this.processRunInternal(
            { ...body, branchId: undefined, employeeIds: unassignedIds },
            currentUser,
            null,
          );
          branchRuns.push(r);
        }
        return {
          month: period.monthLabel,
          runs: branchRuns,
          count: branchRuns.length,
          employeeCount: branchRuns.reduce((s, r) => s + (r.employeeCount || 0), 0),
          totalNet: branchRuns.reduce((s, r) => s + (r.totalNet || 0), 0),
        };
      }

      if (distinctBranchIds.length === 1 && !hasUnassigned) {
        return this.processRunInternal({ ...body, branchId: distinctBranchIds[0] }, currentUser, distinctBranchIds[0]);
      }
    }

    return this.processRunInternal(body, currentUser, body.branchId || null);
  }

  private async processRunInternal(
    body: ProcessPayrollDto,
    currentUser: any,
    branchIdFilter: string | null,
  ) {
    const period = this.parsePayrollPeriod(body);

    // Check existing non-deleted run for period + branch scope
    const existingRun = await this.prisma.hrmPayrollRun.findFirst({
      where: {
        isDeleted: false,
        periodCode: period.periodCode,
        ...(branchIdFilter ? { branchId: branchIdFilter } : { branchId: null }),
        ...(currentUser?.activeWorkspaceId
          ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
          : {}),
      },
    });

    if (existingRun) {
      if (['APPROVED', 'LOCKED', 'PAID'].includes(existingRun.status)) {
        throw new ConflictException(
          `Payroll run for ${period.monthLabel} is ${existingRun.status} and cannot be overwritten.`,
        );
      }
    }

    const empWhere: any = {
      isDeleted: false,
      ...(branchIdFilter ? { branchId: branchIdFilter } : {}),
      ...(body.employeeIds?.length ? { id: { in: body.employeeIds } } : {}),
      ...(currentUser?.activeWorkspaceId
        ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
        : {}),
    };

    const allEmployees = await this.prisma.hrmEmployee.findMany({
      where: empWhere,
      include: {
        branch: true,
        designation: true,
        salaryStructures: {
          where: { isActive: true, effectiveFrom: { lte: period.payPeriodEnd } },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
        taxDeclarations: {
          where: { financialYear: period.financialYear },
          take: 1,
        },
      },
    });

    const eligibleEmployees = allEmployees.filter((emp) => {
      if (emp.joiningDate && emp.joiningDate > period.payPeriodEnd) return false;
      const finalDate = emp.lastWorkingDate || emp.exitDate;
      if (finalDate && finalDate < period.payPeriodStart) return false;
      if (emp.status === 'TERMINATED' && !finalDate) return false;
      if (emp.status === 'INACTIVE' && !finalDate) return false;
      return true;
    });

    if (eligibleEmployees.length === 0) {
      throw new BadRequestException(
        `No active payroll-eligible employees found for ${period.monthLabel}`,
      );
    }

    // Resolve and cache statutory rule bundles per branch state for the payroll period end date
    const ruleBundleCache = new Map<string, Awaited<ReturnType<HrmStatutoryRulesService['resolvePayrollRuleBundle']>>>();
    const getRulesForState = async (state: string, estType?: string) => {
      const key = `${state}__${estType || 'ALL'}`;
      if (!ruleBundleCache.has(key)) {
        const bundle = await this.statutoryRules.resolvePayrollRuleBundle({
          asOfDate: period.payPeriodEnd,
          state,
          financialYear: period.financialYear,
          establishmentType: estType,
          workspaceId: currentUser?.activeWorkspaceId || undefined,
        });
        ruleBundleCache.set(key, bundle);
      }
      return ruleBundleCache.get(key)!;
    };

    const establishmentHeadcount = allEmployees.filter((e) => e.status === 'ACTIVE').length;
    const esiPeriod = getEsiContributionPeriod(period.monthNumber);
    const fyStartYear = parseInt(period.financialYear.split('-')[0], 10);
    const empIds = eligibleEmployees.map((e) => e.id);
    const esiYear = period.monthNumber <= 3 ? fyStartYear + 1 : fyStartYear;
    const halfMonths =
      period.monthNumber >= 4 && period.monthNumber <= 9
        ? [4, 5, 6, 7, 8, 9]
        : [10, 11, 12, 1, 2, 3];
    const priorHalfMonths = halfMonths.filter((m) => m !== period.monthNumber);
    const runExcludeFilter = existingRun ? { payrollRunId: { not: existingRun.id } } : {};

    // Pre-fetch all statutory rule bundles and read-only employee data OUTSIDE the transaction
    // so the interactive DB transaction stays tiny and never hits Prisma's 5s timeout.
    const uniqueStateKeys = new Map<string, { state: string; estType?: string }>();
    for (const emp of eligibleEmployees) {
      const state = emp.branch?.state || 'Tamil Nadu';
      const estType = emp.branch?.establishmentType;
      uniqueStateKeys.set(`${state}__${estType || 'ALL'}`, { state, estType });
    }
    await Promise.all(
      Array.from(uniqueStateKeys.values()).map(({ state, estType }) =>
        getRulesForState(state, estType),
      ),
    );

    const [
      allUnpaidLeaves,
      allApprovedOts,
      allEsiPriorRecords,
      allPriorHalfSlips,
      allPriorTaxCalcs,
      allPriorFySlips,
      allActiveLoans,
    ] = await Promise.all([
      this.prisma.hrmLeaveRequest.findMany({
        where: {
          employeeId: { in: empIds },
          status: 'APPROVED',
          leaveType: { in: ['LWP', 'UNPAID'] },
          startDate: { lte: period.payPeriodEnd },
          endDate: { gte: period.payPeriodStart },
        },
      }),
      this.prisma.hrmOvertimeRecord.findMany({
        where: {
          employeeId: { in: empIds },
          status: 'APPROVED',
          date: { gte: period.payPeriodStart, lte: period.payPeriodEnd },
        },
      }),
      this.prisma.hrmEsiRecord.findMany({
        where: {
          employeeId: { in: empIds },
          contributionPeriod: esiPeriod,
          year: esiYear,
          ...runExcludeFilter,
        },
        select: { employeeId: true },
      }),
      this.prisma.hrmPayslip.findMany({
        where: {
          employeeId: { in: empIds },
          monthNumber: { in: priorHalfMonths },
          ...runExcludeFilter,
        },
        select: { employeeId: true, grossEarnings: true },
      }),
      this.prisma.hrmTaxCalculation.findMany({
        where: {
          employeeId: { in: empIds },
          financialYear: period.financialYear,
          ...runExcludeFilter,
        },
        select: { employeeId: true, monthlyTds: true },
      }),
      this.prisma.hrmPayslip.findMany({
        where: {
          employeeId: { in: empIds },
          year: { in: [fyStartYear, fyStartYear + 1] },
          ...runExcludeFilter,
        },
        select: { employeeId: true, grossEarnings: true, reimbursementsAmount: true },
      }),
      this.prisma.hrmEmployeeLoanAdvance.findMany({
        where: {
          employeeId: { in: empIds },
          status: 'ACTIVE',
          startMonth: { lte: period.periodCode },
          remainingBalance: { gt: 0 },
        },
      }),
    ]);

    const groupByEmployee = <T extends { employeeId: string }>(rows: T[]) => {
      const map = new Map<string, T[]>();
      for (const row of rows) {
        const list = map.get(row.employeeId);
        if (list) list.push(row);
        else map.set(row.employeeId, [row]);
      }
      return map;
    };

    const unpaidLeavesByEmp = groupByEmployee(allUnpaidLeaves);
    const approvedOtsByEmp = groupByEmployee(allApprovedOts);
    const esiPriorEmpIds = new Set(allEsiPriorRecords.map((r) => r.employeeId));
    const priorHalfSlipsByEmp = groupByEmployee(allPriorHalfSlips);
    const priorTaxCalcsByEmp = groupByEmployee(allPriorTaxCalcs);
    const priorFySlipsByEmp = groupByEmployee(allPriorFySlips);
    const activeLoansByEmp = groupByEmployee(allActiveLoans);

    let totalCtc = 0;
    let totalGross = 0;
    let totalDeductions = 0;
    let totalEmployerContributions = 0;
    let totalNet = 0;
    let totalEmployeePf = 0;
    let totalEmployerPf = 0;
    let totalEps = 0;
    let totalEdli = 0;
    let totalEmployeeEsi = 0;
    let totalEmployerEsi = 0;
    let totalPt = 0;
    let totalLwf = 0;
    let totalTds = 0;

    const ruleSnapshotSummary: Record<string, any> = {};
    const computedEntries: Array<{
      empWorkspaceId: string | null;
      slipData: any;
      pfData: any | null;
      esiData: any | null;
      ptData: any;
      lwfData: any | null;
      taxData: any;
    }> = [];

    for (const emp of eligibleEmployees) {
      const branchState = emp.branch?.state || 'Tamil Nadu';
      const rules = await getRulesForState(branchState, emp.branch?.establishmentType);
      ruleSnapshotSummary[branchState] = {
        epfRuleCode: rules.epf?.ruleCode,
        epfWageCeiling: rules.epf?.wageCeiling,
        esiCeiling: rules.esi?.wageCeiling,
        ptRuleCode: rules.pt?.ruleCode,
        lwfRuleCode: rules.lwf?.ruleCode,
        tdsNewRuleCode: rules.tdsNew?.ruleCode,
      };

      // 1. Mid-month join / exit day calculation
      let activeStartDay = 1;
      if (
        emp.joiningDate &&
        emp.joiningDate >= period.payPeriodStart &&
        emp.joiningDate <= period.payPeriodEnd
      ) {
        activeStartDay = emp.joiningDate.getUTCDate();
      }
      let activeEndDay = period.totalCalendarDays;
      const sepDate = emp.lastWorkingDate || emp.exitDate;
      if (sepDate && sepDate >= period.payPeriodStart && sepDate <= period.payPeriodEnd) {
        activeEndDay = sepDate.getUTCDate();
      }
      const eligibleEmploymentDays = Math.max(0, activeEndDay - activeStartDay + 1);

      // 2. Approved Unpaid Leaves (LWP)
      const unpaidLeaves = unpaidLeavesByEmp.get(emp.id) || [];
      let computedLwp = 0;
      for (const lv of unpaidLeaves) {
        if (lv.startDate >= period.payPeriodStart && lv.endDate <= period.payPeriodEnd) {
          computedLwp += lv.totalDays;
        } else {
          const clipStart = lv.startDate > period.payPeriodStart ? lv.startDate : period.payPeriodStart;
          const clipEnd = lv.endDate < period.payPeriodEnd ? lv.endDate : period.payPeriodEnd;
          const diffDays =
            Math.floor((clipEnd.getTime() - clipStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          computedLwp += Math.max(0, diffDays);
        }
      }

      const empAdj = body.adjustments?.[emp.id] || {};
      const lopDays = Math.min(
        eligibleEmploymentDays,
        empAdj.lopOverrideDays !== undefined ? Number(empAdj.lopOverrideDays) : computedLwp,
      );
      const paidDays = Math.max(0, eligibleEmploymentDays - lopDays);
      const prorationRatio =
        period.totalCalendarDays > 0 ? paidDays / period.totalCalendarDays : 1;

      // 3. Salary Structure (or fallback from employee.salary annual CTC)
      const activeStruct = emp.salaryStructures?.[0];
      let baseMonthlyBasic = 0;
      let baseMonthlyDa = 0;
      let baseMonthlyHra = 0;
      let baseMonthlyConveyance = 0;
      let baseMonthlyMedical = 0;
      let baseMonthlySpecial = 0;
      let baseMonthlyOther = 0;

      if (activeStruct) {
        baseMonthlyBasic = activeStruct.basicPay;
        baseMonthlyDa = activeStruct.daPay;
        baseMonthlyHra = activeStruct.hraPay;
        baseMonthlyConveyance = activeStruct.conveyancePay;
        baseMonthlyMedical = activeStruct.medicalPay;
        baseMonthlySpecial = activeStruct.specialAllowance;
        baseMonthlyOther = activeStruct.otherAllowances;
      } else {
        const fallbackMonthlyGross = roundRupees(((emp.salary || 0) / 12) * 0.9);
        baseMonthlyBasic = roundRupees(fallbackMonthlyGross * 0.5);
        baseMonthlyHra = roundRupees(baseMonthlyBasic * 0.4);
        baseMonthlySpecial = Math.max(0, fallbackMonthlyGross - baseMonthlyBasic - baseMonthlyHra);
      }

      const fullMonthRecurringGross = roundRupees(
        baseMonthlyBasic +
          baseMonthlyDa +
          baseMonthlyHra +
          baseMonthlyConveyance +
          baseMonthlyMedical +
          baseMonthlySpecial +
          baseMonthlyOther,
      );

      const basicPay = roundRupees(baseMonthlyBasic * prorationRatio);
      const daPay = roundRupees(baseMonthlyDa * prorationRatio);
      const hraPay = roundRupees(baseMonthlyHra * prorationRatio);
      const conveyancePay = roundRupees(baseMonthlyConveyance * prorationRatio);
      const medicalPay = roundRupees(baseMonthlyMedical * prorationRatio);
      const specialAllowance = roundRupees(baseMonthlySpecial * prorationRatio);
      const otherAllowances = roundRupees(baseMonthlyOther * prorationRatio);

      const recurringEarned =
        basicPay + daPay + hraPay + conveyancePay + medicalPay + specialAllowance + otherAllowances;
      const lwpDeduction = Math.max(0, roundRupees(fullMonthRecurringGross - recurringEarned));

      // 4. Approved Overtime Claims for the period
      const approvedOts = approvedOtsByEmp.get(emp.id) || [];
      const overtimeHours = Number(
        approvedOts.reduce((s, o) => s + (o.overtimeHours || 0), 0).toFixed(2),
      );
      const overtimeAmount = roundRupees(
        approvedOts.reduce((s, o) => s + (o.overtimeAmount || 0), 0),
      );

      const bonusAmount = roundRupees(empAdj.bonusAmount || 0);
      const arrearsAmount = roundRupees(empAdj.arrearsAmount || 0);
      const reimbursementsAmount = roundRupees(empAdj.reimbursementsAmount || 0);
      const otherDeductions = roundRupees(empAdj.otherDeductions || 0);

      const grossEarnings = roundRupees(
        recurringEarned + overtimeAmount + bonusAmount + arrearsAmount + reimbursementsAmount,
      );

      // 5. Code on Social Security 50% Statutory Wage Definition
      const secWage = computeSocialSecurityWages(
        {
          basicPay,
          daPay,
          hraPay,
          conveyancePay,
          medicalPay,
          specialAllowance,
          otherAllowances,
          overtimeAmount,
          bonusAmount,
        },
        true,
      );

      // 6. EPF / EPS / EDLI / VPF
      const epf = computeEpfBreakdown(secWage.statutoryWageBase, rules.epf, {
        pfApplicable: emp.pfApplicable,
        pfOnActualWages: emp.pfOnActualWages,
        vpfPercent: emp.vpfPercent,
        proratedDaysRatio: prorationRatio < 1 ? prorationRatio : 1,
      });

      // 7. ESIC with Contribution Period continuation rule
      const esiPriorCovered = esiPriorEmpIds.has(emp.id);
      const esiWagesGross = Math.max(0, grossEarnings - reimbursementsAmount);
      const esiCeilingForEmp = emp.isPersonWithDisability
        ? Number((rules.esi?.formulaConfig as any)?.pwdWageCeiling ?? 25000)
        : Number(rules.esi?.wageCeiling ?? 21000);
      const esi = computeEsiBreakdown(esiWagesGross, period.monthNumber, rules.esi, {
        esiApplicable:
          emp.esiApplicable || fullMonthRecurringGross <= esiCeilingForEmp || esiPriorCovered,
        isPersonWithDisability: emp.isPersonWithDisability,
        coveredAtPeriodStart: esiPriorCovered,
      });

      // 8. State-wise Professional Tax
      let halfYearlyCumulativeGross: number | undefined;
      if (rules.pt?.formulaConfig?.['frequency'] === 'HALF_YEARLY') {
        const priorSlips = priorHalfSlipsByEmp.get(emp.id) || [];
        if (priorSlips.length > 0) {
          halfYearlyCumulativeGross =
            priorSlips.reduce((s, p) => s + p.grossEarnings, 0) + grossEarnings;
        }
      }

      const pt = computeProfessionalTax(
        Math.max(0, grossEarnings - reimbursementsAmount),
        period.monthNumber,
        rules.pt,
        {
          ptApplicable: emp.ptApplicable,
          gender: emp.gender,
          isPersonWithDisability: emp.isPersonWithDisability,
          halfYearlyCumulativeGross,
        },
      );

      // 9. State-wise Labour Welfare Fund
      const isManagerial = /manager|director|vp|head|chief|lead/i.test(
        emp.designation?.title || '',
      );
      const lwf = computeLwfContribution(
        grossEarnings - reimbursementsAmount,
        period.monthNumber,
        rules.lwf,
        {
          lwfApplicable: emp.lwfApplicable,
          establishmentHeadcount,
          isManagerialOrSupervisory: isManagerial,
        },
      );

      // 10. Income Tax & Monthly TDS (Income-tax Act 2025)
      const taxDecl = emp.taxDeclarations?.[0];
      const regime = (taxDecl?.regime || emp.taxRegimePreference || 'NEW') as 'NEW' | 'OLD';
      const tdsRule = regime === 'OLD' ? rules.tdsOld : rules.tdsNew;

      const priorTaxCalcs = priorTaxCalcsByEmp.get(emp.id) || [];
      const tdsDeductedYtd = priorTaxCalcs.reduce((s, t) => s + t.monthlyTds, 0);

      const priorFySlips = priorFySlipsByEmp.get(emp.id) || [];
      const taxableYtdEarned = priorFySlips.reduce(
        (s, p) => s + Math.max(0, p.grossEarnings - (p.reimbursementsAmount || 0)),
        0,
      );
      const currentTaxableMonthGross = Math.max(0, grossEarnings - reimbursementsAmount);
      const projectedAnnualGross =
        taxableYtdEarned > 0
          ? taxableYtdEarned +
            currentTaxableMonthGross +
            fullMonthRecurringGross * Math.max(0, period.remainingMonthsInFy - 1)
          : fullMonthRecurringGross * 12 + overtimeAmount + bonusAmount + arrearsAmount;

      // Calculate standard Old Regime HRA exemption if declared (min of actual HRA, rent-10% basic, 50%/40% basic)
      let hraExemption = 0;
      if (regime === 'OLD' && taxDecl && taxDecl.hraRentPaidAnnual > 0) {
        const annualBasic = (baseMonthlyBasic + baseMonthlyDa) * 12;
        const annualHra = baseMonthlyHra * 12;
        const metroPct = taxDecl.isMetroCity ? 0.5 : 0.4;
        hraExemption = Math.max(
          0,
          Math.min(
            annualHra,
            taxDecl.hraRentPaidAnnual - 0.1 * annualBasic,
            metroPct * annualBasic,
          ),
        );
      }

      const empAge = emp.dateOfBirth
        ? Math.floor(
            (period.payPeriodEnd.getTime() - emp.dateOfBirth.getTime()) /
              (1000 * 60 * 60 * 24 * 365.25),
          )
        : 30;

      const taxRes = computeAnnualAndMonthlyTax(
        {
          projectedAnnualGross,
          regime,
          age: empAge,
          hraExemption,
          sec80C: (taxDecl?.sec80CAmount || 0) + epf.eeEpf12 * 12,
          sec80D: taxDecl?.sec80DAmount || 0,
          sec80CCD1B: taxDecl?.sec80CCD1BAmount || 0,
          homeLoanInterestSec24: taxDecl?.homeLoanInterestSec24 || 0,
          otherIncome: taxDecl?.otherIncome || 0,
          previousEmployerGross: taxDecl?.previousEmployerGross || 0,
          previousEmployerTds: taxDecl?.previousEmployerTds || 0,
          tdsDeductedYtd,
          remainingMonthsInFy: period.remainingMonthsInFy,
        },
        tdsRule,
      );

      // 11. Active Loans & Salary Advance EMIs
      const activeLoans = activeLoansByEmp.get(emp.id) || [];
      let advanceRecovery = 0;
      let loanRecovery = 0;
      for (const ln of activeLoans) {
        const recovery = Math.min(ln.emiAmount, ln.remainingBalance);
        if (ln.type === 'SALARY_ADVANCE') advanceRecovery += roundRupees(recovery);
        else loanRecovery += roundRupees(recovery);
      }

      const nonBasicAllowances =
        daPay + hraPay + conveyancePay + medicalPay + specialAllowance + otherAllowances;

      const totalEmpDeductions = roundRupees(
        epf.eeEpf12 +
          epf.vpfAmount +
          esi.eeEsi +
          pt.ptAmount +
          lwf.eeLwf +
          taxRes.monthlyTds +
          advanceRecovery +
          loanRecovery +
          otherDeductions,
      );

      const netSalary = Math.max(0, roundRupees(grossEarnings - totalEmpDeductions));
      const totalEmpEmployerCost = roundRupees(epf.totalEmployerCost + esi.erEsi + lwf.erLwf);
      const monthlyCtc = roundRupees(grossEarnings + totalEmpEmployerCost);
      const workspaceId = currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null;

      computedEntries.push({
        empWorkspaceId: workspaceId,
        slipData: {
          employeeId: emp.id,
          payPeriod: period.monthLabel,
          year: period.year,
          monthNumber: period.monthNumber,
          totalCalendarDays: period.totalCalendarDays,
          paidDays,
          lopDays,
          overtimeHours,
          baseSalary: basicPay,
          daAmount: daPay,
          hraAmount: hraPay,
          conveyanceAmount: conveyancePay,
          medicalAmount: medicalPay,
          specialAllowanceAmount: specialAllowance,
          allowances: nonBasicAllowances,
          overtimeAmount,
          bonusAmount,
          arrearsAmount,
          reimbursementsAmount,
          grossEarnings,
          pfWages: epf.pfWages,
          esiWages: esi.esiWages,
          statutoryWages: secWage.statutoryWageBase,
          employeePf: epf.eeEpf12,
          vpfAmount: epf.vpfAmount,
          employerPf: epf.erEpfShare,
          employerEps: epf.erEpsShare,
          employerEdli: epf.erEdli05,
          pfAdminCharges: epf.erAdminCharges,
          employeeEsi: esi.eeEsi,
          employerEsi: esi.erEsi,
          professionalTax: pt.ptAmount,
          lwfEmployee: lwf.eeLwf,
          lwfEmployer: lwf.erLwf,
          taxDeductions: taxRes.monthlyTds,
          insurance: esi.eeEsi,
          advanceRecovery,
          loanRecovery,
          lwpDeduction,
          otherDeductions,
          totalDeductions: totalEmpDeductions,
          totalEmployerContributions: totalEmpEmployerCost,
          monthlyCtc,
          annualCtc: activeStruct?.annualCtc ?? emp.salary ?? monthlyCtc * 12,
          netSalary,
          earningsBreakdown: {
            basicPay,
            daPay,
            hraPay,
            conveyancePay,
            medicalPay,
            specialAllowance,
            otherAllowances,
            overtimeAmount,
            bonusAmount,
            arrearsAmount,
            reimbursementsAmount,
          },
          deductionsBreakdown: {
            employeePf: epf.eeEpf12,
            vpfAmount: epf.vpfAmount,
            employeeEsi: esi.eeEsi,
            professionalTax: pt.ptAmount,
            lwfEmployee: lwf.eeLwf,
            tds: taxRes.monthlyTds,
            advanceRecovery,
            loanRecovery,
            otherDeductions,
          },
          employerBreakdown: {
            erEpfShare: epf.erEpfShare,
            erEpsShare: epf.erEpsShare,
            erEdli05: epf.erEdli05,
            erAdminCharges: epf.erAdminCharges,
            employerEsi: esi.erEsi,
            lwfEmployer: lwf.erLwf,
          },
          appliedRuleSnapshot: ruleSnapshotSummary[branchState],
          panMasked: emp.panMasked || null,
          uanNumber: emp.uanNumber || null,
          esiIpNumber: emp.esiIpNumber || null,
          bankAccountMasked: emp.bankAccountMasked || null,
          ifscCode: emp.ifscCode || null,
          status: 'ISSUED',
          paymentStatus: 'PENDING',
          workspaceId,
        },
        pfData:
          emp.pfApplicable && epf.pfWages > 0
            ? {
                employeeId: emp.id,
                month: period.monthNumber,
                year: period.year,
                uanNumber: emp.uanNumber || null,
                pfMemberId: emp.pfMemberId || null,
                grossWages: grossEarnings,
                pfWages: epf.pfWages,
                epsWages: epf.epsWages,
                edliWages: epf.edliWages,
                eeEpf12: epf.eeEpf12,
                vpfAmount: epf.vpfAmount,
                erEpfShare: epf.erEpfShare,
                erEpsShare: epf.erEpsShare,
                erEdli05: epf.erEdli05,
                erAdminCharges: epf.erAdminCharges,
                ncpDays: lopDays,
                appliedRuleId: epf.appliedRuleId || null,
                workspaceId,
              }
            : null,
        esiData: esi.isEligible
          ? {
              employeeId: emp.id,
              month: period.monthNumber,
              year: period.year,
              esiIpNumber: emp.esiIpNumber || null,
              contributionPeriod: esi.contributionPeriod,
              esiWages: esi.esiWages,
              eeEsi: esi.eeEsi,
              erEsi: esi.erEsi,
              totalEsi: esi.totalEsi,
              ipDays: paidDays,
              isContinuationBenefit: esi.isContinuationBenefit,
              isPwdCeilingApplied: esi.isPwdCeilingApplied,
              appliedRuleId: esi.appliedRuleId || null,
              workspaceId,
            }
          : null,
        ptData: {
          employeeId: emp.id,
          branchId: emp.branchId || null,
          state: branchState,
          month: period.monthNumber,
          year: period.year,
          periodType: pt.periodType,
          grossWages: grossEarnings,
          ptWages: pt.basisWages,
          ptAmount: pt.ptAmount,
          isExempt: pt.isExempt,
          exemptionReason: pt.exemptionReason || null,
          appliedRuleId: pt.appliedRuleId || null,
          workspaceId,
        },
        lwfData: lwf.isApplicable
          ? {
              employeeId: emp.id,
              branchId: emp.branchId || null,
              state: branchState,
              month: period.monthNumber,
              year: period.year,
              frequency: lwf.frequency,
              eeLwf: lwf.eeLwf,
              erLwf: lwf.erLwf,
              totalLwf: lwf.totalLwf,
              isApplicable: lwf.isApplicable,
              appliedRuleId: lwf.appliedRuleId || null,
              workspaceId,
            }
          : null,
        taxData: {
          employeeId: emp.id,
          financialYear: period.financialYear,
          month: period.monthNumber,
          year: period.year,
          quarter: period.quarter,
          regime: taxRes.regime,
          projectedAnnualGross: taxRes.projectedAnnualGross,
          standardDeduction: taxRes.standardDeduction,
          exemptionsTotal: taxRes.exemptionsTotal,
          chapter6ADeductions: taxRes.chapter6ADeductions,
          taxableIncome: taxRes.taxableIncome,
          slabTax: taxRes.slabTax,
          rebateAmount: taxRes.rebateAmount,
          surcharge: taxRes.surcharge,
          healthEducationCess: taxRes.healthEducationCess,
          annualTaxLiability: taxRes.annualTaxLiability,
          tdsDeductedYtd,
          monthlyTds: taxRes.monthlyTds,
          appliedRuleId: taxRes.appliedRuleId || null,
          calculationBreakdown: taxRes.slabBreakdown as any,
          workspaceId,
        },
      });

      // Accumulate batch totals
      totalCtc += monthlyCtc;
      totalGross += grossEarnings;
      totalDeductions += totalEmpDeductions;
      totalEmployerContributions += totalEmpEmployerCost;
      totalNet += netSalary;
      totalEmployeePf += epf.eeEpf12 + epf.vpfAmount;
      totalEmployerPf += epf.erEpfShare + epf.erAdminCharges;
      totalEps += epf.erEpsShare;
      totalEdli += epf.erEdli05;
      totalEmployeeEsi += esi.eeEsi;
      totalEmployerEsi += esi.erEsi;
      totalPt += pt.ptAmount;
      totalLwf += lwf.eeLwf + lwf.erLwf;
      totalTds += taxRes.monthlyTds;
    }

    const runResult = await this.prisma.$transaction(
      async (tx) => {
        // If regenerating an unapproved run, purge previous draft calculations & payslips cleanly
        let runRecord: any;
        if (existingRun) {
          await tx.hrmPfRecord.deleteMany({ where: { payrollRunId: existingRun.id } });
          await tx.hrmEsiRecord.deleteMany({ where: { payrollRunId: existingRun.id } });
          await tx.hrmPtRecord.deleteMany({ where: { payrollRunId: existingRun.id } });
          await tx.hrmLwfRecord.deleteMany({ where: { payrollRunId: existingRun.id } });
          await tx.hrmTaxCalculation.deleteMany({ where: { payrollRunId: existingRun.id } });
          await tx.hrmPayslip.deleteMany({ where: { payrollRunId: existingRun.id } });
          runRecord = existingRun;
        } else {
          runRecord = await tx.hrmPayrollRun.create({
            data: {
              month: period.monthLabel,
              year: period.year,
              monthNumber: period.monthNumber,
              periodCode: period.periodCode,
              financialYear: period.financialYear,
              branchId: branchIdFilter,
              payPeriodStart: period.payPeriodStart,
              payPeriodEnd: period.payPeriodEnd,
              status: 'GENERATED',
              executedDate: new Date(),
              workspaceId: currentUser?.activeWorkspaceId ?? null,
            },
          });
        }

        const pfRows: any[] = [];
        const esiRows: any[] = [];
        const ptRows: any[] = [];
        const lwfRows: any[] = [];
        const taxRows: any[] = [];

        for (const entry of computedEntries) {
          const slip = await tx.hrmPayslip.create({
            data: {
              payrollRunId: runRecord.id,
              ...entry.slipData,
            },
          });

          if (entry.pfData) {
            pfRows.push({ payrollRunId: runRecord.id, payslipId: slip.id, ...entry.pfData });
          }
          if (entry.esiData) {
            esiRows.push({ payrollRunId: runRecord.id, payslipId: slip.id, ...entry.esiData });
          }
          ptRows.push({ payrollRunId: runRecord.id, payslipId: slip.id, ...entry.ptData });
          if (entry.lwfData) {
            lwfRows.push({ payrollRunId: runRecord.id, payslipId: slip.id, ...entry.lwfData });
          }
          taxRows.push({ payrollRunId: runRecord.id, ...entry.taxData });
        }

        if (pfRows.length > 0) await tx.hrmPfRecord.createMany({ data: pfRows });
        if (esiRows.length > 0) await tx.hrmEsiRecord.createMany({ data: esiRows });
        if (ptRows.length > 0) await tx.hrmPtRecord.createMany({ data: ptRows });
        if (lwfRows.length > 0) await tx.hrmLwfRecord.createMany({ data: lwfRows });
        if (taxRows.length > 0) await tx.hrmTaxCalculation.createMany({ data: taxRows });

        return tx.hrmPayrollRun.update({
          where: { id: runRecord.id },
          data: {
            status: 'GENERATED',
            executedDate: new Date(),
            employeeCount: eligibleEmployees.length,
            totalCtc,
            totalGross,
            totalDeductions,
            totalEmployerContributions,
            totalNet,
            totalEmployeePf,
            totalEmployerPf,
            totalEps,
            totalEdli,
            totalEmployeeEsi,
            totalEmployerEsi,
            totalPt,
            totalLwf,
            totalTds,
            ruleSnapshotJson: ruleSnapshotSummary,
          },
        });
      },
      { maxWait: 15000, timeout: 60000 },
    );

    await this.auditHelper.logAction({
      action: 'PROCESS_PAYROLL',
      entityType: 'HrmPayrollRun',
      entityId: runResult.id,
      entityName: `${period.monthLabel} (${eligibleEmployees.length} employees, Net ₹${runResult.totalNet})`,
      user: currentUser,
    });

    return runResult;
  }

  async submitForApproval(id: string, dto: PayrollWorkflowActionDto, currentUser?: any) {
    const run = await this.prisma.hrmPayrollRun.findFirst({ where: { id, isDeleted: false } });
    if (!run) throw new NotFoundException(`Payroll run ${id} not found`);
    if (!['DRAFT', 'GENERATED', 'PROCESSED'].includes(run.status)) {
      throw new BadRequestException(`Cannot submit payroll in ${run.status} state`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.hrmPayrollRun.update({
        where: { id },
        data: {
          status: 'PENDING_APPROVAL',
          submittedBy: currentUser?.email || currentUser?.name || 'Payroll Admin',
        },
      });
      await tx.hrmApprovalRequest.create({
        data: {
          module: 'PAYROLL_RUN',
          entityId: run.id,
          title: `Payroll Run Approval — ${run.month} (${run.employeeCount} staff, Net ₹${run.totalNet.toLocaleString('en-IN')})`,
          requesterName: currentUser?.name || currentUser?.email || 'Payroll Admin',
          requestedByUserId: currentUser?.id ?? null,
          approverRole: 'SUPER_ADMIN',
          status: 'PENDING',
          remarks: dto?.remarks || null,
          workspaceId: run.workspaceId,
        },
      });
      return r;
    });

    await this.auditHelper.logAction({
      action: 'SUBMIT',
      entityType: 'HrmPayrollRun',
      entityId: id,
      entityName: run.month,
      user: currentUser,
    });
    return updated;
  }

  async approveRun(id: string, dto: PayrollWorkflowActionDto, currentUser?: any) {
    const run = await this.prisma.hrmPayrollRun.findFirst({ where: { id, isDeleted: false } });
    if (!run) throw new NotFoundException(`Payroll run ${id} not found`);
    if (['LOCKED', 'PAID'].includes(run.status)) {
      throw new BadRequestException(`Payroll run is already ${run.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.hrmPayrollRun.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedBy: currentUser?.email || currentUser?.name || 'Admin',
          approvedAt: new Date(),
        },
      });
      await tx.hrmApprovalRequest.updateMany({
        where: { module: 'PAYROLL_RUN', entityId: id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          approverUserId: currentUser?.id ?? null,
          remarks: dto?.remarks || 'Payroll approved',
          decidedAt: new Date(),
        },
      });
      return r;
    });

    await this.auditHelper.logAction({
      action: 'APPROVE',
      entityType: 'HrmPayrollRun',
      entityId: id,
      entityName: run.month,
      user: currentUser,
    });
    return updated;
  }

  async lockRun(id: string, currentUser?: any) {
    const run = await this.prisma.hrmPayrollRun.findFirst({
      where: { id, isDeleted: false },
      include: { payslips: true },
    });
    if (!run) throw new NotFoundException(`Payroll run ${id} not found`);
    if (run.status !== 'APPROVED') {
      throw new BadRequestException('Payroll run must be APPROVED before locking');
    }

    const periodCode = run.periodCode || '';
    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.hrmPayrollRun.update({
        where: { id },
        data: {
          status: 'LOCKED',
          lockedBy: currentUser?.email || currentUser?.name || 'Admin',
          lockedAt: new Date(),
        },
      });

      await tx.hrmPayslip.updateMany({
        where: { payrollRunId: id },
        data: { isLocked: true, status: 'LOCKED' },
      });

      // Settle EMI deductions permanently against Loan/Advance balances upon locking
      for (const slip of run.payslips) {
        const totalRecovered = (slip.advanceRecovery || 0) + (slip.loanRecovery || 0);
        if (totalRecovered <= 0) continue;

        const loans = await tx.hrmEmployeeLoanAdvance.findMany({
          where: {
            employeeId: slip.employeeId,
            status: 'ACTIVE',
            ...(periodCode ? { startMonth: { lte: periodCode } } : {}),
            remainingBalance: { gt: 0 },
          },
          orderBy: { createdAt: 'asc' },
        });
        for (const ln of loans) {
          const deduction = Math.min(ln.emiAmount, ln.remainingBalance);
          const nextRemaining = Math.max(0, roundRupees(ln.remainingBalance - deduction));
          await tx.hrmEmployeeLoanAdvance.update({
            where: { id: ln.id },
            data: {
              totalRepaid: roundRupees(ln.totalRepaid + deduction),
              remainingBalance: nextRemaining,
              status: nextRemaining <= 0 ? 'COMPLETED' : 'ACTIVE',
            },
          });
        }
      }

      return r;
    }, { maxWait: 15000, timeout: 60000 });

    await this.auditHelper.logAction({
      action: 'LOCK',
      entityType: 'HrmPayrollRun',
      entityId: id,
      entityName: run.month,
      user: currentUser,
    });
    return updated;
  }

  async markRunPaid(id: string, dto: PayrollWorkflowActionDto, currentUser?: any) {
    const run = await this.prisma.hrmPayrollRun.findFirst({ where: { id, isDeleted: false } });
    if (!run) throw new NotFoundException(`Payroll run ${id} not found`);
    if (run.status !== 'LOCKED' && run.status !== 'APPROVED') {
      throw new BadRequestException('Payroll run must be LOCKED (or APPROVED) before marking PAID');
    }

    const paidAt = dto?.paymentDate ? new Date(dto.paymentDate) : new Date();
    const paymentRef = dto?.paymentReference || `NEFT-${run.periodCode || run.id.slice(0, 6)}-${Date.now()}`;

    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.hrmPayrollRun.update({
        where: { id },
        data: {
          status: 'PAID',
          paymentRef,
          paidAt,
          lockedAt: run.lockedAt || paidAt,
        },
      });

      await tx.hrmPayslip.updateMany({
        where: { payrollRunId: id },
        data: {
          status: 'PAID',
          paymentStatus: 'PAID',
          paymentDate: paidAt,
          paymentReference: paymentRef,
          isLocked: true,
        },
      });

      if (run.payPeriodStart && run.payPeriodEnd) {
        await tx.hrmOvertimeRecord.updateMany({
          where: {
            status: 'APPROVED',
            date: { gte: run.payPeriodStart, lte: run.payPeriodEnd },
          },
          data: { status: 'PAID' },
        });
      }

      return r;
    });

    await this.auditHelper.logAction({
      action: 'PAY',
      entityType: 'HrmPayrollRun',
      entityId: id,
      entityName: `${run.month} (${paymentRef})`,
      user: currentUser,
    });
    return updated;
  }

  async getBankAdvice(runId: string) {
    const run = await this.prisma.hrmPayrollRun.findFirst({
      where: { id: runId, isDeleted: false },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
                employeeNumber: true,
                firstName: true,
                lastName: true,
                bankName: true,
                bankBranch: true,
                accountHolderName: true,
                bankAccountMasked: true,
                ifscCode: true,
              },
            },
          },
          orderBy: { employee: { employeeNumber: 'asc' } },
        },
      },
    });
    if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);

    const rows = run.payslips.map((s) => ({
      employeeId: s.employeeId,
      employeeNumber: s.employee.employeeNumber,
      beneficiaryName:
        s.employee.accountHolderName ||
        `${s.employee.firstName} ${s.employee.lastName}`.trim(),
      bankName: s.employee.bankName || 'Not Specified',
      bankBranch: s.employee.bankBranch || null,
      bankAccountMasked: s.bankAccountMasked || s.employee.bankAccountMasked || 'Not Configured',
      ifscCode: s.ifscCode || s.employee.ifscCode || '—',
      netPayable: s.netSalary,
      paymentStatus: s.paymentStatus,
      paymentReference: s.paymentReference || run.paymentRef || null,
    }));

    return {
      payrollRunId: run.id,
      month: run.month,
      periodCode: run.periodCode,
      status: run.status,
      totalEmployees: rows.length,
      totalNetDisbursement: run.totalNet,
      data: rows,
    };
  }
}
