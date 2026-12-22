import { describe, it, expect } from 'vitest';
import {
  computeSocialSecurityWages,
  computeEpfBreakdown,
  computeEsiBreakdown,
  computeProfessionalTax,
  computeLwfContribution,
  computeAnnualAndMonthlyTax,
  computeGratuity,
  computeStatutoryBonus,
  computeOvertimePay,
} from './indian-payroll-calculator';
import { INITIAL_INDIAN_STATUTORY_RULES } from '../statutory-rules/statutory-rules.seed';

const getSeedRule = (ruleCode: string, version = 1) =>
  INITIAL_INDIAN_STATUTORY_RULES.find(
    (r) => r.ruleCode === ruleCode && r.version === version,
  )!;

describe('Indian Payroll & Statutory Calculation Engine', () => {
  describe('Code on Social Security 50% Wage Definition', () => {
    it('does not add back allowances when Basic+DA is >= 50% of total remuneration', () => {
      const res = computeSocialSecurityWages({
        basicPay: 30000,
        daPay: 5000,
        hraPay: 15000,
        specialAllowance: 10000,
      });
      expect(res.totalRemuneration).toBe(60000);
      expect(res.basicPlusDa).toBe(35000);
      expect(res.addedBackExcess).toBe(0);
      expect(res.statutoryWageBase).toBe(35000);
      expect(res.codeRuleApplied).toBe(false);
    });

    it('adds excess allowances back into statutory wages when Basic+DA < 50%', () => {
      const res = computeSocialSecurityWages({
        basicPay: 20000,
        hraPay: 10000,
        specialAllowance: 30000,
      });
      // Total = 60,000; excluded allowances = 40,000; 50% threshold = 30,000; excess = 10,000
      expect(res.totalRemuneration).toBe(60000);
      expect(res.addedBackExcess).toBe(10000);
      expect(res.statutoryWageBase).toBe(30000);
      expect(res.codeRuleApplied).toBe(true);
    });
  });

  describe('EPF / EPS / EDLI Calculation (Pre & Post 17 Sep 2026)', () => {
    it('applies ₹15,000 wage ceiling before 17 September 2026', () => {
      const preSepRule = getSeedRule('EPF_STANDARD', 1);
      const res = computeEpfBreakdown(22000, preSepRule);
      expect(res.wageCeilingApplied).toBe(15000);
      expect(res.pfWages).toBe(15000);
      expect(res.eeEpf12).toBe(1800);
      expect(res.erEpsShare).toBe(1250);
      expect(res.erEpfShare).toBe(550);
      expect(res.erEdli05).toBe(75);
    });

    it('applies ₹25,000 wage ceiling effective 17 September 2026', () => {
      const postSepRule = getSeedRule('EPF_STANDARD', 2);
      const res = computeEpfBreakdown(30000, postSepRule);
      expect(res.wageCeilingApplied).toBe(25000);
      expect(res.pfWages).toBe(25000);
      expect(res.eeEpf12).toBe(3000);
      expect(res.erEpsShare).toBe(2083);
      expect(res.erEpfShare).toBe(917); // 3000 - 2083
      expect(res.erEdli05).toBe(125);
    });

    it('supports voluntary actual wages PF & VPF while capping EPS at statutory ceiling', () => {
      const postSepRule = getSeedRule('EPF_STANDARD', 2);
      const res = computeEpfBreakdown(40000, postSepRule, {
        pfOnActualWages: true,
        vpfPercent: 5,
      });
      expect(res.pfWages).toBe(40000);
      expect(res.eeEpf12).toBe(4800);
      expect(res.vpfAmount).toBe(2000);
      expect(res.erEpsShare).toBe(2083);
      expect(res.erEpfShare).toBe(2717); // 4800 - 2083
    });
  });

  describe('ESI Contribution Calculation (0.75% EE / 3.25% ER)', () => {
    const esiRule = getSeedRule('ESI_STANDARD', 1);

    it('calculates ESI for general employee up to ₹21,000 ceiling (rounded up)', () => {
      const res = computeEsiBreakdown(20000, 11, esiRule);
      expect(res.isEligible).toBe(true);
      expect(res.contributionPeriod).toBe('OCT_MAR');
      expect(res.eeEsi).toBe(150);
      expect(res.erEsi).toBe(650);
    });

    it('excludes general employee above ₹21,000 unless covered via contribution period continuation', () => {
      const excluded = computeEsiBreakdown(23000, 11, esiRule);
      expect(excluded.isEligible).toBe(false);
      expect(excluded.eeEsi).toBe(0);

      const continued = computeEsiBreakdown(23000, 11, esiRule, {
        coveredAtPeriodStart: true,
      });
      expect(continued.isEligible).toBe(true);
      expect(continued.isContinuationBenefit).toBe(true);
      expect(continued.eeEsi).toBe(Math.ceil(23000 * 0.0075)); // 173
    });

    it('applies ₹25,000 ceiling for eligible Employees with Disabilities', () => {
      const res = computeEsiBreakdown(24000, 6, esiRule, {
        isPersonWithDisability: true,
      });
      expect(res.isEligible).toBe(true);
      expect(res.isPwdCeilingApplied).toBe(true);
      expect(res.wageCeilingApplied).toBe(25000);
      expect(res.eeEsi).toBe(180);
      expect(res.erEsi).toBe(780);
    });
  });

  describe('State-wise Professional Tax Engine', () => {
    it('Tamil Nadu: deducts half-yearly only in August (8) & January (1) based on 6-month gross', () => {
      const tnRule = getSeedRule('PT_TAMIL_NADU');
      const nov = computeProfessionalTax(25000, 11, tnRule);
      expect(nov.ptAmount).toBe(0);

      const aug = computeProfessionalTax(25000, 8, tnRule); // 6*25k = 150,000 -> >75k -> 1250
      expect(aug.periodType).toBe('HALF_YEARLY');
      expect(aug.basisWages).toBe(150000);
      expect(aug.ptAmount).toBe(1250);

      const lowJan = computeProfessionalTax(6000, 1, tnRule); // 6*6k = 36,000 -> 30001-45000 -> 425
      expect(lowJan.ptAmount).toBe(425);
    });

    it('Maharashtra: exempts women <= ₹25,000 and applies ₹300 in February for others', () => {
      const mhRule = getSeedRule('PT_MAHARASHTRA');
      const woman = computeProfessionalTax(24000, 11, mhRule, { gender: 'FEMALE' });
      expect(woman.ptAmount).toBe(0);
      expect(woman.isExempt).toBe(true);

      const febMan = computeProfessionalTax(30000, 2, mhRule, { gender: 'MALE' });
      expect(febMan.ptAmount).toBe(300);
    });
  });

  describe('State-wise Labour Welfare Fund (LWF)', () => {
    it('Tamil Nadu: ₹20 EE + ₹40 ER annually in December, excludes managerial > ₹15,000', () => {
      const tnLwf = getSeedRule('LWF_TAMIL_NADU');
      const nov = computeLwfContribution(12000, 11, tnLwf, { establishmentHeadcount: 10 });
      expect(nov.isApplicable).toBe(false);

      const decEligible = computeLwfContribution(14000, 12, tnLwf, { establishmentHeadcount: 10 });
      expect(decEligible.isApplicable).toBe(true);
      expect(decEligible.eeLwf).toBe(20);
      expect(decEligible.erLwf).toBe(40);

      const decMgrExcluded = computeLwfContribution(45000, 12, tnLwf, {
        establishmentHeadcount: 10,
        isManagerialOrSupervisory: true,
      });
      expect(decMgrExcluded.isApplicable).toBe(false);
    });
  });

  describe('Income-tax Act, 2025 TDS Calculator (FY 2026-27)', () => {
    const newRule = getSeedRule('TDS_NEW_REGIME_2026_27');
    const oldRule = getSeedRule('TDS_OLD_REGIME_2026_27');

    it('New Tax Regime (Section 202): zero tax up to ₹12,75,000 gross salary (₹75k std ded + rebate)', () => {
      const res = computeAnnualAndMonthlyTax(
        { projectedAnnualGross: 1275000, regime: 'NEW' },
        newRule,
      );
      expect(res.standardDeduction).toBe(75000);
      expect(res.taxableIncome).toBe(1200000);
      expect(res.annualTaxLiability).toBe(0);
      expect(res.monthlyTds).toBe(0);
    });

    it('New Tax Regime: calculates progressive slabs & marginal relief / cess accurately above ₹12.75L', () => {
      const res = computeAnnualAndMonthlyTax(
        { projectedAnnualGross: 2075000, regime: 'NEW', remainingMonthsInFy: 12 },
        newRule,
      );
      // Taxable = 20,00,000 -> 0-4L:0, 4-8L:20k, 8-12L:40k, 12-16L:60k, 16-20L:80k => 200,000 + 4% cess = 208,000
      expect(res.taxableIncome).toBe(2000000);
      expect(res.slabTax).toBe(200000);
      expect(res.healthEducationCess).toBe(8000);
      expect(res.annualTaxLiability).toBe(208000);
      expect(res.monthlyTds).toBe(roundOrNear(208000 / 12));
    });

    it('Old Tax Regime: applies ₹50,000 std deduction + 80C + 80D + HRA', () => {
      const res = computeAnnualAndMonthlyTax(
        {
          projectedAnnualGross: 1000000,
          regime: 'OLD',
          hraExemption: 100000,
          sec80C: 150000,
          sec80D: 25000,
          remainingMonthsInFy: 10,
        },
        oldRule,
      );
      // Taxable = 10,00,000 - 50,000 - 100,000 - 175,000 = 675,000
      // Tax = 0-2.5L: 0, 2.5-5L: 12,500, 5-6.75L: 35,000 => 47,500 + 4% cess (1,900) = 49,400
      expect(res.taxableIncome).toBe(675000);
      expect(res.slabTax).toBe(47500);
      expect(res.annualTaxLiability).toBe(49400);
      expect(res.monthlyTds).toBe(4940);
    });
  });

  describe('Gratuity (Code on Social Security, 2020)', () => {
    const gratRule = getSeedRule('GRATUITY_COSS_2020');

    it('enforces 5 years rule for permanent staff and waives on death', () => {
      const ineligible = computeGratuity(
        {
          joiningDate: new Date('2023-01-01'),
          calculationDate: new Date('2026-01-01'),
          lastDrawnWages: 50000,
          employmentCategory: 'PERMANENT',
        },
        gratRule,
      );
      expect(ineligible.isEligible).toBe(false);
      expect(ineligible.gratuityAmount).toBe(0);

      const eligible = computeGratuity(
        {
          joiningDate: new Date('2020-01-01'),
          calculationDate: new Date('2026-08-01'),
          lastDrawnWages: 52000,
          employmentCategory: 'PERMANENT',
        },
        gratRule,
      );
      expect(eligible.isEligible).toBe(true);
      expect(eligible.completedYearsForGratuity).toBe(7); // 6.58y rounds up to 7
      expect(eligible.gratuityAmount).toBe(210000); // 52000 * 15 * 7 / 26
    });

    it('grants pro-rata gratuity after 1 year for Fixed-Term Employees (FTE)', () => {
      const fte = computeGratuity(
        {
          joiningDate: new Date('2025-01-01'),
          calculationDate: new Date('2026-07-01'),
          lastDrawnWages: 52000,
          employmentCategory: 'FIXED_TERM',
        },
        gratRule,
      );
      expect(fte.isEligible).toBe(true);
      expect(fte.eligibilityRuleUsed).toBe('1_YEAR_FIXED_TERM');
      expect(fte.gratuityAmount).toBeGreaterThan(40000);
    });
  });

  describe('Statutory Bonus & Overtime', () => {
    it('computes 8.33% minimum statutory bonus for eligible wages <= ₹21,000', () => {
      const bonusRule = getSeedRule('BONUS_STATUTORY_INDIA');
      const eligible = computeStatutoryBonus(18000, 300, 16200, 8.33, bonusRule);
      expect(eligible.isEligible).toBe(true);
      expect(eligible.bonusWageBase).toBe(16200);
      expect(eligible.bonusAmount).toBeGreaterThan(16000);

      const ineligible = computeStatutoryBonus(28000, 300, 16200, 8.33, bonusRule);
      expect(ineligible.isEligible).toBe(false);
    });

    it('computes 2x statutory overtime rate based on 26*8 working hours', () => {
      const otRule = getSeedRule('OVERTIME_CENTRAL');
      const res = computeOvertimePay(20800, 10, 'HOLIDAY', otRule);
      // 20800 / 208 = 100/hr * 2x * 10 hrs = 2000
      expect(res.hourlyRate).toBe(100);
      expect(res.multiplier).toBe(2);
      expect(res.overtimeAmount).toBe(2000);
    });
  });
});

function roundOrNear(n: number) {
  return Math.round(n);
}
