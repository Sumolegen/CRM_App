import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HrmStatutoryRulesService } from './statutory-rules.service';
import { INITIAL_INDIAN_STATUTORY_RULES } from './statutory-rules.seed';

describe('Central Statutory Rule Engine Service (Module 23)', () => {
  let service: HrmStatutoryRulesService;
  let prismaMock: any;
  let auditMock: any;

  beforeEach(() => {
    prismaMock = {
      hrmStatutoryRule: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
    auditMock = { logAction: vi.fn() };
    service = new HrmStatutoryRulesService(prismaMock, auditMock);
  });

  it('resolves pre-17-Sep-2026 EPF rule (₹15,000 ceiling) for August 2026 payroll and ₹25,000 ceiling for October 2026', async () => {
    const epfRules = INITIAL_INDIAN_STATUTORY_RULES.filter(
      (r) => r.statutoryCategory === 'EPF',
    ).map((r, idx) => ({ id: `epf-v${idx + 1}`, ...r }));

    prismaMock.hrmStatutoryRule.findMany.mockImplementation(async ({ where }: any) => {
      const target = where.effectiveFrom.lte as Date;
      return epfRules.filter(
        (r) =>
          r.effectiveFrom <= target &&
          (!r.effectiveUntil || r.effectiveUntil >= target),
      );
    });

    const augRule = await service.resolveRule({
      statutoryCategory: 'EPF',
      asOfDate: '2026-08-31',
    });
    expect(augRule?.wageCeiling).toBe(15000);
    expect(augRule?.version).toBe(1);

    const octRule = await service.resolveRule({
      statutoryCategory: 'EPF',
      asOfDate: '2026-10-31',
    });
    expect(octRule?.wageCeiling).toBe(25000);
    expect(octRule?.version).toBe(2);
  });

  it('prefers state-specific rule over ALL fallback for PT', async () => {
    const ptRules = INITIAL_INDIAN_STATUTORY_RULES.filter(
      (r) => r.statutoryCategory === 'PT',
    ).map((r, idx) => ({ id: `pt-${idx}`, ...r }));

    prismaMock.hrmStatutoryRule.findMany.mockResolvedValue(ptRules);

    const tn = await service.resolveRule({
      statutoryCategory: 'PT',
      state: 'Tamil Nadu',
      asOfDate: '2026-08-15',
    });
    expect(tn?.state).toBe('Tamil Nadu');
    expect(tn?.ruleCode).toBe('PT_TAMIL_NADU');
  });

  it('creates new version cleanly while closing previous version effectiveUntil', async () => {
    const existing = {
      id: 'rule-1',
      ruleCode: 'PT_TAMIL_NADU',
      ruleName: 'TN PT',
      statutoryCategory: 'PT',
      state: 'Tamil Nadu',
      establishmentType: 'ALL',
      employeeCategory: 'ALL',
      version: 1,
      effectiveFrom: new Date('2024-04-01'),
      effectiveUntil: null,
      slabs: [],
      eligibilityConditions: {},
      formulaConfig: {},
    };
    prismaMock.hrmStatutoryRule.findUnique.mockResolvedValue(existing);
    prismaMock.hrmStatutoryRule.findFirst.mockResolvedValue(existing);
    prismaMock.hrmStatutoryRule.update.mockResolvedValue({ ...existing });
    prismaMock.hrmStatutoryRule.create.mockImplementation(async ({ data }: any) => ({
      id: 'rule-2',
      ...data,
    }));

    const created = await service.createNewVersion(
      'rule-1',
      { effectiveFrom: '2027-04-01', notes: 'FY27 Revision' },
      { id: 'usr-1' },
    );

    expect(created.version).toBe(2);
    expect(prismaMock.hrmStatutoryRule.update).toHaveBeenCalledTimes(1);
    expect(auditMock.logAction).toHaveBeenCalledTimes(1);
  });
});
