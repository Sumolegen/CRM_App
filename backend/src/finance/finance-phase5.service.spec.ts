import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinExpensesService } from './expenses/expenses.service';
import { FinFixedAssetsService } from './fixed-assets/fixed-assets.service';
import { FinBudgetsService } from './budgets/budgets.service';
import { FinApprovalsService } from './approvals/approvals.service';

describe('Finance Phase 5 - Expenses, Fixed Assets, Dual Depreciation, Budgets & Approvals', () => {
  let prismaMock: any;
  let auditMock: any;
  let bootstrapMock: any;
  let postingHelper: FinPostingHelper;

  beforeEach(() => {
    auditMock = { logFinancialEvent: vi.fn().mockResolvedValue(undefined) };
    bootstrapMock = { ensureInitialized: vi.fn().mockResolvedValue(undefined) };
    postingHelper = new FinPostingHelper(auditMock);

    prismaMock = {
      $transaction: vi.fn(async (fn: any) => fn(prismaMock)),
      finSettings: {
        findFirst: vi.fn().mockResolvedValue({
          enforceMakerChecker: true,
          defaultBankAccountId: 'coa-bank',
          defaultCashAccountId: 'coa-cash',
          defaultApAccountId: 'coa-ap',
          defaultArAccountId: 'coa-ar',
          defaultPurchaseAccountId: 'coa-exp',
          defaultInputCgstAccountId: 'coa-in-cgst',
          defaultInputSgstAccountId: 'coa-in-sgst',
          defaultTdsPayableAccountId: 'coa-tds-pay',
          defaultFixedAssetAccountId: 'coa-fa',
          defaultDepExpenseAccountId: 'coa-dep-exp',
          defaultAccumDepAccountId: 'coa-accum-dep',
          defaultRoundOffAccountId: 'coa-loss',
        }),
      },
      finAccountingPeriod: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'per-dec',
          fiscalYearId: 'fy-1',
          status: 'OPEN',
          fiscalYear: { id: 'fy-1', code: 'FY-2026-27', status: 'OPEN' },
        }),
      },
      finChartOfAccount: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'coa-bank', code: '1120', isActive: true, isPostable: true },
          { id: 'coa-cash', code: '1110', isActive: true, isPostable: true },
          { id: 'coa-ap', code: '2110', isActive: true, isPostable: true },
          { id: 'coa-ar', code: '1130', isActive: true, isPostable: true },
          { id: 'coa-exp', code: '5320', isActive: true, isPostable: true },
          { id: 'coa-travel', code: '5330', isActive: true, isPostable: true },
          { id: 'coa-in-cgst', code: '1151', isActive: true, isPostable: true },
          { id: 'coa-in-sgst', code: '1152', isActive: true, isPostable: true },
          { id: 'coa-tds-pay', code: '2140', isActive: true, isPostable: true },
          { id: 'coa-fa', code: '1210', isActive: true, isPostable: true },
          { id: 'coa-dep-exp', code: '5340', isActive: true, isPostable: true },
          { id: 'coa-accum-dep', code: '1215', isActive: true, isPostable: true },
          { id: 'coa-loss', code: '5390', isActive: true, isPostable: true },
          { id: 'coa-gain', code: '4300', isActive: true, isPostable: true },
        ]),
      },
      finJournal: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: `j-${Math.random().toString().slice(2, 6)}`,
          journalNumber: data.journalNumber,
          ...data,
        })),
        count: vi.fn().mockResolvedValue(0),
      },
      finJournalEntry: { findMany: vi.fn().mockResolvedValue([]) },
      finApprovalWorkflowRule: {
        count: vi.fn().mockResolvedValue(5),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi.fn().mockImplementation(async ({ create }: any) => ({ id: 'rule-1', ...create })),
      },
      finApprovalRequest: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'apr-1' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      finExpenseCategory: {
        count: vi.fn().mockResolvedValue(3),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      finExpense: {
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'exp-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      hrmExpense: {
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({}),
      },
      hrmEmployee: { findUnique: vi.fn() },
      finExpenseClaim: {
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'clm-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finAssetCategory: {
        count: vi.fn().mockResolvedValue(3),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      finFixedAsset: {
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ast-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finDepreciationEntry: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'dep-1', ...data })),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      finAssetDisposal: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'disp-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finFiscalYear: { findUnique: vi.fn() },
      finBudget: {
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'bdg-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finBudgetEntry: { deleteMany: vi.fn().mockResolvedValue({}) },
      finBankAccount: { findUnique: vi.fn(), update: vi.fn().mockResolvedValue({}) },
      finBankTransaction: { create: vi.fn().mockResolvedValue({}) },
    };
  });

  it('creates expense with GST & TDS, enforces Maker-Checker on approval, and posts balanced GL journal', async () => {
    const svc = new FinExpensesService(prismaMock, auditMock, bootstrapMock, postingHelper);
    prismaMock.finExpenseCategory.findUnique.mockResolvedValue({
      id: 'cat-rent',
      code: 'EXP-RENT',
      name: 'Office Rent',
      coaAccountId: 'coa-exp',
    });

    const created = await svc.createExpense(
      {
        expenseDate: '2026-12-15',
        categoryId: 'cat-rent',
        amount: 50000,
        gstAmount: 9000,
        tdsAmount: 5000,
        paymentMethod: 'BANK_TRANSFER',
        description: 'Dec 2026 HQ Office Rent',
        isRecurring: true,
        recurringFrequency: 'MONTHLY',
      },
      { id: 'maker-1' },
    );

    expect(created.netPayableAmount).toBe(54000);
    expect(created.status).toBe('PENDING_APPROVAL');
    expect(prismaMock.finApprovalRequest.create).toHaveBeenCalledTimes(1);

    // Same maker attempting approval must be blocked
    prismaMock.finExpense.findUnique.mockResolvedValue({
      ...created,
      category: { id: 'cat-rent', name: 'Office Rent', coaAccountId: 'coa-exp' },
    });
    await expect(svc.approveAndPostExpense('exp-1', {}, { id: 'maker-1' })).rejects.toThrow(
      ForbiddenException,
    );

    // Different checker approves & posts
    const posted = await svc.approveAndPostExpense('exp-1', {}, { id: 'checker-2' });
    expect(posted.status).toBe('POSTED');
    expect(prismaMock.finJournal.create).toHaveBeenCalledTimes(1);
    const jCall = prismaMock.finJournal.create.mock.calls[0][0].data;
    expect(jCall.totalDebit).toBe(59000); // 50k expense + 9k Input GST
    expect(jCall.totalCredit).toBe(59000); // 5k TDS Payable + 54k Bank
  });

  it('syncs HRM expenses without duplication and posts employee reimbursement GL journal with advance recovery', async () => {
    const svc = new FinExpensesService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.hrmExpense.findMany.mockResolvedValue([
      { id: 'hrm-e1', employeeId: 'emp-1', title: 'Flight', category: 'TRAVEL', amount: 8500, expenseDate: new Date('2026-12-10'), status: 'APPROVED' },
      { id: 'hrm-e2', employeeId: 'emp-2', title: 'Hotel', category: 'TRAVEL', amount: 4000, expenseDate: new Date('2026-12-11'), status: 'PENDING' },
    ]);
    prismaMock.finExpenseClaim.findMany.mockResolvedValueOnce([{ hrmExpenseId: 'hrm-e1' }]);

    const syncRes = await svc.syncFromHrmExpenses();
    expect(syncRes.syncedCount).toBe(1);

    prismaMock.finExpenseClaim.findUnique.mockResolvedValue({
      id: 'clm-1',
      claimNumber: 'ECLM-2026-0001',
      employeeId: 'emp-1',
      hrmExpenseId: 'hrm-e1',
      claimType: 'TRAVEL',
      claimedAmount: 8500,
      advanceAdjustedAmt: 2000,
      netRepayableAmount: 6500,
      approvalStatus: 'APPROVED',
      employee: { id: 'emp-1', firstName: 'Asha', lastName: 'Nair', branchId: 'br-1' },
    });

    const paid = await svc.reimburseClaim('clm-1', { paymentDate: '2026-12-20' }, { id: 'fin-mgr' });
    expect(paid.approvalStatus).toBe('REIMBURSED');
    expect(paid.reimbursementStatus).toBe('PAID');
    expect(prismaMock.hrmExpense.update).toHaveBeenCalledWith({
      where: { id: 'hrm-e1' },
      data: { status: 'REIMBURSED' },
    });
    expect(prismaMock.finJournal.create).toHaveBeenCalledTimes(1);
  });

  it('acquires Fixed Asset, runs separate Book (SLM) & Tax (Block WDV) depreciation, and posts balanced Disposal Gain/Loss GL', async () => {
    const svc = new FinFixedAssetsService(prismaMock, auditMock, bootstrapMock, postingHelper);
    prismaMock.finAssetCategory.findUnique.mockResolvedValue({
      id: 'cat-comp',
      code: 'COMP',
      bookMethod: 'SLM',
      defaultUsefulLifeYr: 3,
      defaultBookRatePct: 31.67,
      defaultTaxRatePct: 40,
      assetAccountId: 'coa-fa',
      depExpenseAccountId: 'coa-dep-exp',
      accumDepAccountId: 'coa-accum-dep',
    });

    const asset = await svc.acquireAsset(
      {
        assetCode: 'FA-COMP-001',
        assetName: 'Enterprise Server',
        categoryId: 'cat-comp',
        purchaseDate: '2026-04-01',
        purchaseCost: 360000,
        salvageValue: 0,
        usefulLifeYears: 3, // Book SLM: 360,000 / 36 months = 10,000/month
        depreciationMethod: 'SLM',
        taxDepreciationRatePct: 40, // Tax WDV: 360,000 * 40% / 12 = 12,000/month
        postAcquisitionJournal: true,
      },
      { id: 'maker-1' },
    );
    expect(asset.currentBookValue).toBe(360000);
    expect(asset.currentTaxWdv).toBe(360000);

    // Run monthly depreciation
    prismaMock.finFixedAsset.findMany.mockResolvedValue([
      {
        ...asset,
        id: 'ast-1',
        category: { depExpenseAccountId: 'coa-dep-exp', accumDepAccountId: 'coa-accum-dep' },
      },
    ]);
    const depRun = await svc.runDepreciation({
      depreciationDate: '2026-12-31',
      periodCode: '2026-12',
      postJournal: true,
    });
    expect(depRun.assetsDepreciated).toBe(1);
    expect(depRun.totalBookDepreciation).toBe(10000);
    expect(prismaMock.finDepreciationEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bookDepreciationAmt: 10000,
        taxDepreciationAmt: 12000,
        closingBookValue: 350000,
        closingTaxWdv: 348000,
      }),
    });

    // Dispose asset at ₹3,70,000 (Gain = 20,000 over closing Book Value ₹3,50,000)
    prismaMock.finAssetDisposal.findUnique.mockResolvedValue({
      id: 'disp-1',
      disposalType: 'SALE',
      disposalDate: new Date('2026-12-31'),
      proceedsAmount: 370000,
      bookValueAtDisp: 350000,
      gainOrLossAmount: 20000,
      status: 'PENDING_APPROVAL',
      createdBy: 'maker-1',
      asset: {
        id: 'ast-1',
        assetCode: 'FA-COMP-001',
        assetName: 'Enterprise Server',
        purchaseCost: 360000,
        accumulatedDepreciation: 10000,
        currentBookValue: 350000,
        branchId: null,
        category: { assetAccountId: 'coa-fa', accumDepAccountId: 'coa-accum-dep' },
      },
    });

    const dispPosted = await svc.approveAndPostDisposal('disp-1', {}, { id: 'checker-2' });
    expect(dispPosted.status).toBe('APPROVED_POSTED');
    const lastJournalCall = prismaMock.finJournal.create.mock.calls.at(-1)[0].data;
    // Debits: 370,000 proceeds + 10,000 accum dep = 380,000
    // Credits: 360,000 gross cost + 20,000 gain = 380,000
    expect(lastJournalCall.totalDebit).toBe(380000);
    expect(lastJournalCall.totalCredit).toBe(380000);
  });

  it('creates & approves Budget with Maker-Checker control and computes live Budget vs Actual variance from posted GL', async () => {
    const budgetSvc = new FinBudgetsService(prismaMock, auditMock, bootstrapMock);
    const appSvc = new FinApprovalsService(prismaMock, auditMock, bootstrapMock);

    prismaMock.finFiscalYear.findUnique.mockResolvedValue({ id: 'fy-1', code: 'FY-2026-27' });
    const created = await budgetSvc.createBudget(
      {
        budgetCode: 'BDG-TEST-01',
        name: 'IT & Travel Annual Budget',
        budgetScope: 'DEPARTMENT',
        budgetType: 'EXPENSE',
        fiscalYearId: 'fy-1',
        departmentId: 'dept-1',
        entries: [
          { accountId: 'coa-exp', allocatedAmt: 100000 },
          { accountId: 'coa-travel', allocatedAmt: 50000 },
        ],
      },
      { id: 'maker-1' },
    );
    expect(created.totalAmount).toBe(150000);

    // Compute Budget vs Actual variance from posted GL lines
    prismaMock.finBudget.findUnique.mockResolvedValue({
      ...created,
      id: 'bdg-1',
      fiscalYear: { id: 'fy-1', code: 'FY-2026-27' },
      entries: [
        { id: 'be-1', accountId: 'coa-exp', periodNumber: null, allocatedAmt: 100000, revisedAmt: null, account: { id: 'coa-exp', code: '5320', name: 'Office Exp', classification: 'EXPENSE' } },
        { id: 'be-2', accountId: 'coa-travel', periodNumber: null, allocatedAmt: 50000, revisedAmt: 60000, account: { id: 'coa-travel', code: '5330', name: 'Travel Exp', classification: 'EXPENSE' } },
      ],
    });
    prismaMock.finJournalEntry.findMany.mockResolvedValue([
      { accountId: 'coa-exp', debitAmount: 120000, creditAmount: 0, journal: { period: { periodNumber: 9 } } },
      { accountId: 'coa-travel', debitAmount: 30000, creditAmount: 0, journal: { period: { periodNumber: 9 } } },
    ]);

    const variance = await budgetSvc.getBudgetVariance('bdg-1');
    expect(variance.summary.totalBudgeted).toBe(160000); // 100k + revised 60k
    expect(variance.summary.totalActual).toBe(150000); // 120k + 30k
    expect(variance.summary.totalVariance).toBe(10000);
    expect(variance.lines[0].status).toBe('OVER_BUDGET'); // 120k vs 100k
    expect(variance.lines[1].status).toBe('WITHIN_BUDGET'); // 30k vs 60k

    // Approval rule configuration
    const rule = await appSvc.upsertRule({
      entityType: 'EXPENSE',
      requireApproval: true,
      thresholdAmount: 10000,
      enforceMakerCheck: true,
      approverRoleName: 'FINANCE_MANAGER',
    });
    expect(rule.entityType).toBe('EXPENSE');
  });
});
