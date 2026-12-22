/**
 * Pure deterministic Indian Payroll & Statutory Calculation Engine.
 * Zero framework or database dependencies — all rules are passed in as inputs
 * resolved from the Central Statutory Rule Engine (`HrmStatutoryRule`) for the target date/FY.
 */

export interface StatutoryRuleInput {
  id?: string;
  ruleCode?: string;
  statutoryCategory: string;
  state?: string;
  contributionRateEmployee?: number | null;
  contributionRateEmployer?: number | null;
  epsRate?: number | null;
  edliRate?: number | null;
  adminChargeRate?: number | null;
  wageCeiling?: number | null;
  minimumLimit?: number | null;
  maximumLimit?: number | null;
  slabs?: any;
  eligibilityConditions?: any;
  formulaConfig?: any;
  effectiveFrom?: Date | string;
}

export interface SalaryBreakupInput {
  basicPay: number;
  daPay?: number;
  hraPay?: number;
  conveyancePay?: number;
  medicalPay?: number;
  specialAllowance?: number;
  otherAllowances?: number;
  overtimeAmount?: number;
  bonusAmount?: number;
  arrearsAmount?: number;
  reimbursementsAmount?: number;
}

export interface StatutoryWageResult {
  totalRemuneration: number;
  basicPlusDa: number;
  excludedAllowances: number;
  fiftyPercentThreshold: number;
  addedBackExcess: number;
  statutoryWageBase: number;
  codeRuleApplied: boolean;
}

export interface EpfCalculationResult {
  pfWages: number;
  epsWages: number;
  edliWages: number;
  eeEpf12: number;
  vpfAmount: number;
  erEpfShare: number;
  erEpsShare: number;
  erEdli05: number;
  erAdminCharges: number;
  totalEmployeeDeduction: number;
  totalEmployerCost: number;
  wageCeilingApplied: number;
  appliedRuleId?: string;
}

export interface EsiCalculationResult {
  isEligible: boolean;
  esiWages: number;
  eeEsi: number;
  erEsi: number;
  totalEsi: number;
  wageCeilingApplied: number;
  isPwdCeilingApplied: boolean;
  isContinuationBenefit: boolean;
  contributionPeriod: 'APR_SEP' | 'OCT_MAR';
  appliedRuleId?: string;
}

export interface PtCalculationResult {
  ptAmount: number;
  isExempt: boolean;
  exemptionReason?: string;
  periodType: string;
  basisWages: number;
  appliedRuleId?: string;
}

export interface LwfCalculationResult {
  isApplicable: boolean;
  eeLwf: number;
  erLwf: number;
  totalLwf: number;
  frequency: string;
  reason?: string;
  appliedRuleId?: string;
}

export interface TaxSlabItem {
  min: number;
  max: number | null;
  rate: number; // e.g. 0.05 for 5%, or 5 — normalized automatically if > 1
}

export interface IncomeTaxInput {
  projectedAnnualGross: number;
  regime: 'NEW' | 'OLD';
  age?: number;
  hraExemption?: number;
  sec80C?: number;
  sec80D?: number;
  sec80CCD1B?: number;
  homeLoanInterestSec24?: number;
  otherExemptions?: number;
  otherIncome?: number;
  previousEmployerGross?: number;
  previousEmployerTds?: number;
  tdsDeductedYtd?: number;
  remainingMonthsInFy?: number;
}

export interface IncomeTaxResult {
  regime: 'NEW' | 'OLD';
  projectedAnnualGross: number;
  standardDeduction: number;
  exemptionsTotal: number;
  chapter6ADeductions: number;
  taxableIncome: number;
  slabTax: number;
  rebateAmount: number;
  marginalRelief: number;
  surcharge: number;
  healthEducationCess: number;
  annualTaxLiability: number;
  remainingTaxPayable: number;
  monthlyTds: number;
  slabBreakdown: Array<{ range: string; ratePct: number; taxableAmount: number; tax: number }>;
  appliedRuleId?: string;
}

export interface GratuityInput {
  joiningDate: Date;
  calculationDate: Date;
  lastDrawnWages: number; // Basic + DA (or statutory wage base per 50% rule)
  employmentCategory: string; // PERMANENT, FIXED_TERM, CONTRACT, etc.
  reason?: 'RESIGNATION' | 'RETIREMENT' | 'CONTRACT_END' | 'DEATH' | 'DISABLEMENT' | 'ACCRUAL';
  isFiveDayWeek?: boolean;
}

export interface GratuityResult {
  serviceYearsExact: number;
  completedYearsForGratuity: number;
  isEligible: boolean;
  eligibilityRuleUsed: string;
  gratuityAmount: number;
  statutoryCapApplied: number;
  cappedAmount: number;
}

export function roundRupees(val: number): number {
  return Math.round(Number.isFinite(val) ? val : 0);
}

/**
 * Code on Wages, 2019 / Code on Social Security, 2020 Section 2(88) / 2(89):
 * Basic + DA + Retaining Allowance should be at least 50% of total remuneration.
 * If non-wage allowances exceed 50%, the excess above 50% is deemed part of statutory "Wages".
 */
export function computeSocialSecurityWages(
  breakup: SalaryBreakupInput,
  applyFiftyPercentRule = true,
): StatutoryWageResult {
  const basic = Math.max(0, breakup.basicPay || 0);
  const da = Math.max(0, breakup.daPay || 0);
  const hra = Math.max(0, breakup.hraPay || 0);
  const conveyance = Math.max(0, breakup.conveyancePay || 0);
  const medical = Math.max(0, breakup.medicalPay || 0);
  const special = Math.max(0, breakup.specialAllowance || 0);
  const other = Math.max(0, breakup.otherAllowances || 0);
  const overtime = Math.max(0, breakup.overtimeAmount || 0);
  const bonus = Math.max(0, breakup.bonusAmount || 0);

  const basicPlusDa = basic + da;
  // Reimbursements for actual business expenses are not remuneration for wage definition
  const excludedAllowances = hra + conveyance + medical + special + other + overtime + bonus;
  const totalRemuneration = basicPlusDa + excludedAllowances;

  if (!applyFiftyPercentRule || totalRemuneration <= 0) {
    return {
      totalRemuneration,
      basicPlusDa,
      excludedAllowances,
      fiftyPercentThreshold: totalRemuneration * 0.5,
      addedBackExcess: 0,
      statutoryWageBase: basicPlusDa,
      codeRuleApplied: false,
    };
  }

  const fiftyPercentThreshold = totalRemuneration * 0.5;
  const addedBackExcess = Math.max(0, excludedAllowances - fiftyPercentThreshold);
  const statutoryWageBase = roundRupees(basicPlusDa + addedBackExcess);

  return {
    totalRemuneration: roundRupees(totalRemuneration),
    basicPlusDa: roundRupees(basicPlusDa),
    excludedAllowances: roundRupees(excludedAllowances),
    fiftyPercentThreshold: roundRupees(fiftyPercentThreshold),
    addedBackExcess: roundRupees(addedBackExcess),
    statutoryWageBase,
    codeRuleApplied: addedBackExcess > 0,
  };
}

/**
 * Computes EPF, EPS, EDLI, VPF, and Administrative Charges using active statutory rule.
 * Handles both pre-17-Sep-2026 (₹15,000 ceiling) and post-17-Sep-2026 (₹25,000 ceiling),
 * as well as voluntary full-wage contributions (`pfOnActualWages = true`).
 */
export function computeEpfBreakdown(
  statutoryPfWage: number,
  rule?: StatutoryRuleInput | null,
  options?: {
    pfApplicable?: boolean;
    pfOnActualWages?: boolean;
    vpfPercent?: number;
    epsEligible?: boolean; // false if joined at age >= 58 or non-EPS member
    proratedDaysRatio?: number; // for LWP / mid-month joining
  },
): EpfCalculationResult {
  if (options?.pfApplicable === false || statutoryPfWage <= 0) {
    return {
      pfWages: 0,
      epsWages: 0,
      edliWages: 0,
      eeEpf12: 0,
      vpfAmount: 0,
      erEpfShare: 0,
      erEpsShare: 0,
      erEdli05: 0,
      erAdminCharges: 0,
      totalEmployeeDeduction: 0,
      totalEmployerCost: 0,
      wageCeilingApplied: rule?.wageCeiling ?? 25000,
      appliedRuleId: rule?.id,
    };
  }

  const ceiling = Number(rule?.wageCeiling ?? 25000);
  const ratio =
    options?.proratedDaysRatio !== undefined && options.proratedDaysRatio > 0
      ? Math.min(1, options.proratedDaysRatio)
      : 1;
  const effectiveCeiling = roundRupees(ceiling * ratio);

  const eeRate = Number(rule?.contributionRateEmployee ?? 0.12);
  const erTotalRate = Number(rule?.contributionRateEmployer ?? 0.12);
  const epsRate = Number(rule?.epsRate ?? 0.0833);
  const edliRate = Number(rule?.edliRate ?? 0.005);
  const adminRate = Number(rule?.adminChargeRate ?? 0.005);

  const pfWages = options?.pfOnActualWages
    ? roundRupees(statutoryPfWage)
    : Math.min(roundRupees(statutoryPfWage), effectiveCeiling);

  // EPS and EDLI are strictly capped at the statutory ceiling regardless of higher voluntary PF
  const epsWages =
    options?.epsEligible === false
      ? 0
      : Math.min(roundRupees(statutoryPfWage), effectiveCeiling);
  const edliWages = Math.min(roundRupees(statutoryPfWage), effectiveCeiling);

  const eeEpf12 = roundRupees(pfWages * eeRate);
  const vpfPercent = Math.max(0, Number(options?.vpfPercent ?? 0)) / 100;
  const vpfAmount = roundRupees(pfWages * vpfPercent);

  const maxEpsMonthly = Number(rule?.formulaConfig?.epsCap ?? roundRupees(ceiling * epsRate));
  const rawEps = roundRupees(epsWages * epsRate);
  const erEpsShare =
    options?.epsEligible === false
      ? 0
      : Math.min(rawEps, roundRupees(maxEpsMonthly * ratio));

  // Employer total statutory contribution is 12% of PF wages; whatever isn't diverted to EPS goes to EPF A/c 1
  const totalEmployer12 = roundRupees(pfWages * erTotalRate);
  const erEpfShare = Math.max(0, totalEmployer12 - erEpsShare);

  const erEdli05 = roundRupees(edliWages * edliRate);
  const erAdminCharges = roundRupees(pfWages * adminRate);

  return {
    pfWages,
    epsWages,
    edliWages,
    eeEpf12,
    vpfAmount,
    erEpfShare,
    erEpsShare,
    erEdli05,
    erAdminCharges,
    totalEmployeeDeduction: eeEpf12 + vpfAmount,
    totalEmployerCost: erEpfShare + erEpsShare + erEdli05 + erAdminCharges,
    wageCeilingApplied: ceiling,
    appliedRuleId: rule?.id,
  };
}

export function getEsiContributionPeriod(monthNumber: number): 'APR_SEP' | 'OCT_MAR' {
  return monthNumber >= 4 && monthNumber <= 9 ? 'APR_SEP' : 'OCT_MAR';
}

/**
 * Computes Employee State Insurance (ESI) with ₹21,000 ceiling (₹25,000 for PwD)
 * and Contribution Period continuation logic (once covered in Apr-Sep or Oct-Mar, continues through end of period).
 */
export function computeEsiBreakdown(
  grossEsiWages: number,
  monthNumber: number,
  rule?: StatutoryRuleInput | null,
  options?: {
    esiApplicable?: boolean;
    isPersonWithDisability?: boolean;
    coveredAtPeriodStart?: boolean;
  },
): EsiCalculationResult {
  const period = getEsiContributionPeriod(monthNumber);
  const baseCeiling = Number(rule?.wageCeiling ?? 21000);
  const pwdCeiling = Number(rule?.formulaConfig?.pwdWageCeiling ?? rule?.maximumLimit ?? 25000);
  const isPwd = Boolean(options?.isPersonWithDisability);
  const activeCeiling = isPwd ? pwdCeiling : baseCeiling;

  if (options?.esiApplicable === false || grossEsiWages <= 0) {
    return {
      isEligible: false,
      esiWages: roundRupees(grossEsiWages),
      eeEsi: 0,
      erEsi: 0,
      totalEsi: 0,
      wageCeilingApplied: activeCeiling,
      isPwdCeilingApplied: isPwd,
      isContinuationBenefit: false,
      contributionPeriod: period,
      appliedRuleId: rule?.id,
    };
  }

  const withinCeiling = grossEsiWages <= activeCeiling;
  const isContinuationBenefit = !withinCeiling && Boolean(options?.coveredAtPeriodStart);
  const isEligible = withinCeiling || isContinuationBenefit;

  if (!isEligible) {
    return {
      isEligible: false,
      esiWages: roundRupees(grossEsiWages),
      eeEsi: 0,
      erEsi: 0,
      totalEsi: 0,
      wageCeilingApplied: activeCeiling,
      isPwdCeilingApplied: isPwd,
      isContinuationBenefit: false,
      contributionPeriod: period,
      appliedRuleId: rule?.id,
    };
  }

  const eeRate = Number(rule?.contributionRateEmployee ?? 0.0075);
  const erRate = Number(rule?.contributionRateEmployer ?? 0.0325);

  // Per ESIC rules, employee & employer contributions are rounded up to the next higher rupee
  const eeEsi = Math.ceil(grossEsiWages * eeRate);
  const erEsi = Math.ceil(grossEsiWages * erRate);

  return {
    isEligible: true,
    esiWages: roundRupees(grossEsiWages),
    eeEsi,
    erEsi,
    totalEsi: eeEsi + erEsi,
    wageCeilingApplied: activeCeiling,
    isPwdCeilingApplied: isPwd,
    isContinuationBenefit,
    contributionPeriod: period,
    appliedRuleId: rule?.id,
  };
}

/**
 * State-wise Professional Tax calculation engine.
 * Supports half-yearly PT states like Tamil Nadu (deducted in Aug & Jan on 6-month income)
 * as well as monthly PT states like Maharashtra (women ₹25k exemption & Feb ₹300), Karnataka, WB, etc.
 */
export function computeProfessionalTax(
  monthlyGrossWages: number,
  monthNumber: number,
  rule?: StatutoryRuleInput | null,
  options?: {
    ptApplicable?: boolean;
    gender?: string | null;
    isPersonWithDisability?: boolean;
    halfYearlyCumulativeGross?: number;
  },
): PtCalculationResult {
  const cfg = rule?.formulaConfig || {};
  const frequency: string = cfg.frequency || 'MONTHLY';

  if (options?.ptApplicable === false || !rule) {
    return {
      ptAmount: 0,
      isExempt: true,
      exemptionReason: !rule ? 'State PT rule not configured / PT not applicable in state' : 'Employee marked PT exempt',
      periodType: frequency,
      basisWages: roundRupees(monthlyGrossWages),
      appliedRuleId: rule?.id,
    };
  }

  // Disability exemption if configured on state rule
  if (options?.isPersonWithDisability && cfg.pwdExempt !== false && cfg.exemptPwd) {
    return {
      ptAmount: 0,
      isExempt: true,
      exemptionReason: 'Statutory PwD exemption',
      periodType: frequency,
      basisWages: roundRupees(monthlyGrossWages),
      appliedRuleId: rule.id,
    };
  }

  // Women exemption (e.g. Maharashtra ₹25,000 limit)
  const isFemale = String(options?.gender || '').toUpperCase().startsWith('F');
  if (isFemale && cfg.womenExemptionLimit && monthlyGrossWages <= Number(cfg.womenExemptionLimit)) {
    return {
      ptAmount: 0,
      isExempt: true,
      exemptionReason: `Women exemption limit up to ₹${cfg.womenExemptionLimit}`,
      periodType: frequency,
      basisWages: roundRupees(monthlyGrossWages),
      appliedRuleId: rule.id,
    };
  }

  const slabs: Array<{ min: number; max: number | null; tax: number; febTax?: number }> =
    Array.isArray(rule.slabs) ? rule.slabs : [];

  if (frequency === 'HALF_YEARLY') {
    const deductionMonths: number[] = Array.isArray(cfg.deductionMonths) ? cfg.deductionMonths : [8, 1];
    if (!deductionMonths.includes(monthNumber)) {
      return {
        ptAmount: 0,
        isExempt: false,
        exemptionReason: `Half-yearly PT deducted only in months ${deductionMonths.join(', ')}`,
        periodType: frequency,
        basisWages: roundRupees(monthlyGrossWages),
        appliedRuleId: rule.id,
      };
    }

    const halfYearlyGross =
      options?.halfYearlyCumulativeGross !== undefined
        ? options.halfYearlyCumulativeGross
        : monthlyGrossWages * 6;

    const matched = slabs.find(
      (s) => halfYearlyGross >= s.min && (s.max === null || s.max === undefined || halfYearlyGross <= s.max),
    );
    return {
      ptAmount: matched ? Number(matched.tax) : 0,
      isExempt: !matched || Number(matched.tax) === 0,
      periodType: frequency,
      basisWages: roundRupees(halfYearlyGross),
      appliedRuleId: rule.id,
    };
  }

  // Monthly frequency
  const matched = slabs.find(
    (s) => monthlyGrossWages >= s.min && (s.max === null || s.max === undefined || monthlyGrossWages <= s.max),
  );
  if (!matched) {
    return {
      ptAmount: 0,
      isExempt: true,
      periodType: frequency,
      basisWages: roundRupees(monthlyGrossWages),
      appliedRuleId: rule.id,
    };
  }

  const amount =
    monthNumber === 2 && matched.febTax !== undefined
      ? Number(matched.febTax)
      : Number(matched.tax);

  return {
    ptAmount: amount,
    isExempt: amount === 0,
    periodType: frequency,
    basisWages: roundRupees(monthlyGrossWages),
    appliedRuleId: rule.id,
  };
}

/**
 * Computes State-specific Labour Welfare Fund (LWF) for Employee & Employer shares.
 */
export function computeLwfContribution(
  monthlyWages: number,
  monthNumber: number,
  rule?: StatutoryRuleInput | null,
  options?: {
    lwfApplicable?: boolean;
    establishmentHeadcount?: number;
    isManagerialOrSupervisory?: boolean;
  },
): LwfCalculationResult {
  const cfg = rule?.formulaConfig || {};
  const frequency: string = cfg.frequency || 'ANNUAL';

  if (options?.lwfApplicable === false || !rule) {
    return {
      isApplicable: false,
      eeLwf: 0,
      erLwf: 0,
      totalLwf: 0,
      frequency,
      reason: !rule ? 'State LWF rule not configured' : 'Employee marked LWF not applicable',
      appliedRuleId: rule?.id,
    };
  }

  const minHeadcount = Number(cfg.minEmployeesThreshold ?? 0);
  if (
    minHeadcount > 0 &&
    options?.establishmentHeadcount !== undefined &&
    options.establishmentHeadcount < minHeadcount
  ) {
    return {
      isApplicable: false,
      eeLwf: 0,
      erLwf: 0,
      totalLwf: 0,
      frequency,
      reason: `Establishment headcount (${options.establishmentHeadcount}) below threshold (${minHeadcount})`,
      appliedRuleId: rule.id,
    };
  }

  // e.g. Tamil Nadu excludes managerial/supervisory staff drawing > ₹15,000/month
  if (
    options?.isManagerialOrSupervisory &&
    rule.wageCeiling &&
    monthlyWages > Number(rule.wageCeiling)
  ) {
    return {
      isApplicable: false,
      eeLwf: 0,
      erLwf: 0,
      totalLwf: 0,
      frequency,
      reason: `Managerial/supervisory wages exceed state LWF limit of ₹${rule.wageCeiling}`,
      appliedRuleId: rule.id,
    };
  }

  const deductionMonths: number[] = Array.isArray(cfg.deductionMonths) ? cfg.deductionMonths : [12];
  if (!deductionMonths.includes(monthNumber)) {
    return {
      isApplicable: false,
      eeLwf: 0,
      erLwf: 0,
      totalLwf: 0,
      frequency,
      reason: `Collected in month(s) ${deductionMonths.join(', ')}`,
      appliedRuleId: rule.id,
    };
  }

  const eeLwf = Number(rule.contributionRateEmployee ?? 0);
  const erLwf = Number(rule.contributionRateEmployer ?? 0);

  return {
    isApplicable: eeLwf + erLwf > 0,
    eeLwf,
    erLwf,
    totalLwf: eeLwf + erLwf,
    frequency,
    appliedRuleId: rule.id,
  };
}

/**
 * Income Tax & TDS Calculator (Income-tax Act, 2025 for FY 2026-27 onwards, configurable by DB rule).
 * Supports both Section 202 New Regime (default) and Old Regime with slabs, standard deduction,
 * rebates (Section 87A / 202 with marginal relief), surcharges, and 4% Health & Education Cess.
 */
export function computeAnnualAndMonthlyTax(
  input: IncomeTaxInput,
  rule?: StatutoryRuleInput | null,
): IncomeTaxResult {
  const regime = input.regime || 'NEW';
  const cfg = rule?.formulaConfig || {};

  const standardDeduction = Number(
    cfg.standardDeduction ?? (regime === 'NEW' ? 75000 : 50000),
  );

  const totalGrossIncome = Math.max(
    0,
    (input.projectedAnnualGross || 0) +
      (input.previousEmployerGross || 0) +
      (input.otherIncome || 0),
  );

  let exemptionsTotal = 0;
  let chapter6ADeductions = 0;

  if (regime === 'OLD') {
    exemptionsTotal =
      Math.max(0, input.hraExemption || 0) + Math.max(0, input.otherExemptions || 0);
    const max80C = Number(cfg.max80C ?? 150000);
    const max80CCD1B = Number(cfg.max80CCD1B ?? 50000);
    const max80D = Number(cfg.max80D ?? 50000);
    const max24 = Number(cfg.max24 ?? 200000);

    chapter6ADeductions =
      Math.min(Math.max(0, input.sec80C || 0), max80C) +
      Math.min(Math.max(0, input.sec80D || 0), max80D) +
      Math.min(Math.max(0, input.sec80CCD1B || 0), max80CCD1B) +
      Math.min(Math.max(0, input.homeLoanInterestSec24 || 0), max24);
  } else {
    // Under New Tax Regime, employer NPS 80CCD(2) etc. may be passed as otherExemptions
    chapter6ADeductions = Math.max(0, input.otherExemptions || 0);
  }

  const effectiveStdDeduction = Math.min(totalGrossIncome, standardDeduction);
  const taxableIncome = Math.max(
    0,
    roundRupees(
      totalGrossIncome - effectiveStdDeduction - exemptionsTotal - chapter6ADeductions,
    ),
  );

  const defaultNewSlabs: TaxSlabItem[] = [
    { min: 0, max: 400000, rate: 0 },
    { min: 400000, max: 800000, rate: 0.05 },
    { min: 800000, max: 1200000, rate: 0.10 },
    { min: 1200000, max: 1600000, rate: 0.15 },
    { min: 1600000, max: 2000000, rate: 0.20 },
    { min: 2000000, max: 2400000, rate: 0.25 },
    { min: 2400000, max: null, rate: 0.30 },
  ];

  const baseZeroSlab =
    regime === 'OLD' && (input.age || 30) >= 80
      ? Number(cfg.superSeniorExemptionAge80 ?? 500000)
      : regime === 'OLD' && (input.age || 30) >= 60
        ? Number(cfg.seniorExemptionAge60 ?? 300000)
        : 250000;

  const defaultOldSlabs: TaxSlabItem[] =
    baseZeroSlab >= 500000
      ? [
          { min: 0, max: 500000, rate: 0 },
          { min: 500000, max: 1000000, rate: 0.20 },
          { min: 1000000, max: null, rate: 0.30 },
        ]
      : [
          { min: 0, max: baseZeroSlab, rate: 0 },
          { min: baseZeroSlab, max: 500000, rate: 0.05 },
          { min: 500000, max: 1000000, rate: 0.20 },
          { min: 1000000, max: null, rate: 0.30 },
        ];

  const rawSlabs: TaxSlabItem[] =
    Array.isArray(rule?.slabs) && rule.slabs.length > 0 && !(regime === 'OLD' && (input.age || 30) >= 60)
      ? rule.slabs
      : regime === 'NEW'
        ? defaultNewSlabs
        : defaultOldSlabs;

  let slabTax = 0;
  const slabBreakdown: Array<{ range: string; ratePct: number; taxableAmount: number; tax: number }> = [];

  for (const s of rawSlabs) {
    const rate = s.rate > 1 ? s.rate / 100 : s.rate;
    const upper = s.max === null || s.max === undefined ? taxableIncome : Math.min(taxableIncome, s.max);
    const slice = Math.max(0, upper - s.min);
    const tax = slice * rate;
    slabTax += tax;
    slabBreakdown.push({
      range: s.max ? `₹${s.min.toLocaleString('en-IN')} - ₹${s.max.toLocaleString('en-IN')}` : `Above ₹${s.min.toLocaleString('en-IN')}`,
      ratePct: Number((rate * 100).toFixed(2)),
      taxableAmount: roundRupees(slice),
      tax: roundRupees(tax),
    });
  }

  slabTax = Math.round(slabTax);

  const rebateThreshold = Number(
    cfg.rebateThreshold ?? (regime === 'NEW' ? 1200000 : 500000),
  );
  const maxRebate = Number(
    cfg.maxRebate ?? (regime === 'NEW' ? 60000 : 12500),
  );

  let rebateAmount = 0;
  let marginalRelief = 0;

  if (taxableIncome <= rebateThreshold) {
    rebateAmount = Math.min(slabTax, maxRebate);
  } else if (regime === 'NEW' && cfg.marginalReliefEnabled !== false) {
    // Income-tax Act Section 87A / 202 marginal relief just above ₹12,00,000
    const excessIncome = taxableIncome - rebateThreshold;
    if (slabTax > excessIncome) {
      marginalRelief = slabTax - excessIncome;
    }
  }

  const taxAfterRebate = Math.max(0, slabTax - rebateAmount - marginalRelief);

  // Surcharge calculation
  const surchargeTiers: Array<{ min: number; max: number | null; rate: number }> =
    Array.isArray(cfg.surchargeTiers)
      ? cfg.surchargeTiers
      : [
          { min: 5000000, max: 10000000, rate: 0.10 },
          { min: 10000000, max: 20000000, rate: 0.15 },
          { min: 20000000, max: regime === 'NEW' ? null : 50000000, rate: 0.25 },
          ...(regime === 'OLD' ? [{ min: 50000000, max: null, rate: 0.37 }] : []),
        ];

  let surchargeRate = 0;
  for (const tier of surchargeTiers) {
    if (
      taxableIncome > tier.min &&
      (tier.max === null || tier.max === undefined || taxableIncome <= tier.max)
    ) {
      surchargeRate = tier.rate > 1 ? tier.rate / 100 : tier.rate;
    }
  }

  const surcharge = roundRupees(taxAfterRebate * surchargeRate);
  const cessRate = Number(cfg.cessRate ?? 0.04);
  const healthEducationCess = roundRupees((taxAfterRebate + surcharge) * cessRate);
  const annualTaxLiability = roundRupees(taxAfterRebate + surcharge + healthEducationCess);

  const alreadyPaid =
    Math.max(0, input.tdsDeductedYtd || 0) + Math.max(0, input.previousEmployerTds || 0);
  const remainingTaxPayable = Math.max(0, annualTaxLiability - alreadyPaid);
  const remainingMonths = Math.max(1, Math.min(12, input.remainingMonthsInFy || 12));
  const monthlyTds = roundRupees(remainingTaxPayable / remainingMonths);

  return {
    regime,
    projectedAnnualGross: roundRupees(totalGrossIncome),
    standardDeduction: roundRupees(effectiveStdDeduction),
    exemptionsTotal: roundRupees(exemptionsTotal),
    chapter6ADeductions: roundRupees(chapter6ADeductions),
    taxableIncome,
    slabTax,
    rebateAmount,
    marginalRelief,
    surcharge,
    healthEducationCess,
    annualTaxLiability,
    remainingTaxPayable,
    monthlyTds,
    slabBreakdown,
    appliedRuleId: rule?.id,
  };
}

/**
 * Gratuity Calculator under Code on Social Security, 2020:
 * - Fixed-Term Employee (FTE): eligible on completion of 1 year (pro-rata fraction allowed after 1 year)
 * - Permanent Employee: 5 years continuous service (or 4y 240d/190d; waived on Death/Disablement)
 * - Formula: (Last Drawn Wages × 15 × Service Years) / 26, capped at ₹20,00,000
 */
export function computeGratuity(
  input: GratuityInput,
  rule?: StatutoryRuleInput | null,
): GratuityResult {
  const cfg = rule?.formulaConfig || {};
  const maxCap = Number(rule?.maximumLimit ?? cfg.statutoryCap ?? 2000000);
  const numerator = Number(cfg.daysNumerator ?? 15);
  const denominator = Number(cfg.daysDenominator ?? 26);

  const msDiff = Math.max(0, input.calculationDate.getTime() - input.joiningDate.getTime());
  const totalDays = msDiff / (1000 * 60 * 60 * 24);
  const serviceYearsExact = Number((totalDays / 365.25).toFixed(4));

  const isDeathOrDisablement =
    input.reason === 'DEATH' || input.reason === 'DISABLEMENT';
  const isFte = input.employmentCategory === 'FIXED_TERM';
  const fteMinYears = Number(cfg.fteEligibilityYears ?? 1);
  const permMinYears = Number(cfg.permanentEligibilityYears ?? 5);
  const continuousThresholdDays = input.isFiveDayWeek ? 190 : 240;
  const continuousEquivalentYears = 4 + continuousThresholdDays / 365;

  let isEligible = false;
  let eligibilityRuleUsed = 'NOT_ELIGIBLE';

  if (isDeathOrDisablement) {
    isEligible = true;
    eligibilityRuleUsed = 'DEATH_DISABLEMENT_WAIVER';
  } else if (isFte && serviceYearsExact >= fteMinYears) {
    isEligible = true;
    eligibilityRuleUsed = '1_YEAR_FIXED_TERM';
  } else if (
    !isFte &&
    (serviceYearsExact >= permMinYears || serviceYearsExact >= continuousEquivalentYears)
  ) {
    isEligible = true;
    eligibilityRuleUsed = '5_YEARS_CONTINUOUS';
  }

  // Per Gratuity / Social Security Code: excess over 6 months counts as full year for permanent,
  // while FTE allows pro-rata for completed years + pro-rata period.
  const fullYears = Math.floor(serviceYearsExact);
  const fractionalYear = serviceYearsExact - fullYears;
  const completedYearsForGratuity = isFte
    ? Number(serviceYearsExact.toFixed(2))
    : fractionalYear >= 0.5
      ? fullYears + 1
      : fullYears;

  const effectiveYears = Math.max(isDeathOrDisablement ? Math.max(1, completedYearsForGratuity) : completedYearsForGratuity, 0);
  const rawGratuity = isEligible
    ? roundRupees((input.lastDrawnWages * numerator * effectiveYears) / denominator)
    : 0;

  return {
    serviceYearsExact,
    completedYearsForGratuity,
    isEligible,
    eligibilityRuleUsed,
    gratuityAmount: rawGratuity,
    statutoryCapApplied: maxCap,
    cappedAmount: Math.min(rawGratuity, maxCap),
  };
}

/**
 * Statutory Bonus Calculator (Payment of Bonus Act / Code on Wages):
 * Applicable where wages <= threshold (₹21,000), calculated on wage ceiling (₹7,000 or min wage).
 */
export function computeStatutoryBonus(
  monthlyWages: number,
  daysWorkedInFy: number,
  minimumWageMonthly: number,
  bonusPercentage = 8.33,
  rule?: StatutoryRuleInput | null,
) {
  const cfg = rule?.formulaConfig || {};
  const eligibilityCeiling = Number(rule?.wageCeiling ?? 21000);
  const calculationFloor = Number(cfg.calculationWageCeiling ?? 7000);
  const minDays = Number(cfg.minWorkingDays ?? 30);
  const minRate = Number(rule?.minimumLimit ?? 8.33);
  const maxRate = Number(rule?.maximumLimit ?? 20);

  const clampedPct = Math.min(Math.max(bonusPercentage, minRate), maxRate);
  const isEligible = monthlyWages <= eligibilityCeiling && daysWorkedInFy >= minDays;
  const bonusWageBase = Math.max(calculationFloor, minimumWageMonthly || 0);
  const annualBaseWages = bonusWageBase * (Math.min(daysWorkedInFy, 300) / 300) * 12;
  const bonusAmount = isEligible ? roundRupees(annualBaseWages * (clampedPct / 100)) : 0;

  return {
    isEligible,
    eligibilityCeiling,
    bonusWageBase,
    bonusPercentageApplied: clampedPct,
    bonusAmount,
    reason: !isEligible
      ? monthlyWages > eligibilityCeiling
        ? `Monthly wage ₹${monthlyWages} exceeds statutory eligibility ceiling ₹${eligibilityCeiling}`
        : `Worked days (${daysWorkedInFy}) below minimum 30 days`
      : 'Eligible under Statutory Bonus provisions',
  };
}

/**
 * Overtime pay calculation (Factories Act / State Shops & Establishments / Code on Wages: default 2x).
 */
export function computeOvertimePay(
  monthlyBasicOrGrossWages: number,
  overtimeHours: number,
  overtimeType: 'WEEKDAY' | 'WEEKLY_OFF' | 'HOLIDAY' | 'NIGHT' = 'WEEKDAY',
  rule?: StatutoryRuleInput | null,
) {
  if (overtimeHours <= 0 || monthlyBasicOrGrossWages <= 0) {
    return { hourlyRate: 0, multiplier: 2.0, overtimeAmount: 0 };
  }
  const cfg = rule?.formulaConfig || {};
  const hoursInMonth = Number(cfg.monthlyWorkingDays ?? 26) * Number(cfg.dailyHours ?? 8);
  const baseHourlyRate = monthlyBasicOrGrossWages / hoursInMonth;
  const multiplier = Number(
    cfg.multipliers?.[overtimeType] ?? cfg.defaultMultiplier ?? 2.0,
  );
  const overtimeAmount = roundRupees(baseHourlyRate * overtimeHours * multiplier);
  return {
    hourlyRate: Number(baseHourlyRate.toFixed(2)),
    multiplier,
    overtimeAmount,
  };
}
