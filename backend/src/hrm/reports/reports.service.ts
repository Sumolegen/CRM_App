import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { roundRupees } from '../common/indian-payroll-calculator';

export type HrmReportType =
  | 'employee_master'
  | 'department_wise'
  | 'joining_report'
  | 'exit_report'
  | 'probation_report'
  | 'contract_expiry'
  | 'daily_attendance'
  | 'monthly_attendance'
  | 'late_arrivals'
  | 'absenteeism'
  | 'overtime_report'
  | 'leave_summary'
  | 'monthly_payroll'
  | 'salary_register'
  | 'bank_transfer_advice'
  | 'deduction_report'
  | 'employer_contribution_report'
  | 'ctc_report'
  | 'payroll_reconciliation'
  | 'pf_contribution'
  | 'esi_contribution'
  | 'pt_report'
  | 'lwf_report'
  | 'tds_report'
  | 'gratuity_report'
  | 'bonus_report'
  | 'minimum_wages_report'
  | 'compliance_register';

export interface GeneratedReportResult {
  type: HrmReportType;
  title: string;
  category: 'EMPLOYEE' | 'ATTENDANCE' | 'PAYROLL' | 'STATUTORY';
  generatedAt: string;
  periodLabel: string;
  disclaimer: string;
  columns: Array<{ key: string; label: string; isCurrency?: boolean; isNumeric?: boolean }>;
  rows: Record<string, any>[];
  totals?: Record<string, number>;
}

const STATUTORY_DISCLAIMER =
  'Generated from CRM Indian HRMS ledger for internal audit & official portal preparation. Does NOT constitute a completed government filing unless official TRRN / Challan / Acknowledgement # is verified.';

@Injectable()
export class HrmReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private workspaceFilter(user?: any) {
    if (!user?.activeWorkspaceId) return {};
    return { OR: [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }] };
  }

  private fmtDate(d?: Date | string | null): string {
    if (!d) return '';
    return new Date(d).toISOString().split('T')[0];
  }

  private escapeCsv(val: any): string {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  private escapeXml(val: any): string {
    const str = val === null || val === undefined ? '' : String(val);
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private getCurrentIndianFy(month: number, year: number): string {
    return month >= 4
      ? `${year}-${String(year + 1).slice(-2)}`
      : `${year - 1}-${String(year).slice(-2)}`;
  }

  // ==================== EXECUTIVE SUMMARY ENDPOINTS (LIVE DB) ====================

  async getHeadcount(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const [employees, departments] = await Promise.all([
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, ...wsFilter },
        select: { id: true, status: true, joiningDate: true, departmentId: true, department: { select: { name: true } } },
      }),
      this.prisma.hrmDepartment.count({ where: { isDeleted: false, ...wsFilter } }),
    ]);

    const qStart = new Date();
    qStart.setMonth(qStart.getMonth() - 3);

    const map = new Map<string, { department: string; count: number; newHiresThisQuarter: number }>();
    for (const e of employees) {
      const dept = e.department?.name || 'Unassigned';
      const cur = map.get(dept) || { department: dept, count: 0, newHiresThisQuarter: 0 };
      cur.count += 1;
      if (e.joiningDate && new Date(e.joiningDate) >= qStart) cur.newHiresThisQuarter += 1;
      map.set(dept, cur);
    }

    const totalEmployees = employees.length;
    const activeEmployees = employees.filter((e) => e.status === 'ACTIVE' || e.status === 'ON_LEAVE').length;

    return {
      period: `${new Date().getFullYear()} YTD`,
      totalEmployees,
      activeEmployees,
      departmentCount: departments,
      breakdown: Array.from(map.values()).sort((a, b) => b.count - a.count),
    };
  }

  async getTurnover(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const [totalCount, exits] = await Promise.all([
      this.prisma.hrmEmployee.count({ where: { isDeleted: false, ...wsFilter } }),
      this.prisma.hrmExitRecord.findMany({
        where: { resignationDate: { gte: yearStart }, ...wsFilter },
        select: { exitType: true },
      }),
    ]);

    const voluntaryDepartures = exits.filter((e) => e.exitType === 'RESIGNATION').length;
    const involuntaryDepartures = exits.filter((e) => e.exitType === 'TERMINATION').length;
    const annualizedTurnoverPercent =
      totalCount > 0 ? Number(((exits.length / totalCount) * 100).toFixed(1)) : 0;

    return {
      annualizedTurnoverPercent,
      voluntaryDepartures,
      involuntaryDepartures,
      totalExitsYtd: exits.length,
      retentionScore:
        annualizedTurnoverPercent <= 5 ? 'EXCELLENT' : annualizedTurnoverPercent <= 12 ? 'HEALTHY' : 'WATCH',
    };
  }

  async getAttendanceSummary(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [activeCount, todayPresent, onLeave, monthRecords, approvedLeaves] = await Promise.all([
      this.prisma.hrmEmployee.count({ where: { isDeleted: false, status: 'ACTIVE', ...wsFilter } }),
      this.prisma.hrmAttendance.count({
        where: { date: { gte: today }, status: { in: ['PRESENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME'] }, ...wsFilter },
      }),
      this.prisma.hrmEmployee.count({ where: { isDeleted: false, status: 'ON_LEAVE', ...wsFilter } }),
      this.prisma.hrmAttendance.findMany({
        where: { date: { gte: monthStart }, ...wsFilter },
        select: { status: true, overtimeHours: true },
      }),
      this.prisma.hrmLeaveRequest.findMany({
        where: { status: 'APPROVED', startDate: { gte: monthStart }, ...wsFilter },
        select: { totalDays: true },
      }),
    ]);

    const presentOrWfh = monthRecords.filter((r) => ['PRESENT', 'LATE', 'WORK_FROM_HOME'].includes(r.status)).length;
    const wfhCount = monthRecords.filter((r) => r.status === 'WORK_FROM_HOME').length;
    const rate =
      monthRecords.length > 0
        ? Number(((presentOrWfh / monthRecords.length) * 100).toFixed(1))
        : activeCount > 0
          ? Number(((todayPresent / activeCount) * 100).toFixed(1))
          : 0;

    return {
      averageAttendanceRate: rate,
      attendanceRate: `${rate}%`,
      todayPresent,
      onLeave,
      leavesTotalDaysMonth: approvedLeaves.reduce((s, l) => s + Number(l.totalDays || 0), 0),
      remoteWorkRatioPercent:
        monthRecords.length > 0 ? Number(((wfhCount / monthRecords.length) * 100).toFixed(1)) : 0,
    };
  }

  async getPayrollSummary(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const runs = await this.prisma.hrmPayrollRun.findMany({
      where: { isDeleted: false, ...wsFilter },
      orderBy: [{ year: 'desc' }, { monthNumber: 'desc' }, { createdAt: 'desc' }],
      take: 12,
    });

    const latest = runs[0];
    const ytdTotal = runs.reduce((s, r) => s + Number(r.totalGross || 0), 0);
    const monthlyAverageSpend = runs.length > 0 ? roundRupees(ytdTotal / runs.length) : 0;
    const latestEmpCount = latest?.employeeCount || 1;
    const averageSalary = latest ? roundRupees((latest.totalGross || 0) / latestEmpCount) : 0;
    const employerContribs = latest ? latest.totalEmployerContributions || 0 : 0;
    const benefitsRatioOfGross =
      latest && latest.totalGross > 0
        ? Number(((employerContribs / latest.totalGross) * 100).toFixed(1))
        : 0;

    return {
      latestMonth: latest?.month || 'None',
      monthlyTotal: latest?.totalGross || 0,
      monthlyNetTotal: latest?.totalNet || 0,
      annualizedPayrollExpense: roundRupees(monthlyAverageSpend * 12),
      monthlyAverageSpend,
      averageSalary,
      benefitsRatioOfGross,
      currency: 'INR',
    };
  }

  async getDiversity(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const [employees, branchesCount] = await Promise.all([
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, ...wsFilter },
        select: { gender: true },
      }),
      this.prisma.hrmBranch.count({ where: { isDeleted: false, ...wsFilter } }),
    ]);

    const total = employees.length || 1;
    const female = employees.filter((e) => (e.gender || '').toUpperCase().startsWith('F')).length;
    const male = employees.filter((e) => (e.gender || '').toUpperCase().startsWith('M')).length;
    const other = Math.max(0, employees.length - female - male);

    return {
      genderDistribution: {
        female: Number(((female / total) * 100).toFixed(1)),
        male: Number(((male / total) * 100).toFixed(1)),
        nonBinaryOrDisclose: Number(((other / total) * 100).toFixed(1)),
      },
      branchesCount,
    };
  }

  // ==================== FULL MODULE 24 REPORT ENGINE ====================

  async generateReport(query: any, currentUser?: any): Promise<GeneratedReportResult> {
    const type = (query?.type || 'employee_master') as HrmReportType;
    const now = new Date();
    const month = Number(query?.month) || now.getMonth() + 1;
    const year = Number(query?.year) || now.getFullYear();
    const financialYear = query?.financialYear || this.getCurrentIndianFy(month, year);
    const state = query?.state && query.state !== 'ALL' ? query.state : undefined;
    const branchId = query?.branchId || undefined;
    const departmentId = query?.departmentId || undefined;
    const fromDate = query?.fromDate ? new Date(query.fromDate) : new Date(year, month - 1, 1);
    const toDate = query?.toDate ? new Date(query.toDate) : new Date(year, month, 0, 23, 59, 59);
    const wsFilter = this.workspaceFilter(currentUser);
    const periodLabel = `${new Date(year, month - 1, 1).toLocaleString('en-IN', { month: 'short' })} ${year}`;

    const empWhere: any = {
      isDeleted: false,
      ...wsFilter,
      ...(branchId ? { branchId } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(state ? { branch: { state } } : {}),
    };

    // 1. EMPLOYEE REPORTS
    if (type === 'employee_master') {
      const emps = await this.prisma.hrmEmployee.findMany({
        where: empWhere,
        include: { department: true, designation: true, branch: true },
        orderBy: { employeeNumber: 'asc' },
      });
      return {
        type,
        title: 'Employee Master Register (DPDP Masked Statutory Info)',
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee Name' },
          { key: 'department', label: 'Department' },
          { key: 'designation', label: 'Designation' },
          { key: 'branch', label: 'Branch (State)' },
          { key: 'employmentCategory', label: 'Category' },
          { key: 'joiningDate', label: 'Date of Joining' },
          { key: 'status', label: 'Status' },
          { key: 'panMasked', label: 'PAN (Masked)' },
          { key: 'uanNumber', label: 'UAN' },
          { key: 'annualCtc', label: 'Annual CTC', isCurrency: true },
        ],
        rows: emps.map((e) => ({
          employeeNumber: e.employeeNumber,
          fullName: `${e.firstName} ${e.lastName}`.trim(),
          department: e.department?.name || '—',
          designation: e.designation?.title || '—',
          branch: e.branch ? `${e.branch.name} (${e.branch.state})` : '—',
          employmentCategory: e.employmentCategory,
          joiningDate: this.fmtDate(e.joiningDate),
          status: e.status,
          panMasked: e.panMasked || '—',
          uanNumber: e.uanNumber || '—',
          annualCtc: e.salary || 0,
        })),
      };
    }

    if (type === 'department_wise') {
      const emps = await this.prisma.hrmEmployee.findMany({
        where: empWhere,
        include: { department: true },
      });
      const groups = new Map<string, { department: string; total: number; active: number; totalCtc: number }>();
      for (const e of emps) {
        const dName = e.department?.name || 'Unassigned';
        const cur = groups.get(dName) || { department: dName, total: 0, active: 0, totalCtc: 0 };
        cur.total += 1;
        if (e.status === 'ACTIVE' || e.status === 'ON_LEAVE') cur.active += 1;
        cur.totalCtc += Number(e.salary || 0);
        groups.set(dName, cur);
      }
      const rows = Array.from(groups.values()).map((g) => ({
        department: g.department,
        totalEmployees: g.total,
        activeEmployees: g.active,
        totalAnnualCtc: roundRupees(g.totalCtc),
        avgAnnualCtc: g.total > 0 ? roundRupees(g.totalCtc / g.total) : 0,
      }));
      return {
        type,
        title: 'Department-Wise Workforce & Compensation Report',
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'department', label: 'Department' },
          { key: 'totalEmployees', label: 'Total Headcount', isNumeric: true },
          { key: 'activeEmployees', label: 'Active Staff', isNumeric: true },
          { key: 'totalAnnualCtc', label: 'Annual CTC Pool', isCurrency: true },
          { key: 'avgAnnualCtc', label: 'Average CTC', isCurrency: true },
        ],
        rows,
      };
    }

    if (type === 'joining_report') {
      const emps = await this.prisma.hrmEmployee.findMany({
        where: { ...empWhere, joiningDate: { gte: fromDate, lte: toDate } },
        include: { department: true, designation: true, branch: true },
        orderBy: { joiningDate: 'desc' },
      });
      return {
        type,
        title: `New Joiners Report (${this.fmtDate(fromDate)} to ${this.fmtDate(toDate)})`,
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee Name' },
          { key: 'department', label: 'Department' },
          { key: 'designation', label: 'Designation' },
          { key: 'branch', label: 'Branch' },
          { key: 'joiningDate', label: 'Joining Date' },
          { key: 'employmentCategory', label: 'Category' },
        ],
        rows: emps.map((e) => ({
          employeeNumber: e.employeeNumber,
          fullName: `${e.firstName} ${e.lastName}`.trim(),
          department: e.department?.name || '—',
          designation: e.designation?.title || '—',
          branch: e.branch?.name || '—',
          joiningDate: this.fmtDate(e.joiningDate),
          employmentCategory: e.employmentCategory,
        })),
      };
    }

    if (type === 'exit_report') {
      const exits = await this.prisma.hrmExitRecord.findMany({
        where: wsFilter,
        include: {
          employee: { include: { department: true, branch: true } },
          settlement: true,
        },
        orderBy: { resignationDate: 'desc' },
      });
      return {
        type,
        title: 'Employee Separation & Full & Final Settlement Exit Report',
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee Name' },
          { key: 'department', label: 'Department' },
          { key: 'exitType', label: 'Exit Type' },
          { key: 'resignationDate', label: 'Resignation Date' },
          { key: 'lastWorkingDay', label: 'Last Working Day' },
          { key: 'status', label: 'Exit Status' },
          { key: 'netFnf', label: 'Net F&F Settlement', isCurrency: true },
        ],
        rows: exits.map((ex) => ({
          employeeNumber: ex.employee.employeeNumber,
          fullName: `${ex.employee.firstName} ${ex.employee.lastName}`.trim(),
          department: ex.employee.department?.name || '—',
          exitType: ex.exitType,
          resignationDate: this.fmtDate(ex.resignationDate),
          lastWorkingDay: this.fmtDate(ex.approvedLastDay || ex.requestedLastDay),
          status: ex.status,
          netFnf: ex.settlement?.netSettlementAmount || 0,
        })),
      };
    }

    if (type === 'probation_report') {
      const emps = await this.prisma.hrmEmployee.findMany({
        where: { ...empWhere, employmentStatusDetail: 'PROBATION' },
        include: { department: true, branch: true },
        orderBy: { probationEndDate: 'asc' },
      });
      return {
        type,
        title: 'Employees on Probation Report',
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee Name' },
          { key: 'department', label: 'Department' },
          { key: 'joiningDate', label: 'Joining Date' },
          { key: 'probationMonths', label: 'Probation (Months)', isNumeric: true },
          { key: 'probationEndDate', label: 'Probation Due Date' },
        ],
        rows: emps.map((e) => ({
          employeeNumber: e.employeeNumber,
          fullName: `${e.firstName} ${e.lastName}`.trim(),
          department: e.department?.name || '—',
          joiningDate: this.fmtDate(e.joiningDate),
          probationMonths: e.probationMonths,
          probationEndDate: this.fmtDate(e.probationEndDate),
        })),
      };
    }

    if (type === 'contract_expiry') {
      const emps = await this.prisma.hrmEmployee.findMany({
        where: { ...empWhere, contractEndDate: { not: null } },
        include: { department: true, branch: true },
        orderBy: { contractEndDate: 'asc' },
      });
      return {
        type,
        title: 'Fixed-Term & Contract Expiry Tracker',
        category: 'EMPLOYEE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee Name' },
          { key: 'employmentCategory', label: 'Category' },
          { key: 'department', label: 'Department' },
          { key: 'contractStartDate', label: 'Contract Start' },
          { key: 'contractEndDate', label: 'Contract End' },
          { key: 'daysRemaining', label: 'Days Remaining', isNumeric: true },
        ],
        rows: emps.map((e) => ({
          employeeNumber: e.employeeNumber,
          fullName: `${e.firstName} ${e.lastName}`.trim(),
          employmentCategory: e.employmentCategory,
          department: e.department?.name || '—',
          contractStartDate: this.fmtDate(e.contractStartDate),
          contractEndDate: this.fmtDate(e.contractEndDate),
          daysRemaining: e.contractEndDate
            ? Math.ceil((new Date(e.contractEndDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            : 0,
        })),
      };
    }

    // 2. ATTENDANCE & LEAVE REPORTS
    if (
      type === 'daily_attendance' ||
      type === 'monthly_attendance' ||
      type === 'late_arrivals' ||
      type === 'absenteeism'
    ) {
      const dayStart = new Date(now);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);
      const rangeStart = type === 'daily_attendance' ? dayStart : new Date(year, month - 1, 1);
      const rangeEnd = type === 'daily_attendance' ? dayEnd : new Date(year, month, 0, 23, 59, 59);

      const attWhere: any = {
        date: { gte: rangeStart, lte: rangeEnd },
        ...wsFilter,
        ...(type === 'late_arrivals' ? { OR: [{ status: 'LATE' }, { lateMinutes: { gt: 0 } }] } : {}),
        ...(type === 'absenteeism' ? { status: 'ABSENT' } : {}),
      };

      const logs = await this.prisma.hrmAttendance.findMany({
        where: attWhere,
        include: { employee: { include: { department: true, branch: true } } },
        orderBy: { date: 'desc' },
        take: 500,
      });

      return {
        type,
        title:
          type === 'daily_attendance'
            ? 'Daily Attendance Register'
            : type === 'late_arrivals'
              ? `Late Arrivals Report — ${periodLabel}`
              : type === 'absenteeism'
                ? `Absenteeism Report — ${periodLabel}`
                : `Monthly Attendance Register — ${periodLabel}`,
        category: 'ATTENDANCE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'department', label: 'Department' },
          { key: 'status', label: 'Status' },
          { key: 'totalHours', label: 'Worked Hrs', isNumeric: true },
          { key: 'lateMinutes', label: 'Late Mins', isNumeric: true },
          { key: 'overtimeHours', label: 'OT Hrs', isNumeric: true },
          { key: 'method', label: 'Source' },
        ],
        rows: logs.map((l) => ({
          date: this.fmtDate(l.date),
          employeeNumber: l.employee.employeeNumber,
          fullName: `${l.employee.firstName} ${l.employee.lastName}`.trim(),
          department: l.employee.department?.name || '—',
          status: l.status,
          totalHours: l.totalHours ?? 0,
          lateMinutes: l.lateMinutes ?? 0,
          overtimeHours: l.overtimeHours ?? 0,
          method: l.method,
        })),
      };
    }

    if (type === 'overtime_report') {
      const ot = await this.prisma.hrmOvertimeRecord.findMany({
        where: { date: { gte: fromDate, lte: toDate }, ...wsFilter },
        include: { employee: { include: { department: true } } },
        orderBy: { date: 'desc' },
      });
      return {
        type,
        title: `Overtime Compliance Register (2x Statutory Multiplier) — ${periodLabel}`,
        category: 'ATTENDANCE',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'dayType', label: 'Day Type' },
          { key: 'overtimeHours', label: 'OT Hours', isNumeric: true },
          { key: 'multiplier', label: 'Rate Multiplier', isNumeric: true },
          { key: 'calculatedAmount', label: 'OT Payable', isCurrency: true },
          { key: 'status', label: 'Approval Status' },
        ],
        rows: ot.map((o) => ({
          date: this.fmtDate(o.date),
          employeeNumber: o.employee.employeeNumber,
          fullName: `${o.employee.firstName} ${o.employee.lastName}`.trim(),
          dayType: o.overtimeType,
          overtimeHours: o.overtimeHours,
          multiplier: o.multiplier,
          calculatedAmount: o.overtimeAmount,
          status: o.status,
        })),
      };
    }

    if (type === 'leave_summary') {
      const balances = await this.prisma.hrmLeaveBalance.findMany({
        where: { year, ...wsFilter },
        include: {
          employee: { include: { department: true } },
          leaveType: true,
        },
        orderBy: [{ employee: { employeeNumber: 'asc' } }],
      });
      return {
        type,
        title: `Annual Leave Accrual, Usage & Balance Summary (${year})`,
        category: 'ATTENDANCE',
        generatedAt: now.toISOString(),
        periodLabel: String(year),
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'leaveCode', label: 'Leave Type' },
          { key: 'allocated', label: 'Allocated', isNumeric: true },
          { key: 'carriedForward', label: 'Carried Fwd', isNumeric: true },
          { key: 'used', label: 'Used', isNumeric: true },
          { key: 'encashed', label: 'Encashed', isNumeric: true },
          { key: 'balance', label: 'Closing Balance', isNumeric: true },
        ],
        rows: balances.map((b) => ({
          employeeNumber: b.employee.employeeNumber,
          fullName: `${b.employee.firstName} ${b.employee.lastName}`.trim(),
          leaveCode: `${b.leaveType.code} (${b.leaveType.name})`,
          allocated: b.allocated,
          carriedForward: b.carriedForward,
          used: b.used,
          encashed: b.encashed,
          balance: b.balance,
        })),
      };
    }

    // 3. PAYROLL REPORTS
    if (
      type === 'monthly_payroll' ||
      type === 'salary_register' ||
      type === 'bank_transfer_advice' ||
      type === 'deduction_report' ||
      type === 'employer_contribution_report' ||
      type === 'ctc_report'
    ) {
      const payslips = await this.prisma.hrmPayslip.findMany({
        where: {
          year,
          monthNumber: month,
          ...wsFilter,
          ...(branchId ? { employee: { branchId } } : {}),
        },
        include: { employee: { include: { department: true, branch: true } } },
        orderBy: { employee: { employeeNumber: 'asc' } },
      });

      if (type === 'bank_transfer_advice') {
        const rows = payslips.map((p) => ({
          employeeNumber: p.employee.employeeNumber,
          accountHolder: p.employee.accountHolderName || `${p.employee.firstName} ${p.employee.lastName}`.trim(),
          bankName: p.employee.bankName || 'On File',
          ifscCode: p.ifscCode || p.employee.ifscCode || '—',
          bankAccountMasked: p.bankAccountMasked || p.employee.bankAccountMasked || '—',
          netPayable: p.netSalary,
          paymentStatus: p.paymentStatus,
          paymentReference: p.paymentReference || 'PENDING',
        }));
        return {
          type,
          title: `NEFT / Bank Transfer Salary Advice — ${periodLabel}`,
          category: 'PAYROLL',
          generatedAt: now.toISOString(),
          periodLabel,
          disclaimer: STATUTORY_DISCLAIMER,
          columns: [
            { key: 'employeeNumber', label: 'Emp Code' },
            { key: 'accountHolder', label: 'Beneficiary Name' },
            { key: 'bankName', label: 'Bank' },
            { key: 'ifscCode', label: 'IFSC Code' },
            { key: 'bankAccountMasked', label: 'Account # (Masked)' },
            { key: 'netPayable', label: 'Net Transfer (₹)', isCurrency: true },
            { key: 'paymentStatus', label: 'Status' },
            { key: 'paymentReference', label: 'UTR Ref' },
          ],
          rows,
          totals: { netPayable: roundRupees(rows.reduce((s, r) => s + r.netPayable, 0)) },
        };
      }

      if (type === 'deduction_report') {
        const rows = payslips.map((p) => ({
          employeeNumber: p.employee.employeeNumber,
          fullName: `${p.employee.firstName} ${p.employee.lastName}`.trim(),
          eePf: p.employeePf + p.vpfAmount,
          eeEsi: p.employeeEsi,
          pt: p.professionalTax,
          lwf: p.lwfEmployee,
          tds: p.taxDeductions,
          loansAndLwp: p.loanRecovery + p.advanceRecovery + p.lwpDeduction,
          totalDeductions: p.totalDeductions,
        }));
        return {
          type,
          title: `Salary Deductions Breakdown Register — ${periodLabel}`,
          category: 'PAYROLL',
          generatedAt: now.toISOString(),
          periodLabel,
          disclaimer: STATUTORY_DISCLAIMER,
          columns: [
            { key: 'employeeNumber', label: 'Emp Code' },
            { key: 'fullName', label: 'Employee' },
            { key: 'eePf', label: 'EPF + VPF', isCurrency: true },
            { key: 'eeEsi', label: 'ESI', isCurrency: true },
            { key: 'pt', label: 'Prof. Tax', isCurrency: true },
            { key: 'lwf', label: 'LWF', isCurrency: true },
            { key: 'tds', label: 'Income Tax/TDS', isCurrency: true },
            { key: 'loansAndLwp', label: 'Loans / LWP', isCurrency: true },
            { key: 'totalDeductions', label: 'Total Deductions', isCurrency: true },
          ],
          rows,
        };
      }

      if (type === 'employer_contribution_report' || type === 'ctc_report') {
        const rows = payslips.map((p) => ({
          employeeNumber: p.employee.employeeNumber,
          fullName: `${p.employee.firstName} ${p.employee.lastName}`.trim(),
          grossEarnings: p.grossEarnings,
          erEpf: p.employerPf,
          erEps: p.employerEps,
          erEdliAdmin: p.employerEdli + p.pfAdminCharges,
          erEsi: p.employerEsi,
          erLwf: p.lwfEmployer,
          totalEmployerContrib: p.totalEmployerContributions,
          monthlyCtc: p.monthlyCtc,
          annualCtc: p.annualCtc,
        }));
        return {
          type,
          title:
            type === 'ctc_report'
              ? `Employee CTC & Compensation Cost Report — ${periodLabel}`
              : `Employer Statutory Contributions Report — ${periodLabel}`,
          category: 'PAYROLL',
          generatedAt: now.toISOString(),
          periodLabel,
          disclaimer: STATUTORY_DISCLAIMER,
          columns: [
            { key: 'employeeNumber', label: 'Emp Code' },
            { key: 'fullName', label: 'Employee' },
            { key: 'grossEarnings', label: 'Gross Pay', isCurrency: true },
            { key: 'erEpf', label: 'ER EPF', isCurrency: true },
            { key: 'erEps', label: 'ER EPS', isCurrency: true },
            { key: 'erEdliAdmin', label: 'EDLI + Admin', isCurrency: true },
            { key: 'erEsi', label: 'ER ESI', isCurrency: true },
            { key: 'erLwf', label: 'ER LWF', isCurrency: true },
            { key: 'totalEmployerContrib', label: 'Total ER Contrib', isCurrency: true },
            { key: 'monthlyCtc', label: 'Monthly CTC', isCurrency: true },
          ],
          rows,
        };
      }

      const rows = payslips.map((p) => ({
        employeeNumber: p.employee.employeeNumber,
        fullName: `${p.employee.firstName} ${p.employee.lastName}`.trim(),
        department: p.employee.department?.name || '—',
        paidDays: p.paidDays,
        basicDa: p.baseSalary + p.daAmount,
        hra: p.hraAmount,
        allowances: p.conveyanceAmount + p.medicalAmount + p.specialAllowanceAmount + p.overtimeAmount + p.bonusAmount,
        grossEarnings: p.grossEarnings,
        totalDeductions: p.totalDeductions,
        netSalary: p.netSalary,
        status: p.status,
      }));
      return {
        type,
        title:
          type === 'salary_register'
            ? `Detailed Indian Salary Register — ${periodLabel}`
            : `Monthly Payroll Summary — ${periodLabel}`,
        category: 'PAYROLL',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'department', label: 'Dept' },
          { key: 'paidDays', label: 'Paid Days', isNumeric: true },
          { key: 'basicDa', label: 'Basic + DA', isCurrency: true },
          { key: 'hra', label: 'HRA', isCurrency: true },
          { key: 'allowances', label: 'Allowances & OT', isCurrency: true },
          { key: 'grossEarnings', label: 'Gross', isCurrency: true },
          { key: 'totalDeductions', label: 'Deductions', isCurrency: true },
          { key: 'netSalary', label: 'Net Pay', isCurrency: true },
          { key: 'status', label: 'Status' },
        ],
        rows,
        totals: {
          grossEarnings: roundRupees(rows.reduce((s, r) => s + r.grossEarnings, 0)),
          totalDeductions: roundRupees(rows.reduce((s, r) => s + r.totalDeductions, 0)),
          netSalary: roundRupees(rows.reduce((s, r) => s + r.netSalary, 0)),
        },
      };
    }

    if (type === 'payroll_reconciliation') {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      const [curRun, prevRun] = await Promise.all([
        this.prisma.hrmPayrollRun.findFirst({ where: { monthNumber: month, year, isDeleted: false, ...wsFilter } }),
        this.prisma.hrmPayrollRun.findFirst({ where: { monthNumber: prevMonth, year: prevYear, isDeleted: false, ...wsFilter } }),
      ]);
      const metrics = [
        { item: 'Headcount Paid', current: curRun?.employeeCount || 0, previous: prevRun?.employeeCount || 0 },
        { item: 'Total Gross Salary (₹)', current: curRun?.totalGross || 0, previous: prevRun?.totalGross || 0 },
        { item: 'Total Deductions (₹)', current: curRun?.totalDeductions || 0, previous: prevRun?.totalDeductions || 0 },
        { item: 'Total Net Payout (₹)', current: curRun?.totalNet || 0, previous: prevRun?.totalNet || 0 },
        { item: 'Employee EPF (₹)', current: curRun?.totalEmployeePf || 0, previous: prevRun?.totalEmployeePf || 0 },
        { item: 'Employer EPF + EPS (₹)', current: (curRun?.totalEmployerPf || 0) + (curRun?.totalEps || 0), previous: (prevRun?.totalEmployerPf || 0) + (prevRun?.totalEps || 0) },
        { item: 'Income Tax TDS (₹)', current: curRun?.totalTds || 0, previous: prevRun?.totalTds || 0 },
      ];
      return {
        type,
        title: `Month-on-Month Payroll Reconciliation (${periodLabel} vs ${prevMonth}/${prevYear})`,
        category: 'PAYROLL',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'metric', label: 'Payroll Metric' },
          { key: 'previousMonth', label: 'Previous Period', isNumeric: true },
          { key: 'currentMonth', label: 'Current Period', isNumeric: true },
          { key: 'variance', label: 'Variance', isNumeric: true },
        ],
        rows: metrics.map((m) => ({
          metric: m.item,
          previousMonth: m.previous,
          currentMonth: m.current,
          variance: roundRupees(m.current - m.previous),
        })),
      };
    }

    // 4. STATUTORY REPORTS
    if (type === 'pf_contribution') {
      const rows = await this.prisma.hrmPfRecord.findMany({
        where: { month, year, ...wsFilter },
        include: { employee: true, challan: { select: { paymentStatus: true } } },
      });
      return {
        type,
        title: `EPF / EPS / EDLI Contribution Register — ${periodLabel}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Member Name' },
          { key: 'uanNumber', label: 'UAN' },
          { key: 'pfWages', label: 'EPF Wages', isCurrency: true },
          { key: 'eeEpf12', label: 'EE EPF (12%)', isCurrency: true },
          { key: 'erEpsShare', label: 'ER EPS (8.33%)', isCurrency: true },
          { key: 'erEpfShare', label: 'ER EPF Diff', isCurrency: true },
          { key: 'erEdli05', label: 'EDLI (0.5%)', isCurrency: true },
          { key: 'status', label: 'Challan Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          uanNumber: r.uanNumber || r.employee.uanNumber || 'MISSING',
          pfWages: r.pfWages,
          eeEpf12: r.eeEpf12 + r.vpfAmount,
          erEpsShare: r.erEpsShare,
          erEpfShare: r.erEpfShare,
          erEdli05: r.erEdli05,
          status: r.challan?.paymentStatus || 'COMPUTED',
        })),
      };
    }

    if (type === 'esi_contribution') {
      const rows = await this.prisma.hrmEsiRecord.findMany({
        where: { month, year, ...wsFilter },
        include: { employee: true, challan: { select: { paymentStatus: true } } },
      });
      return {
        type,
        title: `ESIC Monthly Contribution Report — ${periodLabel}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Insured Person' },
          { key: 'esiIpNumber', label: 'ESIC IP #' },
          { key: 'esiWages', label: 'ESI Wages', isCurrency: true },
          { key: 'eeEsi', label: 'EE (0.75%)', isCurrency: true },
          { key: 'erEsi', label: 'ER (3.25%)', isCurrency: true },
          { key: 'totalEsi', label: 'Total ESI', isCurrency: true },
          { key: 'status', label: 'Challan Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          esiIpNumber: r.esiIpNumber || r.employee.esiIpNumber || 'MISSING',
          esiWages: r.esiWages,
          eeEsi: r.eeEsi,
          erEsi: r.erEsi,
          totalEsi: r.totalEsi,
          status: r.challan?.paymentStatus || 'COMPUTED',
        })),
      };
    }

    if (type === 'pt_report') {
      const rows = await this.prisma.hrmPtRecord.findMany({
        where: { month, year, ...(state ? { state } : {}), ...wsFilter },
        include: { employee: true, challan: { select: { paymentStatus: true } } },
      });
      return {
        type,
        title: `State Professional Tax (PT) Deduction Report — ${periodLabel}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'state', label: 'State' },
          { key: 'grossWages', label: 'PT Gross Wages', isCurrency: true },
          { key: 'ptAmount', label: 'PT Deducted', isCurrency: true },
          { key: 'status', label: 'Challan Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          state: r.state,
          grossWages: r.grossWages,
          ptAmount: r.ptAmount,
          status: r.challan?.paymentStatus || (r.isExempt ? 'EXEMPT' : 'COMPUTED'),
        })),
      };
    }

    if (type === 'lwf_report') {
      const rows = await this.prisma.hrmLwfRecord.findMany({
        where: { month, year, ...(state ? { state } : {}), ...wsFilter },
        include: { employee: true, challan: { select: { paymentStatus: true } } },
      });
      return {
        type,
        title: `Labour Welfare Fund (LWF) Report — ${periodLabel}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'state', label: 'State' },
          { key: 'eeLwf', label: 'EE Share', isCurrency: true },
          { key: 'erLwf', label: 'ER Share', isCurrency: true },
          { key: 'totalLwf', label: 'Total LWF', isCurrency: true },
          { key: 'status', label: 'Challan Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          state: r.state,
          eeLwf: r.eeLwf,
          erLwf: r.erLwf,
          totalLwf: r.totalLwf,
          status: r.challan?.paymentStatus || 'COMPUTED',
        })),
      };
    }

    if (type === 'tds_report') {
      const rows = await this.prisma.hrmTaxCalculation.findMany({
        where: { financialYear, ...wsFilter },
        include: { employee: true },
      });
      return {
        type,
        title: `Income-Tax Act 2025 Salary TDS Computation Report — FY ${financialYear}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel: `FY ${financialYear}`,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'regime', label: 'Tax Regime' },
          { key: 'projectedAnnualGross', label: 'Projected Gross', isCurrency: true },
          { key: 'taxableIncome', label: 'Taxable Income', isCurrency: true },
          { key: 'annualTaxLiability', label: 'Annual Tax + Cess', isCurrency: true },
          { key: 'tdsDeductedYtd', label: 'TDS Deducted YTD', isCurrency: true },
          { key: 'monthlyTds', label: 'Monthly TDS', isCurrency: true },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          regime: r.regime,
          projectedAnnualGross: r.projectedAnnualGross,
          taxableIncome: r.taxableIncome,
          annualTaxLiability: r.annualTaxLiability,
          tdsDeductedYtd: r.tdsDeductedYtd,
          monthlyTds: r.monthlyTds,
        })),
      };
    }

    if (type === 'gratuity_report') {
      const rows = await this.prisma.hrmGratuityRecord.findMany({
        where: wsFilter,
        include: { employee: true },
        orderBy: { calculationDate: 'desc' },
      });
      return {
        type,
        title: 'Gratuity Valuation & Liability Register (Code on Social Security 2020)',
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'employmentCategory', label: 'Category' },
          { key: 'serviceYearsExact', label: 'Service Years', isNumeric: true },
          { key: 'lastDrawnWages', label: 'Last Wages', isCurrency: true },
          { key: 'gratuityAmount', label: 'Gratuity Amount', isCurrency: true },
          { key: 'status', label: 'Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          employmentCategory: r.employmentCategory,
          serviceYearsExact: r.serviceYearsExact,
          lastDrawnWages: r.lastDrawnWages,
          gratuityAmount: r.gratuityAmount,
          status: r.status,
        })),
      };
    }

    if (type === 'bonus_report') {
      const rows = await this.prisma.hrmBonusRecord.findMany({
        where: { financialYear, ...wsFilter },
        include: { employee: true },
      });
      return {
        type,
        title: `Statutory Bonus Register — FY ${financialYear}`,
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel: `FY ${financialYear}`,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'bonusType', label: 'Type' },
          { key: 'applicableWages', label: 'Applicable Wages', isCurrency: true },
          { key: 'bonusPercentage', label: 'Bonus %', isNumeric: true },
          { key: 'calculatedAmount', label: 'Bonus Payable', isCurrency: true },
          { key: 'status', label: 'Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          bonusType: r.bonusType,
          applicableWages: r.applicableWages,
          bonusPercentage: r.bonusPercentage,
          calculatedAmount: r.calculatedAmount,
          status: r.status,
        })),
      };
    }

    if (type === 'minimum_wages_report') {
      const rows = await this.prisma.hrmMinimumWageCheck.findMany({
        where: wsFilter,
        include: { employee: true },
        orderBy: [{ isCompliant: 'asc' }, { year: 'desc' }],
      });
      return {
        type,
        title: 'Minimum Wages Audit Compliance Register',
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'employeeNumber', label: 'Emp Code' },
          { key: 'fullName', label: 'Employee' },
          { key: 'state', label: 'State' },
          { key: 'skillCategory', label: 'Skill Class' },
          { key: 'notifiedMinWage', label: 'Notified Min Wage', isCurrency: true },
          { key: 'actualEmployeeWages', label: 'Actual Wages', isCurrency: true },
          { key: 'deficitAmount', label: 'Deficit / Variance', isCurrency: true },
          { key: 'alertStatus', label: 'Status' },
        ],
        rows: rows.map((r) => ({
          employeeNumber: r.employee.employeeNumber,
          fullName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
          state: r.state,
          skillCategory: r.skillCategory,
          notifiedMinWage: r.notifiedTotalMinWage,
          actualEmployeeWages: r.employeeApplicableWage,
          deficitAmount: r.variance < 0 ? Math.abs(r.variance) : 0,
          alertStatus: r.isCompliant ? 'COMPLIANT' : r.alertStatus,
        })),
      };
    }

    if (type === 'compliance_register') {
      const rows = await this.prisma.hrmComplianceRecord.findMany({
        where: { ...(state ? { state } : {}), ...wsFilter },
        orderBy: { dueDate: 'asc' },
      });
      return {
        type,
        title: 'Unified Indian Statutory Compliance Calendar & Register',
        category: 'STATUTORY',
        generatedAt: now.toISOString(),
        periodLabel,
        disclaimer: STATUTORY_DISCLAIMER,
        columns: [
          { key: 'complianceCode', label: 'Code' },
          { key: 'complianceName', label: 'Compliance Requirement' },
          { key: 'statutoryCategory', label: 'Act / Category' },
          { key: 'state', label: 'State' },
          { key: 'periodLabel', label: 'Period' },
          { key: 'dueDate', label: 'Due Date' },
          { key: 'amountPayable', label: 'Payable', isCurrency: true },
          { key: 'paymentStatus', label: 'Payment Status' },
          { key: 'filingStatus', label: 'Filing Status' },
          { key: 'challanNumber', label: 'Challan / Ack #' },
        ],
        rows: rows.map((r) => ({
          complianceCode: r.complianceCode,
          complianceName: r.complianceName,
          statutoryCategory: r.statutoryCategory,
          state: r.state,
          periodLabel: r.periodLabel,
          dueDate: this.fmtDate(r.dueDate),
          amountPayable: r.amountPayable,
          paymentStatus: r.paymentStatus,
          filingStatus: r.filingStatus,
          challanNumber: r.acknowledgementNumber || r.challanNumber || 'PENDING',
        })),
      };
    }

    throw new BadRequestException(`Unknown HRM report type: ${type}`);
  }

  // ==================== EXPORT FORMATTERS (CSV / EXCEL / PRINTABLE PDF HTML) ====================

  async exportReportFile(
    query: any,
    format: 'csv' | 'excel' | 'html',
    currentUser?: any,
  ): Promise<{ filename: string; contentType: string; content: string }> {
    const report = await this.generateReport(query, currentUser);
    const safeSlug = report.type.replace(/[^a-z0-9_-]/gi, '_');
    const dateStamp = new Date().toISOString().split('T')[0];

    await this.auditHelper.logAction({
      action: 'HRM_REPORT_EXPORTED',
      entityType: 'HrmReport',
      entityName: report.type,
      user: currentUser,
      details: { format, rowCount: report.rows.length },
    });

    if (format === 'csv') {
      const headerRow = report.columns.map((c) => this.escapeCsv(c.label)).join(',');
      const dataRows = report.rows.map((row) =>
        report.columns.map((col) => this.escapeCsv(row[col.key])).join(','),
      );
      const disclaimerLine = `"# NOTICE: ${report.disclaimer.replace(/"/g, '""')}"`;
      const csv = `\uFEFF"${this.escapeXml(report.title)}"\r\n${disclaimerLine}\r\n${headerRow}\r\n${dataRows.join('\r\n')}`;
      return {
        filename: `${safeSlug}_${dateStamp}.csv`,
        contentType: 'text/csv; charset=utf-8',
        content: csv,
      };
    }

    if (format === 'excel') {
      const headerCells = report.columns
        .map((c) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${this.escapeXml(c.label)}</Data></Cell>`)
        .join('');
      const xmlRows = report.rows
        .map((row) => {
          const cells = report.columns
            .map((col) => {
              const raw = row[col.key];
              const isNum = (col.isCurrency || col.isNumeric) && typeof raw === 'number' && !Number.isNaN(raw);
              return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${this.escapeXml(raw ?? '')}</Data></Cell>`;
            })
            .join('');
          return `<Row>${cells}</Row>`;
        })
        .join('');

      const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="title"><Font ss:Bold="1" ss:Size="13"/></Style>
  <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#065F46" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="${this.escapeXml(report.type.slice(0, 28))}">
  <Table>
   <Row><Cell ss:StyleID="title"><Data ss:Type="String">${this.escapeXml(report.title)} (${this.escapeXml(report.periodLabel)})</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">${this.escapeXml(report.disclaimer)}</Data></Cell></Row>
   <Row>${headerCells}</Row>
   ${xmlRows}
  </Table>
 </Worksheet>
</Workbook>`;

      return {
        filename: `${safeSlug}_${dateStamp}.xls`,
        contentType: 'application/vnd.ms-excel; charset=utf-8',
        content: workbook,
      };
    }

    // Printable HTML / PDF Ready Statement
    const ths = report.columns.map((c) => `<th>${this.escapeXml(c.label)}</th>`).join('');
    const trs = report.rows
      .map(
        (r) =>
          `<tr>${report.columns
            .map((c) => {
              const val = c.isCurrency && typeof r[c.key] === 'number'
                ? `₹${Number(r[c.key]).toLocaleString('en-IN')}`
                : r[c.key] ?? '';
              return `<td>${this.escapeXml(val)}</td>`;
            })
            .join('')}</tr>`,
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${this.escapeXml(report.title)}</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#0f172a}h1{font-size:18px;margin:0 0 6px}p.meta{font-size:12px;color:#475569;margin:0 0 12px}.disc{padding:8px 12px;background:#fef3c7;border:1px solid #f59e0b;font-size:11px;margin-bottom:16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#065f46;color:#fff}</style>
</head><body>
<h1>${this.escapeXml(report.title)}</h1>
<p class="meta">Period: ${this.escapeXml(report.periodLabel)} | Generated: ${this.escapeXml(report.generatedAt)}</p>
<div class="disc">${this.escapeXml(report.disclaimer)}</div>
<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
<script>if(window.print){setTimeout(()=>window.print(),300)}</script>
</body></html>`;

    return {
      filename: `${safeSlug}_${dateStamp}.html`,
      contentType: 'text/html; charset=utf-8',
      content: html,
    };
  }
}
