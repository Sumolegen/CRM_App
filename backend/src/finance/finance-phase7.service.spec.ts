import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { FinGeneralLedgerService } from './general-ledger/general-ledger.service';
import { FinReportsService } from './reports/reports.service';
import { FinPermissionsGuard } from './common/fin-permissions.guard';

describe('Finance Phase 7 - Financial Statements, Enterprise Dashboard & Security RBAC', () => {
  let prismaMock: any;
  let bootstrapMock: any;
  let glService: FinGeneralLedgerService;
  let reportsService: FinReportsService;

  beforeEach(() => {
    bootstrapMock = { ensureInitialized: vi.fn().mockResolvedValue(undefined) };

    prismaMock = {
      finFiscalYear: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'fy-1',
          code: 'FY-2026-27',
          name: 'FY 2026-27',
          startDate: new Date('2026-04-01T00:00:00Z'),
          endDate: new Date('2027-03-31T23:59:59Z'),
          periods: [],
        }),
        findFirst: vi.fn().mockResolvedValue({
          id: 'fy-1',
          code: 'FY-2026-27',
          name: 'FY 2026-27',
          startDate: new Date('2026-04-01T00:00:00Z'),
          endDate: new Date('2027-03-31T23:59:59Z'),
          periods: [],
        }),
      },
      finChartOfAccount: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(10),
      },
      finOpeningBalance: { findMany: vi.fn().mockResolvedValue([]) },
      finJournalEntry: { findMany: vi.fn().mockResolvedValue([]) },
      finJournal: {
        count: vi.fn().mockResolvedValue(5),
        findMany: vi.fn().mockResolvedValue([]),
      },
      finVoucher: { count: vi.fn().mockResolvedValue(0) },
      finReceivable: { findMany: vi.fn().mockResolvedValue([]) },
      finPayable: { findMany: vi.fn().mockResolvedValue([]) },
      finTdsTransaction: { findMany: vi.fn().mockResolvedValue([]) },
      finGstTransaction: { findMany: vi.fn().mockResolvedValue([]) },
      finFixedAsset: { findMany: vi.fn().mockResolvedValue([]) },
      finBankTransaction: { findMany: vi.fn().mockResolvedValue([]) },
      finExpense: { findMany: vi.fn().mockResolvedValue([]) },
      finBudget: { findMany: vi.fn().mockResolvedValue([]) },
      hrmBranch: { findMany: vi.fn().mockResolvedValue([]) },
      hrmDepartment: { findMany: vi.fn().mockResolvedValue([]) },
    };

    glService = new FinGeneralLedgerService(prismaMock, bootstrapMock);
    reportsService = new FinReportsService(prismaMock, bootstrapMock, glService);
  });

  it('computes Schedule III Profit & Loss and agrees Balance Sheet (Assets === Liabilities + Equity + P&L Surplus)', async () => {
    const accounts = [
      { id: 'acc-bank', code: '1120', name: 'Bank', classification: 'ASSET', normalBalance: 'DEBIT', openingBalance: 0, openingBalanceType: 'DEBIT', group: { name: 'Bank' } },
      { id: 'acc-ap', code: '2110', name: 'Accounts Payable', classification: 'LIABILITY', normalBalance: 'CREDIT', openingBalance: 0, openingBalanceType: 'CREDIT', group: { name: 'Payables' } },
      { id: 'acc-eq', code: '3100', name: 'Share Capital', classification: 'EQUITY', normalBalance: 'CREDIT', openingBalance: 0, openingBalanceType: 'CREDIT', group: { name: 'Capital' } },
      { id: 'acc-sales', code: '4100', name: 'Sales Revenue', classification: 'INCOME', normalBalance: 'CREDIT', openingBalance: 0, openingBalanceType: 'CREDIT', group: { name: 'Revenue' } },
      { id: 'acc-rent', code: '5300', name: 'Rent Expenses', classification: 'EXPENSE', normalBalance: 'DEBIT', openingBalance: 0, openingBalanceType: 'DEBIT', group: { name: 'Expenses' } },
    ];

    // Ledger movements: Capital = 500k, Sales = 300k, Rent = 80k, AP = 20k, Bank = 500k + 300k - 60k = 740k
    // Net Profit = 300k - 80k = 220k
    // Total Assets (Bank) = 740k; Total Liabilities (AP 20k) + Equity (500k + 220k Surplus) = 740k -> Balanced!
    const entries = [
      { accountId: 'acc-bank', debitAmount: 740000, creditAmount: 0 },
      { accountId: 'acc-eq', debitAmount: 0, creditAmount: 500000 },
      { accountId: 'acc-ap', debitAmount: 0, creditAmount: 20000 },
      { accountId: 'acc-sales', debitAmount: 0, creditAmount: 300000 },
      { accountId: 'acc-rent', debitAmount: 80000, creditAmount: 0 },
    ];

    prismaMock.finChartOfAccount.findMany.mockResolvedValue(accounts.filter((a) => ['INCOME', 'EXPENSE'].includes(a.classification)));
    prismaMock.finJournalEntry.findMany.mockResolvedValue(entries);

    const pnl = await reportsService.getProfitAndLoss({ fiscalYearId: 'fy-1' });
    expect(pnl.summary.totalRevenue).toBe(300000);
    expect(pnl.summary.totalExpenses).toBe(80000);
    expect(pnl.summary.netProfit).toBe(220000);

    prismaMock.finChartOfAccount.findMany.mockResolvedValue(accounts);
    const bs = await reportsService.getBalanceSheet({ fiscalYearId: 'fy-1' });
    expect(bs.summary.totalAssets).toBe(740000);
    expect(bs.summary.totalLiabilities).toBe(20000);
    expect(bs.summary.totalEquityAndReserves).toBe(720000);
    expect(bs.summary.currentPeriodSurplus).toBe(220000);
    expect(bs.summary.isBalanced).toBe(true);
    expect(bs.summary.difference).toBe(0);
  });

  it('generates Cash Flow Statement split across Operating, Investing (Fixed Assets) & Financing (Capital/Loan)', async () => {
    prismaMock.finChartOfAccount.findMany.mockResolvedValue([
      { id: 'acc-bank', code: '1120', name: 'Bank', openingBalance: 100000, openingBalanceType: 'DEBIT' },
    ]);
    prismaMock.finJournal.findMany.mockResolvedValue([
      {
        journalNumber: 'RV-001',
        journalDate: new Date('2026-12-05T00:00:00Z'),
        sourceModule: 'CUSTOMER_RECEIPT',
        narration: 'Customer receipt',
        entries: [
          { accountId: 'acc-bank', debitAmount: 250000, creditAmount: 0 },
          { accountId: 'acc-ar', debitAmount: 0, creditAmount: 250000, account: { classification: 'ASSET', accountSubType: 'AR' } },
        ],
      },
      {
        journalNumber: 'JV-FA-001',
        journalDate: new Date('2026-12-10T00:00:00Z'),
        sourceModule: 'FIXED_ASSET_ACQ',
        narration: 'Server purchase',
        entries: [
          { accountId: 'acc-fa', debitAmount: 100000, creditAmount: 0, account: { classification: 'ASSET', accountSubType: 'FIXED_ASSET' } },
          { accountId: 'acc-bank', debitAmount: 0, creditAmount: 100000 },
        ],
      },
      {
        journalNumber: 'JV-CAP-001',
        journalDate: new Date('2026-12-15T00:00:00Z'),
        sourceModule: 'MANUAL',
        narration: 'Capital infusion',
        entries: [
          { accountId: 'acc-bank', debitAmount: 150000, creditAmount: 0 },
          { accountId: 'acc-eq', debitAmount: 0, creditAmount: 150000, account: { classification: 'EQUITY', accountSubType: 'EQUITY' } },
        ],
      },
    ]);

    const cf = await reportsService.getCashFlowStatement({ fiscalYearId: 'fy-1' });
    expect(cf.summary.openingCashAndBank).toBe(100000);
    expect(cf.sections.operating.net).toBe(250000);
    expect(cf.sections.investing.net).toBe(-100000);
    expect(cf.sections.financing.net).toBe(150000);
    expect(cf.summary.netIncreaseDecreaseInCash).toBe(300000);
    expect(cf.summary.closingCashAndBank).toBe(400000);
  });

  it('builds live Enterprise Finance Dashboard with AP/AR, GST, TDS, Assets & Monthly Analytics', async () => {
    prismaMock.finReceivable.findMany.mockResolvedValue([
      { receivableNumber: 'AR-1', balanceAmount: 85000, dueDate: new Date('2026-12-30'), customer: { organization: { name: 'Acme Corp' } } },
    ]);
    prismaMock.finPayable.findMany.mockResolvedValue([
      { payableNumber: 'AP-1', balanceAmount: 42000, dueDate: new Date('2026-12-28'), supplier: { supplierName: 'Steel Co' } },
    ]);
    prismaMock.finTdsTransaction.findMany.mockResolvedValue([
      { provisionRef: 'ITA 2025', deducteeName: 'Consultant', tdsAmount: 7500, depositDueDate: new Date('2027-01-07') },
    ]);
    prismaMock.finGstTransaction.findMany.mockResolvedValue([
      { direction: 'OUTPUT', supplyType: 'B2B', totalTaxAmount: 36000, itcEligibility: 'NOT_APPLICABLE', itcReversedAmount: 0 },
      { direction: 'INPUT', supplyType: 'B2B', totalTaxAmount: 18000, isReverseCharge: false, itcEligibility: 'ELIGIBLE', itcReversedAmount: 0 },
    ]);
    prismaMock.finFixedAsset.findMany.mockResolvedValue([{ currentBookValue: 450000 }]);

    const dash = await reportsService.getEnterpriseDashboard({});
    expect(dash.kpis.totalAccountsReceivable).toBe(85000);
    expect(dash.kpis.totalAccountsPayable).toBe(42000);
    expect(dash.kpis.tdsPayable).toBe(7500);
    expect(dash.kpis.gstPayable).toBe(18000);
    expect(dash.kpis.totalFixedAssets).toBe(450000);
    expect(dash.upcomingDues.length).toBe(3);
  });

  it('enforces Finance RBAC backend permissions across roles (AUDITOR, TAX_EXECUTIVE, ADMIN)', () => {
    const mockReflector: any = { getAllAndOverride: vi.fn() };
    const guard = new FinPermissionsGuard(mockReflector);
    const makeCtx = (user: any) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as any;

    // AUDITOR can read reports, blocked from posting journals
    mockReflector.getAllAndOverride.mockReturnValue(['fin.reports:read']);
    expect(guard.canActivate(makeCtx({ role: 'AUDITOR' }))).toBe(true);

    mockReflector.getAllAndOverride.mockReturnValue(['fin.journal:post']);
    expect(() => guard.canActivate(makeCtx({ role: 'AUDITOR' }))).toThrow(ForbiddenException);

    // TAX_EXECUTIVE can manage tax, blocked from approving budgets
    mockReflector.getAllAndOverride.mockReturnValue(['fin.tax:manage']);
    expect(guard.canActivate(makeCtx({ role: 'TAX_EXECUTIVE' }))).toBe(true);

    mockReflector.getAllAndOverride.mockReturnValue(['fin.budget:approve']);
    expect(() => guard.canActivate(makeCtx({ role: 'TAX_EXECUTIVE' }))).toThrow(ForbiddenException);

    // SUPER_ADMIN bypasses all
    mockReflector.getAllAndOverride.mockReturnValue(['fin.fiscal:reopen']);
    expect(guard.canActivate(makeCtx({ role: 'SUPER_ADMIN' }))).toBe(true);
  });
});
