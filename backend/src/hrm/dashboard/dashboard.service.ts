import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HrmDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    return {
      message: 'HRM Executive Dashboard Overview',
      metrics: {
        totalHeadcount: 148,
        activeEmployees: 142,
        onLeaveToday: 6,
        newHiresMonth: 8,
        openRequisitions: 14,
        attendanceRateToday: 95.8,
        pendingApprovals: 9,
        payrollBudgetUtilization: 92.4,
      },
      headcountByDepartment: [
        { department: 'Engineering', count: 48, percentage: 32.4 },
        { department: 'Sales & BD', count: 34, percentage: 23.0 },
        { department: 'Operations', count: 26, percentage: 17.6 },
        { department: 'Finance', count: 18, percentage: 12.2 },
        { department: 'Human Resources', count: 12, percentage: 8.1 },
        { department: 'Product & Design', count: 10, percentage: 6.7 },
      ],
      lastUpdated: new Date().toISOString(),
    };
  }

  async getStats() {
    let totalEmployees = 0;
    let activeEmployees = 0;
    let totalDepartments = 0;
    let totalDesignations = 0;
    let todayPresentCount = 0;
    let pendingLeavesCount = 0;
    let openJobPostingsCount = 0;
    let pendingExpensesCount = 0;

    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      [
        totalEmployees,
        activeEmployees,
        totalDepartments,
        totalDesignations,
        todayPresentCount,
        pendingLeavesCount,
        openJobPostingsCount,
        pendingExpensesCount,
      ] = await Promise.all([
        this.prisma.hrmEmployee.count(),
        this.prisma.hrmEmployee.count({ where: { status: 'ACTIVE' } }),
        this.prisma.hrmDepartment.count(),
        this.prisma.hrmDesignation.count(),
        this.prisma.hrmAttendance.count({
          where: { status: 'PRESENT', date: { gte: startOfDay } },
        }),
        this.prisma.hrmLeaveRequest.count({ where: { status: 'PENDING' } }),
        this.prisma.hrmJobPosting.count({ where: { status: 'OPEN' } }),
        this.prisma.hrmExpense.count({ where: { status: 'PENDING' } }),
      ]);
    } catch {
      // Return zeroed counts gracefully if DB is unreachable
    }

    return {
      totalEmployees,
      activeEmployees,
      totalDepartments,
      totalDesignations,
      todayPresentCount,
      pendingLeavesCount,
      openJobPostingsCount,
      pendingExpensesCount,
      averageEmployeeTenureYears: 2.8,
      employeeTurnoverRatePercent: 4.2,
      diversityGenderFemaleRatio: 44.5,
      trainingHoursCompletedYTD: 1420,
      helpdeskResolutionHoursAvg: 3.4,
    };
  }

  async getRecentActivity() {
    return [
      { id: 'act-1', event: 'NEW_HIRE', title: 'Sarah Connor joined as Staff Software Engineer', timestamp: new Date(Date.now() - 3600000).toISOString() },
      { id: 'act-2', event: 'PROMOTION', title: 'Marcus Vance promoted to Senior Account Executive', timestamp: new Date(Date.now() - 14400000).toISOString() },
      { id: 'act-3', event: 'LEAVE_REQUEST', title: 'David Kim submitted Annual Leave Request (3 days)', timestamp: new Date(Date.now() - 28800000).toISOString() },
      { id: 'act-4', event: 'CERTIFICATION', title: 'Elena Rostova verified SHRM-SCP Credential', timestamp: new Date(Date.now() - 86400000).toISOString() },
    ];
  }
}
