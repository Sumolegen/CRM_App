import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { HrmPayrollService } from './payroll/payroll.service';
import { HrmAttendanceService } from './attendance/attendance.service';
import { HrmLeaveManagementService } from './leave-management/leave-management.service';
import { HrmTaxTdsService } from './compliance/tds-tax.service';
import { HrmPerformanceService } from './performance/performance.service';
import { INITIAL_INDIAN_STATUTORY_RULES } from './statutory-rules/statutory-rules.seed';
import {
  computeEsiBreakdown,
  computeProfessionalTax,
  computeOvertimePay,
  computeGratuity,
} from './common/indian-payroll-calculator';
import { ROLE_PERMISSION_MATRIX, hasHrmPermission } from './common/hrm-rbac';

const findSeed = (code: string, version = 1) =>
  INITIAL_INDIAN_STATUTORY_RULES.find((r) => r.ruleCode === code && r.version === version);

describe('Phase 8 Comprehensive Indian HRMS Validation & Edge-Case Suite', () => {
  describe('Mid-Month Join, Mid-Month Exit, Salary Revision & Locked History Immutability', () => {
    let payrollService: HrmPayrollService;
    let prismaMock: any;
    let rulesMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmPayrollRun: {
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          findMany: vi.fn(),
        },
        hrmEmployee: { findMany: vi.fn(), findFirst: vi.fn() },
        hrmLeaveRequest: { findMany: vi.fn().mockResolvedValue([]) },
        hrmOvertimeRecord: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
        hrmEmployeeLoanAdvance: { findMany: vi.fn().mockResolvedValue([]), update: vi.fn() },
        hrmEsiRecord: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn(), deleteMany: vi.fn() },
        hrmPayslip: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
        hrmTaxCalculation: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), deleteMany: vi.fn() },
        hrmPfRecord: { create: vi.fn(), deleteMany: vi.fn() },
        hrmPtRecord: { create: vi.fn(), deleteMany: vi.fn() },
        hrmLwfRecord: { create: vi.fn(), deleteMany: vi.fn() },
        hrmApprovalRequest: { create: vi.fn(), updateMany: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      rulesMock = {
        resolvePayrollRuleBundle: vi.fn(async ({ asOfDate, state }: any) => {
          const isPreSep = new Date(asOfDate) < new Date('2026-09-17T00:00:00.000Z');
          return {
            epf: findSeed('EPF_STANDARD', isPreSep ? 1 : 2),
            esi: findSeed('ESI_STANDARD', 1),
            pt:
              state === 'Maharashtra'
                ? findSeed('PT_MAHARASHTRA', 1)
                : state === 'Delhi'
                  ? null
                  : findSeed('PT_TAMIL_NADU', 1),
            lwf: findSeed('LWF_TAMIL_NADU', 1),
            tdsNew: findSeed('IT2025_NEW_REGIME', 1),
            tdsOld: findSeed('IT2025_OLD_REGIME', 1),
            gratuity: findSeed('GRATUITY_CSS2020', 1),
            bonus: findSeed('BONUS_STANDARD', 1),
            overtime: findSeed('OVERTIME_STANDARD', 1),
          };
        }),
      };
      payrollService = new HrmPayrollService(prismaMock, rulesMock, { logAction: vi.fn() } as any);
    });

    it('prorates salary accurately for mid-month joiner (Dec 16 = 16/31 days) & excludes post-exit employee next month', async () => {
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValue(null);
      prismaMock.hrmPayrollRun.create.mockResolvedValue({
        id: 'run-dec26',
        month: 'December 2026',
        periodCode: '2026-12',
        financialYear: '2026-27',
        status: 'GENERATED',
      });

      const baseEmp = {
        gender: 'MALE',
        pfApplicable: true,
        pfOnActualWages: false,
        esiApplicable: false,
        ptApplicable: true,
        lwfApplicable: false,
        taxRegimePreference: 'NEW',
        branch: { id: 'br-dl', state: 'Delhi', establishmentType: 'SHOPS_AND_ESTABLISHMENTS' },
        designation: { title: 'Software Engineer' },
        salaryStructures: [
          {
            basicPay: 31000,
            daPay: 0,
            hraPay: 15500,
            conveyancePay: 0,
            medicalPay: 0,
            specialAllowance: 15500,
            otherAllowances: 0,
            annualCtc: 744000,
          },
        ],
        taxDeclarations: [],
      };

      prismaMock.hrmEmployee.findMany.mockResolvedValue([
        {
          ...baseEmp,
          id: 'emp-join',
          employeeNumber: 'EMP-JOIN',
          firstName: 'Mid',
          lastName: 'Joiner',
          status: 'ACTIVE',
          joiningDate: new Date('2026-12-16T00:00:00.000Z'), // 16 to 31 Dec = 16 days
          lastWorkingDate: null,
          exitDate: null,
        },
        {
          ...baseEmp,
          id: 'emp-exit',
          employeeNumber: 'EMP-EXIT',
          firstName: 'Mid',
          lastName: 'Leaver',
          status: 'RESIGNED',
          joiningDate: new Date('2024-01-01T00:00:00.000Z'),
          lastWorkingDate: new Date('2026-12-10T00:00:00.000Z'), // 1 to 10 Dec = 10 days
          exitDate: new Date('2026-12-10T00:00:00.000Z'),
        },
        {
          ...baseEmp,
          id: 'emp-old-exit',
          employeeNumber: 'EMP-GONE',
          firstName: 'Already',
          lastName: 'Exited',
          status: 'RESIGNED',
          joiningDate: new Date('2023-01-01T00:00:00.000Z'),
          lastWorkingDate: new Date('2026-11-20T00:00:00.000Z'), // Exited before Dec -> MUST exclude
          exitDate: new Date('2026-11-20T00:00:00.000Z'),
        },
      ]);

      const slips: any[] = [];
      prismaMock.hrmPayslip.create.mockImplementation(async ({ data }: any) => {
        const s = { id: `slip-${data.employeeId}`, ...data };
        slips.push(s);
        return s;
      });
      prismaMock.hrmPayrollRun.update.mockImplementation(async ({ data }: any) => ({
        id: 'run-dec26',
        month: 'December 2026',
        ...data,
      }));

      const res = await payrollService.processRun({ month: '2026-12' });

      expect(res.employeeCount).toBe(2); // Old exit excluded
      const joinSlip = slips.find((s) => s.employeeId === 'emp-join');
      const exitSlip = slips.find((s) => s.employeeId === 'emp-exit');

      // Full monthly gross = 62,000 -> Joiner gets 16/31 * 62,000 = 32,000; Exiter gets 10/31 * 62,000 = 20,000
      expect(joinSlip.paidDays).toBe(16);
      expect(joinSlip.grossEarnings).toBe(32000);
      expect(joinSlip.professionalTax).toBe(0); // Delhi has zero PT

      expect(exitSlip.paidDays).toBe(10);
      expect(exitSlip.grossEarnings).toBe(20000);
    });

    it('blocks recalculation of LOCKED and PAID historical payroll runs even after statutory rule changes', async () => {
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValue({
        id: 'run-aug-locked',
        month: 'August 2026',
        status: 'LOCKED',
      });

      await expect(payrollService.processRun({ month: '2026-08' })).rejects.toThrow(ConflictException);

      prismaMock.hrmPayrollRun.findFirst.mockResolvedValue({
        id: 'run-sep-paid',
        month: 'September 2026',
        status: 'PAID',
      });
      await expect(payrollService.processRun({ month: '2026-09' })).rejects.toThrow(ConflictException);
    });
  });

  describe('ESI Continuation Rule, PwD Ceiling, State PT Slabs, 2x Overtime & Gratuity Categories', () => {
    it('enforces ESI ₹21k general vs ₹25k PwD ceiling and 6-month contribution-period continuation', () => {
      const esiRule = findSeed('ESI_STANDARD', 1);

      // General non-PwD earning ₹23,000 with no prior enrolled months -> NOT eligible
      const newHireOver = computeEsiBreakdown(23000, 6, esiRule, {
        isPersonWithDisability: false,
        coveredAtPeriodStart: false,
      });
      expect(newHireOver.isEligible).toBe(false);
      expect(newHireOver.eeEsi).toBe(0);

      // PwD earning ₹24,000 -> ELIGIBLE up to ₹25,000
      const pwdRes = computeEsiBreakdown(24000, 6, esiRule, { isPersonWithDisability: true });
      expect(pwdRes.isEligible).toBe(true);
      expect(pwdRes.isPwdCeilingApplied).toBe(true);
      expect(pwdRes.eeEsi).toBe(180); // ceil(24000 * 0.0075)
      expect(pwdRes.erEsi).toBe(780); // ceil(24000 * 0.0325)

      // Mid-period increment above ₹21k for already-enrolled IP -> CONTINUES until end of APR_SEP/OCT_MAR period
      const contRes = computeEsiBreakdown(24000, 6, esiRule, {
        coveredAtPeriodStart: true,
        isPersonWithDisability: false,
      });
      expect(contRes.isEligible).toBe(true);
      expect(contRes.isContinuationBenefit).toBe(true);
      expect(contRes.eeEsi).toBe(180);
    });

    it('applies distinct State PT logic: Maharashtra Women exemption vs Feb ₹300 vs Tamil Nadu half-yearly', () => {
      const mhRule = findSeed('PT_MAHARASHTRA', 1);
      const tnRule = findSeed('PT_TAMIL_NADU', 1);

      const mhWoman24k = computeProfessionalTax(24000, 10, mhRule, { gender: 'FEMALE' });
      expect(mhWoman24k.ptAmount).toBe(0);
      expect(mhWoman24k.isExempt).toBe(true);

      const mhManFeb30k = computeProfessionalTax(30000, 2, mhRule, { gender: 'MALE' });
      expect(mhManFeb30k.ptAmount).toBe(300);

      const tnNov = computeProfessionalTax(40000, 11, tnRule);
      expect(tnNov.ptAmount).toBe(0); // Only deducted in Feb/Aug (or month 8/1 per seed)
    });

    it('computes 2x Statutory Overtime & differentiates Fixed-Term 1y vs Permanent 5y Gratuity under CSS 2020', () => {
      const otRule = findSeed('OVERTIME_STANDARD', 1);
      const ot = computeOvertimePay(20800, 10, 'HOLIDAY', otRule);
      // 20800 / (26 * 8 = 208) = ₹100/hr * 10 hrs * 2x = ₹2,000
      expect(ot.hourlyRate).toBe(100);
      expect(ot.multiplier).toBe(2);
      expect(ot.overtimeAmount).toBe(2000);

      const gratRule = findSeed('GRATUITY_CSS2020', 1);
      const fte2yr = computeGratuity(
        {
          joiningDate: new Date('2025-01-01'),
          calculationDate: new Date('2026-06-30'), // ~1.5 yrs
          lastDrawnWages: 26000,
          employmentCategory: 'FIXED_TERM',
        },
        gratRule,
      );
      expect(fte2yr.isEligible).toBe(true);
      expect(fte2yr.eligibilityRuleUsed).toBe('1_YEAR_FIXED_TERM');

      const perm1yr = computeGratuity(
        {
          joiningDate: new Date('2025-01-01'),
          calculationDate: new Date('2026-06-30'), // < 5 yrs
          lastDrawnWages: 26000,
          employmentCategory: 'PERMANENT',
        },
        gratRule,
      );
      expect(perm1yr.isEligible).toBe(false);
    });
  });

  describe('7-Role RBAC & Zero-Leak Unlinked Self-Service Isolation', () => {
    it('enforces separation of duties across SUPER_ADMIN, HR_ADMIN, PAYROLL_ADMIN, COMPLIANCE_OFFICER, EMPLOYEE', () => {
      expect(hasHrmPermission({ role: 'EMPLOYEE' }, 'hrm.payroll:process')).toBe(false);
      expect(hasHrmPermission({ role: 'HR_EXECUTIVE' }, 'hrm.maternity:read')).toBe(false);
      expect(hasHrmPermission({ role: 'HR_ADMIN' }, 'hrm.maternity:read')).toBe(true);
      expect(hasHrmPermission({ role: 'HR_ADMIN' }, 'hrm.posh:ic_access')).toBe(false);
      expect(hasHrmPermission({ role: 'COMPLIANCE_OFFICER' }, 'hrm.posh:ic_access')).toBe(true);
      expect(hasHrmPermission({ role: 'PAYROLL_ADMIN' }, 'hrm.payroll:approve')).toBe(true);
      expect(Object.keys(ROLE_PERMISSION_MATRIX)).toEqual(
        expect.arrayContaining([
          'SUPER_ADMIN',
          'HR_ADMIN',
          'HR_EXECUTIVE',
          'PAYROLL_ADMIN',
          'COMPLIANCE_OFFICER',
          'DEPARTMENT_MANAGER',
          'EMPLOYEE',
        ]),
      );
    });

    it('returns empty collections when an EMPLOYEE user has no linked HrmEmployee record (prevents cross-tenant/IDOR leak)', async () => {
      const empFindFirst = vi.fn().mockResolvedValue(null);
      const mockPrisma: any = {
        hrmEmployee: { findFirst: empFindFirst, findMany: vi.fn() },
        hrmPayslip: { findMany: vi.fn() },
        hrmAttendance: { findMany: vi.fn() },
        hrmAttendanceRegularization: { findMany: vi.fn() },
        hrmLeaveRequest: { findMany: vi.fn() },
        hrmLeaveBalance: { findMany: vi.fn() },
        hrmTaxDeclaration: { findMany: vi.fn() },
        hrmTaxCalculation: { findMany: vi.fn() },
        hrmEmployeeGoal: { findMany: vi.fn() },
        hrmPerformanceReview: { findMany: vi.fn() },
      };

      const empUser = { id: 'orphan-user-1', email: 'unlinked@company.in', role: { name: 'EMPLOYEE' } };

      const paySvc = new HrmPayrollService(mockPrisma, {} as any, {} as any);
      expect((await paySvc.getSlips({}, empUser)).data).toEqual([]);
      expect(mockPrisma.hrmPayslip.findMany).not.toHaveBeenCalled();

      const attSvc = new HrmAttendanceService(mockPrisma, {} as any);
      expect((await attSvc.findAll({}, empUser)).data).toEqual([]);
      expect((await attSvc.listRegularizations({}, empUser)).data).toEqual([]);
      expect(mockPrisma.hrmAttendance.findMany).not.toHaveBeenCalled();

      const leaveSvc = new HrmLeaveManagementService(mockPrisma, {} as any);
      expect((await leaveSvc.findAll({}, empUser)).data).toEqual([]);
      expect((await leaveSvc.getBalances({}, empUser)).data).toEqual([]);
      expect(mockPrisma.hrmLeaveRequest.findMany).not.toHaveBeenCalled();

      const tdsSvc = new HrmTaxTdsService(mockPrisma, {} as any, {} as any);
      expect((await tdsSvc.listDeclarations({}, empUser)).data).toEqual([]);
      expect((await tdsSvc.listTaxCalculations({}, empUser)).data).toEqual([]);

      const perfSvc = new HrmPerformanceService(mockPrisma, {} as any);
      expect((await perfSvc.getGoals({}, empUser)).data).toEqual([]);
      expect((await perfSvc.getReviews({}, empUser)).data).toEqual([]);
    });
  });
});
