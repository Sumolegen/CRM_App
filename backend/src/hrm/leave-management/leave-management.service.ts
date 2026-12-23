import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  AccrueLeaveDto,
  AllocateLeaveBalanceDto,
  CarryForwardLeaveDto,
  CreateHolidayDto,
  CreateLeaveRequestDto,
  CreateLeaveTypeDto,
  EncashLeaveDto,
  SeedHolidaysDto,
  UpdateLeaveTypeDto,
} from './dto/leave.dto';

const DEFAULT_INDIAN_LEAVE_TYPES = [
  {
    code: 'CL',
    name: 'Casual Leave',
    description: 'Short-duration unforeseen personal requirements',
    annualQuota: 12,
    accrualFrequency: 'ANNUAL',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'ALL',
    isStatutory: false,
  },
  {
    code: 'SL',
    name: 'Sick Leave',
    description: 'Medical / illness leave as per Shops & Establishments Act',
    annualQuota: 12,
    accrualFrequency: 'ANNUAL',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'ALL',
    isStatutory: true,
  },
  {
    code: 'EL',
    name: 'Earned Leave',
    description: 'Statutory Earned Leave accrued monthly (carry-forward up to 30 days)',
    annualQuota: 15,
    accrualFrequency: 'MONTHLY',
    carryForwardAllowed: true,
    maxCarryForwardDays: 30,
    encashmentAllowed: true,
    maxEncashmentDays: 15,
    isPaid: true,
    applicableGender: 'ALL',
    minServiceDaysRequired: 240,
    isStatutory: true,
  },
  {
    code: 'PL',
    name: 'Privilege Leave',
    description: 'Annual Privilege Leave for planned vacations',
    annualQuota: 15,
    accrualFrequency: 'ANNUAL',
    carryForwardAllowed: true,
    maxCarryForwardDays: 45,
    encashmentAllowed: true,
    maxEncashmentDays: 30,
    isPaid: true,
    applicableGender: 'ALL',
    isStatutory: false,
  },
  {
    code: 'ML',
    name: 'Maternity Leave',
    description: '26 Weeks Paid Leave under Maternity Benefit Act, 1961 (Amended 2017)',
    annualQuota: 182,
    accrualFrequency: 'NONE',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'FEMALE',
    minServiceDaysRequired: 80,
    isStatutory: true,
  },
  {
    code: 'PTL',
    name: 'Paternity Leave',
    description: 'Company policy paternity benefit',
    annualQuota: 15,
    accrualFrequency: 'NONE',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'MALE',
    isStatutory: false,
  },
  {
    code: 'CO',
    name: 'Compensatory Off',
    description: 'Earned for working on declared Weekly Offs or Public Holidays',
    annualQuota: 0,
    accrualFrequency: 'NONE',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'ALL',
    isStatutory: false,
  },
  {
    code: 'LWP',
    name: 'Leave Without Pay',
    description: 'Loss of Pay (unpaid approved absence)',
    annualQuota: 0,
    accrualFrequency: 'NONE',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: false,
    applicableGender: 'ALL',
    isStatutory: false,
  },
  {
    code: 'BL',
    name: 'Bereavement Leave',
    description: 'Compassionate leave on demise of immediate family member',
    annualQuota: 5,
    accrualFrequency: 'NONE',
    carryForwardAllowed: false,
    maxCarryForwardDays: 0,
    encashmentAllowed: false,
    maxEncashmentDays: 0,
    isPaid: true,
    applicableGender: 'ALL',
    isStatutory: false,
  },
];

@Injectable()
export class HrmLeaveManagementService implements OnModuleInit {
  private readonly logger = new Logger(HrmLeaveManagementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const count = await this.prisma.hrmLeaveType.count();
      if (count === 0) {
        for (const lt of DEFAULT_INDIAN_LEAVE_TYPES) {
          await this.prisma.hrmLeaveType.create({ data: lt });
        }
        this.logger.log('Seeded 9 standard Indian Leave Types (CL/SL/EL/PL/ML/PTL/CO/LWP/BL)');
      }

      const year = new Date().getFullYear();
      const holidayCount = await this.prisma.hrmHoliday.count({ where: { year } });
      if (holidayCount === 0) {
        await this.seedIndianHolidays({ year, state: 'ALL' });
      }
    } catch (err: any) {
      this.logger.warn(`Leave defaults seed deferred: ${err?.message}`);
    }
  }

  private getRoleName(user?: any): string {
    return (user?.role?.name || user?.roleName || user?.role || '').toUpperCase();
  }

  private isHrOrAdmin(user?: any): boolean {
    const role = this.getRoleName(user);
    return ['ADMIN', 'SUPER_ADMIN', 'HR_ADMIN', 'HR_EXECUTIVE'].includes(role);
  }

  private async resolveEmployee(employeeIdOrUser: string | undefined, user?: any) {
    if (employeeIdOrUser) {
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: {
          isDeleted: false,
          OR: [{ id: employeeIdOrUser }, { employeeNumber: employeeIdOrUser }],
        },
        include: { branch: true },
      });
      if (!emp) throw new NotFoundException(`Employee ${employeeIdOrUser} not found`);
      return emp;
    }

    if (user?.id || user?.userId) {
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, userId: user.id || user.userId },
        include: { branch: true },
      });
      if (emp) return emp;
    }

    throw new BadRequestException('Valid employeeId is required');
  }

  private computeBalanceAvailable(b: {
    allocated: number;
    accrued: number;
    carriedForward: number;
    used: number;
    encashed: number;
    lapsed: number;
  }): number {
    return Math.max(
      0,
      Number(
        (
          Number(b.allocated || 0) +
          Number(b.accrued || 0) +
          Number(b.carriedForward || 0) -
          Number(b.used || 0) -
          Number(b.encashed || 0) -
          Number(b.lapsed || 0)
        ).toFixed(2),
      ),
    );
  }

  private async calculateWorkingLeaveDays(
    start: Date,
    end: Date,
    isHalfDay: boolean,
    isContinuousStatutory: boolean,
    state: string,
    weeklyOffDays: string[],
  ): Promise<number> {
    if (isHalfDay) return 0.5;
    const s = new Date(start);
    s.setUTCHours(0, 0, 0, 0);
    const e = new Date(end);
    e.setUTCHours(0, 0, 0, 0);
    if (e < s) throw new BadRequestException('endDate cannot be before startDate');

    if (isContinuousStatutory) {
      return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    const holidays = await this.prisma.hrmHoliday.findMany({
      where: {
        date: { gte: s, lte: new Date(e.getTime() + 86399999) },
        isOptional: false,
        OR: [{ state: 'ALL' }, { state }],
      },
    });
    const holidayDates = new Set(holidays.map((h) => h.date.toISOString().slice(0, 10)));
    const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const offSet = new Set(weeklyOffDays.map((d) => d.toUpperCase()));

    let days = 0;
    const cursor = new Date(s);
    while (cursor <= e) {
      const iso = cursor.toISOString().slice(0, 10);
      const dayName = dayNames[cursor.getUTCDay()];
      if (!offSet.has(dayName) && !holidayDates.has(iso)) {
        days += 1;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return days > 0 ? days : Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }

  // ==================== LEAVE REQUESTS ====================

  async findAll(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.status) where.status = query.status;
    if (query?.leaveType) where.leaveType = query.leaveType;
    if (query?.year) {
      const y = parseInt(String(query.year), 10);
      where.startDate = { gte: new Date(y, 0, 1), lte: new Date(y, 11, 31, 23, 59, 59) };
    }
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && !this.isHrOrAdmin(currentUser)) {
      const selfEmp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, userId: currentUser.id || currentUser.userId },
      });
      const role = this.getRoleName(currentUser);
      if (role === 'DEPARTMENT_MANAGER' || role === 'MANAGER') {
        if (selfEmp) {
          const subs = await this.prisma.hrmEmployee.findMany({
            where: { reportingManagerId: selfEmp.id, isDeleted: false },
            select: { id: true },
          });
          where.employeeId = { in: [selfEmp.id, ...subs.map((s) => s.id)] };
        } else {
          return { data: [], meta: { total: 0 } };
        }
      } else {
        if (!selfEmp) return { data: [], meta: { total: 0 } };
        where.employeeId = selfEmp.id;
      }
    }

    const dbItems = await this.prisma.hrmLeaveRequest.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            branch: { select: { name: true, state: true } },
          },
        },
        leaveTypeRef: { select: { id: true, code: true, name: true, isPaid: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let formatted = dbItems.map((l) => ({
      ...l,
      employeeName: l.employee ? `${l.employee.firstName} ${l.employee.lastName}`.trim() : 'Unknown',
      employeeNumber: l.employee?.employeeNumber || null,
      departmentName: l.employee?.department?.name || null,
      leaveTypeName: l.leaveTypeRef?.name || l.leaveType,
      isPaid: l.leaveTypeRef ? l.leaveTypeRef.isPaid : l.leaveType !== 'LWP',
      daysCount: l.totalDays,
    }));

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      formatted = formatted.filter(
        (i) =>
          i.employeeName.toLowerCase().includes(q) ||
          i.leaveType.toLowerCase().includes(q) ||
          (i.reason || '').toLowerCase().includes(q),
      );
    }

    return { data: formatted, meta: { total: formatted.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmLeaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true },
        },
        leaveTypeRef: true,
      },
    });
    if (!item) throw new NotFoundException(`Leave request ${id} not found`);
    return {
      ...item,
      employeeName: item.employee ? `${item.employee.firstName} ${item.employee.lastName}`.trim() : null,
      daysCount: item.totalDays,
    };
  }

  async create(dto: CreateLeaveRequestDto, currentUser?: any) {
    const emp = await this.resolveEmployee(dto.employeeId, currentUser);
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const year = startDate.getFullYear();

    const leaveTypeRecord = await this.prisma.hrmLeaveType.findFirst({
      where: {
        isDeleted: false,
        status: 'ACTIVE',
        ...(dto.leaveTypeId
          ? { id: dto.leaveTypeId }
          : { code: (dto.leaveType || 'CL').toUpperCase() }),
      },
    });

    const leaveCode = (leaveTypeRecord?.code || dto.leaveType || 'CL').toUpperCase();

    if (leaveTypeRecord?.applicableGender === 'FEMALE' && (emp.gender || '').toUpperCase() === 'MALE') {
      throw new BadRequestException(`${leaveTypeRecord.name} is restricted to eligible female employees`);
    }
    if (leaveTypeRecord?.applicableGender === 'MALE' && (emp.gender || '').toUpperCase() === 'FEMALE') {
      throw new BadRequestException(`${leaveTypeRecord.name} is restricted to male employees`);
    }

    const activeShift = await this.prisma.hrmShiftAssignment.findFirst({
      where: { employeeId: emp.id },
      include: { shift: true },
      orderBy: { startDate: 'desc' },
    });
    const weeklyOffs = Array.isArray(activeShift?.shift?.weeklyOffDays)
      ? (activeShift.shift.weeklyOffDays as string[])
      : ['SUNDAY'];

    const totalDays = await this.calculateWorkingLeaveDays(
      startDate,
      endDate,
      Boolean(dto.isHalfDay),
      leaveCode === 'ML',
      emp.branch?.state || 'Tamil Nadu',
      weeklyOffs,
    );

    if (totalDays <= 0) {
      throw new BadRequestException('Selected date range contains zero working days');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      if (leaveTypeRecord && leaveTypeRecord.isPaid && leaveCode !== 'CO' && leaveCode !== 'ML') {
        let balance = await tx.hrmLeaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: emp.id,
              leaveTypeId: leaveTypeRecord.id,
              year,
            },
          },
        });
        if (!balance) {
          const initialAlloc = leaveTypeRecord.accrualFrequency === 'MONTHLY' ? 0 : leaveTypeRecord.annualQuota;
          balance = await tx.hrmLeaveBalance.create({
            data: {
              employeeId: emp.id,
              leaveTypeId: leaveTypeRecord.id,
              year,
              allocated: initialAlloc,
              balance: initialAlloc,
              workspaceId: emp.workspaceId || currentUser?.activeWorkspaceId || null,
            },
          });
        }
        const effectiveRemaining = balance.balance - balance.pending;
        if (effectiveRemaining < totalDays) {
          throw new BadRequestException(
            `Insufficient ${leaveTypeRecord.name} balance. Available: ${effectiveRemaining}, Requested: ${totalDays}`,
          );
        }
        await tx.hrmLeaveBalance.update({
          where: { id: balance.id },
          data: { pending: { increment: totalDays } },
        });
      }

      const req = await tx.hrmLeaveRequest.create({
        data: {
          employeeId: emp.id,
          leaveTypeId: leaveTypeRecord?.id || null,
          leaveType: leaveCode,
          startDate,
          endDate,
          totalDays,
          isHalfDay: Boolean(dto.isHalfDay),
          halfDaySession: dto.isHalfDay ? dto.halfDaySession || 'FIRST_HALF' : null,
          reason: dto.reason || null,
          status: 'PENDING',
          workspaceId: emp.workspaceId || currentUser?.activeWorkspaceId || null,
        },
        include: {
          employee: { select: { firstName: true, lastName: true, employeeNumber: true } },
        },
      });

      await tx.hrmApprovalRequest.create({
        data: {
          module: 'LEAVE',
          entityId: req.id,
          employeeId: emp.id,
          title: `${leaveCode} Leave (${totalDays} day(s)) - ${emp.firstName} ${emp.lastName}`,
          requesterName: `${emp.firstName} ${emp.lastName}`.trim(),
          requestedByUserId: currentUser?.id || currentUser?.userId || null,
          approverRole: 'DEPARTMENT_MANAGER',
          status: 'PENDING',
          workspaceId: emp.workspaceId || currentUser?.activeWorkspaceId || null,
        },
      });

      return req;
    });

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveRequest',
      entityId: created.id,
      action: 'CREATE',
      details: { employeeId: emp.id, leaveType: leaveCode, totalDays, startDate, endDate },
      user: currentUser,
    });

    return {
      ...created,
      employeeName: `${created.employee.firstName} ${created.employee.lastName}`.trim(),
      daysCount: created.totalDays,
    };
  }

  async approve(id: string, currentUser?: any) {
    const existing = await this.prisma.hrmLeaveRequest.findUnique({
      where: { id },
      include: { employee: true, leaveTypeRef: true },
    });
    if (!existing) throw new NotFoundException(`Leave request ${id} not found`);
    if (existing.status !== 'PENDING') {
      throw new BadRequestException(`Leave request is already ${existing.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.leaveTypeId && existing.leaveTypeRef?.isPaid && existing.leaveType !== 'CO' && existing.leaveType !== 'ML') {
        const year = existing.startDate.getFullYear();
        const balance = await tx.hrmLeaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: existing.employeeId,
              leaveTypeId: existing.leaveTypeId,
              year,
            },
          },
        });
        if (balance) {
          const nextPending = Math.max(0, balance.pending - existing.totalDays);
          const nextUsed = balance.used + existing.totalDays;
          await tx.hrmLeaveBalance.update({
            where: { id: balance.id },
            data: {
              pending: nextPending,
              used: nextUsed,
              balance: this.computeBalanceAvailable({ ...balance, used: nextUsed }),
            },
          });
        }
      }

      const row = await tx.hrmLeaveRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedBy: currentUser?.email || currentUser?.id || 'HR/Manager',
          approvedAt: new Date(),
        },
      });

      await tx.hrmApprovalRequest.updateMany({
        where: { module: 'LEAVE', entityId: id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          approverUserId: currentUser?.id || currentUser?.userId || null,
          decidedAt: new Date(),
        },
      });

      return row;
    });

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveRequest',
      entityId: id,
      action: 'APPROVE',
      details: { previousStatus: existing.status, status: 'APPROVED' },
      user: currentUser,
    });

    return updated;
  }

  async reject(id: string, reason?: string, currentUser?: any) {
    const existing = await this.prisma.hrmLeaveRequest.findUnique({
      where: { id },
      include: { leaveTypeRef: true },
    });
    if (!existing) throw new NotFoundException(`Leave request ${id} not found`);
    if (existing.status !== 'PENDING') {
      throw new BadRequestException(`Leave request is already ${existing.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.leaveTypeId && existing.leaveTypeRef?.isPaid && existing.leaveType !== 'CO' && existing.leaveType !== 'ML') {
        const year = existing.startDate.getFullYear();
        const balance = await tx.hrmLeaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: existing.employeeId,
              leaveTypeId: existing.leaveTypeId,
              year,
            },
          },
        });
        if (balance) {
          await tx.hrmLeaveBalance.update({
            where: { id: balance.id },
            data: { pending: Math.max(0, balance.pending - existing.totalDays) },
          });
        }
      }

      const row = await tx.hrmLeaveRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionReason: reason || 'Rejected by Manager / HR',
          approvedBy: currentUser?.email || currentUser?.id || null,
          approvedAt: new Date(),
        },
      });

      await tx.hrmApprovalRequest.updateMany({
        where: { module: 'LEAVE', entityId: id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          remarks: reason || 'Rejected',
          approverUserId: currentUser?.id || currentUser?.userId || null,
          decidedAt: new Date(),
        },
      });

      return row;
    });

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveRequest',
      entityId: id,
      action: 'REJECT',
      details: { status: 'REJECTED', rejectionReason: reason },
      user: currentUser,
    });

    return updated;
  }

  async cancel(id: string, currentUser?: any) {
    const existing = await this.prisma.hrmLeaveRequest.findUnique({
      where: { id },
      include: { employee: true, leaveTypeRef: true },
    });
    if (!existing) throw new NotFoundException(`Leave request ${id} not found`);
    if (existing.status === 'CANCELLED' || existing.status === 'REJECTED') {
      throw new BadRequestException(`Leave request is already ${existing.status}`);
    }

    if (currentUser && !this.isHrOrAdmin(currentUser)) {
      const selfEmp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, userId: currentUser.id || currentUser.userId },
      });
      if (!selfEmp || selfEmp.id !== existing.employeeId) {
        throw new ForbiddenException('You can cancel only your own leave requests');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.leaveTypeId && existing.leaveTypeRef?.isPaid && existing.leaveType !== 'CO' && existing.leaveType !== 'ML') {
        const year = existing.startDate.getFullYear();
        const balance = await tx.hrmLeaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: existing.employeeId,
              leaveTypeId: existing.leaveTypeId,
              year,
            },
          },
        });
        if (balance) {
          const nextPending =
            existing.status === 'PENDING'
              ? Math.max(0, balance.pending - existing.totalDays)
              : balance.pending;
          const nextUsed =
            existing.status === 'APPROVED'
              ? Math.max(0, balance.used - existing.totalDays)
              : balance.used;
          await tx.hrmLeaveBalance.update({
            where: { id: balance.id },
            data: {
              pending: nextPending,
              used: nextUsed,
              balance: this.computeBalanceAvailable({ ...balance, used: nextUsed }),
            },
          });
        }
      }

      return tx.hrmLeaveRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledBy: currentUser?.email || currentUser?.id || 'User',
          cancelledAt: new Date(),
        },
      });
    });

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveRequest',
      entityId: id,
      action: 'CANCEL',
      details: { previousStatus: existing.status, status: 'CANCELLED' },
      user: currentUser,
    });

    return updated;
  }

  // ==================== LEAVE TYPES ====================

  async getLeaveTypes() {
    const items = await this.prisma.hrmLeaveType.findMany({
      where: { isDeleted: false },
      orderBy: [{ isStatutory: 'desc' }, { code: 'asc' }],
    });
    return { data: items, meta: { total: items.length } };
  }

  async createLeaveType(dto: CreateLeaveTypeDto, user?: any) {
    const created = await this.prisma.hrmLeaveType.create({
      data: {
        ...dto,
        code: dto.code.trim().toUpperCase(),
        workspaceId: user?.activeWorkspaceId || null,
      },
    });
    await this.auditHelper.logAction({
      entityType: 'HrmLeaveType',
      entityId: created.id,
      action: 'CREATE',
      details: created,
      user,
    });
    return created;
  }

  async updateLeaveType(id: string, dto: UpdateLeaveTypeDto, user?: any) {
    const existing = await this.prisma.hrmLeaveType.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Leave Type ${id} not found`);
    const updated = await this.prisma.hrmLeaveType.update({ where: { id }, data: dto });
    await this.auditHelper.logAction({
      entityType: 'HrmLeaveType',
      entityId: id,
      action: 'UPDATE',
      details: { oldValues: existing, newValues: updated },
      user,
    });
    return updated;
  }

  // ==================== LEAVE BALANCES, ACCRUAL, CARRY-FORWARD, ENCASHMENT ====================

  async getBalances(query?: any, currentUser?: any) {
    const year = query?.year ? parseInt(String(query.year), 10) : new Date().getFullYear();
    const where: any = { year };
    if (query?.employeeId) where.employeeId = query.employeeId;

    if (currentUser && !this.isHrOrAdmin(currentUser)) {
      const selfEmp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, userId: currentUser.id || currentUser.userId },
      });
      if (!selfEmp) return { data: [], meta: { total: 0 } };
      where.employeeId = selfEmp.id;
    }

    const balances = await this.prisma.hrmLeaveBalance.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
        leaveType: true,
      },
      orderBy: [{ employeeId: 'asc' }, { leaveType: { code: 'asc' } }],
    });

    const formatted = balances.map((b) => ({
      ...b,
      employeeName: b.employee ? `${b.employee.firstName} ${b.employee.lastName}`.trim() : null,
      employeeNumber: b.employee?.employeeNumber || null,
      leaveTypeCode: b.leaveType.code,
      leaveTypeName: b.leaveType.name,
      available: Math.max(0, Number((b.balance - b.pending).toFixed(2))),
    }));

    return { data: formatted, meta: { total: formatted.length, year } };
  }

  async allocateBalances(dto: AllocateLeaveBalanceDto, user?: any) {
    const [employees, leaveTypes, existingBalances] = await Promise.all([
      this.prisma.hrmEmployee.findMany({
        where: {
          isDeleted: false,
          status: { in: ['ACTIVE', 'ON_LEAVE'] },
          ...(dto.employeeId ? { id: dto.employeeId } : {}),
        },
        select: { id: true, gender: true, workspaceId: true },
      }),
      this.prisma.hrmLeaveType.findMany({
        where: {
          isDeleted: false,
          status: 'ACTIVE',
          ...(dto.leaveTypeId ? { id: dto.leaveTypeId } : {}),
        },
      }),
      this.prisma.hrmLeaveBalance.findMany({
        where: {
          year: dto.year,
          ...(dto.employeeId ? { employeeId: dto.employeeId } : {}),
          ...(dto.leaveTypeId ? { leaveTypeId: dto.leaveTypeId } : {}),
        },
        select: { employeeId: true, leaveTypeId: true },
      }),
    ]);

    const existingKeys = new Set(
      existingBalances.map((b) => `${b.employeeId}::${b.leaveTypeId}`),
    );
    const toCreate: any[] = [];

    for (const emp of employees) {
      for (const lt of leaveTypes) {
        if (
          lt.applicableGender !== 'ALL' &&
          emp.gender &&
          emp.gender.toUpperCase() !== lt.applicableGender
        ) {
          continue;
        }
        const key = `${emp.id}::${lt.id}`;
        if (existingKeys.has(key)) continue;

        const initialAlloc = lt.accrualFrequency === 'MONTHLY' ? 0 : lt.annualQuota;
        toCreate.push({
          employeeId: emp.id,
          leaveTypeId: lt.id,
          year: dto.year,
          allocated: initialAlloc,
          balance: initialAlloc,
          workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
        });
      }
    }

    let createdCount = 0;
    if (toCreate.length > 0) {
      const result = await this.prisma.hrmLeaveBalance.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      createdCount = result.count;
    }

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveBalance',
      entityId: `${dto.year}`,
      action: 'ALLOCATE',
      details: { year: dto.year, allocatedCount: createdCount, employees: employees.length },
      user,
    });

    return {
      message:
        createdCount > 0
          ? `Allocated ${createdCount} leave balance record(s) for ${dto.year}`
          : `All leave quotas for ${dto.year} are already allocated (${existingBalances.length} existing record(s))`,
      allocatedCount: createdCount,
    };
  }

  async runMonthlyAccrual(dto: AccrueLeaveDto, user?: any) {
    const [monthlyTypes, employees] = await Promise.all([
      this.prisma.hrmLeaveType.findMany({
        where: { isDeleted: false, status: 'ACTIVE', accrualFrequency: 'MONTHLY' },
      }),
      this.prisma.hrmEmployee.findMany({
        where: {
          isDeleted: false,
          status: { in: ['ACTIVE', 'ON_LEAVE'] },
          ...(dto.employeeId ? { id: dto.employeeId } : {}),
        },
        select: { id: true, workspaceId: true },
      }),
    ]);

    if (monthlyTypes.length === 0 || employees.length === 0) {
      return {
        message: 'No active monthly-accrual leave policies or eligible employees found',
        updatedCount: 0,
      };
    }

    const existingBalances = await this.prisma.hrmLeaveBalance.findMany({
      where: {
        year: dto.year,
        leaveTypeId: { in: monthlyTypes.map((lt) => lt.id) },
        ...(dto.employeeId ? { employeeId: dto.employeeId } : {}),
      },
    });
    const existingMap = new Map(
      existingBalances.map((b) => [`${b.employeeId}::${b.leaveTypeId}`, b]),
    );

    const toCreate: any[] = [];
    const toUpdate: Array<() => Promise<any>> = [];

    for (const emp of employees) {
      for (const lt of monthlyTypes) {
        const monthlyCredit = Number((lt.annualQuota / 12).toFixed(2));
        const existing = existingMap.get(`${emp.id}::${lt.id}`);
        if (existing) {
          const nextAccrued = Math.min(
            lt.annualQuota,
            Number((existing.accrued + monthlyCredit).toFixed(2)),
          );
          const nextBalance = this.computeBalanceAvailable({
            ...existing,
            accrued: nextAccrued,
          });
          toUpdate.push(() =>
            this.prisma.hrmLeaveBalance.update({
              where: { id: existing.id },
              data: { accrued: nextAccrued, balance: nextBalance },
            }),
          );
        } else {
          toCreate.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year: dto.year,
            accrued: monthlyCredit,
            balance: monthlyCredit,
            workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
          });
        }
      }
    }

    let updatedCount = 0;
    if (toCreate.length > 0) {
      const created = await this.prisma.hrmLeaveBalance.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      updatedCount += created.count;
    }
    if (toUpdate.length > 0) {
      await Promise.all(toUpdate.map((fn) => fn()));
      updatedCount += toUpdate.length;
    }

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveBalance',
      entityId: `${dto.year}-${dto.month || 'ALL'}`,
      action: 'MONTHLY_ACCRUAL',
      details: { year: dto.year, month: dto.month, updatedCount },
      user,
    });

    return {
      message: `Monthly accrual processed for ${updatedCount} leave balance record(s)`,
      updatedCount,
    };
  }

  async runCarryForward(dto: CarryForwardLeaveDto, user?: any) {
    if (dto.toYear <= dto.fromYear) {
      throw new BadRequestException('toYear must be greater than fromYear');
    }

    const oldBalances = await this.prisma.hrmLeaveBalance.findMany({
      where: {
        year: dto.fromYear,
        ...(dto.employeeId ? { employeeId: dto.employeeId } : {}),
        leaveType: { carryForwardAllowed: true },
      },
      include: { leaveType: true },
    });

    if (oldBalances.length === 0) {
      return {
        message: `No carry-forward eligible leave balances found for ${dto.fromYear}`,
        carriedCount: 0,
      };
    }

    let carriedCount = 0;
    for (const old of oldBalances) {
      const cap = old.leaveType.maxCarryForwardDays || 0;
      const toCarry = Math.min(Math.max(0, old.balance), cap > 0 ? cap : old.balance);
      const lapsed = Math.max(0, Number((old.balance - toCarry).toFixed(2)));

      await this.prisma.$transaction(async (tx) => {
        await tx.hrmLeaveBalance.update({
          where: { id: old.id },
          data: { lapsed, balance: Math.max(0, Number((old.balance - lapsed).toFixed(2))) },
        });

        const nextYearBal = await tx.hrmLeaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: old.employeeId,
              leaveTypeId: old.leaveTypeId,
              year: dto.toYear,
            },
          },
        });
        if (nextYearBal) {
          const cf = toCarry;
          await tx.hrmLeaveBalance.update({
            where: { id: nextYearBal.id },
            data: {
              carriedForward: cf,
              balance: this.computeBalanceAvailable({ ...nextYearBal, carriedForward: cf }),
            },
          });
        } else {
          await tx.hrmLeaveBalance.create({
            data: {
              employeeId: old.employeeId,
              leaveTypeId: old.leaveTypeId,
              year: dto.toYear,
              carriedForward: toCarry,
              balance: toCarry,
              workspaceId: old.workspaceId,
            },
          });
        }
      });
      carriedCount++;
    }

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveBalance',
      entityId: `${dto.fromYear}->${dto.toYear}`,
      action: 'CARRY_FORWARD',
      details: { fromYear: dto.fromYear, toYear: dto.toYear, carriedCount },
      user,
    });

    return {
      message: `Carry-forward completed: ${carriedCount} balance(s) moved (${dto.fromYear} → ${dto.toYear})`,
      carriedCount,
    };
  }

  async encashLeave(dto: EncashLeaveDto, user?: any) {
    const emp = await this.resolveEmployee(dto.employeeId, user);
    const leaveType = await this.prisma.hrmLeaveType.findUnique({ where: { id: dto.leaveTypeId } });
    if (!leaveType) throw new NotFoundException(`Leave type ${dto.leaveTypeId} not found`);
    if (!leaveType.encashmentAllowed) {
      throw new BadRequestException(`${leaveType.name} is not eligible for encashment`);
    }

    const bal = await this.prisma.hrmLeaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: emp.id,
          leaveTypeId: leaveType.id,
          year: dto.year,
        },
      },
    });
    if (!bal) throw new NotFoundException('Leave balance record not found');
    const available = bal.balance - bal.pending;
    if (available < dto.days) {
      throw new BadRequestException(`Insufficient available balance (${available}) for encashment`);
    }
    if (leaveType.maxEncashmentDays > 0 && bal.encashed + dto.days > leaveType.maxEncashmentDays) {
      throw new BadRequestException(
        `Exceeds annual encashment cap of ${leaveType.maxEncashmentDays} days for ${leaveType.name}`,
      );
    }

    const dailyRate = emp.salary ? Number(((emp.salary / 12) / 26).toFixed(2)) : 0;
    const encashmentAmount = Number((dailyRate * dto.days).toFixed(2));
    const nextEncashed = bal.encashed + dto.days;

    const updated = await this.prisma.hrmLeaveBalance.update({
      where: { id: bal.id },
      data: {
        encashed: nextEncashed,
        balance: this.computeBalanceAvailable({ ...bal, encashed: nextEncashed }),
      },
    });

    await this.auditHelper.logAction({
      entityType: 'HrmLeaveBalance',
      entityId: bal.id,
      action: 'ENCASH',
      details: { employeeId: emp.id, days: dto.days, encashmentAmount, year: dto.year },
      user,
    });

    return {
      balance: updated,
      encashedDays: dto.days,
      estimatedDailyWage: dailyRate,
      encashmentAmount,
    };
  }

  // ==================== HOLIDAY CALENDAR ====================

  async getHolidays(query?: any) {
    const where: any = {};
    if (query?.year) where.year = parseInt(String(query.year), 10);
    if (query?.state && query.state !== 'ALL') {
      where.OR = [{ state: 'ALL' }, { state: query.state }];
    }
    if (query?.branchId) where.branchId = query.branchId;

    const items = await this.prisma.hrmHoliday.findMany({
      where,
      include: { branch: { select: { id: true, name: true, state: true } } },
      orderBy: { date: 'asc' },
    });
    return { data: items, meta: { total: items.length } };
  }

  async createHoliday(dto: CreateHolidayDto, user?: any) {
    const d = new Date(dto.date);
    const created = await this.prisma.hrmHoliday.create({
      data: {
        name: dto.name,
        date: d,
        year: d.getFullYear(),
        state: dto.state || 'ALL',
        branchId: dto.branchId || null,
        holidayType: dto.holidayType || 'FESTIVAL',
        isOptional: Boolean(dto.isOptional),
        description: dto.description || null,
        workspaceId: user?.activeWorkspaceId || null,
      },
    });
    await this.auditHelper.logAction({
      entityType: 'HrmHoliday',
      entityId: created.id,
      action: 'CREATE',
      details: created,
      user,
    });
    return created;
  }

  async deleteHoliday(id: string) {
    const existing = await this.prisma.hrmHoliday.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Holiday ${id} not found`);
    await this.prisma.hrmHoliday.delete({ where: { id } });
    return { message: 'Holiday deleted', id };
  }

  async seedIndianHolidays(dto: SeedHolidaysDto, user?: any) {
    const y = dto.year;
    const defaults = [
      { name: 'Pongal / Makar Sankranti', date: `${y}-01-14`, state: 'Tamil Nadu', holidayType: 'STATE', isOptional: false },
      { name: 'Republic Day', date: `${y}-01-26`, state: 'ALL', holidayType: 'NATIONAL', isOptional: false },
      { name: 'Tamil New Year / Vishu', date: `${y}-04-14`, state: 'Tamil Nadu', holidayType: 'STATE', isOptional: false },
      { name: 'May Day / Maharashtra Day', date: `${y}-05-01`, state: 'ALL', holidayType: 'NATIONAL', isOptional: false },
      { name: 'Independence Day', date: `${y}-08-15`, state: 'ALL', holidayType: 'NATIONAL', isOptional: false },
      { name: 'Gandhi Jayanti', date: `${y}-10-02`, state: 'ALL', holidayType: 'NATIONAL', isOptional: false },
      { name: 'Ayudha Puja / Dussehra', date: `${y}-10-19`, state: 'ALL', holidayType: 'FESTIVAL', isOptional: false },
      { name: 'Deepavali', date: `${y}-11-08`, state: 'ALL', holidayType: 'FESTIVAL', isOptional: false },
      { name: 'Christmas Day', date: `${y}-12-25`, state: 'ALL', holidayType: 'FESTIVAL', isOptional: false },
    ];

    const existing = await this.prisma.hrmHoliday.findMany({
      where: { year: y },
      select: { name: true, state: true },
    });
    const existingKeys = new Set(existing.map((h) => `${h.name}::${h.state}`));

    const toCreate = defaults
      .filter((h) => !(dto.state && dto.state !== 'ALL' && h.state !== 'ALL' && h.state !== dto.state))
      .filter((h) => !existingKeys.has(`${h.name}::${h.state}`))
      .map((h) => ({
        name: h.name,
        date: new Date(h.date),
        year: y,
        state: h.state,
        holidayType: h.holidayType,
        isOptional: h.isOptional,
        workspaceId: user?.activeWorkspaceId || null,
      }));

    let created = 0;
    if (toCreate.length > 0) {
      const res = await this.prisma.hrmHoliday.createMany({ data: toCreate });
      created = res.count;
    }

    return {
      message:
        created > 0
          ? `Seeded ${created} Indian public holiday(s) for ${y}`
          : `All standard Indian public holidays for ${y} are already present (${existing.length} holiday(s))`,
      createdCount: created,
    };
  }
}
