import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EmailService } from '../../platform/auth/email/email.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

export interface HrmAlertItem {
  category: string;
  severity: 'INFO' | 'WARNING' | 'ALERT' | 'SUCCESS';
  title: string;
  message: string;
  link: string;
}

@Injectable()
export class HrmNotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private isSameDayMonth(date: Date | null | undefined, ref: Date, aheadDays = 3): number | null {
    if (!date) return null;
    const d = new Date(date);
    const nextOcc = new Date(ref.getFullYear(), d.getMonth(), d.getDate());
    if (nextOcc < ref) nextOcc.setFullYear(ref.getFullYear() + 1);
    const diff = Math.round((nextOcc.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= aheadDays ? diff : null;
  }

  /**
   * Scans real DB state for payroll reminders, statutory deadlines (EPF/ESI/PT/LWF/TDS),
   * compliance overdue items, probation/contract/document expiries, pending leaves, birthdays & anniversaries.
   */
  async scanAlertsPreview(currentUser?: any): Promise<HrmAlertItem[]> {
    const wsFilter = currentUser?.activeWorkspaceId
      ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
      : {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in7Days = new Date(today);
    in7Days.setDate(in7Days.getDate() + 7);
    const in14Days = new Date(today);
    in14Days.setDate(in14Days.getDate() + 14);
    const in30Days = new Date(today);
    in30Days.setDate(in30Days.getDate() + 30);

    const [
      pendingPayrolls,
      complianceDueOrOverdue,
      pendingChallans,
      expiringContracts,
      probationCompletions,
      expiringDocuments,
      pendingLeaves,
      lateToday,
      minWageAlerts,
      activeEmployees,
    ] = await Promise.all([
      this.prisma.hrmPayrollRun.findMany({
        where: { isDeleted: false, status: { in: ['DRAFT', 'GENERATED', 'PENDING_APPROVAL', 'APPROVED', 'LOCKED'] }, ...wsFilter },
        select: { id: true, month: true, status: true, totalNet: true },
      }),
      this.prisma.hrmComplianceRecord.findMany({
        where: { paymentStatus: { in: ['PENDING', 'OVERDUE'] }, dueDate: { lte: in7Days }, ...wsFilter },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.hrmStatutoryChallan.findMany({
        where: { paymentStatus: { in: ['PENDING', 'OVERDUE'] }, dueDate: { lte: in7Days }, ...wsFilter },
      }),
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, status: 'ACTIVE', contractEndDate: { gte: today, lte: in30Days }, ...wsFilter },
        select: { id: true, employeeNumber: true, firstName: true, lastName: true, contractEndDate: true },
      }),
      this.prisma.hrmEmployee.findMany({
        where: {
          isDeleted: false,
          status: 'ACTIVE',
          employmentStatusDetail: 'PROBATION',
          probationEndDate: { gte: today, lte: in14Days },
          ...wsFilter,
        },
        select: { id: true, employeeNumber: true, firstName: true, lastName: true, probationEndDate: true },
      }),
      this.prisma.hrmEmployeeDocument.findMany({
        where: { isDeleted: false, expiryDate: { gte: today, lte: in30Days }, ...wsFilter },
        include: { employee: { select: { employeeNumber: true, firstName: true, lastName: true } } },
      }),
      this.prisma.hrmLeaveRequest.count({ where: { status: 'PENDING', ...wsFilter } }),
      this.prisma.hrmAttendance.count({ where: { date: { gte: today }, status: 'LATE', ...wsFilter } }),
      this.prisma.hrmMinimumWageCheck.count({ where: { isCompliant: false, alertStatus: 'OPEN', ...wsFilter } }),
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...wsFilter },
        select: { employeeNumber: true, firstName: true, lastName: true, dateOfBirth: true, joiningDate: true },
      }),
    ]);

    const alerts: HrmAlertItem[] = [];

    for (const pr of pendingPayrolls) {
      alerts.push({
        category: 'PAYROLL_REMINDER',
        severity: pr.status === 'LOCKED' ? 'WARNING' : 'INFO',
        title: `Payroll ${pr.status === 'LOCKED' ? 'Salary Payout Due' : 'Approval Pending'}: ${pr.month}`,
        message: `Payroll run ${pr.month} (${pr.status}) has net payout of ₹${Math.round(pr.totalNet || 0).toLocaleString('en-IN')}.`,
        link: '/hrm/payroll',
      });
    }

    for (const cr of complianceDueOrOverdue) {
      const overdue = new Date(cr.dueDate) < today || cr.paymentStatus === 'OVERDUE';
      alerts.push({
        category: `${cr.statutoryCategory}_DUE`,
        severity: overdue ? 'ALERT' : 'WARNING',
        title: `${overdue ? 'Overdue' : 'Due Soon'}: ${cr.complianceName}`,
        message: `${cr.state} · ${cr.periodLabel} due ${new Date(cr.dueDate).toLocaleDateString('en-IN')}. Payable: ₹${Math.round(cr.amountPayable || 0).toLocaleString('en-IN')}.`,
        link: '/hrm/compliance',
      });
    }

    for (const ch of pendingChallans) {
      alerts.push({
        category: `${ch.statutoryCategory}_CHALLAN`,
        severity: new Date(ch.dueDate) < today ? 'ALERT' : 'WARNING',
        title: `${ch.statutoryCategory} Challan Payment Due (${ch.state})`,
        message: `Amount ₹${Math.round(ch.totalAmountPayable || 0).toLocaleString('en-IN')} due by ${new Date(ch.dueDate).toLocaleDateString('en-IN')}.`,
        link: '/hrm/compliance',
      });
    }

    if (minWageAlerts > 0) {
      alerts.push({
        category: 'MIN_WAGE_DEFICIT',
        severity: 'ALERT',
        title: `Minimum Wage Non-Compliance Alert (${minWageAlerts} staff)`,
        message: `${minWageAlerts} active employees are below state-notified minimum wages and require immediate wage adjustment.`,
        link: '/hrm/compliance',
      });
    }

    for (const c of expiringContracts) {
      alerts.push({
        category: 'CONTRACT_EXPIRY',
        severity: 'WARNING',
        title: `Contract Expiring: ${c.firstName} ${c.lastName} (${c.employeeNumber})`,
        message: `Contract ends on ${new Date(c.contractEndDate!).toLocaleDateString('en-IN')}. Review renewal or closure.`,
        link: '/hrm/employees',
      });
    }

    for (const p of probationCompletions) {
      alerts.push({
        category: 'PROBATION_ALERT',
        severity: 'INFO',
        title: `Probation Review Due: ${p.firstName} ${p.lastName} (${p.employeeNumber})`,
        message: `Probation ends on ${new Date(p.probationEndDate!).toLocaleDateString('en-IN')}. Confirm or extend employment.`,
        link: '/hrm/employees',
      });
    }

    for (const d of expiringDocuments) {
      alerts.push({
        category: 'DOCUMENT_EXPIRY',
        severity: 'WARNING',
        title: `Document Expiring (${d.documentType}): ${d.employee.firstName} ${d.employee.lastName}`,
        message: `${d.title || d.documentType} expires on ${new Date(d.expiryDate!).toLocaleDateString('en-IN')}.`,
        link: '/hrm/employee-documents',
      });
    }

    if (pendingLeaves > 0) {
      alerts.push({
        category: 'LEAVE_APPROVAL',
        severity: 'INFO',
        title: `${pendingLeaves} Leave Application(s) Awaiting Approval`,
        message: `Review pending employee leave requests to maintain attendance rosters.`,
        link: '/hrm/leave-management',
      });
    }

    if (lateToday > 0) {
      alerts.push({
        category: 'ATTENDANCE_ALERT',
        severity: 'WARNING',
        title: `${lateToday} Late Arrival(s) Logged Today`,
        message: `Inspect today's attendance log and regularisation queue.`,
        link: '/hrm/attendance',
      });
    }

    for (const emp of activeEmployees) {
      const bdayIn = this.isSameDayMonth(emp.dateOfBirth, today, 2);
      if (bdayIn !== null) {
        alerts.push({
          category: 'BIRTHDAY',
          severity: 'SUCCESS',
          title: `Birthday${bdayIn === 0 ? ' Today' : ` in ${bdayIn}d`}: ${emp.firstName} ${emp.lastName}`,
          message: `Send warm wishes to ${emp.firstName} ${emp.lastName} (${emp.employeeNumber}).`,
          link: '/hrm/dashboard',
        });
      }
      if (emp.joiningDate && new Date(emp.joiningDate).getFullYear() < today.getFullYear()) {
        const annivIn = this.isSameDayMonth(emp.joiningDate, today, 2);
        if (annivIn !== null) {
          const yrs = today.getFullYear() - new Date(emp.joiningDate).getFullYear();
          alerts.push({
            category: 'ANNIVERSARY',
            severity: 'SUCCESS',
            title: `${yrs}-Year Work Anniversary: ${emp.firstName} ${emp.lastName}`,
            message: `${emp.firstName} ${emp.lastName} completes ${yrs} year(s) of service!`,
            link: '/hrm/dashboard',
          });
        }
      }
    }

    return alerts;
  }

  async scanAndDispatch(sendEmails = false, currentUser?: any) {
    const alerts = await this.scanAlertsPreview(currentUser);
    const adminUsers = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        role: { name: { in: ['ADMIN', 'SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'COMPLIANCE_OFFICER'] } },
      },
      select: { id: true, email: true, firstName: true },
    });

    const targetUsers =
      adminUsers.length > 0
        ? adminUsers
        : currentUser?.id && currentUser?.email
          ? [{ id: currentUser.id, email: currentUser.email, firstName: currentUser.firstName || 'HR' }]
          : [];

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    let createdCount = 0;
    let emailedCount = 0;

    for (const u of targetUsers) {
      const recentTitles = new Set(
        (
          await this.prisma.notification.findMany({
            where: { userId: u.id, createdAt: { gte: since24h } },
            select: { title: true },
          })
        ).map((n) => n.title),
      );

      for (const al of alerts) {
        if (recentTitles.has(al.title)) continue;
        await this.prisma.notification.create({
          data: {
            userId: u.id,
            title: al.title,
            message: al.message,
            type: al.severity,
            link: al.link,
          },
        });
        createdCount += 1;

        if (sendEmails && (al.severity === 'ALERT' || al.severity === 'WARNING')) {
          await this.emailService.sendSystemNotificationEmail(
            u.email,
            `[Indian HRMS Alert] ${al.title}`,
            al.title,
            al.message,
          );
          emailedCount += 1;
        }
      }
    }

    await this.auditHelper.logAction({
      action: 'HRM_NOTIFICATIONS_DISPATCHED',
      entityType: 'Notification',
      user: currentUser,
      details: { alertsEvaluated: alerts.length, createdCount, emailedCount },
    });

    return {
      evaluated: alerts.length,
      dispatchedInApp: createdCount,
      dispatchedEmails: emailedCount,
      alerts,
    };
  }

  async getNotificationFeed(currentUser: any) {
    const uid = currentUser?.userId || currentUser?.id;
    const [inAppNotifications, liveAlerts] = await Promise.all([
      uid
        ? this.prisma.notification.findMany({
            where: { userId: uid },
            orderBy: { createdAt: 'desc' },
            take: 30,
          })
        : Promise.resolve([]),
      this.scanAlertsPreview(currentUser),
    ]);

    return {
      liveAlerts,
      inAppNotifications,
      unreadCount: inAppNotifications.filter((n) => !n.isRead).length,
    };
  }
}
