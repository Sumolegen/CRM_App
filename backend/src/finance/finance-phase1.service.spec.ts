import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  addPaise,
  assertBalancedLines,
  getIndianFiscalYearInfo,
  paiseToNumber,
  percentOfPaise,
  toPaise,
  validateIndianGstin,
  validateIndianIfsc,
  validateIndianPan,
  validateIndianTan,
} from './common/fin-money.util';
import { FinRoleName, hasFinPermission } from './common/fin-rbac';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinCoaService } from './chart-of-accounts/coa.service';
import { FinJournalsService } from './journal-entries/journals.service';
import { FinGeneralLedgerService } from './general-ledger/general-ledger.service';
import { FinVouchersService } from './vouchers/vouchers.service';
import { FinFiscalYearsService } from './fiscal-years/fiscal-years.service';

describe('Finance Phase 1 - Paise Arithmetic, Indian Tax IDs & FY Bounds', () => {
  it('computes monetary amounts in exact integer paise without floating-point drift', () => {
    const sum = addPaise(toPaise('0.10'), toPaise('0.20'), toPaise(1000.33));
    expect(sum).toBe(100063);
    expect(paiseToNumber(sum)).toBe(1000.63);
    expect(percentOfPaise(toPaise(10000), 18)).toBe(180000); // ₹1,800.00
    expect(percentOfPaise(toPaise(1234.56), 18)).toBe(22222); // ₹222.22 rounded half-up
  });

  it('validates Indian GSTIN, PAN, TAN, IFSC and April-March Fiscal Year bounds', () => {
    expect(validateIndianGstin('33AABCU9603R1ZM')).toBe('33AABCU9603R1ZM');
    expect(validateIndianPan('aabcu9603r')).toBe('AABCU9603R');
    expect(validateIndianTan('chea12345b')).toBe('CHEA12345B');
    expect(validateIndianIfsc('hdfc0001234')).toBe('HDFC0001234');

    expect(() => validateIndianTan('BADTAN')).toThrow(BadRequestException);
    expect(() => validateIndianIfsc('BADIFSC')).toThrow(BadRequestException);

    const fyDec = getIndianFiscalYearInfo('2026-12-29');
    expect(fyDec.code).toBe('FY-2026-27');
    expect(fyDec.startYear).toBe(2026);
    expect(fyDec.endYear).toBe(2027);

    const fyFeb = getIndianFiscalYearInfo('2027-02-15');
    expect(fyFeb.code).toBe('FY-2026-27');
  });

  it('enforces strict double-entry Debit === Credit rules', () => {
    expect(() =>
      assertBalancedLines([{ debitAmount: 100, creditAmount: 0 }]),
    ).toThrow(BadRequestException);
    expect(() =>
      assertBalancedLines([
        { debitAmount: 100, creditAmount: 0 },
        { debitAmount: 0, creditAmount: 99.99 },
      ]),
    ).toThrow(BadRequestException);
    expect(() =>
      assertBalancedLines([
        { debitAmount: 100, creditAmount: 50 },
        { debitAmount: 0, creditAmount: 50 },
      ]),
    ).toThrow(BadRequestException);

    const ok = assertBalancedLines([
      { debitAmount: 1500.5, creditAmount: 0 },
      { debitAmount: 0, creditAmount: 1000.2 },
      { debitAmount: 0, creditAmount: 500.3 },
    ]);
    expect(ok.totalDebitPaise).toBe(150050);
    expect(ok.totalCreditPaise).toBe(150050);
  });
});

describe('Finance Phase 1 - Role-Based Access Control', () => {
  it('enforces granular permissions across all 9 Finance roles', () => {
    expect(hasFinPermission({ role: 'SUPER_ADMIN' }, 'fin.fiscal:reopen')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.FINANCE_MANAGER }, 'fin.journal:approve')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.ACCOUNTANT }, 'fin.journal:create')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.ACCOUNTANT }, 'fin.fiscal:reopen')).toBe(false);
    expect(hasFinPermission({ role: FinRoleName.AP_EXECUTIVE }, 'fin.ap:write')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.AP_EXECUTIVE }, 'fin.ar:write')).toBe(false);
    expect(hasFinPermission({ role: FinRoleName.AR_EXECUTIVE }, 'fin.ar:write')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.TAX_EXECUTIVE }, 'fin.tax:configure')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.PAYROLL_ACCOUNTANT }, 'fin.integration:post')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.AUDITOR }, 'fin.audit:read')).toBe(true);
    expect(hasFinPermission({ role: FinRoleName.AUDITOR }, 'fin.journal:create')).toBe(false);
    expect(hasFinPermission({ role: FinRoleName.MANAGEMENT }, 'fin.budget:approve')).toBe(true);
  });
});

describe('Finance Phase 1 - Double-Entry Posting, Approvals, GL & Year-End Close', () => {
  let prismaMock: any;
  let auditMock: any;
  let bootstrapMock: any;

  beforeEach(() => {
    auditMock = { logFinancialEvent: vi.fn().mockResolvedValue(undefined) };
    bootstrapMock = {
      ensureInitialized: vi.fn().mockResolvedValue(undefined),
      ensureFiscalYearPeriods: vi.fn().mockResolvedValue(undefined),
    };

    prismaMock = {
      $transaction: vi.fn(async (fn: any) => fn(prismaMock)),
      finSettings: {
        findFirst: vi.fn().mockResolvedValue({
          enforceMakerChecker: true,
          requireJournalApproval: true,
          requirePaymentApproval: false,
          journalPrefix: 'JV-',
          paymentVoucherPrefix: 'PV-',
          defaultTdsPayableAccountId: 'acc-tds',
          defaultRetainedEarningsAccountId: 'acc-re',
        }),
      },
      finFiscalYear: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      finAccountingPeriod: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      finAccountGroup: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn() },
      finChartOfAccount: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      finOpeningBalance: {
        findMany: vi.fn().mockResolvedValue([]),
        deleteMany: vi.fn(),
        create: vi.fn(),
      },
      finJournal: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      finJournalEntry: {
        findMany: vi.fn().mockResolvedValue([]),
        deleteMany: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      finVoucher: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      finAuditLog: { findMany: vi.fn().mockResolvedValue([]) },
      hrmCostCenter: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
    };
  });

  it('prevents posting into LOCKED periods and prevents duplicate source-document journals', async () => {
    const postingHelper = new FinPostingHelper(auditMock);

    prismaMock.finAccountingPeriod.findFirst.mockResolvedValue({
      id: 'per-locked',
      name: 'November 2026',
      status: 'LOCKED',
      fiscalYear: { id: 'fy-1', code: 'FY-2026-27', status: 'OPEN' },
    });
    await expect(
      postingHelper.resolveOpenPeriod(prismaMock, new Date('2026-11-15')),
    ).rejects.toThrow(BadRequestException);

    prismaMock.finJournal.findFirst.mockResolvedValue({
      id: 'j-existing',
      journalNumber: 'JV-2026-0001',
    });
    await expect(
      postingHelper.createJournal(prismaMock, {
        journalDate: new Date('2026-12-10'),
        narration: 'Duplicate source invoice posting',
        sourceModule: 'INV_PURCHASE',
        sourceDocumentId: 'inv-100',
        lines: [
          { accountId: 'a1', debitAmount: 100, creditAmount: 0 },
          { accountId: 'a2', debitAmount: 0, creditAmount: 100 },
        ],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('enforces Maker-Checker approval, immutability on POSTED journals, and creates counter-reversal', async () => {
    const postingHelper = new FinPostingHelper(auditMock);
    const journalsService = new FinJournalsService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    prismaMock.finJournal.findUnique.mockResolvedValue({
      id: 'j-1',
      journalNumber: 'JV-2026-0001',
      journalDate: new Date('2026-12-20'),
      status: 'PENDING_APPROVAL',
      sourceModule: 'MANUAL',
      createdBy: 'user-maker',
      entries: [
        { accountId: 'a1', debitAmount: 500, creditAmount: 0 },
        { accountId: 'a2', debitAmount: 0, creditAmount: 500 },
      ],
    });

    await expect(
      journalsService.approve('j-1', { id: 'user-maker' }),
    ).rejects.toThrow(ForbiddenException);

    // Block editing or deleting a POSTED journal
    prismaMock.finJournal.findUnique.mockResolvedValue({
      id: 'j-posted',
      journalNumber: 'JV-2026-0002',
      status: 'POSTED',
      entries: [],
    });
    await expect(
      journalsService.updateDraft('j-posted', { narration: 'Tamper attempt' }),
    ).rejects.toThrow(BadRequestException);
    await expect(journalsService.deleteDraft('j-posted')).rejects.toThrow(
      BadRequestException,
    );

    // Reversal creates counter-journal with flipped Debits and Credits
    prismaMock.finJournal.findFirst.mockResolvedValue(null);
    prismaMock.finJournal.findUnique
      .mockResolvedValueOnce({
        id: 'j-posted',
        journalNumber: 'JV-2026-0002',
        journalDate: new Date('2026-12-20'),
        voucherType: 'JOURNAL',
        narration: 'Original Rent',
        status: 'POSTED',
        reversedByJournalId: null,
        branchId: null,
        workspaceId: null,
        entries: [
          { accountId: 'exp-rent', debitAmount: 25000, creditAmount: 0 },
          { accountId: 'bank-1', debitAmount: 0, creditAmount: 25000 },
        ],
      })
      .mockResolvedValueOnce(null);
    prismaMock.finAccountingPeriod.findFirst.mockResolvedValue({
      id: 'per-dec',
      fiscalYearId: 'fy-1',
      status: 'OPEN',
      fiscalYear: { id: 'fy-1', code: 'FY-2026-27', status: 'OPEN' },
    });
    prismaMock.finChartOfAccount.findMany.mockResolvedValue([
      { id: 'exp-rent', code: '5300', name: 'Rent Expenses', isActive: true, isPostable: true },
      { id: 'bank-1', code: '1120', name: 'Bank Accounts', isActive: true, isPostable: true },
    ]);
    prismaMock.finJournal.create.mockImplementation(async ({ data }: any) => ({
      id: 'j-rev',
      ...data,
      entries: data.entries.create,
    }));

    const revRes = await journalsService.reverse(
      'j-posted',
      { reason: 'Wrong branch booked' },
      { id: 'user-checker' },
    );
    expect(revRes.reversalJournal.reversalOfId).toBe('j-posted');
    expect(revRes.reversalJournal.entries[0].creditAmount).toBe(25000);
    expect(revRes.reversalJournal.entries[1].debitAmount).toBe(25000);
  });

  it('rejects unbalanced Opening Balances & protects system COA accounts from deletion', async () => {
    const coaService = new FinCoaService(prismaMock, auditMock, bootstrapMock);
    prismaMock.finFiscalYear.findUnique.mockResolvedValue({
      id: 'fy-1',
      code: 'FY-2026-27',
      status: 'OPEN',
      startDate: new Date('2026-04-01'),
    });

    await expect(
      coaService.saveOpeningBalances({
        fiscalYearId: 'fy-1',
        lines: [
          { accountId: 'cash', debitAmount: 100000, creditAmount: 0 },
          { accountId: 'cap', debitAmount: 0, creditAmount: 95000 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.finChartOfAccount.findUnique.mockResolvedValue({
      id: 'cash',
      code: '1110',
      isSystem: true,
      isDeleted: false,
    });
    await expect(coaService.deleteAccount('cash')).rejects.toThrow(BadRequestException);
  });

  it('calculates chronological General Ledger running balance & balanced Trial Balance', async () => {
    const glService = new FinGeneralLedgerService(prismaMock, bootstrapMock);

    prismaMock.finChartOfAccount.findUnique.mockResolvedValue({
      id: 'bank-1',
      code: '1120',
      name: 'Bank Accounts',
      classification: 'ASSET',
      normalBalance: 'DEBIT',
      openingBalance: 0,
      openingBalanceType: 'DEBIT',
      isDeleted: false,
      group: { code: 'GRP-CASH-BANK', name: 'Cash & Bank' },
    });
    prismaMock.finFiscalYear.findFirst.mockResolvedValue({
      id: 'fy-1',
      code: 'FY-2026-27',
      name: 'FY 2026-27',
      startDate: new Date('2026-04-01'),
    });
    prismaMock.finOpeningBalance.findMany
      .mockResolvedValueOnce([
        { accountId: 'bank-1', debitAmount: 50000, creditAmount: 0 },
      ])
      .mockResolvedValueOnce([
        { accountId: 'bank-1', debitAmount: 50000, creditAmount: 0 },
        { accountId: 'cap-1', debitAmount: 0, creditAmount: 50000 },
      ]);
    prismaMock.finJournalEntry.findMany
      .mockResolvedValueOnce([]) // prior
      .mockResolvedValueOnce([
        {
          id: 'e-1',
          debitAmount: 20000,
          creditAmount: 0,
          entryDate: new Date('2026-05-01'),
          journal: { id: 'j-1', journalNumber: 'RV-1', journalDate: new Date('2026-05-01'), voucherType: 'RECEIPT', narration: 'Client Receipt', sourceModule: 'VOUCHER' },
        },
        {
          id: 'e-2',
          debitAmount: 0,
          creditAmount: 5000,
          entryDate: new Date('2026-05-02'),
          journal: { id: 'j-2', journalNumber: 'PV-1', journalDate: new Date('2026-05-02'), voucherType: 'PAYMENT', narration: 'Rent', sourceModule: 'VOUCHER' },
        },
      ]);

    const gl = await glService.getAccountLedger('bank-1');
    expect(gl.openingBalance).toBe(50000);
    expect(gl.entries[0].runningBalanceAbs).toBe(70000);
    expect(gl.entries[1].runningBalanceAbs).toBe(65000);
    expect(gl.closingBalance).toBe(65000);
    expect(gl.closingBalanceSide).toBe('DEBIT');

    prismaMock.finChartOfAccount.findMany.mockResolvedValue([
      { id: 'bank-1', code: '1120', name: 'Bank Accounts', classification: 'ASSET', isPostable: true },
      { id: 'cap-1', code: '3100', name: 'Capital', classification: 'EQUITY', isPostable: true },
    ]);
    prismaMock.finJournalEntry.findMany.mockResolvedValue([]);
    const tb = await glService.getTrialBalance({});
    expect(tb.totals.isBalanced).toBe(true);
    expect(tb.totals.closingDebit).toBe(50000);
    expect(tb.totals.closingCredit).toBe(50000);
  });

  it('creates Payment Voucher with automatic Bank credit & TDS deduction offset', async () => {
    const postingHelper = new FinPostingHelper(auditMock);
    const vouchersService = new FinVouchersService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    prismaMock.finAccountingPeriod.findFirst.mockResolvedValue({
      id: 'per-dec',
      fiscalYearId: 'fy-1',
      status: 'OPEN',
      fiscalYear: { id: 'fy-1', code: 'FY-2026-27', status: 'OPEN' },
    });
    prismaMock.finJournal.findFirst.mockResolvedValue(null);
    prismaMock.finJournal.findUnique.mockResolvedValue(null);
    prismaMock.finVoucher.findUnique.mockResolvedValue(null);
    prismaMock.finChartOfAccount.findMany.mockResolvedValue([
      { id: 'acc-rent', code: '5300', isActive: true, isPostable: true },
      { id: 'acc-bank', code: '1120', isActive: true, isPostable: true },
      { id: 'acc-tds', code: '2140', isActive: true, isPostable: true },
    ]);
    prismaMock.finJournal.create.mockImplementation(async ({ data }: any) => ({
      id: 'j-v1',
      ...data,
    }));
    prismaMock.finVoucher.create.mockImplementation(async ({ data }: any) => ({
      id: 'v-1',
      ...data,
    }));

    const voucher = await vouchersService.create(
      {
        voucherType: 'PAYMENT',
        voucherDate: '2026-12-20',
        primaryAccountId: 'acc-bank',
        partyName: 'ABC Landlords Pvt Ltd',
        paymentMode: 'NEFT',
        narration: 'December Office Rent',
        tdsAmount: 5000,
        postImmediately: true,
        entries: [{ accountId: 'acc-rent', amount: 50000 }],
      },
      { id: 'acc-user', role: 'ACCOUNTANT' },
    );

    expect(voucher.status).toBe('POSTED');
    expect(voucher.totalAmount).toBe(50000);
    expect(voucher.tdsAmount).toBe(5000);
    expect(voucher.netAmount).toBe(45000);
  });

  it('requires reason to reopen locked period and posts Retained Earnings transfer on Year-End Close', async () => {
    const postingHelper = new FinPostingHelper(auditMock);
    const fyService = new FinFiscalYearsService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    await expect(
      fyService.reopenPeriod('per-1', { reason: '' }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.finFiscalYear.findUnique.mockResolvedValue({
      id: 'fy-1',
      code: 'FY-2026-27',
      startDate: new Date('2026-04-01'),
      endDate: new Date('2027-03-31'),
      status: 'OPEN',
      periods: [{ id: 'p-12', periodNumber: 12, status: 'OPEN', startDate: new Date('2027-03-01'), endDate: new Date('2027-03-31') }],
    });
    prismaMock.finJournal.count.mockResolvedValue(0);
    prismaMock.finChartOfAccount.findMany.mockResolvedValue([
      { id: 'acc-sales', code: '4100', name: 'Sales', classification: 'INCOME', isActive: true, isPostable: true },
      { id: 'acc-rent', code: '5300', name: 'Rent', classification: 'EXPENSE', isActive: true, isPostable: true },
      { id: 'acc-re', code: '3200', name: 'Retained Earnings', classification: 'EQUITY', isActive: true, isPostable: true },
    ]);
    prismaMock.finJournalEntry.findMany.mockResolvedValue([
      { accountId: 'acc-sales', debitAmount: 0, creditAmount: 150000 },
      { accountId: 'acc-rent', debitAmount: 40000, creditAmount: 0 },
    ]);
    prismaMock.finAccountingPeriod.findFirst.mockResolvedValue({
      id: 'p-12',
      fiscalYearId: 'fy-1',
      status: 'OPEN',
      fiscalYear: { id: 'fy-1', code: 'FY-2026-27', status: 'OPEN' },
    });
    prismaMock.finJournal.findFirst.mockResolvedValue(null);
    prismaMock.finJournal.findUnique.mockResolvedValue(null);
    prismaMock.finJournal.create.mockImplementation(async ({ data }: any) => ({
      id: 'j-close',
      ...data,
    }));
    prismaMock.finFiscalYear.update.mockImplementation(async ({ data }: any) => ({
      id: 'fy-1',
      code: 'FY-2026-27',
      ...data,
    }));

    const closeRes = await fyService.closeFiscalYear(
      'fy-1',
      { carryForwardBalances: false },
      { id: 'fin-mgr' },
    );
    expect(closeRes.retainedEarningsTransferred).toBe(110000);
    expect(closeRes.fiscalYear.status).toBe('CLOSED');
  });
});
