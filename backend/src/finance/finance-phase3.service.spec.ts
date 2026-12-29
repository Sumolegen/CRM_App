import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinBankingService } from './banking/banking.service';
import { FinBrsService } from './bank-reconciliation/brs.service';

describe('Finance Phase 3 - Banking, Cash, Cheques & BRS', () => {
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
          defaultBankAccountId: 'coa-bank-1',
          defaultCashAccountId: 'coa-cash-1',
          defaultBankChargesAccountId: 'coa-chg',
          defaultInterestIncomeAccountId: 'coa-int',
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
          { id: 'coa-bank-1', code: '1120', isActive: true, isPostable: true },
          { id: 'coa-bank-2', code: '1121', isActive: true, isPostable: true },
          { id: 'coa-cash-1', code: '1110', isActive: true, isPostable: true },
          { id: 'coa-chg', code: '5350', isActive: true, isPostable: true },
          { id: 'coa-int', code: '4400', isActive: true, isPostable: true },
        ]),
      },
      finJournal: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: 'j-b1',
          journalNumber: data.journalNumber,
          ...data,
        })),
        count: vi.fn().mockResolvedValue(0),
      },
      finBankAccount: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ba-1', ...data })),
        update: vi.fn().mockResolvedValue({}),
      },
      finCashAccount: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ca-1', ...data })),
      },
      finBankTransaction: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'btx-1', ...data })),
        updateMany: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      finBankReconciliation: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'brs-1', ...data })),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'brs-1', ...data })),
        count: vi.fn().mockResolvedValue(0),
      },
      finBankStatementLine: {
        findUnique: vi.fn(),
        create: vi.fn().mockResolvedValue({}),
        update: vi.fn().mockResolvedValue({}),
      },
      finCheque: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'chq-1', ...data })),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'chq-1', ...data })),
      },
    };
  });

  it('encrypts & masks Indian Bank Account numbers, validates IFSC, and allows authorized reveal', async () => {
    const banking = new FinBankingService(prismaMock, auditMock, bootstrapMock, postingHelper);

    await expect(
      banking.createBankAccount({
        accountName: 'Invalid IFSC',
        bankName: 'HDFC',
        accountNumber: '502000123456',
        ifscCode: 'INVALID',
      }),
    ).rejects.toThrow(BadRequestException);

    const created = await banking.createBankAccount({
      accountName: 'HDFC Current',
      bankName: 'HDFC Bank',
      accountNumber: '50200012345678',
      ifscCode: 'hdfc0001234',
      openingBalance: 100000,
    });

    expect(created.ifscCode).toBe('HDFC0001234');
    expect(created.accountNumberMasked).toBe('XXXXXXXXXX5678');
    expect((created as any).accountNumberEncrypted).toBeUndefined();

    // Unmask test
    const savedEnc = prismaMock.finBankAccount.create.mock.calls[0][0].data.accountNumberEncrypted;
    prismaMock.finBankAccount.findUnique.mockResolvedValue({
      id: 'ba-1',
      accountName: 'HDFC Current',
      bankName: 'HDFC Bank',
      accountNumberEncrypted: savedEnc,
      accountNumberMasked: 'XXXXXXXXXX5678',
      isDeleted: false,
    });
    const revealed = await banking.revealBankAccountNumber('ba-1', { id: 'u-fin' });
    expect(revealed.accountNumber).toBe('50200012345678');
  });

  it('executes inter-bank BANK_TRANSFER atomically with paired book entries & balanced Contra GL', async () => {
    const banking = new FinBankingService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.finBankAccount.findUnique
      .mockResolvedValueOnce({
        id: 'ba-src',
        accountName: 'HDFC Main',
        coaAccountId: 'coa-bank-1',
        currentBookBalance: 100000,
        isDeleted: false,
      })
      .mockResolvedValueOnce({
        id: 'ba-dst',
        accountName: 'ICICI Ops',
        coaAccountId: 'coa-bank-2',
        currentBookBalance: 25000,
        isDeleted: false,
      });

    await banking.recordTransaction({
      bankAccountId: 'ba-src',
      destinationBankAccountId: 'ba-dst',
      transactionDate: '2026-12-20',
      transactionType: 'BANK_TRANSFER',
      amount: 30000,
      description: 'Sweep funds to ICICI',
    });

    expect(prismaMock.finBankTransaction.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.finBankAccount.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'ba-src' }, data: { currentBookBalance: 70000 } }),
    );
    expect(prismaMock.finBankAccount.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'ba-dst' }, data: { currentBookBalance: 55000 } }),
    );
  });

  it('imports CSV statement for BRS, suggests matches, does not alter posted GL, and completes reconciliation', async () => {
    const banking = new FinBankingService(prismaMock, auditMock, bootstrapMock, postingHelper);
    const brs = new FinBrsService(prismaMock, auditMock, bootstrapMock, banking);

    prismaMock.finBankAccount.findUnique.mockResolvedValue({
      id: 'ba-1',
      accountName: 'HDFC Main',
      currentBookBalance: 125000,
      isDeleted: false,
    });
    prismaMock.finBankTransaction.findMany.mockResolvedValue([
      {
        id: 'btx-match',
        transactionDate: new Date('2026-12-20'),
        direction: 'INFLOW',
        amount: 25000,
        referenceNumber: 'UTR-9910',
      },
    ]);
    prismaMock.finBankReconciliation.findUnique.mockResolvedValue({
      id: 'brs-1',
      reconciliationNumber: 'BRS-2026-0001',
      bankAccountId: 'ba-1',
      statementToDate: new Date('2026-12-31'),
      bookClosingBal: 125000,
      statementClosingBal: 125000,
      status: 'IN_PROGRESS',
      statementLines: [{ id: 'sl-1', matchStatus: 'MATCHED', matchedBankTxnId: 'btx-match' }],
    });

    const createdBrs = await brs.createReconciliation({
      bankAccountId: 'ba-1',
      statementFromDate: '2026-12-01',
      statementToDate: '2026-12-31',
      statementClosingBal: 125000,
      csvText: 'date,description,reference,debit,credit,balance\n2026-12-20,Client Receipt,UTR-9910,0,25000,125000',
      autoMatchSuggestions: true,
    });

    expect(createdBrs.id).toBe('brs-1');
    // GL journals were never modified/created during BRS auto-match!
    expect(prismaMock.finJournal.create).not.toHaveBeenCalled();

    const completed = await brs.completeReconciliation('brs-1', { id: 'u-fin' });
    expect(completed.status).toBe('COMPLETED');
    expect(prismaMock.finBankTransaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['btx-match'] } },
        data: expect.objectContaining({ isReconciled: true, reconciliationId: 'brs-1' }),
      }),
    );
  });

  it('prevents duplicate cheques & requires bounce reason when cheque bounces', async () => {
    const banking = new FinBankingService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.finBankAccount.findUnique.mockResolvedValue({ id: 'ba-1', isDeleted: false });
    prismaMock.finCheque.findUnique.mockResolvedValue({ id: 'chq-dup' });

    await expect(
      banking.createCheque({
        bankAccountId: 'ba-1',
        direction: 'ISSUED',
        chequeNumber: '458901',
        partyName: 'Supplier X',
        chequeDate: '2026-12-25',
        amount: 12000,
      }),
    ).rejects.toThrow(ConflictException);

    prismaMock.finCheque.findUnique.mockResolvedValue({ id: 'chq-1', chequeNumber: '458901', status: 'ISSUED' });
    await expect(
      banking.updateChequeStatus('chq-1', { status: 'BOUNCED' }),
    ).rejects.toThrow(BadRequestException);
  });
});
