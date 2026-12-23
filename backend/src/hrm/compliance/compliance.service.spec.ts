import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { HrmStatutoryContribService } from './pf-esi-pt-lwf.service';
import { HrmTaxTdsService } from './tds-tax.service';
import { HrmBenefitsComplianceService } from './gratuity-bonus-minwage.service';
import { INITIAL_INDIAN_STATUTORY_RULES } from '../statutory-rules/statutory-rules.seed';

describe('Phase 5 Indian Statutory Compliance Engines', () => {
  const findSeed = (code: string, version = 1) =>
    INITIAL_INDIAN_STATUTORY_RULES.find((r) => r.ruleCode === code && r.version === version);

  describe('HrmStatutoryContribService (EPF ECR & Challans)', () => {
    let service: HrmStatutoryContribService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmPfRecord: { findMany: vi.fn(), updateMany: vi.fn() },
        hrmEsiRecord: { findMany: vi.fn(), updateMany: vi.fn() },
        hrmPtRecord: { findMany: vi.fn(), updateMany: vi.fn() },
        hrmLwfRecord: { findMany: vi.fn(), updateMany: vi.fn() },
        hrmTaxCalculation: { findMany: vi.fn() },
        hrmStatutoryChallan: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), findMany: vi.fn() },
        hrmComplianceRecord: { create: vi.fn(), updateMany: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      service = new HrmStatutoryContribService(prismaMock, {} as any, auditMock);
    });

    it('generates EPFO #~# delimited ECR content and warns on missing 12-digit UANs', async () => {
      prismaMock.hrmPfRecord.findMany.mockResolvedValue([
        {
          id: 'pf-1',
          uanNumber: '100900123456',
          grossWages: 45000,
          pfWages: 25000,
          epsWages: 25000,
          edliWages: 25000,
          eeEpf12: 3000,
          vpfAmount: 0,
          erEpsShare: 2083,
          erEpfShare: 917,
          erEdli05: 125,
          erAdminCharges: 125,
          ncpDays: 0,
          refundAdvance: 0,
          employee: { employeeNumber: 'EMP-101', firstName: 'Ramesh', lastName: 'Babu', uanNumber: '100900123456' },
        },
        {
          id: 'pf-2',
          uanNumber: null,
          grossWages: 20000,
          pfWages: 12000,
          epsWages: 12000,
          edliWages: 12000,
          eeEpf12: 1440,
          vpfAmount: 0,
          erEpsShare: 1000,
          erEpfShare: 440,
          erEdli05: 60,
          erAdminCharges: 60,
          ncpDays: 2,
          refundAdvance: 0,
          employee: { employeeNumber: 'EMP-102', firstName: 'Anitha', lastName: 'Raj', uanNumber: null },
        },
      ]);

      const ecr = await service.exportEpfoEcr(11, 2026);
      expect(ecr.delimiter).toBe('#~#');
      expect(ecr.recordCount).toBe(2);
      expect(ecr.validationWarnings).toHaveLength(1);
      expect(ecr.validationWarnings[0]).toContain('EMP-102');
      const lines = ecr.ecrContent.split('\n');
      expect(lines[0]).toBe('100900123456#~#RAMESH BABU#~#45000#~#25000#~#25000#~#25000#~#3000#~#2083#~#917#~#0#~#0');
      expect(lines[1]).toContain('MISSING_UAN#~#ANITHA RAJ');
      expect(ecr.disclaimer).toContain('does not submit');
    });

    it('aggregates EPF dues into challan, links records, creates ComplianceRecord, and records TRRN payment', async () => {
      prismaMock.hrmPfRecord.findMany.mockResolvedValue([
        { id: 'pf-1', eeEpf12: 1800, vpfAmount: 200, erEpfShare: 550, erEpsShare: 1250, erEdli05: 75, erAdminCharges: 75 },
      ]);
      prismaMock.hrmStatutoryChallan.create.mockImplementation(async ({ data }: any) => ({
        id: 'ch-1',
        ...data,
      }));

      const ch = await service.generateChallan(
        { statutoryCategory: 'EPF', periodMonth: 11, periodYear: 2026 },
        { id: 'comp-1' },
      );

      expect(ch.totalAmountPayable).toBe(3950);
      expect(ch.returnFormType).toBe('ECR');
      expect(prismaMock.hrmPfRecord.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: ['pf-1'] } }, data: { challanId: 'ch-1' } }),
      );
      expect(prismaMock.hrmComplianceRecord.create).toHaveBeenCalledTimes(1);

      prismaMock.hrmStatutoryChallan.findUnique.mockResolvedValue(ch);
      prismaMock.hrmStatutoryChallan.update.mockResolvedValue({ ...ch, paymentStatus: 'PAID', trrnOrChallanNumber: 'TRRN26120001' });

      const paid = await service.recordChallanPayment('ch-1', {
        trrnOrChallanNumber: 'TRRN26120001',
        totalAmountPaid: 3950,
      });
      expect(paid.paymentStatus).toBe('PAID');
      expect(prismaMock.hrmComplianceRecord.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ challanNumber: 'TRRN26120001', paymentStatus: 'PAID' }) }),
      );
    });
  });

  describe('HrmTaxTdsService (IT Act 2025, Declarations & Form 16)', () => {
    let taxService: HrmTaxTdsService;
    let prismaMock: any;
    let rulesMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), update: vi.fn() },
        hrmTaxDeclaration: { upsert: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
        hrmTaxCalculation: { findMany: vi.fn() },
        hrmPayslip: { findMany: vi.fn() },
        hrmStatutoryChallan: { findMany: vi.fn() },
      };
      rulesMock = {
        resolveRule: vi.fn(async ({ employeeCategory }: any) => {
          return employeeCategory === 'OLD_REGIME'
            ? findSeed('IT2025_OLD_REGIME', 1)
            : findSeed('IT2025_NEW_REGIME', 1);
        }),
      };
      taxService = new HrmTaxTdsService(prismaMock, rulesMock, { logAction: vi.fn().mockResolvedValue(undefined) } as any);
    });

    it('compares IT Act 2025 New Regime vs Old Regime accurately with HRA/80C/80D', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-tax',
        employeeNumber: 'EMP-501',
        firstName: 'Vikram',
        lastName: 'Rao',
        dateOfBirth: new Date('1992-05-10'),
        salary: 1250000,
        salaryStructures: [{ grossSalary: 100000, basicPay: 50000, daPay: 0, hraPay: 20000 }],
      });
      prismaMock.hrmTaxDeclaration.findUnique.mockResolvedValue({
        regime: 'NEW',
        hraRentPaidAnnual: 240000,
        isMetroCity: false,
        sec80CAmount: 150000,
        sec80DAmount: 25000,
        sec80CCD1BAmount: 50000,
      });

      const comp = await taxService.previewTaxComparison('emp-tax', '2026-27');
      // Gross ₹12,00,000 -> New Regime std ded ₹75k = ₹11,25,000 taxable <= ₹12L rebate -> tax = ₹0!
      expect(comp.newRegime.annualTaxLiability).toBe(0);
      expect(comp.oldRegime.annualTaxLiability).toBeGreaterThan(0);
      expect(comp.recommendedRegime).toBe('NEW');
    });

    it('enforces self-service RBAC on Form 16 generation', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-colleague',
        userId: 'usr-colleague',
        email: 'colleague@co.in',
        employeeNumber: 'EMP-900',
        firstName: 'Other',
        lastName: 'Staff',
      });

      await expect(
        taxService.generateForm16Data('emp-colleague', '2026-27', {
          id: 'usr-self',
          email: 'self@co.in',
          role: { name: 'EMPLOYEE' },
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('HrmBenefitsComplianceService (Gratuity, Bonus & Minimum Wages)', () => {
    let benefits: HrmBenefitsComplianceService;
    let prismaMock: any;
    let rulesMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), findMany: vi.fn() },
        hrmGratuityRecord: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
        hrmBonusRecord: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        hrmMinimumWageCheck: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
      };
      rulesMock = {
        resolveRule: vi.fn(async ({ statutoryCategory }: any) => {
          if (statutoryCategory === 'GRATUITY') return findSeed('GRATUITY_CSS2020', 1);
          if (statutoryCategory === 'BONUS') return findSeed('BONUS_STANDARD', 1);
          if (statutoryCategory === 'MINIMUM_WAGE') return findSeed('MW_TN_SHOPS_SKILLED', 1);
          return null;
        }),
      };
      benefits = new HrmBenefitsComplianceService(
        prismaMock,
        rulesMock,
        { logAction: vi.fn().mockResolvedValue(undefined) } as any,
      );
    });

    it('applies Code on Social Security 2020 1-year FTE vs 5-year Permanent Gratuity eligibility', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({
        id: 'emp-fte',
        employeeNumber: 'EMP-FTE',
        firstName: 'Arun',
        lastName: 'K',
        employmentCategory: 'FIXED_TERM',
        joiningDate: new Date('2024-06-01T00:00:00.000Z'),
        salaryStructures: [{ basicPay: 40000, daPay: 0, statutoryWageBase: 40000 }],
        nominees: [{ name: 'Lakshmi K' }],
      });
      prismaMock.hrmGratuityRecord.findFirst.mockResolvedValue(null);
      prismaMock.hrmGratuityRecord.create.mockImplementation(async ({ data }: any) => ({ id: 'gr-1', ...data }));

      const fteRec = await benefits.calculateGratuityForEmployee({
        employeeId: 'emp-fte',
        calculationDate: '2026-12-01', // ~2.5 years -> FTE Eligible!
      });
      expect(fteRec.isEligible).toBe(true);
      expect(fteRec.eligibilityRuleUsed).toBe('1_YEAR_FIXED_TERM');
      expect(fteRec.gratuityAmount).toBeGreaterThan(50000);
      expect(fteRec.nomineeName).toBe('Lakshmi K');
    });

    it('computes Statutory Bonus under ₹21k eligibility cap and flags state Minimum Wage deficits', async () => {
      prismaMock.hrmEmployee.findMany.mockResolvedValue([
        {
          id: 'emp-lw',
          employeeNumber: 'EMP-LW1',
          firstName: 'Karthik',
          lastName: 'S',
          skillCategory: 'SKILLED',
          joiningDate: new Date('2025-01-01'),
          branchId: 'br-tn',
          branch: { state: 'Tamil Nadu' },
          salaryStructures: [{ basicPay: 10000, daPay: 0, grossSalary: 14000 }],
        },
        {
          id: 'emp-hi',
          employeeNumber: 'EMP-HI1',
          firstName: 'Meenakshi',
          lastName: 'V',
          skillCategory: 'SKILLED',
          joiningDate: new Date('2024-01-01'),
          branchId: 'br-tn',
          branch: { state: 'Tamil Nadu' },
          salaryStructures: [{ basicPay: 30000, daPay: 0, grossSalary: 60000 }],
        },
      ]);
      prismaMock.hrmBonusRecord.create.mockImplementation(async ({ data }: any) => ({ id: `bn-${data.employeeId}`, ...data }));

      const bonusBatch = await benefits.computeBonusBatch({ financialYear: '2026-27', bonusPercentage: 8.33 });
      expect(bonusBatch.eligibleCount).toBe(1); // Only ₹10k <= ₹21k ceiling qualifies for statutory bonus
      expect(bonusBatch.data[0].calculatedAmount).toBeGreaterThan(0);
      expect(bonusBatch.data[1].calculatedAmount).toBe(0);

      prismaMock.hrmMinimumWageCheck.create.mockImplementation(async ({ data }: any) => ({ id: `mw-${data.employeeId}`, ...data }));
      const mwAudit = await benefits.runMinimumWageAudit({ month: 12, year: 2026 });
      // emp-lw gross ₹14,000 < TN Skilled ₹16,200 -> 1 non-compliant alert
      expect(mwAudit.auditedCount).toBe(2);
      expect(mwAudit.nonCompliantCount).toBe(1);
      expect(mwAudit.data[0].isCompliant).toBe(false);
      expect(mwAudit.data[0].alertStatus).toBe('OPEN');
      expect(mwAudit.data[0].variance).toBe(-2200);
    });
  });
});
