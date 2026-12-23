import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { isSelfServiceOnlyRole, hasHrmPermission } from '../common/hrm-rbac';

@Injectable()
export class HrmDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private workspaceFilter(user?: any) {
    if (!user?.activeWorkspaceId) return {};
    return { OR: [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }] };
  }

  private upcomingWithinDays(date: Date | null | undefined, windowDays: number, today: Date): number | null {
    if (!date) return null;
    const target = new Date(date);
    const nextOccurrence = new Date(today.getFullYear(), target.getMonth(), target.getDate());
    if (nextOccurrence < today) {
      nextOccurrence.setFullYear(today.getFullYear() + 1);
    }
    const diff = Math.round((nextOccurrence.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= windowDays ? diff : null;
  }

  async getOverview(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfToday = new Date(today);
    endOfToday.setHours(23, 59, 59, 999);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const next30Days = new Date(today);
    next30Days.setDate(next30Days.getDate() + 30);
    const next45Days = new Date(today);
    next45Days.setDate(next45Days.getDate() + 45);
    const canViewPayroll = hasHrmPermission(currentUser, 'hrm.payroll:read') && !isSelfServiceOnlyRole(currentUser);

    const [
      employees,
      todayAttendance,
      approvedLeavesToday,
      latestPayroll,
      pendingPayrollCount,
      pendingChallans,
      pendingLeavesCount,
      pendingRegCount,
      pendingOtCount,
      pendingExpensesCount,
      pendingExitsCount,
      pendingDocsCount,
      upcomingHolidays,
      openRequisitions,
      overdueOrUpcomingCompliance,
      minWageDeficits,
    ] = await Promise.all([
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, ...wsFilter },
        select: {
          id: true,
          employeeNumber: true,
          firstName: true,
          lastName: true,
          status: true,
          employmentStatusDetail: true,
          employmentCategory: true,
          dateOfBirth: true,
          joiningDate: true,
          probationEndDate: true,
          contractEndDate: true,
          departmentId: true,
          department: { select: { id: true, name: true } },
          branchId: true,
          branch: { select: { id: true, name: true, state: true } },
        },
      }),
      this.prisma.hrmAttendance.findMany({
        where: { date: { gte: today, lte: endOfToday }, ...wsFilter },
        select: { status: true, lateMinutes: true },
      }),
      this.prisma.hrmLeaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: endOfToday },
          endDate: { gte: today },
          ...wsFilter,
        },
      }),
      canViewPayroll
        ? this.prisma.hrmPayrollRun.findFirst({
            where: { isDeleted: false, ...wsFilter },
            orderBy: [{ year: 'desc' }, { monthNumber: 'desc' }, { createdAt: 'desc' }],
          })
        : Promise.resolve(null),
      canViewPayroll
        ? this.prisma.hrmPayrollRun.count({
            where: {
              isDeleted: false,
              status: { in: ['DRAFT', 'GENERATED', 'PENDING_APPROVAL', 'APPROVED', 'LOCKED'] },
              ...wsFilter,
            },
          })
        : Promise.resolve(0),
      this.prisma.hrmStatutoryChallan.findMany({
        where: { paymentStatus: { in: ['PENDING', 'OVERDUE'] }, ...wsFilter },
        select: { id: true, statutoryCategory: true, state: true, totalAmountPayable: true, dueDate: true, paymentStatus: true },
      }),
      this.prisma.hrmLeaveRequest.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmAttendanceRegularization.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmOvertimeRecord.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmExpense.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmExitRecord.count({ where: { status: { in: ['SUBMITTED', 'FNF_PENDING'] }, ...wsFilter } }),
      this.prisma.hrmEmployeeDocument.count({ where: { verificationStatus: 'PENDING', isDeleted: false, ...wsFilter } }),
      this.prisma.hrmHoliday.findMany({
        where: { date: { gte: today }, ...wsFilter },
        orderBy: { date: 'asc' },
        take: 6,
      }),
      this.prisma.hrmJobPosting.count({ where: { isDeleted: false, status: 'OPEN', ...wsFilter } }),
      this.prisma.hrmComplianceRecord.findMany({
        where: {
          paymentStatus: { in: ['PENDING', 'OVERDUE'] },
          dueDate: { lte: next30Days },
          ...wsFilter,
        },
        orderBy: { dueDate: 'asc' },
        take: 8,
      }),
      this.prisma.hrmMinimumWageCheck.count({
        where: { isCompliant: false, alertStatus: { in: ['OPEN', 'ACKNOWLEDGED'] }, ...wsFilter },
      }),
    ]);

    const totalEmployees = employees.length;
    const activeEmployees = employees.filter((e) => e.status === 'ACTIVE' || e.status === 'ON_LEAVE').length;
    const inactiveEmployees = employees.filter((e) => e.status === 'INACTIVE' || e.status === 'TERMINATED').length;
    const employeesResigned = employees.filter(
      (e) => e.status === 'RESIGNED' || e.employmentStatusDetail === 'NOTICE_PERIOD' || e.employmentStatusDetail === 'RESIGNED',
    ).length;
    const employeesOnProbation = employees.filter(
      (e) => e.status === 'ACTIVE' && e.employmentStatusDetail === 'PROBATION',
    ).length;
    const newJoiners = employees.filter(
      (e) => e.joiningDate && new Date(e.joiningDate) >= monthStart,
    ).length;
    const employeesOnLeave = Math.max(
      approvedLeavesToday,
      employees.filter((e) => e.status === 'ON_LEAVE').length,
    );
    const expiringContractsList = employees.filter(
      (e) =>
        e.contractEndDate &&
        new Date(e.contractEndDate) >= today &&
        new Date(e.contractEndDate) <= next45Days &&
        e.status === 'ACTIVE',
    );

    // Department-wise breakdown
    const deptCounts = new Map<string, { departmentId: string; department: string; count: number }>();
    for (const e of employees) {
      const key = e.department?.id || 'UNASSIGNED';
      const name = e.department?.name || 'Unassigned';
      const cur = deptCounts.get(key) || { departmentId: key, department: name, count: 0 };
      cur.count += 1;
      deptCounts.set(key, cur);
    }
    const headcountByDepartment = Array.from(deptCounts.values())
      .sort((a, b) => b.count - a.count)
      .map((d) => ({
        ...d,
        percentage: totalEmployees > 0 ? Number(((d.count / totalEmployees) * 100).toFixed(1)) : 0,
      }));

    // Branch-wise breakdown
    const branchCounts = new Map<string, { branchId: string; branch: string; state: string; count: number }>();
    for (const e of employees) {
      const key = e.branch?.id || 'UNASSIGNED';
      const cur = branchCounts.get(key) || {
        branchId: key,
        branch: e.branch?.name || 'Unassigned Branch',
        state: e.branch?.state || 'Pan-India',
        count: 0,
      };
      cur.count += 1;
      branchCounts.set(key, cur);
    }
    const headcountByBranch = Array.from(branchCounts.values())
      .sort((a, b) => b.count - a.count)
      .map((b) => ({
        ...b,
        percentage: totalEmployees > 0 ? Number(((b.count / totalEmployees) * 100).toFixed(1)) : 0,
      }));

    // Attendance today breakdown
    const presentCount = todayAttendance.filter((a) =>
      ['PRESENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME'].includes(a.status),
    ).length;
    const lateArrivalsCount = todayAttendance.filter(
      (a) => a.status === 'LATE' || (a.lateMinutes && a.lateMinutes > 0),
    ).length;
    const absenteeismCount = todayAttendance.filter((a) => a.status === 'ABSENT').length;
    const attendanceRateToday =
      activeEmployees > 0 ? Number(((presentCount / activeEmployees) * 100).toFixed(1)) : 0;

    // Birthdays & Work Anniversaries (next 30 days)
    const upcomingBirthdays = employees
      .filter((e) => e.status === 'ACTIVE')
      .map((e) => ({
        employeeId: e.id,
        employeeNumber: e.employeeNumber,
        name: `${e.firstName} ${e.lastName}`.trim(),
        department: e.department?.name || 'General',
        date: e.dateOfBirth,
        inDays: this.upcomingWithinDays(e.dateOfBirth, 30, today),
      }))
      .filter((item) => item.inDays !== null)
      .sort((a, b) => (a.inDays ?? 99) - (b.inDays ?? 99))
      .slice(0, 8);

    const workAnniversaries = employees
      .filter((e) => e.status === 'ACTIVE' && e.joiningDate && new Date(e.joiningDate).getFullYear() < today.getFullYear())
      .map((e) => ({
        employeeId: e.id,
        employeeNumber: e.employeeNumber,
        name: `${e.firstName} ${e.lastName}`.trim(),
        department: e.department?.name || 'General',
        joiningDate: e.joiningDate,
        yearsCompleted: today.getFullYear() - new Date(e.joiningDate!).getFullYear(),
        inDays: this.upcomingWithinDays(e.joiningDate, 30, today),
      }))
      .filter((item) => item.inDays !== null)
      .sort((a, b) => (a.inDays ?? 99) - (b.inDays ?? 99))
      .slice(0, 8);

    // Compliance Alerts aggregation
    const complianceAlerts: Array<{
      id: string;
      severity: 'HIGH' | 'MEDIUM' | 'INFO';
      category: string;
      title: string;
      dueDate?: string | null;
      link: string;
    }> = [];

    for (const c of overdueOrUpcomingCompliance) {
      const isOverdue = new Date(c.dueDate) < today || c.paymentStatus === 'OVERDUE';
      complianceAlerts.push({
        id: `comp-${c.id}`,
        severity: isOverdue ? 'HIGH' : 'MEDIUM',
        category: c.statutoryCategory,
        title: `${c.complianceName} (${c.state}) — ${c.periodLabel}${c.amountPayable > 0 ? ` · ₹${Math.round(c.amountPayable).toLocaleString('en-IN')}` : ''}`,
        dueDate: c.dueDate.toISOString(),
        link: '/hrm/compliance',
      });
    }
    if (minWageDeficits > 0) {
      complianceAlerts.push({
        id: 'mw-deficit',
        severity: 'HIGH',
        category: 'MINIMUM_WAGE',
        title: `${minWageDeficits} active employee(s) below notified state Minimum Wage rate`,
        link: '/hrm/compliance',
      });
    }
    for (const exp of expiringContractsList.slice(0, 4)) {
      complianceAlerts.push({
        id: `contract-${exp.id}`,
        severity: 'MEDIUM',
        category: 'CONTRACT_EXPIRY',
        title: `Contract expiring soon: ${exp.firstName} ${exp.lastName} (${exp.employeeNumber})`,
        dueDate: exp.contractEndDate?.toISOString() ?? null,
        link: '/hrm/employees',
      });
    }

    const totalPendingApprovals =
      pendingLeavesCount +
      pendingRegCount +
      pendingOtCount +
      pendingExpensesCount +
      pendingExitsCount +
      pendingDocsCount;

    return {
      metrics: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        newJoiners,
        employeesOnLeave,
        employeesOnProbation,
        employeesResigned,
        expiringContracts: expiringContractsList.length,
        openRequisitions,
        todayPresentCount: presentCount,
        lateArrivals: lateArrivalsCount,
        absenteeism: absenteeismCount,
        attendanceRateToday,
        totalPendingApprovals,
      },
      payrollSummary: canViewPayroll
        ? {
            latestPeriod: latestPayroll?.month || 'No Payroll Run Yet',
            latestStatus: latestPayroll?.status || 'NONE',
            totalSalaryExpenditure: latestPayroll?.totalGross || 0,
            totalNetPayout: latestPayroll?.totalNet || 0,
            totalCtc: latestPayroll?.totalCtc || 0,
            employeePfContribution: latestPayroll?.totalEmployeePf || 0,
            employerPfContribution:
              (latestPayroll?.totalEmployerPf || 0) + (latestPayroll?.totalEps || 0),
            employeeEsiContribution: latestPayroll?.totalEmployeeEsi || 0,
            employerEsiContribution: latestPayroll?.totalEmployerEsi || 0,
            professionalTax: latestPayroll?.totalPt || 0,
            tdsDeducted: latestPayroll?.totalTds || 0,
            pendingPayrollRuns: pendingPayrollCount,
            pendingStatutoryPaymentsCount: pendingChallans.length,
            pendingStatutoryPaymentsAmount: pendingChallans.reduce(
              (s, c) => s + Number(c.totalAmountPayable || 0),
              0,
            ),
          }
        : null,
      headcountByDepartment,
      headcountByBranch,
      pendingApprovals: {
        leaves: pendingLeavesCount,
        regularizations: pendingRegCount,
        overtime: pendingOtCount,
        expenses: pendingExpensesCount,
        exits: pendingExitsCount,
        documents: pendingDocsCount,
        total: totalPendingApprovals,
      },
      upcomingBirthdays,
      workAnniversaries,
      upcomingHolidays,
      expiringContractsList: expiringContractsList.map((e) => ({
        id: e.id,
        employeeNumber: e.employeeNumber,
        name: `${e.firstName} ${e.lastName}`.trim(),
        contractEndDate: e.contractEndDate,
        department: e.department?.name || 'General',
      })),
      complianceAlerts,
      lastUpdated: new Date().toISOString(),
    };
  }

  async getStats(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      totalEmployees,
      activeEmployees,
      totalDepartments,
      totalDesignations,
      todayPresentCount,
      pendingLeavesCount,
      openJobPostingsCount,
      pendingExpensesCount,
    ] = await Promise.all([
      this.prisma.hrmEmployee.count({ where: { isDeleted: false, ...wsFilter } }),
      this.prisma.hrmEmployee.count({ where: { isDeleted: false, status: 'ACTIVE', ...wsFilter } }),
      this.prisma.hrmDepartment.count({ where: { isDeleted: false, ...wsFilter } }),
      this.prisma.hrmDesignation.count({ where: { isDeleted: false, ...wsFilter } }),
      this.prisma.hrmAttendance.count({
        where: {
          status: { in: ['PRESENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME'] },
          date: { gte: startOfDay },
          ...wsFilter,
        },
      }),
      this.prisma.hrmLeaveRequest.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmJobPosting.count({ where: { isDeleted: false, status: 'OPEN', ...wsFilter } }),
      this.prisma.hrmExpense.count({ where: { status: 'PENDING', ...wsFilter } }),
    ]);

    return {
      totalEmployees,
      activeEmployees,
      totalDepartments,
      totalDesignations,
      todayPresentCount,
      pendingLeavesCount,
      openJobPostingsCount,
      pendingExpensesCount,
    };
  }

  async getRecentActivity(currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const logs = await this.prisma.hrmEmployeeHistory.findMany({
      where: wsFilter,
      include: {
        employee: { select: { employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: { effectiveDate: 'desc' },
      take: 10,
    });

    return logs.map((l) => ({
      id: l.id,
      event: l.eventType,
      title: `${l.employee?.firstName || ''} ${l.employee?.lastName || ''} (${l.employee?.employeeNumber || ''}): ${l.description || l.eventType}`.trim(),
      timestamp: l.effectiveDate.toISOString(),
    }));
  }
}
