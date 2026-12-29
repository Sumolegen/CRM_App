import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinGstService } from './gst/gst.service';
import { FinTdsService } from './tds/tds.service';

describe('Finance Phase 4 - Indian GST, TDS & TCS Management', () => {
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
          stateCode: '33',
          defaultBankAccountId: 'coa-bank-1',
          defaultArAccountId: 'coa-ar',
          defaultApAccountId: 'coa-ap',
          defaultPurchaseAccountId: 'coa-pur',
          defaultInputCgstAccountId: 'coa-in-cgst',
          defaultInputIgstAccountId: 'coa-in-igst',
          defaultTdsPayableAccountId: 'coa-tds-pay',
          defaultTdsReceivableAccountId: 'coa-tds-rec',
          defaultTcsPayableAccountId: 'coa-tcs-pay',
          defaultBankChargesAccountId: 'coa-chg',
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
          { id: 'coa-ar', code: '1130', isActive: true, isPostable: true },
          { id: 'coa-ap', code: '2110', isActive: true, isPostable: true },
          { id: 'coa-pur', code: '5100', isActive: true, isPostable: true },
          { id: 'coa-in-cgst', code: '1151', isActive: true, isPostable: true },
          { id: 'coa-in-igst', code: '1153', isActive: true, isPostable: true },
          { id: 'coa-tds-pay', code: '2140', isActive: true, isPostable: true },
          { id: 'coa-tds-rec', code: '1160', isActive: true, isPostable: true },
          { id: 'coa-tcs-pay', code: '2145', isActive: true, isPostable: true },
          { id: 'coa-chg', code: '5350', isActive: true, isPostable: true },
        ]),
      },
      finJournal: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: 'j-tax-1',
          journalNumber: data.journalNumber,
          ...data,
        })),
        count: vi.fn().mockResolvedValue(0),
      },
      invPurchaseInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      invSalesInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      finGstTransaction: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'gst-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finGstReconciliation: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'gst-rec-1', ...data })),
      },
      finTdsRule: {
        count: vi.fn().mockResolvedValue(2),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        upsert: vi.fn().mockImplementation(async ({ create }: any) => ({ id: 'rule-1', ...create })),
      },
      finTdsTransaction: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'tdst-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      finTdsChallan: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ch-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finTdsReturn: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'ret-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finTcsTransaction: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'tcs-1', ...data })),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data })),
      },
      finBankAccount: {
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
      finBankTransaction: {
        create: vi.fn().mockResolvedValue({}),
      },
    };
  });

  it('syncs GST Input/Output from Inventory invoices while deduplicating already-synced records', async () => {
    const gst = new FinGstService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.invPurchaseInvoice.findMany.mockResolvedValue([
      {
        id: 'pinv-1',
        invoiceNumber: 'PI-001',
        supplierInvoiceNumber: 'SUP-101',
        invoiceDate: new Date('2026-12-10T00:00:00Z'),
        taxableAmount: 10000,
        cgstAmount: 900,
        sgstAmount: 900,
        igstAmount: 0,
        supplier: { supplierName: 'ABC Steel', gstin: '33AAACA1234A1Z5' },
      },
      {
        id: 'pinv-already',
        invoiceNumber: 'PI-000',
        invoiceDate: new Date('2026-12-01T00:00:00Z'),
        taxableAmount: 5000,
        cgstAmount: 450,
        sgstAmount: 450,
        igstAmount: 0,
        supplier: { supplierName: 'Old Supplier', gstin: '33AAACA1234A1Z5' },
      },
    ]);
    prismaMock.invSalesInvoice.findMany.mockResolvedValue([
      {
        id: 'sinv-1',
        invoiceNumber: 'SI-2026-01',
        invoiceDate: new Date('2026-12-15T00:00:00Z'),
        taxableAmount: 25000,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 4500,
        customer: { gstin: '27AAACB2222B1Z1', organization: { name: 'Mumbai Buyers Pvt Ltd' } },
      },
    ]);
    prismaMock.finGstTransaction.findMany.mockResolvedValue([
      { sourceModule: 'INV_PURCHASE', sourceDocumentId: 'pinv-already' },
    ]);

    const res = await gst.syncFromInventoryInvoices();
    expect(res.syncedInput).toBe(1);
    expect(res.syncedOutput).toBe(1);
    expect(res.totalSynced).toBe(2);
    expect(prismaMock.finGstTransaction.create).toHaveBeenCalledTimes(2);
  });

  it('prepares GSTR-1 & GSTR-3B summaries accurately including RCM and Credit Notes', async () => {
    const gst = new FinGstService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.finGstTransaction.findMany
      .mockResolvedValueOnce([
        // INPUT regular eligible B2B
        {
          direction: 'INPUT',
          supplyType: 'B2B',
          documentNumber: 'SUP-1',
          taxableValue: 10000,
          cgstAmount: 900,
          sgstAmount: 900,
          igstAmount: 0,
          totalTaxAmount: 1800,
          itcReversedAmount: 0,
          isReverseCharge: false,
          itcEligibility: 'ELIGIBLE',
        },
        // INPUT RCM
        {
          direction: 'INPUT',
          supplyType: 'RCM',
          documentNumber: 'GTA-1',
          taxableValue: 10000,
          cgstAmount: 250,
          sgstAmount: 250,
          igstAmount: 0,
          totalTaxAmount: 500,
          itcReversedAmount: 0,
          isReverseCharge: true,
          itcEligibility: 'ELIGIBLE',
        },
        // OUTPUT B2B
        {
          direction: 'OUTPUT',
          supplyType: 'B2B',
          partyGstin: '33AAACA1234A1Z5',
          documentNumber: 'SI-1',
          taxableValue: 50000,
          cgstAmount: 4500,
          sgstAmount: 4500,
          igstAmount: 0,
          totalTaxAmount: 9000,
          itcReversedAmount: 0,
          isReverseCharge: false,
          itcEligibility: 'NOT_APPLICABLE',
        },
      ]);

    const g3b = await gst.prepareGstr3b('122026');
    expect(g3b.table3_1_outwardAndRcm.outwardTaxableTax).toBe(9000);
    expect(g3b.table3_1_outwardAndRcm.inwardRcmLiability).toBe(500);
    expect(g3b.table4_eligibleItc.netItcAvailable).toBe(2300);
    // Outward 9000 + RCM 500 - Eligible ITC 2300 = 7200
    expect(g3b.table6_taxPayable.netCashGstPayable).toBe(7200);
    expect(g3b.notice).toContain('Does not represent completed government filing');
  });

  it('reconciles GSTR-2B rows into MATCHED, MISMATCH, MISSING_IN_BOOKS & PENDING_PORTAL and posts ITC reversal GL journal', async () => {
    const gst = new FinGstService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.finGstTransaction.findMany.mockResolvedValue([
      {
        id: 'in-1',
        direction: 'INPUT',
        partyGstin: '33AAACA1234A1Z5',
        documentNumber: 'INV-A',
        taxableValue: 10000,
        totalTaxAmount: 1800,
      },
      {
        id: 'in-2',
        direction: 'INPUT',
        partyGstin: '29AAACB9999B1Z2',
        documentNumber: 'INV-B',
        taxableValue: 10000,
        totalTaxAmount: 1800,
      },
      {
        id: 'in-3',
        direction: 'INPUT',
        partyGstin: '27AAACC1111C1Z3',
        documentNumber: 'INV-LOCAL-ONLY',
        taxableValue: 5000,
        totalTaxAmount: 900,
      },
    ]);

    const recon = await gst.reconcileGstr2b({
      returnPeriod: '122026',
      portalRows: [
        { partyGstin: '33AAACA1234A1Z5', documentNumber: 'INV-A', taxableValue: 10000, totalTaxAmount: 1800.5 }, // within ₹1 tolerance
        { partyGstin: '29AAACB9999B1Z2', documentNumber: 'INV-B', taxableValue: 10000, totalTaxAmount: 1200 }, // ₹600 mismatch
        { partyGstin: '07AAACD5555D1Z9', documentNumber: 'PORTAL-ONLY', taxableValue: 4000, totalTaxAmount: 720 },
      ],
    });

    expect(recon.reconciliation.matchedCount).toBe(1);
    expect(recon.reconciliation.mismatchCount).toBe(1);
    expect(recon.reconciliation.missingInBooksCnt).toBe(1);
    expect(recon.reconciliation.missingInPortalCnt).toBe(1);
    expect(recon.reconciliation.preparationStatus).toBe('RECONCILED'); // No ARN passed

    prismaMock.finGstTransaction.findUnique.mockResolvedValue({
      id: 'in-2',
      direction: 'INPUT',
      documentNumber: 'INV-B',
      partyName: 'Supplier B',
      igstAmount: 0,
      totalTaxAmount: 1800,
      itcEligibility: 'ELIGIBLE',
      workspaceId: null,
    });
    const revUpdated = await gst.updateItcStatus('in-2', {
      itcEligibility: 'REVERSED',
      itcReversedAmount: 600,
      postReversalJournal: true,
    });
    expect(revUpdated.itcEligibility).toBe('REVERSED');
    expect(prismaMock.finJournal.create).toHaveBeenCalledTimes(1);
  });

  it('resolves effective-dated TDS rules (Income-tax Act 2025 vs historical), applies thresholds, no-PAN higher rate & lower deduction certs', async () => {
    const tds = new FinTdsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    const rule2025 = {
      id: 'rule-2025',
      ruleCode: 'TDS-CONT-2025ACT',
      actReference: 'Income-tax Act, 2025',
      provisionRef: 'ITA 2025 Contractor',
      paymentCategory: 'CONTRACTOR',
      deducteeType: 'COMPANY_FIRM',
      ratePercent: 2,
      higherRateNoPan: 20,
      singleTxnThreshold: 30000,
      annualThreshold: 100000,
      taxType: 'TDS',
      effectiveFrom: new Date('2026-04-01T00:00:00Z'),
      effectiveTo: null,
      lowerCertAllowed: true,
      isActive: true,
    };
    prismaMock.finTdsRule.findMany.mockResolvedValue([rule2025]);

    // 1. Standard PAN above single threshold
    const std = await tds.calculateTax({
      taxType: 'TDS',
      paymentCategory: 'CONTRACTOR',
      deducteeType: 'COMPANY_FIRM',
      transactionDate: '2026-12-29',
      amount: 50000,
      deducteePan: 'AABCT1234D',
    });
    expect(std.actReference).toBe('Income-tax Act, 2025');
    expect(std.appliedRate).toBe(2);
    expect(std.taxAmount).toBe(1000);
    expect(std.netAmount).toBe(49000);

    // 2. Below threshold -> ₹0 TDS
    const below = await tds.calculateTax({
      taxType: 'TDS',
      paymentCategory: 'CONTRACTOR',
      deducteeType: 'COMPANY_FIRM',
      transactionDate: '2026-12-29',
      amount: 20000,
      deducteePan: 'AABCT1234D',
    });
    expect(below.thresholdCrossed).toBe(false);
    expect(below.taxAmount).toBe(0);

    // 3. Missing PAN -> Higher rate (20%)
    const noPan = await tds.calculateTax({
      taxType: 'TDS',
      paymentCategory: 'CONTRACTOR',
      deducteeType: 'COMPANY_FIRM',
      transactionDate: '2026-12-29',
      amount: 50000,
    });
    expect(noPan.noPanHigherRateApplied).toBe(true);
    expect(noPan.appliedRate).toBe(20);
    expect(noPan.taxAmount).toBe(10000);

    // 4. Lower deduction certificate (0.5%)
    const lowerCert = await tds.calculateTax({
      taxType: 'TDS',
      paymentCategory: 'CONTRACTOR',
      deducteeType: 'COMPANY_FIRM',
      transactionDate: '2026-12-29',
      amount: 50000,
      deducteePan: 'AABCT1234D',
      lowerCertNumber: 'LDC-2026-991',
      lowerCertRate: 0.5,
    });
    expect(lowerCert.lowerCertApplied).toBe(true);
    expect(lowerCert.taxAmount).toBe(250);
  });

  it('deposits ITNS 281 TDS Challan atomically with GL payment journal & Bank withdrawal, and handles TCS + Return verification gate', async () => {
    const tds = new FinTdsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.finTdsTransaction.findMany.mockResolvedValueOnce([
      { id: 't-pay-1', direction: 'PAYABLE', deducteeName: 'Contractor A', challanId: null, tdsAmount: 5000 },
    ]);
    prismaMock.finBankAccount.findUnique.mockResolvedValue({
      id: 'ba-1',
      coaAccountId: 'coa-bank-1',
      currentBookBalance: 100000,
      isDeleted: false,
    });

    const challan = await tds.recordChallan({
      challanNumber: 'ITNS281-2026-099',
      bsrCode: '0291401',
      depositDate: '2026-12-29',
      quarter: 'Q3',
      fiscalYearCode: 'FY-2026-27',
      provisionRef: 'ITA 2025 Contractor',
      tdsAmount: 5000,
      interestAmount: 100,
      lateFeeAmount: 0,
      bankAccountId: 'ba-1',
      transactionIds: ['t-pay-1'],
      postJournal: true,
    });

    expect(challan.totalPaid).toBe(5100);
    expect(prismaMock.finTdsTransaction.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['t-pay-1'] } },
      data: { challanId: 'ch-1', status: 'DEPOSITED' },
    });
    expect(prismaMock.finBankAccount.update).toHaveBeenCalledWith({
      where: { id: 'ba-1' },
      data: { currentBookBalance: 94900 },
    });
    expect(prismaMock.finBankTransaction.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.finJournal.create).toHaveBeenCalledTimes(1);

    // TCS calculation
    prismaMock.finTdsRule.findMany.mockResolvedValue([
      {
        id: 'tcs-r1',
        ruleCode: 'TCS-SALE-2025ACT',
        actReference: 'Income-tax Act, 2025',
        provisionRef: 'ITA 2025 TCS',
        paymentCategory: 'PURCHASE_GOODS',
        deducteeType: 'RESIDENT_ALL',
        ratePercent: 0.1,
        higherRateNoPan: 5,
        singleTxnThreshold: 0,
        annualThreshold: 0,
        taxType: 'TCS',
        effectiveFrom: new Date('2026-04-01T00:00:00Z'),
        effectiveTo: null,
        lowerCertAllowed: false,
        isActive: true,
      },
    ]);
    const tcsCreated = await tds.recordTcsTransaction({
      buyerName: 'Mega Distributor',
      buyerPan: 'AAACB1234F',
      paymentCategory: 'PURCHASE_GOODS',
      taxableValue: 100000,
      collectionDate: '2026-12-29',
      postJournal: true,
    });
    expect(tcsCreated.tcsAmount).toBe(100);
    expect(tcsCreated.quarter).toBe('Q3');

    // Quarterly Return verification gate
    prismaMock.finTdsReturn.findUnique.mockResolvedValue({
      id: 'ret-1',
      formType: '26Q',
      quarter: 'Q3',
      fiscalYearCode: 'FY-2026-27',
    });
    await expect(
      tds.verifyReturnFiling('ret-1', { provisionalToken: '   ' }),
    ).rejects.toThrow(BadRequestException);

    const verifiedRet = await tds.verifyReturnFiling('ret-1', { provisionalToken: 'TRACES-ACK-778899' });
    expect(verifiedRet.preparationStatus).toBe('FILED_VERIFIED');
    expect(verifiedRet.provisionalToken).toBe('TRACES-ACK-778899');
  });
});
