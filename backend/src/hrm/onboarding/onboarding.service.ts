import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

const INDIAN_ONBOARDING_TEMPLATE = [
  { taskName: 'Collect & Verify PAN Card (IT Act / Form 16)', category: 'STATUTORY_KYC', offsetDays: 2 },
  { taskName: 'Verify Masked Aadhaar & Address Proof (UIDAI)', category: 'STATUTORY_KYC', offsetDays: 3 },
  { taskName: 'EPFO UAN Activation & e-Nomination (Form 2 / Form 11)', category: 'STATUTORY_KYC', offsetDays: 5 },
  { taskName: 'ESIC IP Registration & Dispensary Mapping (if eligible)', category: 'STATUTORY_KYC', offsetDays: 5 },
  { taskName: 'Bank Account & Cancelled Cheque IFSC Verification', category: 'STATUTORY_KYC', offsetDays: 3 },
  { taskName: 'Gratuity Nomination Form F (Code on Social Security)', category: 'STATUTORY_KYC', offsetDays: 7 },
  { taskName: 'Select Tax Regime (Section 202 New / Old) & Submit Form 12BB', category: 'STATUTORY_KYC', offsetDays: 10 },
  { taskName: 'Sign Appointment Letter, NDA & Code of Conduct', category: 'DOCUMENTATION', offsetDays: 1 },
  { taskName: 'Complete POSH & Workplace Safety Mandatory Awareness', category: 'TRAINING', offsetDays: 14 },
  { taskName: 'Issue Workstation, Corporate Email & System Access', category: 'IT_SETUP', offsetDays: 1 },
];

@Injectable()
export class HrmOnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private async resolveEmployee(employeeId: string) {
    if (!employeeId) throw new BadRequestException('employeeId is required');
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: {
        isDeleted: false,
        OR: [{ id: employeeId }, { employeeNumber: employeeId }],
      },
    });
    if (!emp) throw new NotFoundException(`Employee ${employeeId} not found`);
    return emp;
  }

  async getTasks(employeeId?: string, currentUser?: any) {
    const where: any = {};
    if (employeeId) {
      const emp = await this.resolveEmployee(employeeId);
      where.employeeId = emp.id;
    }
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const items = await this.prisma.hrmOnboardingTask.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ isCompleted: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });

    const formatted = items.map((t) => ({
      ...t,
      status: t.isCompleted ? 'COMPLETED' : 'PENDING',
      employeeName: t.employee ? `${t.employee.firstName} ${t.employee.lastName}`.trim() : null,
      employeeNumber: t.employee?.employeeNumber || null,
    }));

    return { data: formatted, meta: { total: formatted.length } };
  }

  async getProgress(employeeId: string) {
    const emp = await this.resolveEmployee(employeeId);
    const empTasks = await this.prisma.hrmOnboardingTask.findMany({
      where: { employeeId: emp.id },
    });
    const completed = empTasks.filter((t) => t.isCompleted).length;
    const total = empTasks.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
      totalTasks: total,
      completedTasks: completed,
      pendingTasks: total - completed,
      percentage,
    };
  }

  async createTask(data: any, user?: any) {
    if (!data?.taskName) throw new BadRequestException('taskName is required');
    const emp = data.employeeId ? await this.resolveEmployee(data.employeeId) : null;

    const created = await this.prisma.hrmOnboardingTask.create({
      data: {
        employeeId: emp?.id || null,
        taskName: data.taskName,
        category: data.category || 'GENERAL',
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        isCompleted: data.status === 'COMPLETED' || Boolean(data.isCompleted),
        completedDate: data.status === 'COMPLETED' || data.isCompleted ? new Date() : null,
        assignedTo: data.assignedTo || null,
        workspaceId: emp?.workspaceId || user?.activeWorkspaceId || null,
      },
      include: {
        employee: { select: { firstName: true, lastName: true, employeeNumber: true } },
      },
    });

    await this.auditHelper.logAction({
      entityType: 'HrmOnboardingTask',
      entityId: created.id,
      action: 'CREATE',
      details: created,
      user,
    });

    return {
      ...created,
      status: created.isCompleted ? 'COMPLETED' : 'PENDING',
      employeeName: created.employee
        ? `${created.employee.firstName} ${created.employee.lastName}`.trim()
        : null,
    };
  }

  async generateIndianChecklist(employeeId: string, user?: any) {
    const emp = await this.resolveEmployee(employeeId);
    const baseDate = emp.joiningDate || new Date();
    const existing = await this.prisma.hrmOnboardingTask.findMany({
      where: { employeeId: emp.id },
      select: { taskName: true },
    });
    const existingNames = new Set(existing.map((e) => e.taskName));

    let createdCount = 0;
    for (const item of INDIAN_ONBOARDING_TEMPLATE) {
      if (existingNames.has(item.taskName)) continue;
      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + item.offsetDays);

      await this.prisma.hrmOnboardingTask.create({
        data: {
          employeeId: emp.id,
          taskName: item.taskName,
          category: item.category,
          dueDate,
          assignedTo: item.category === 'IT_SETUP' ? 'IT Support' : 'HR Team',
          workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
        },
      });
      createdCount++;
    }

    await this.auditHelper.logAction({
      entityType: 'HrmOnboardingTask',
      entityId: emp.id,
      action: 'GENERATE_CHECKLIST',
      details: { employeeId: emp.id, createdCount },
      user,
    });

    return {
      message: `Generated ${createdCount} Indian Statutory & IT Onboarding tasks`,
      createdCount,
      progress: await this.getProgress(emp.id),
    };
  }

  async updateTaskStatus(id: string, status: string, user?: any) {
    const existing = await this.prisma.hrmOnboardingTask.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Onboarding task ${id} not found`);

    const isDone = (status || '').toUpperCase() === 'COMPLETED';
    const updated = await this.prisma.hrmOnboardingTask.update({
      where: { id },
      data: {
        isCompleted: isDone,
        completedDate: isDone ? new Date() : null,
      },
    });

    await this.auditHelper.logAction({
      entityType: 'HrmOnboardingTask',
      entityId: id,
      action: 'UPDATE_STATUS',
      details: { previousCompleted: existing.isCompleted, isCompleted: isDone },
      user,
    });

    return {
      ...updated,
      status: updated.isCompleted ? 'COMPLETED' : 'PENDING',
    };
  }

  async deleteTask(id: string, user?: any) {
    const existing = await this.prisma.hrmOnboardingTask.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Onboarding task ${id} not found`);
    await this.prisma.hrmOnboardingTask.delete({ where: { id } });
    await this.auditHelper.logAction({
      entityType: 'HrmOnboardingTask',
      entityId: id,
      action: 'DELETE',
      details: existing,
      user,
    });
    return { message: 'Onboarding task deleted', id };
  }
}
