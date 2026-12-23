import { Injectable, NotFoundException, BadRequestException, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmShiftsService implements OnModuleInit {
  private readonly logger = new Logger(HrmShiftsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async onModuleInit() {
    this.ensureDefaultShift().catch((err) =>
      this.logger.warn(`Deferred shift seed notice: ${err?.message}`),
    );
  }

  async ensureDefaultShift() {
    const count = await this.prisma.hrmShift.count({ where: { isDeleted: false } });
    if (count === 0) {
      await this.prisma.hrmShift.createMany({
        data: [
          {
            name: 'General Indian Shift (09:30 - 18:30)',
            code: 'GEN-IN',
            startTime: '09:30',
            endTime: '18:30',
            breakMinutes: 60,
            graceLateMinutes: 15,
            halfDayHours: 4.0,
            fullDayHours: 8.0,
            weeklyOffDays: ['SUNDAY'],
            isNightShift: false,
            overtimeEligible: true,
            status: 'ACTIVE',
          },
          {
            name: 'Morning Shift (06:00 - 14:30)',
            code: 'MORN-01',
            startTime: '06:00',
            endTime: '14:30',
            breakMinutes: 30,
            graceLateMinutes: 10,
            halfDayHours: 4.0,
            fullDayHours: 8.0,
            weeklyOffDays: ['SUNDAY'],
            isNightShift: false,
            overtimeEligible: true,
            status: 'ACTIVE',
          },
        ],
      });
    }
  }

  async findAll(currentUser?: any) {
    const where: any = { isDeleted: false };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbShifts = await this.prisma.hrmShift.findMany({
      where,
      include: { assignments: true },
      orderBy: { createdAt: 'desc' },
    });

    const result = dbShifts.map((s) => ({
      ...s,
      assignedCount: s.assignments?.length || 0,
    }));
    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const s = await this.prisma.hrmShift.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
      include: {
        assignments: {
          include: {
            employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
          },
        },
      },
    });
    if (!s) throw new NotFoundException('Shift definition not found');
    return {
      ...s,
      assignedCount: s.assignments?.length || 0,
    };
  }

  async create(data: any, user?: any) {
    if (!data.name) throw new BadRequestException('Shift name is required');
    const created = await this.prisma.hrmShift.create({
      data: {
        name: String(data.name).trim(),
        code: (data.code || String(data.name).slice(0, 6)).toUpperCase(),
        startTime: data.startTime || '09:30',
        endTime: data.endTime || '18:30',
        breakMinutes: data.breakMinutes !== undefined ? Number(data.breakMinutes) : 60,
        graceLateMinutes: data.graceLateMinutes !== undefined ? Number(data.graceLateMinutes) : 15,
        halfDayHours: data.halfDayHours ? Number(data.halfDayHours) : 4.0,
        fullDayHours: data.fullDayHours ? Number(data.fullDayHours) : 8.0,
        weeklyOffDays: data.weeklyOffDays ?? ['SUNDAY'],
        isNightShift: Boolean(data.isNightShift),
        nightShiftAllowance: data.nightShiftAllowance ? Number(data.nightShiftAllowance) : 0,
        overtimeEligible: data.overtimeEligible !== undefined ? Boolean(data.overtimeEligible) : true,
        status: data.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_SHIFT',
      entityId: created.id,
      entityName: created.name,
      user,
    });

    return { ...created, assignedCount: 0 };
  }

  async assign(data: { shiftId: string; employeeIds: string[]; startDate?: string; endDate?: string }) {
    const shift = await this.findOne(data.shiftId);
    const ids = Array.isArray(data.employeeIds) ? data.employeeIds : [];
    let count = 0;

    for (const empRef of ids) {
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: { OR: [{ id: empRef }, { employeeNumber: empRef }], isDeleted: false },
      });
      if (!emp) continue;
      await this.prisma.hrmShiftAssignment.create({
        data: {
          shiftId: shift.id,
          employeeId: emp.id,
          startDate: data.startDate ? new Date(data.startDate) : new Date(),
          endDate: data.endDate ? new Date(data.endDate) : null,
          workspaceId: emp.workspaceId,
        },
      });
      count++;
    }

    return {
      message: `Assigned ${count} employee(s) to shift ${shift.name}`,
      shiftId: shift.id,
      assignedCount: count,
    };
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.hrmShift.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    return { message: 'Shift archived successfully' };
  }
}
