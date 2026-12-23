import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { HrmPayrollService } from './payroll.service';
import { HrmSalaryStructuresService } from './salary-structures.service';
import { INITIAL_INDIAN_STATUTORY_RULES } from '../statutory-rules/statutory-rules.seed';

describe('Phase 4 Indian Payroll & Salary Structure Services', () => {
  const findSeed = (code: string, version = 1) =>
    INITIAL_INDIAN_STATUTORY_RULES.find((r) => r.ruleCode === code && r.version === version);

  describe('HrmSalaryStructuresService', () => {
    let structService: HrmSalaryStructuresService;
    let prismaMock: any;
    let rulesMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), update: vi.fn() },
        hrmSalaryComponent: { count: vi.fn(), findMany: vi.fn() },
        hrmSalaryStructure: { updateMany: vi.fn(), create: vi.fn(), findMany: vi.fn() },
        hrmEmployeeHistory: { create: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      rulesMock = {
        resolveRule: vi.fn(async ({ statutoryCategory, state }: any) => {
          if (statutoryCategory === 'EPF') return findSeed('EPF_STANDARD', 2);
          if (statutoryCategory === 'ESI') return findSeed('ESI_STANDARD', 1);
          if (statutoryCategory === 'MINIMUM_WAGE' && state === 'Tamil Nadu') {
            return findSeed('MW_TN_SHOPS_SKILLED', 1);
          }
          return null;
        }),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      structService = new HrmSalaryStructuresService(prismaMock, rulesMock, auditMock);
    });

    it('detects state Minimum Wage non-compliance and applies 50% Wage Code in preview', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-tn',
        employeeNumber: 'EMP-001',
        skillCategory: 'SKILLED',
        pfApplicable: true,
        branch: { state: 'Tamil Nadu' },
      });

      const nonCompliant = await structService.previewCtcBreakup({
        employeeId: 'emp-tn',
        basicPay: 8000,
        hraPay: 4000,
        specialAllowance: 2000,
        effectiveDate: '2026-10-01',
      });
      // Gross = 14,000 < TN Skilled Min Wage 16,200
      expect(nonCompliant.grossSalary).toBe(14000);
      expect(nonCompliant.minimumWageCompliant).toBe(false);
      expect(nonCompliant.minimumWageAlert).toContain('16,200');
      expect(nonCompliant.esiEligible).toBe(true);

      const compliant = await structService.previewCtcBreakup({
        employeeId: 'emp-tn',
        annualCtc: 1200000,
        effectiveDate: '2026-10-01',
      });
      expect(compliant.minimumWageCompliant).toBe(true);
      expect(compliant.statutoryWageBase).toBeGreaterThan(0);
    });

    it('atomically archives old structure and logs SALARY_REVISION history on createStructure', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-tn',
        employeeNumber: 'EMP-001',
        firstName: 'Kavya',
        lastName: 'Sundar',
        salary: 600000,
        skillCategory: 'SKILLED',
        pfApplicable: true,
        esiApplicable: false,
        branch: { state: 'Tamil Nadu' },
      });
      prismaMock.hrmSalaryComponent.findMany.mockResolvedValue([
        { id: 'c-basic', code: 'BASIC' },
        { id: 'c-hra', code: 'HRA' },
      ]);
      prismaMock.hrmSalaryStructure.create.mockImplementation(async ({ data }: any) => ({
        id: 'ss-new',
        ...data,
      }));

      const created = await structService.createStructure({
        employeeId: 'emp-tn',
        annualCtc: 900000,
        autoComputeBreakup: true,
        revisionReason: 'Annual appraisal hike',
      });

      expect(created.isActive).toBe(true);
      expect(prismaMock.hrmSalaryStructure.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { employeeId: 'emp-tn', isActive: true },
          data: expect.objectContaining({ isActive: false }),
        }),
      );
      expect(prismaMock.hrmEmployeeHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ eventType: 'SALARY_REVISION' }),
        }),
      );
    });
  });

  describe('HrmPayrollService', () => {
    let payrollService: HrmPayrollService;
    let prismaMock: any;
    let rulesMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmPayrollRun: {
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          findMany: vi.fn(),
        },
        hrmEmployee: { findMany: vi.fn() },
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
            pt: state === 'Maharashtra' ? findSeed('PT_MAHARASHTRA', 1) : findSeed('PT_TAMIL_NADU', 1),
            lwf: findSeed('LWF_TAMIL_NADU', 1),
            tdsNew: findSeed('IT2025_NEW_REGIME', 1),
            tdsOld: findSeed('IT2025_OLD_REGIME', 1),
            gratuity: findSeed('GRATUITY_CSS2020', 1),
            bonus: findSeed('BONUS_STANDARD', 1),
            overtime: findSeed('OVERTIME_STANDARD', 1),
          };
        }),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      payrollService = new HrmPayrollService(prismaMock, rulesMock, auditMock);
    });

    it('parses Indian Fiscal Year & remaining months cleanly across Apr-Mar calendar', () => {
      const aug = payrollService.parsePayrollPeriod('2026-08');
      expect(aug.periodCode).toBe('2026-08');
      expect(aug.monthLabel).toBe('August 2026');
      expect(aug.financialYear).toBe('2026-27');
      expect(aug.quarter).toBe('Q2');
      expect(aug.remainingMonthsInFy).toBe(8);

      const feb = payrollService.parsePayrollPeriod('February 2027');
      expect(feb.periodCode).toBe('2027-02');
      expect(feb.financialYear).toBe('2026-27');
      expect(feb.quarter).toBe('Q4');
      expect(feb.remainingMonthsInFy).toBe(2);
    });

    it('computes Aug 2026 TN payroll using ₹15,000 EPF ceiling, ESIC 0.75%/3.25% & Half-Yearly PT', async () => {
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValue(null);
      prismaMock.hrmPayrollRun.create.mockResolvedValue({
        id: 'run-aug26',
        month: 'August 2026',
        periodCode: '2026-08',
        financialYear: '2026-27',
        status: 'GENERATED',
      });

      prismaMock.hrmEmployee.findMany.mockResolvedValue([
        {
          id: 'emp-tn-1',
          employeeNumber: 'EMP-101',
          firstName: 'Senthil',
          lastName: 'Nathan',
          gender: 'MALE',
          status: 'ACTIVE',
          pfApplicable: true,
          pfOnActualWages: false,
          esiApplicable: true,
          ptApplicable: true,
          lwfApplicable: true,
          taxRegimePreference: 'NEW',
          joiningDate: new Date('2025-01-10T00:00:00.000Z'),
          branch: { id: 'br-tn', state: 'Tamil Nadu', establishmentType: 'SHOPS_AND_ESTABLISHMENTS' },
          designation: { title: 'Associate Engineer' },
          salaryStructures: [
            {
              basicPay: 12000,
              daPay: 0,
              hraPay: 4800,
              conveyancePay: 1600,
              medicalPay: 1250,
              specialAllowance: 350,
              otherAllowances: 0,
              annualCtc: 270000,
            },
          ],
          taxDeclarations: [],
        },
      ]);

      let savedSlip: any;
      prismaMock.hrmPayslip.create.mockImplementation(async ({ data }: any) => {
        savedSlip = { id: 'slip-aug-1', ...data };
        return savedSlip;
      });
      prismaMock.hrmPayrollRun.update.mockImplementation(async ({ data }: any) => ({
        id: 'run-aug26',
        month: 'August 2026',
        ...data,
      }));

      const res = await payrollService.processRun({ month: '2026-08' });

      // Total Gross = 20,000 <= 21,000 ESI ceiling -> EE ESI = ceil(20000 * 0.0075) = 150
      // Basic 12,000 >= 50% (20,000) -> statutoryWageBase = 12,000 <= ₹15,000 pre-Sep cap -> EE EPF = 1,440
      // TN PT in Aug (half-yearly cumulative 20,000 * 6 = 1,20,000 -> ₹1,250 half-yearly slab? Check TN seed!)
      expect(savedSlip.grossEarnings).toBe(20000);
      expect(savedSlip.employeePf).toBe(1440);
      expect(savedSlip.employeeEsi).toBe(150);
      expect(savedSlip.employerEsi).toBe(650);
      expect(savedSlip.professionalTax).toBeGreaterThan(0); // August deduction month in TN!
      expect(savedSlip.taxDeductions).toBe(0); // Below ₹12L rebate
      expect(res.totalGross).toBe(20000);
      expect(prismaMock.hrmPfRecord.create).toHaveBeenCalledTimes(1);
      expect(prismaMock.hrmEsiRecord.create).toHaveBeenCalledTimes(1);
      expect(prismaMock.hrmPtRecord.create).toHaveBeenCalledTimes(1);
    });

    it('processes Oct 2026 MH Female payroll with LWP proration, approved 2x OT, Loan EMI & Women PT exemption', async () => {
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValue(null);
      prismaMock.hrmPayrollRun.create.mockResolvedValue({
        id: 'run-oct26',
        month: 'October 2026',
        periodCode: '2026-10',
        financialYear: '2026-27',
        status: 'GENERATED',
      });

      prismaMock.hrmEmployee.findMany.mockResolvedValue([
        {
          id: 'emp-mh-1',
          employeeNumber: 'EMP-202',
          firstName: 'Sneha',
          lastName: 'Kulkarni',
          gender: 'FEMALE',
          status: 'ACTIVE',
          pfApplicable: true,
          esiApplicable: false,
          ptApplicable: true,
          lwfApplicable: true,
          taxRegimePreference: 'NEW',
          joiningDate: new Date('2025-04-01T00:00:00.000Z'),
          branch: { id: 'br-mh', state: 'Maharashtra', establishmentType: 'IT_ITES' },
          designation: { title: 'Product Analyst' },
          salaryStructures: [
            {
              basicPay: 31000,
              daPay: 0,
              hraPay: 12400,
              conveyancePay: 1600,
              medicalPay: 1250,
              specialAllowance: 15750,
              otherAllowances: 0,
              annualCtc: 800000,
            },
          ],
          taxDeclarations: [],
        },
      ]);

      // 2 approved LWP days in 31-day Oct 2026 -> paidDays = 29
      prismaMock.hrmLeaveRequest.findMany.mockResolvedValue([
        {
          employeeId: 'emp-mh-1',
          leaveType: 'LWP',
          status: 'APPROVED',
          startDate: new Date('2026-10-12T00:00:00.000Z'),
          endDate: new Date('2026-10-13T00:00:00.000Z'),
          totalDays: 2,
        },
      ]);

      // ₹2,500 approved overtime
      prismaMock.hrmOvertimeRecord.findMany.mockResolvedValue([
        { id: 'ot-1', employeeId: 'emp-mh-1', overtimeHours: 4, overtimeAmount: 2500 },
      ]);

      // ₹5,000 active salary advance recovery
      prismaMock.hrmEmployeeLoanAdvance.findMany.mockResolvedValue([
        {
          id: 'ln-1',
          employeeId: 'emp-mh-1',
          type: 'SALARY_ADVANCE',
          emiAmount: 5000,
          remainingBalance: 10000,
        },
      ]);

      let savedSlip: any;
      prismaMock.hrmPayslip.create.mockImplementation(async ({ data }: any) => {
        savedSlip = { id: 'slip-oct-1', ...data };
        return savedSlip;
      });
      prismaMock.hrmPayrollRun.update.mockImplementation(async ({ data }: any) => ({
        id: 'run-oct26',
        month: 'October 2026',
        ...data,
      }));

      await payrollService.processRun({ month: '2026-10' });

      expect(savedSlip.paidDays).toBe(29);
      expect(savedSlip.lopDays).toBe(2);
      expect(savedSlip.overtimeAmount).toBe(2500);
      expect(savedSlip.advanceRecovery).toBe(5000);
      // Post 17-Sep-2026 ceiling ₹25,000 scaled by 29/31: floor/round ~ 23387 -> PF ~ 2806 (not ₹1800!)
      expect(savedSlip.pfWages).toBeGreaterThan(15000);
      // Maharashtra female > ₹25k pays regular ₹200 MH PT
      expect(savedSlip.professionalTax).toBe(200);
    });

    it('blocks re-processing of LOCKED payroll and settles Loan EMIs permanently upon lockRun', async () => {
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValueOnce({
        id: 'run-locked',
        periodCode: '2026-10',
        status: 'LOCKED',
      });
      await expect(payrollService.processRun({ month: '2026-10' })).rejects.toThrow(ConflictException);

      // Verify lockRun decrements loan balance -> COMPLETED
      prismaMock.hrmPayrollRun.findFirst.mockResolvedValueOnce({
        id: 'run-approved',
        month: 'October 2026',
        periodCode: '2026-10',
        status: 'APPROVED',
        payslips: [{ employeeId: 'emp-1', advanceRecovery: 5000, loanRecovery: 0 }],
      });
      prismaMock.hrmPayrollRun.update.mockResolvedValue({ id: 'run-approved', status: 'LOCKED' });
      prismaMock.hrmEmployeeLoanAdvance.findMany.mockResolvedValue([
        { id: 'ln-1', emiAmount: 5000, totalRepaid: 5000, remainingBalance: 5000 },
      ]);

      await payrollService.lockRun('run-approved', { id: 'admin-1' });
      expect(prismaMock.hrmEmployeeLoanAdvance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ln-1' },
          data: { totalRepaid: 10000, remainingBalance: 0, status: 'COMPLETED' },
        }),
      );
    });
  });
});
