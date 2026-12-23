import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { HrmAttendanceService } from './attendance/attendance.service';
import { HrmLeaveManagementService } from './leave-management/leave-management.service';

describe('Phase 3 Attendance & Indian Leave Services', () => {
  describe('HrmAttendanceService', () => {
    let attService: HrmAttendanceService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn() },
        hrmShift: { findFirst: vi.fn() },
        hrmHoliday: { findFirst: vi.fn() },
        hrmAttendance: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        hrmAttendanceRegularization: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        hrmLeaveRequest: { count: vi.fn(), findMany: vi.fn() },
        hrmApprovalRequest: { create: vi.fn(), updateMany: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      attService = new HrmAttendanceService(prismaMock, auditMock);
    });

    it('computes net working hours, late arrival & overtime hours against shift schedule', async () => {
      const shift = {
        id: 'sh-day',
        name: 'General Shift',
        startTime: '09:30',
        endTime: '18:30',
        breakMinutes: 60,
        graceLateMinutes: 15,
        halfDayHours: 4.0,
        fullDayHours: 8.0,
        weeklyOffDays: ['SUNDAY'],
      };

      // Check-in at 10:00 (15 mins past 09:45 grace -> lateMinutes=15)
      // Check-out at 20:00 (10h total span - 1h break = 9.0 working hrs -> 1.0h overtime)
      const clockIn = new Date();
      clockIn.setHours(10, 0, 0, 0);
      const clockOut = new Date();
      clockOut.setHours(20, 0, 0, 0);

      prismaMock.hrmAttendance.findUnique.mockResolvedValue({
        id: 'att-1',
        employeeId: 'emp-1',
        date: clockIn,
        clockIn,
        breakMinutes: 60,
        isHoliday: false,
        isWeeklyOff: false,
        shift,
        employee: { firstName: 'Siva', lastName: 'Kumar', employeeNumber: 'EMP-0001' },
      });

      vi.useFakeTimers();
      vi.setSystemTime(clockOut);
      prismaMock.hrmAttendance.update.mockImplementation(async ({ data }: any) => ({
        id: 'att-1',
        date: clockIn,
        clockIn,
        shift,
        employee: { firstName: 'Siva', lastName: 'Kumar', employeeNumber: 'EMP-0001' },
        ...data,
      }));

      try {
        const out = await attService.checkOut('att-1');
        expect(out.totalHours).toBe(9);
        expect(out.overtimeHours).toBe(1);
        expect(out.lateMinutes).toBe(15);
        expect(out.status).toBe('LATE');
      } finally {
        vi.useRealTimers();
      }
    });

    it('creates regularization + HrmApprovalRequest atomically and supports manager approval', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-1',
        firstName: 'Meera',
        lastName: 'Nair',
        workspaceId: 'ws-1',
        branch: { state: 'Tamil Nadu' },
        shiftAssignments: [],
      });
      prismaMock.hrmAttendanceRegularization.create.mockResolvedValue({
        id: 'reg-1',
        employeeId: 'emp-1',
        requestType: 'MISSED_PUNCH',
        status: 'PENDING',
      });

      const created = await attService.submitRegularization({
        employeeId: 'emp-1',
        attendanceDate: '2026-10-12',
        requestType: 'MISSED_PUNCH',
        reason: 'Biometric terminal offline at gate',
      });

      expect(created.status).toBe('PENDING');
      expect(prismaMock.hrmApprovalRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ module: 'REGULARIZATION', entityId: 'reg-1' }),
        }),
      );

      prismaMock.hrmAttendanceRegularization.findUnique.mockResolvedValue({ id: 'reg-1', status: 'PENDING' });
      prismaMock.hrmAttendanceRegularization.update.mockResolvedValue({ id: 'reg-1', status: 'MANAGER_APPROVED' });
      const approved = await attService.managerApproveRegularization('reg-1', { id: 'mgr-1' });
      expect(approved.status).toBe('MANAGER_APPROVED');
    });
  });

  describe('HrmLeaveManagementService', () => {
    let leaveService: HrmLeaveManagementService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), findMany: vi.fn() },
        hrmLeaveType: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
        hrmLeaveBalance: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
        hrmLeaveRequest: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), findMany: vi.fn() },
        hrmShiftAssignment: { findFirst: vi.fn().mockResolvedValue(null) },
        hrmHoliday: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
        hrmApprovalRequest: { create: vi.fn(), updateMany: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      leaveService = new HrmLeaveManagementService(prismaMock, auditMock);
    });

    it('rejects Maternity Leave request submitted for a male employee', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-m',
        firstName: 'Ravi',
        lastName: 'Shankar',
        gender: 'MALE',
        branch: { state: 'Tamil Nadu' },
      });
      prismaMock.hrmLeaveType.findFirst.mockResolvedValue({
        id: 'lt-ml',
        code: 'ML',
        name: 'Maternity Leave',
        isPaid: true,
        applicableGender: 'FEMALE',
      });

      await expect(
        leaveService.create({
          employeeId: 'emp-m',
          leaveType: 'ML',
          startDate: '2026-10-05',
          endDate: '2026-10-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('excludes Sundays & public holidays when calculating working days and updates balances across apply -> approve -> cancel', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-f',
        firstName: 'Deepa',
        lastName: 'Krishnan',
        gender: 'FEMALE',
        branch: { state: 'Tamil Nadu' },
        workspaceId: 'ws-1',
      });
      prismaMock.hrmLeaveType.findFirst.mockResolvedValue({
        id: 'lt-cl',
        code: 'CL',
        name: 'Casual Leave',
        annualQuota: 12,
        accrualFrequency: 'ANNUAL',
        isPaid: true,
        applicableGender: 'ALL',
      });
      // Range Oct 1 (Thu) .. Oct 5 (Mon) 2026 = 5 days minus Oct 2 (Gandhi Jayanti) minus Oct 4 (Sunday) = 3 days
      prismaMock.hrmHoliday.findMany.mockResolvedValue([
        { date: new Date('2026-10-02T00:00:00.000Z'), name: 'Gandhi Jayanti' },
      ]);
      prismaMock.hrmLeaveBalance.findUnique.mockResolvedValue({
        id: 'bal-1',
        employeeId: 'emp-f',
        leaveTypeId: 'lt-cl',
        year: 2026,
        allocated: 12,
        accrued: 0,
        carriedForward: 0,
        used: 0,
        encashed: 0,
        lapsed: 0,
        pending: 0,
        balance: 12,
      });

      let balUpdateCall: any;
      prismaMock.hrmLeaveBalance.update.mockImplementation(async (args: any) => {
        balUpdateCall = args;
        return { id: 'bal-1', allocated: 12, used: 3, pending: 0, balance: 9 };
      });
      prismaMock.hrmLeaveRequest.create.mockImplementation(async ({ data }: any) => ({
        id: 'lr-1',
        ...data,
        employee: { firstName: 'Deepa', lastName: 'Krishnan', employeeNumber: 'EMP-0010' },
      }));

      const req = await leaveService.create(
        {
          employeeId: 'emp-f',
          leaveType: 'CL',
          startDate: '2026-10-01',
          endDate: '2026-10-05',
          reason: 'Family function',
        },
        { id: 'hr-1' },
      );

      expect(req.totalDays).toBe(3);
      expect(balUpdateCall.data.pending).toEqual({ increment: 3 });

      // Approve move: pending 3 -> 0, used 0 -> 3, balance 12 -> 9
      prismaMock.hrmLeaveRequest.findUnique.mockResolvedValue({
        id: 'lr-1',
        employeeId: 'emp-f',
        leaveTypeId: 'lt-cl',
        leaveType: 'CL',
        totalDays: 3,
        status: 'PENDING',
        startDate: new Date('2026-10-01'),
        leaveTypeRef: { isPaid: true },
        employee: { firstName: 'Deepa', lastName: 'Krishnan' },
      });
      prismaMock.hrmLeaveBalance.findUnique.mockResolvedValue({
        id: 'bal-1',
        allocated: 12,
        accrued: 0,
        carriedForward: 0,
        used: 0,
        encashed: 0,
        lapsed: 0,
        pending: 3,
        balance: 12,
      });
      prismaMock.hrmLeaveRequest.update.mockResolvedValue({ id: 'lr-1', status: 'APPROVED' });

      await leaveService.approve('lr-1', { id: 'mgr-1' });
      expect(balUpdateCall.data.used).toBe(3);
      expect(balUpdateCall.data.balance).toBe(9);

      // Post-approval cancel restores used -> 0 and balance -> 12
      prismaMock.hrmLeaveRequest.findUnique.mockResolvedValue({
        id: 'lr-1',
        employeeId: 'emp-f',
        leaveTypeId: 'lt-cl',
        leaveType: 'CL',
        totalDays: 3,
        status: 'APPROVED',
        startDate: new Date('2026-10-01'),
        leaveTypeRef: { isPaid: true },
      });
      prismaMock.hrmLeaveBalance.findUnique.mockResolvedValue({
        id: 'bal-1',
        allocated: 12,
        accrued: 0,
        carriedForward: 0,
        used: 3,
        encashed: 0,
        lapsed: 0,
        pending: 0,
        balance: 9,
      });
      prismaMock.hrmLeaveRequest.update.mockResolvedValue({ id: 'lr-1', status: 'CANCELLED' });

      await leaveService.cancel('lr-1', { id: 'hr-1', role: { name: 'HR_ADMIN' } });
      expect(balUpdateCall.data.used).toBe(0);
      expect(balUpdateCall.data.balance).toBe(12);
    });
  });
});
