import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { isSelfServiceOnlyRole } from '../common/hrm-rbac';
import {
  BiometricSyncDto,
  CheckInDto,
  CreateRegularizationDto,
} from './dto/attendance.dto';

@Injectable()
export class HrmAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) { }

  private formatAttendanceRow(a: any) {
    return {
      ...a,
      employeeName: a.employee
        ? `${a.employee.firstName} ${a.employee.lastName}`.trim()
        : null,
      employeeNumber: a.employee?.employeeNumber || null,
      shiftName: a.shift?.name || null,
      checkIn: a.clockIn
        ? a.clockIn.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null,
      checkOut: a.clockOut
        ? a.clockOut.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null,
      date: a.date.toISOString().split('T')[0],
    };
  }

  private async resolveEmployeeStrict(ref: string) {
    if (!ref) throw new BadRequestException('employeeId is required');
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id: ref }, { employeeNumber: ref }, { email: ref }], isDeleted: false },
      include: {
        branch: true,
        shiftAssignments: {
          orderBy: { startDate: 'desc' },
          take: 1,
          include: { shift: true },
        },
      },
    });
    if (!emp) throw new NotFoundException(`Employee ${ref} not found`);
    return emp;
  }

  private parseShiftMinutes(timeStr: string): number {
    const [hh, mm] = String(timeStr || '09:30').split(':').map((n) => parseInt(n, 10) || 0);
    return hh * 60 + mm;
  }

  private computeShiftMetrics(
    clockIn: Date,
    clockOut: Date | null,
    shift: any,
    breakMinutes = 60,
  ) {
    const startMins = this.parseShiftMinutes(shift?.startTime || '09:30');
    const endMins = this.parseShiftMinutes(shift?.endTime || '18:30');
    const grace = Number(shift?.graceLateMinutes ?? 15);
    const halfDayHrs = Number(shift?.halfDayHours ?? 4.0);
    const fullDayHrs = Number(shift?.fullDayHours ?? 8.0);

    const inMins = clockIn.getHours() * 60 + clockIn.getMinutes();
    const lateMinutes = Math.max(0, inMins - (startMins + grace));

    let totalHours = 0;
    let earlyDepartureMinutes = 0;
    let overtimeHours = 0;
    let status = lateMinutes > 0 ? 'LATE' : 'PRESENT';

    if (clockOut && clockOut.getTime() > clockIn.getTime()) {
      const rawMinutes = (clockOut.getTime() - clockIn.getTime()) / 60000;
      const effectiveBreak = rawMinutes > 240 ? breakMinutes : 0;
      totalHours = Number(Math.max(0, (rawMinutes - effectiveBreak) / 60).toFixed(2));

      const outMins = clockOut.getHours() * 60 + clockOut.getMinutes();
      if (endMins > startMins && outMins < endMins) {
        earlyDepartureMinutes = endMins - outMins;
      }

      if (totalHours < halfDayHrs) {
        status = 'HALF_DAY';
      } else if (totalHours < fullDayHrs - 1.5) {
        status = 'HALF_DAY';
      } else if (lateMinutes > 0) {
        status = 'LATE';
      } else {
        status = 'PRESENT';
      }

      if (totalHours > fullDayHrs) {
        overtimeHours = Number((totalHours - fullDayHrs).toFixed(2));
      }
    }

    return {
      lateMinutes,
      earlyDepartureMinutes,
      totalHours,
      overtimeHours,
      status,
    };
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    if (query?.month && query?.year) {
      const m = Number(query.month);
      const y = Number(query.year);
      where.date = {
        gte: new Date(Date.UTC(y, m - 1, 1)),
        lt: new Date(Date.UTC(y, m, 1)),
      };
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { OR: orConds, isDeleted: false } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const dbItems = await this.prisma.hrmAttendance.findMany({
      where,
      include: { employee: true, shift: true },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });

    let result = dbItems.map((a) => this.formatAttendanceRow(a));
    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (r) =>
          (r.employeeName || '').toLowerCase().includes(q) ||
          (r.employeeNumber || '').toLowerCase().includes(q) ||
          r.employeeId.toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const a = await this.prisma.hrmAttendance.findUnique({
      where: { id },
      include: { employee: true, shift: true },
    });
    if (!a) throw new NotFoundException('Attendance record not found');
    return this.formatAttendanceRow(a);
  }

  async checkIn(dto: CheckInDto, currentUser?: any) {
    const emp = await this.resolveEmployeeStrict(dto.employeeId);

    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      emp.userId !== currentUser.id &&
      emp.email !== currentUser.email
    ) {
      throw new ForbiddenException('Employees can only record their own attendance');
    }

    const shift =
      emp.shiftAssignments?.[0]?.shift ||
      (await this.prisma.hrmShift.findFirst({ where: { isDeleted: false } }));

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    // Check holiday or weekly off
    const branchState = emp.branch?.state || 'ALL';
    const holiday = await this.prisma.hrmHoliday.findFirst({
      where: {
        date: {
          gte: startOfToday,
          lt: new Date(startOfToday.getTime() + 86400000),
        },
        OR: [{ state: 'ALL' }, { state: branchState }],
      },
    });

    const dayName = now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    const weeklyOffDays: string[] = Array.isArray(shift?.weeklyOffDays)
      ? (shift.weeklyOffDays as string[])
      : ['SUNDAY'];
    const isWeeklyOff = weeklyOffDays.includes(dayName);
    const isHoliday = Boolean(holiday);

    const metrics = this.computeShiftMetrics(
      now,
      null,
      shift,
      shift?.breakMinutes ?? 60,
    );

    const created = await this.prisma.hrmAttendance.create({
      data: {
        employeeId: emp.id,
        shiftId: shift?.id ?? null,
        date: startOfToday,
        clockIn: now,
        breakMinutes: shift?.breakMinutes ?? 60,
        totalHours: 0,
        lateMinutes: isHoliday || isWeeklyOff ? 0 : metrics.lateMinutes,
        status: isHoliday ? 'HOLIDAY' : isWeeklyOff ? 'WEEKLY_OFF' : metrics.status,
        isHoliday,
        isWeeklyOff,
        method: dto.method || 'WEB_PORTAL',
        notes: dto.notes || null,
        workspaceId: currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
      include: { employee: true, shift: true },
    });

    return this.formatAttendanceRow(created);
  }

  async checkOut(id: string) {
    const existing = await this.prisma.hrmAttendance.findUnique({
      where: { id },
      include: { employee: true, shift: true },
    });
    if (!existing) throw new NotFoundException(`Attendance record ${id} not found`);

    const clockIn = existing.clockIn || existing.date;
    const clockOut = new Date();
    const metrics = this.computeShiftMetrics(
      clockIn,
      clockOut,
      existing.shift,
      existing.breakMinutes || existing.shift?.breakMinutes || 60,
    );

    const updated = await this.prisma.hrmAttendance.update({
      where: { id },
      data: {
        clockOut,
        totalHours: metrics.totalHours,
        overtimeHours: metrics.overtimeHours,
        lateMinutes: metrics.lateMinutes,
        earlyDepartureMinutes: metrics.earlyDepartureMinutes,
        status: existing.isHoliday ? 'HOLIDAY' : existing.isWeeklyOff ? 'WEEKLY_OFF' : metrics.status,
      },
      include: { employee: true, shift: true },
    });

    return this.formatAttendanceRow(updated);
  }

  async getDailySummary() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay.getTime() + 86400000);

    const [totalActive, todayLogs, onLeaveToday] = await Promise.all([
      this.prisma.hrmEmployee.count({ where: { status: 'ACTIVE', isDeleted: false } }),
      this.prisma.hrmAttendance.findMany({
        where: { date: { gte: startOfDay, lt: endOfDay } },
      }),
      this.prisma.hrmLeaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: endOfDay },
          endDate: { gte: startOfDay },
        },
      }),
    ]);

    const present = todayLogs.filter((l) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(l.status)).length;
    const lateArrivals = todayLogs.filter((l) => l.status === 'LATE' || l.lateMinutes > 0).length;
    const halfDays = todayLogs.filter((l) => l.status === 'HALF_DAY').length;
    const absent = Math.max(0, totalActive - present - onLeaveToday);

    return {
      date: startOfDay.toISOString().split('T')[0],
      totalScheduled: totalActive,
      present,
      lateArrivals,
      halfDays,
      onLeave: onLeaveToday,
      absent,
      attendancePercentage:
        totalActive > 0 ? Number(((present / totalActive) * 100).toFixed(1)) : 0,
    };
  }

  async getMonthlyRegister(month: number, year: number, currentUser?: any) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    const totalDaysInMonth = new Date(year, month, 0).getDate();

    const empWhere: any = { isDeleted: false, status: { not: 'TERMINATED' } };
    if (currentUser?.activeWorkspaceId) {
      empWhere.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const [employees, attendances, leaves] = await Promise.all([
      this.prisma.hrmEmployee.findMany({
        where: empWhere,
        include: { department: true, branch: true },
        orderBy: { employeeNumber: 'asc' },
      }),
      this.prisma.hrmAttendance.findMany({
        where: { date: { gte: start, lt: end } },
      }),
      this.prisma.hrmLeaveRequest.findMany({
        where: {
          status: 'APPROVED',
          startDate: { lt: end },
          endDate: { gte: start },
        },
      }),
    ]);

    const rows = employees.map((emp) => {
      const empAtt = attendances.filter((a) => a.employeeId === emp.id);
      const presentDays = empAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const halfDays = empAtt.filter((a) => a.status === 'HALF_DAY').length;
      const lateCount = empAtt.filter((a) => a.lateMinutes > 0 || a.status === 'LATE').length;
      const overtimeHours = Number(
        empAtt.reduce((sum, a) => sum + (a.overtimeHours || 0), 0).toFixed(2),
      );
      const lwpDays = leaves
        .filter((l) => l.employeeId === emp.id && (l.leaveType === 'LWP' || l.leaveType === 'UNPAID'))
        .reduce((sum, l) => sum + l.totalDays, 0);
      const paidDays = Math.max(0, totalDaysInMonth - lwpDays - halfDays * 0.5);

      return {
        employeeId: emp.id,
        employeeNumber: emp.employeeNumber,
        employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
        department: emp.department?.name || '-',
        branch: emp.branch?.name || '-',
        totalDaysInMonth,
        presentDays,
        halfDays,
        lateCount,
        lwpDays,
        paidDays,
        overtimeHours,
      };
    });

    return { month, year, totalDaysInMonth, data: rows };
  }

  // Regularisation & Missed Punch Approval Workflow
  async listRegularizations(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.employeeId) where.employeeId = query.employeeId;

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { OR: orConds, isDeleted: false } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const items = await this.prisma.hrmAttendanceRegularization.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: items.map((r) => ({
        ...r,
        employeeName: r.employee ? `${r.employee.firstName} ${r.employee.lastName}`.trim() : null,
        employeeNumber: r.employee?.employeeNumber || null,
      })),
      meta: { total: items.length },
    };
  }

  async submitRegularization(dto: CreateRegularizationDto, currentUser?: any) {
    const emp = await this.resolveEmployeeStrict(dto.employeeId);

    const created = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.hrmAttendanceRegularization.create({
        data: {
          employeeId: emp.id,
          attendanceId: dto.attendanceId || null,
          attendanceDate: new Date(dto.attendanceDate),
          requestType: dto.requestType || 'MISSED_PUNCH',
          requestedClockIn: dto.requestedClockIn ? new Date(dto.requestedClockIn) : null,
          requestedClockOut: dto.requestedClockOut ? new Date(dto.requestedClockOut) : null,
          reason: dto.reason,
          status: 'PENDING',
          workspaceId: currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null,
        },
        include: { employee: true },
      });

      await tx.hrmApprovalRequest.create({
        data: {
          module: 'REGULARIZATION',
          entityId: reg.id,
          employeeId: emp.id,
          title: `${reg.requestType} Regularisation - ${emp.firstName} ${emp.lastName}`,
          requesterName: `${emp.firstName} ${emp.lastName}`,
          requestedByUserId: currentUser?.id ?? null,
          approverRole: 'DEPARTMENT_MANAGER',
          status: 'PENDING',
          workspaceId: reg.workspaceId,
        },
      });

      return reg;
    });

    return created;
  }

  async managerApproveRegularization(id: string, user?: any) {
    const reg = await this.prisma.hrmAttendanceRegularization.findUnique({ where: { id } });
    if (!reg) throw new NotFoundException(`Regularization ${id} not found`);

    return this.prisma.hrmAttendanceRegularization.update({
      where: { id },
      data: {
        status: 'MANAGER_APPROVED',
        managerApprovedBy: user?.id || user?.name || 'Manager',
        managerApprovedAt: new Date(),
      },
    });
  }

  async hrApproveRegularization(id: string, user?: any) {
    const reg = await this.prisma.hrmAttendanceRegularization.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!reg) throw new NotFoundException(`Regularization ${id} not found`);

    const updated = await this.prisma.$transaction(async (tx) => {
      const clockIn = reg.requestedClockIn || new Date(reg.attendanceDate);
      const clockOut = reg.requestedClockOut || new Date(clockIn.getTime() + 9 * 3600000);
      const metrics = this.computeShiftMetrics(clockIn, clockOut, null, 60);

      if (reg.attendanceId) {
        await tx.hrmAttendance.update({
          where: { id: reg.attendanceId },
          data: {
            clockIn,
            clockOut,
            totalHours: metrics.totalHours,
            overtimeHours: metrics.overtimeHours,
            lateMinutes: 0,
            status: 'PRESENT',
            regularizationStatus: 'APPROVED',
            notes: `Regularized: ${reg.reason}`,
          },
        });
      } else {
        await tx.hrmAttendance.create({
          data: {
            employeeId: reg.employeeId,
            date: reg.attendanceDate,
            clockIn,
            clockOut,
            breakMinutes: 60,
            totalHours: metrics.totalHours,
            overtimeHours: metrics.overtimeHours,
            status: 'PRESENT',
            method: 'MANUAL',
            regularizationStatus: 'APPROVED',
            notes: `Regularized (${reg.requestType}): ${reg.reason}`,
            workspaceId: reg.workspaceId,
          },
        });
      }

      const r = await tx.hrmAttendanceRegularization.update({
        where: { id },
        data: {
          status: 'HR_APPROVED',
          hrApprovedBy: user?.id || user?.name || 'HR Admin',
          hrApprovedAt: new Date(),
        },
      });

      await tx.hrmApprovalRequest.updateMany({
        where: { module: 'REGULARIZATION', entityId: id },
        data: { status: 'APPROVED', approverUserId: user?.id ?? null, decidedAt: new Date() },
      });

      return r;
    });

    await this.auditHelper.logAction({
      action: 'STATUS_CHANGE',
      entityType: 'HRM_ATTENDANCE_REGULARIZATION',
      entityId: updated.id,
      user,
      details: { status: 'HR_APPROVED' },
    });

    return updated;
  }

  async rejectRegularization(id: string, reason = 'Not approved', user?: any) {
    const reg = await this.prisma.hrmAttendanceRegularization.findUnique({ where: { id } });
    if (!reg) throw new NotFoundException(`Regularization ${id} not found`);

    const updated = await this.prisma.hrmAttendanceRegularization.update({
      where: { id },
      data: { status: 'REJECTED', rejectionReason: reason },
    });

    await this.prisma.hrmApprovalRequest.updateMany({
      where: { module: 'REGULARIZATION', entityId: id },
      data: { status: 'REJECTED', remarks: reason, approverUserId: user?.id ?? null, decidedAt: new Date() },
    });

    return updated;
  }

  // Biometric Ingestion Batch API
  async syncBiometricPunches(dto: BiometricSyncDto, user?: any) {
    const processed: any[] = [];
    const errors: any[] = [];

    for (const punch of dto.punches || []) {
      try {
        const emp = await this.resolveEmployeeStrict(punch.employeeNumber);
        const punchTime = new Date(punch.punchTime);
        const dayStart = new Date(punchTime);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart.getTime() + 86400000);

        const existing = await this.prisma.hrmAttendance.findFirst({
          where: {
            employeeId: emp.id,
            date: { gte: dayStart, lt: dayEnd },
          },
          include: { shift: true },
        });

        if (!existing) {
          const metrics = this.computeShiftMetrics(punchTime, null, null, 60);
          const created = await this.prisma.hrmAttendance.create({
            data: {
              employeeId: emp.id,
              date: dayStart,
              clockIn: punchTime,
              status: metrics.status,
              lateMinutes: metrics.lateMinutes,
              method: 'BIOMETRIC',
              biometricDeviceId: punch.biometricDeviceId || 'BIOMETRIC_DEVICE',
              rawPunchLogs: [{ time: punchTime.toISOString(), direction: punch.direction || 'IN' }],
              workspaceId: emp.workspaceId,
            },
          });
          processed.push({ employeeNumber: emp.employeeNumber, action: 'CHECK_IN', id: created.id });
        } else {
          const rawLogs = Array.isArray(existing.rawPunchLogs) ? [...(existing.rawPunchLogs as any[])] : [];
          rawLogs.push({ time: punchTime.toISOString(), direction: punch.direction || 'OUT' });

          const clockIn = existing.clockIn || punchTime;
          const clockOut = punchTime > clockIn ? punchTime : existing.clockOut;
          const metrics = this.computeShiftMetrics(clockIn, clockOut, existing.shift, existing.breakMinutes || 60);

          const updated = await this.prisma.hrmAttendance.update({
            where: { id: existing.id },
            data: {
              clockIn,
              clockOut,
              totalHours: metrics.totalHours,
              overtimeHours: metrics.overtimeHours,
              lateMinutes: metrics.lateMinutes,
              earlyDepartureMinutes: metrics.earlyDepartureMinutes,
              status: metrics.status,
              biometricDeviceId: punch.biometricDeviceId || existing.biometricDeviceId,
              rawPunchLogs: rawLogs,
            },
          });
          processed.push({ employeeNumber: emp.employeeNumber, action: 'CHECK_OUT_OR_PUNCH', id: updated.id });
        }
      } catch (err: any) {
        errors.push({ employeeNumber: punch.employeeNumber, error: err?.message });
      }
    }

    await this.auditHelper.logAction({
      action: 'IMPORT',
      entityType: 'HRM_BIOMETRIC_SYNC',
      user,
      details: { totalReceived: dto.punches?.length || 0, processedCount: processed.length, errorCount: errors.length },
    });

    return {
      processedCount: processed.length,
      errorCount: errors.length,
      processed,
      errors,
    };
  }
}
