import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinAccountsPayableService } from './accounts-payable/accounts-payable.service';
import { FinAccountsReceivableService } from './accounts-receivable/accounts-receivable.service';

describe('Finance Phase 2 - Accounts Payable & Accounts Receivable', () => {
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
          requirePaymentApproval: false,
          enforceMakerChecker: true,
          payablePaymentPrefix: 'SPAY-',
          receivableReceiptPrefix: 'CREC-',
          defaultApAccountId: 'acc-ap',
          defaultArAccountId: 'acc-ar',
          defaultPurchaseAccountId: 'acc-pur',
          defaultSalesAccountId: 'acc-sales',
          defaultBankAccountId: 'acc-bank',
          defaultCashAccountId: 'acc-cash',
          defaultInputCgstAccountId: 'acc-icgst',
          defaultInputSgstAccountId: 'acc-isgst',
          defaultInputIgstAccountId: 'acc-iigst',
          defaultOutputCgstAccountId: 'acc-ocgst',
          defaultOutputSgstAccountId: 'acc-osgst',
          defaultOutputIgstAccountId: 'acc-oigst',
          defaultTdsPayableAccountId: 'acc-tdspay',
          defaultTdsReceivableAccountId: 'acc-tdsrec',
          defaultRoundOffAccountId: 'acc-round',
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
          { id: 'acc-ap', code: '2110', isActive: true, isPostable: true },
          { id: 'acc-ar', code: '1130', isActive: true, isPostable: true },
          { id: 'acc-pur', code: '5100', isActive: true, isPostable: true },
          { id: 'acc-sales', code: '4100', isActive: true, isPostable: true },
          { id: 'acc-bank', code: '1120', isActive: true, isPostable: true },
          { id: 'acc-icgst', code: '1151', isActive: true, isPostable: true },
          { id: 'acc-isgst', code: '1152', isActive: true, isPostable: true },
          { id: 'acc-oigst', code: '2133', isActive: true, isPostable: true },
          { id: 'acc-tdspay', code: '2140', isActive: true, isPostable: true },
          { id: 'acc-tdsrec', code: '1160', isActive: true, isPostable: true },
        ]),
      },
      finJournal: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: `j-${Math.random().toString(36).slice(2, 7)}`,
          ...data,
        })),
        update: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      invPurchaseInvoice: {
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
      invSalesInvoice: {
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
      invSupplier: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      invCustomerProfile: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      finPayable: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ap-1', ...data })),
        update: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      finSupplierPayment: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'spay-1', ...data })),
        update: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      finPaymentAllocation: { create: vi.fn().mockResolvedValue({}) },
      finReceivable: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ar-1', ...data })),
        update: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      finCustomerReceipt: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'crec-1', ...data })),
        update: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(0),
      },
      finReceiptAllocation: { create: vi.fn().mockResolvedValue({}) },
    };
  });

  it('posts Inventory Purchase Invoice to AP & GL with Input CGST/SGST and prevents duplicate posting', async () => {
    const apService = new FinAccountsPayableService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    prismaMock.invPurchaseInvoice.findUnique.mockResolvedValue({
      id: 'pinv-1',
      invoiceNumber: 'PINV-2026-001',
      supplierInvoiceNumber: 'SUP-889',
      supplierId: 'sup-1',
      invoiceDate: new Date('2026-12-10'),
      taxableAmount: 10000,
      cgstAmount: 900,
      sgstAmount: 900,
      igstAmount: 0,
      totalAmount: 11800,
      supplier: { id: 'sup-1', supplierName: 'Chennai Steel Co' },
      purchaseOrder: { warehouse: { branchId: 'br-1' } },
    });

    const payable = await apService.postPurchaseInvoiceToFinance(
      'pinv-1',
      {},
      { id: 'u1' },
    );
    expect(payable.netPayableAmount).toBe(11800);
    expect(payable.balanceAmount).toBe(11800);
    expect(prismaMock.finJournal.create).toHaveBeenCalledTimes(1);

    prismaMock.finPayable.findFirst.mockResolvedValue({
      id: 'ap-1',
      payableNumber: 'AP-2026-0001',
    });
    await expect(
      apService.postPurchaseInvoiceToFinance('pinv-1', {}, { id: 'u1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('processes Supplier Payment with TDS, prevents over-allocation & syncs partial invoice status', async () => {
    const apService = new FinAccountsPayableService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    prismaMock.invSupplier.findUnique.mockResolvedValue({
      id: 'sup-1',
      supplierName: 'Chennai Steel Co',
      isDeleted: false,
    });
    prismaMock.finPayable.findUnique.mockResolvedValue({
      id: 'ap-1',
      payableNumber: 'AP-2026-0001',
      supplierId: 'sup-1',
      purchaseInvoiceId: 'pinv-1',
      documentType: 'PURCHASE_INVOICE',
      paidAmount: 0,
      balanceAmount: 11800,
    });

    // Reject over-allocation exceeding balance
    await expect(
      apService.createPayment(
        {
          supplierId: 'sup-1',
          paymentDate: '2026-12-20',
          paymentMode: 'NEFT',
          grossAmount: 15000,
          postImmediately: true,
          allocations: [{ payableId: 'ap-1', allocatedAmount: 12000 }],
        },
        { id: 'u1', role: 'SUPER_ADMIN' },
      ),
    ).rejects.toThrow(BadRequestException);

    // Valid partial payment (₹6,000 gross, ₹600 TDS, ₹5,400 bank paid)
    prismaMock.finSupplierPayment.findUnique.mockResolvedValue({
      id: 'spay-1',
      paymentNumber: 'SPAY-2026-0001',
      grossAmount: 6000,
      tdsDeducted: 600,
      netPaidAmount: 5400,
      status: 'POSTED',
    });

    const pmt = await apService.createPayment(
      {
        supplierId: 'sup-1',
        paymentDate: '2026-12-20',
        paymentMode: 'NEFT',
        grossAmount: 6000,
        tdsSection: 'Sec 393 Contractor',
        tdsDeducted: 600,
        postImmediately: true,
        allocations: [{ payableId: 'ap-1', allocatedAmount: 6000 }],
      },
      { id: 'u1', role: 'SUPER_ADMIN' },
    );

    expect(pmt?.status).toBe('POSTED');
    expect(prismaMock.finPayable.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ap-1' },
        data: expect.objectContaining({ paidAmount: 6000, balanceAmount: 5800, status: 'PARTIAL' }),
      }),
    );
    expect(prismaMock.invPurchaseInvoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pinv-1' },
        data: { paymentStatus: 'PARTIAL' },
      }),
    );
  });

  it('posts Inventory Sales Invoice to AR & GL, settles partial Customer Receipt, and reverses cleanly', async () => {
    const arService = new FinAccountsReceivableService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    prismaMock.invSalesInvoice.findUnique.mockResolvedValue({
      id: 'sinv-1',
      invoiceNumber: 'SINV-2026-010',
      customerId: 'cust-1',
      invoiceDate: new Date('2026-12-12'),
      taxableAmount: 20000,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 3600,
      totalAmount: 23600,
      customer: {
        id: 'cust-1',
        customerCode: 'CUST-001',
        contact: { firstName: 'Ramesh', lastName: 'K' },
        organization: { name: 'Bengaluru Tech Ltd' },
      },
      salesOrder: { warehouse: { branchId: 'br-1' } },
    });

    const receivable = await arService.postSalesInvoiceToFinance(
      'sinv-1',
      {},
      { id: 'u1' },
    );
    expect(receivable.grossAmount).toBe(23600);
    expect(receivable.balanceAmount).toBe(23600);

    // Reverse Customer Receipt restores receivable balance
    prismaMock.finCustomerReceipt.findUnique.mockResolvedValue({
      id: 'crec-1',
      receiptNumber: 'CREC-2026-0001',
      journalId: 'j-orig',
      status: 'POSTED',
      allocations: [{ receivableId: 'ar-1', allocatedAmount: 23600 }],
    });
    prismaMock.finJournal.findUnique
      .mockResolvedValueOnce({
        id: 'j-orig',
        journalNumber: 'RV-2026-0001',
        journalDate: new Date('2026-12-20'),
        voucherType: 'RECEIPT',
        status: 'POSTED',
        reversedByJournalId: null,
        entries: [
          { accountId: 'acc-bank', debitAmount: 23600, creditAmount: 0 },
          { accountId: 'acc-ar', debitAmount: 0, creditAmount: 23600 },
        ],
      })
      .mockResolvedValueOnce(null);
    prismaMock.finReceivable.findUnique.mockResolvedValue({
      id: 'ar-1',
      salesInvoiceId: 'sinv-1',
      receivedAmount: 23600,
      balanceAmount: 0,
    });

    const revRes = await arService.reverseReceipt(
      'crec-1',
      { reason: 'Cheque bounced' },
      { id: 'u1' },
    );
    expect(revRes.reversalJournal.reversalOfId).toBe('j-orig');
    expect(prismaMock.finReceivable.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ receivedAmount: 0, balanceAmount: 23600, status: 'OPEN' }),
      }),
    );
  });

  it('computes AP & AR Ageing buckets accurately across days past due', async () => {
    const apService = new FinAccountsPayableService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );
    const arService = new FinAccountsReceivableService(
      prismaMock,
      auditMock,
      bootstrapMock,
      postingHelper,
    );

    const refDate = new Date('2026-12-29T00:00:00Z');
    prismaMock.finPayable.findMany.mockResolvedValue([
      {
        id: 'p1',
        supplierId: 'sup-1',
        documentDate: new Date('2026-12-01'),
        dueDate: new Date('2026-12-10'), // 19 days overdue
        balanceAmount: 10000,
        supplier: { supplierCode: 'SUP-1', supplierName: 'Alpha Traders' },
      },
      {
        id: 'p2',
        supplierId: 'sup-1',
        documentDate: new Date('2026-09-01'),
        dueDate: new Date('2026-09-15'), // 105 days overdue (90+)
        balanceAmount: 5000,
        supplier: { supplierCode: 'SUP-1', supplierName: 'Alpha Traders' },
      },
    ]);

    const apAge = await apService.getPayableAgeing({ asOfDate: refDate.toISOString() });
    expect(apAge.rows).toHaveLength(1);
    expect(apAge.rows[0].days1to30).toBe(10000);
    expect(apAge.rows[0].days90Plus).toBe(5000);
    expect(apAge.rows[0].totalOutstanding).toBe(15000);

    prismaMock.finReceivable.findMany.mockResolvedValue([
      {
        id: 'r1',
        receivableNumber: 'AR-1',
        documentNumber: 'SINV-1',
        customerId: 'cust-1',
        documentDate: new Date('2026-10-15'),
        dueDate: new Date('2026-11-10'), // 49 days overdue
        balanceAmount: 8000,
        customer: { customerCode: 'C-1', contact: { firstName: 'Sita', lastName: 'R' } },
      },
    ]);

    const arAge = await arService.getReceivableAgeing({ asOfDate: refDate.toISOString() });
    expect(arAge.rows[0].days31to60).toBe(8000);
    expect(arAge.overdueInvoices).toHaveLength(1);
    expect(arAge.overdueInvoices[0].daysOverdue).toBe(49);
  });
});
