import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { FinPostingHelper } from './common/fin-posting.helper';
import { FinIntegrationsService } from './integrations/integrations.service';

describe('Finance Phase 6 - HRM Payroll, Inventory & CRM Cross-Module Integrations', () => {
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
          defaultSalaryExpenseAccountId: 'coa-sal-exp',
          defaultEmployerStatAccountId: 'coa-er-stat',
          defaultSalaryPayableAccountId: 'coa-sal-pay',
          defaultStatPayableAccountId: 'coa-stat-pay',
          defaultTdsPayableAccountId: 'coa-tds-pay',
          defaultArAccountId: 'coa-ar',
          defaultApAccountId: 'coa-ap',
          defaultInventoryAccountId: 'coa-inv',
          defaultPurchaseAccountId: 'coa-pur',
          defaultCogsAccountId: 'coa-cogs',
          defaultSalesAccountId: 'coa-sales',
          defaultInputCgstAccountId: 'coa-in-cgst',
          defaultOutputCgstAccountId: 'coa-out-cgst',
          defaultBankAccountId: 'coa-bank',
          defaultRoundOffAccountId: 'coa-round',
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
          { id: 'coa-sal-exp', isActive: true, isPostable: true },
          { id: 'coa-er-stat', isActive: true, isPostable: true },
          { id: 'coa-sal-pay', isActive: true, isPostable: true },
          { id: 'coa-stat-pay', isActive: true, isPostable: true },
          { id: 'coa-tds-pay', isActive: true, isPostable: true },
          { id: 'coa-ar', isActive: true, isPostable: true },
          { id: 'coa-ap', isActive: true, isPostable: true },
          { id: 'coa-inv', isActive: true, isPostable: true },
          { id: 'coa-pur', isActive: true, isPostable: true },
          { id: 'coa-cogs', isActive: true, isPostable: true },
          { id: 'coa-sales', isActive: true, isPostable: true },
          { id: 'coa-in-cgst', isActive: true, isPostable: true },
          { id: 'coa-out-cgst', isActive: true, isPostable: true },
          { id: 'coa-bank', isActive: true, isPostable: true },
          { id: 'coa-round', isActive: true, isPostable: true },
        ]),
      },
      finJournal: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: `j-${Math.random().toString().slice(2, 6)}`,
          journalNumber: data.journalNumber,
          ...data,
        })),
        count: vi.fn().mockResolvedValue(0),
      },
      finJournalEntry: { findMany: vi.fn().mockResolvedValue([]) },
      hrmPayrollRun: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({}),
      },
      hrmPayslip: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
      finBankAccount: { findUnique: vi.fn(), update: vi.fn().mockResolvedValue({}) },
      finBankTransaction: { create: vi.fn().mockResolvedValue({}) },
      invPurchaseReturn: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      invSalesReturn: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      invStockAdjustment: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      invSettings: { findFirst: vi.fn().mockResolvedValue({ valuationMethod: 'FIFO' }) },
      invStockBalance: { findMany: vi.fn().mockResolvedValue([]) },
      invValuationLayer: { findMany: vi.fn().mockResolvedValue([]) },
      invStockLedger: { findMany: vi.fn().mockResolvedValue([]) },
      hrmBranch: { findMany: vi.fn().mockResolvedValue([]) },
      hrmDepartment: { findMany: vi.fn().mockResolvedValue([]) },
      hrmEmployee: { findMany: vi.fn().mockResolvedValue([]) },
      invWarehouse: { findMany: vi.fn().mockResolvedValue([]) },
      invCustomerProfile: { findMany: vi.fn().mockResolvedValue([]) },
    };
  });

  it('posts approved HRM Payroll Run into balanced GL journal with advance/loan recoveries, then records salary payment disbursement', async () => {
    const svc = new FinIntegrationsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    // DRAFT run must be rejected
    prismaMock.hrmPayrollRun.findUnique.mockResolvedValueOnce({
      id: 'run-draft',
      month: 'December 2026',
      status: 'DRAFT',
      isDeleted: false,
    });
    await expect(svc.postPayrollRunToFinance('run-draft', {})).rejects.toThrow(BadRequestException);

    // APPROVED run posts cleanly
    const run = {
      id: 'run-dec',
      month: 'December 2026',
      periodCode: '2026-12',
      branchId: 'br-1',
      payPeriodEnd: new Date('2026-12-31T00:00:00Z'),
      totalGross: 200000,
      totalEmployerContributions: 25000,
      totalNet: 162000,
      totalEmployeePf: 14000,
      totalEmployeeEsi: 1000,
      totalPt: 2000,
      totalLwf: 500,
      totalTds: 12000,
      employeeCount: 4,
      status: 'APPROVED',
      isDeleted: false,
      payslips: [
        { vpfAmount: 0, advanceRecovery: 5000, loanRecovery: 3500 },
      ],
    };
    // Debits: 200,000 + 25,000 = 225,000
    // Credits: 162,000 net + (17,500 + 25,000) stat + 12,000 tds + 8,500 adv/loan = 225,000
    prismaMock.hrmPayrollRun.findUnique.mockResolvedValue(run);
    const journal = await svc.postPayrollRunToFinance('run-dec', {});
    expect(journal.totalDebit).toBe(225000);
    expect(journal.totalCredit).toBe(225000);

    // Duplicate payroll posting must throw ConflictException
    prismaMock.finJournal.findFirst.mockResolvedValueOnce({ id: 'j-existing', journalNumber: 'JV-2026-0001' });
    await expect(svc.postPayrollRunToFinance('run-dec', {})).rejects.toThrow(ConflictException);

    // Disbursing salary payment clears Salary Payable & updates Bank + HRM payslips
    prismaMock.finJournal.findFirst
      .mockResolvedValueOnce({ id: 'j-liab', status: 'POSTED' }) // liabilityPosted
      .mockResolvedValueOnce(null) // not alreadyPaid
      .mockResolvedValueOnce(null) // createJournal dup check
      ;
    prismaMock.finBankAccount.findUnique.mockResolvedValue({
      id: 'ba-1',
      coaAccountId: 'coa-bank',
      currentBookBalance: 500000,
      isDeleted: false,
    });

    const payJournal = await svc.recordPayrollPayment('run-dec', { bankAccountId: 'ba-1' });
    expect(payJournal.totalDebit).toBe(162000);
    expect(prismaMock.finBankAccount.update).toHaveBeenCalledWith({
      where: { id: 'ba-1' },
      data: { currentBookBalance: 338000 },
    });
    expect(prismaMock.hrmPayrollRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'run-dec' }, data: expect.objectContaining({ status: 'PAID' }) }),
    );
    expect(prismaMock.hrmPayslip.updateMany).toHaveBeenCalled();
  });

  it('posts Inventory Purchase Return, Sales Return & Stock Adjustment variance without altering stock quantities', async () => {
    const svc = new FinIntegrationsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.invPurchaseReturn.findUnique.mockResolvedValue({
      id: 'pr-1',
      returnNumber: 'PRET-001',
      returnDate: new Date('2026-12-18T00:00:00Z'),
      supplierId: 'sup-1',
      supplier: { supplierName: 'Metro Metals' },
      warehouse: { branchId: 'br-1' },
      taxAdjustmentAmt: 1800,
      totalReturnAmount: 11800,
      status: 'APPROVED_POSTED',
    });
    const prJ = await svc.postPurchaseReturn('pr-1');
    expect(prJ.totalDebit).toBe(11800);
    expect(prJ.totalCredit).toBe(11800);

    prismaMock.invSalesReturn.findUnique.mockResolvedValue({
      id: 'sr-1',
      returnNumber: 'SRET-001',
      returnDate: new Date('2026-12-20T00:00:00Z'),
      customerId: 'cust-1',
      customer: { organization: { name: 'Alpha Retail' } },
      warehouse: { branchId: 'br-1' },
      restockDecision: 'RESTOCK',
      taxAdjustmentAmt: 900,
      totalReturnAmount: 5900,
      status: 'ACCEPTED_POSTED',
    });
    const srJ = await svc.postSalesReturn('sr-1');
    expect(srJ.totalDebit).toBe(5900);

    // Shortage adjustment -> Dr COGS / Cr Inventory
    prismaMock.invStockAdjustment.findUnique.mockResolvedValue({
      id: 'adj-1',
      adjustmentNumber: 'ADJ-001',
      adjustmentType: 'DAMAGED',
      adjustmentDate: new Date('2026-12-22T00:00:00Z'),
      warehouse: { branchId: 'br-1' },
      status: 'APPROVED_POSTED',
      items: [{ varianceQty: -5, unitCost: 400 }],
    });
    const adjJ = await svc.postStockAdjustment('adj-1');
    expect(adjJ.totalDebit).toBe(2000);
    expect(adjJ.totalCredit).toBe(2000);
  });

  it('reconciles Inventory FIFO Valuation vs GL Inventory balance and posts duplicate-safe COGS batch', async () => {
    const svc = new FinIntegrationsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { remainingQty: 100, unitCost: 500 }, // ₹50,000 FIFO layers
    ]);
    prismaMock.finJournalEntry.findMany.mockResolvedValue([
      { debitAmount: 48000, creditAmount: 0 }, // ₹48,000 in GL 1140
    ]);
    prismaMock.invStockLedger.findMany.mockResolvedValue([
      { id: 'ldg-1', totalValue: 18500 },
      { id: 'ldg-2', totalValue: 6500 },
    ]);

    const val = await svc.getInventoryValuationReconciliation();
    expect(val.valuationMethod).toBe('FIFO');
    expect(val.subledgerTotalValue).toBe(50000);
    expect(val.glInventoryBalance).toBe(48000);
    expect(val.varianceAmount).toBe(2000);

    const cogsJ = await svc.postInventoryCogsBatch({
      periodCode: '2026-12',
      postingDate: '2026-12-31',
    });
    expect(cogsJ.totalDebit).toBe(25000);
    expect(cogsJ.totalCredit).toBe(25000);

    prismaMock.finJournal.findFirst.mockResolvedValueOnce({ id: 'j-cogs', journalNumber: 'JV-COGS' });
    await expect(
      svc.postInventoryCogsBatch({ periodCode: '2026-12', postingDate: '2026-12-31' }),
    ).rejects.toThrow(ConflictException);
  });

  it('computes unified CRM Customer, Branch & Department reconciliation without duplicate tables', async () => {
    const svc = new FinIntegrationsService(prismaMock, auditMock, bootstrapMock, postingHelper);

    prismaMock.hrmBranch.findMany.mockResolvedValue([{ id: 'br-1', code: 'HQ', name: 'Chennai HQ', state: 'Tamil Nadu' }]);
    prismaMock.hrmDepartment.findMany.mockResolvedValue([{ id: 'dep-1', name: 'Engineering', annualBudget: 1200000 }]);
    prismaMock.hrmEmployee.findMany.mockResolvedValue([{ id: 'e1', branchId: 'br-1', departmentId: 'dep-1' }]);
    prismaMock.invWarehouse.findMany.mockResolvedValue([{ id: 'w1', branchId: 'br-1', name: 'Main WH' }]);
    prismaMock.finJournalEntry.findMany.mockResolvedValue([
      { branchId: 'br-1', debitAmount: 0, creditAmount: 500000, account: { classification: 'INCOME' } },
      { branchId: 'br-1', debitAmount: 200000, creditAmount: 0, account: { classification: 'EXPENSE' } },
    ]);
    prismaMock.invCustomerProfile.findMany.mockResolvedValue([
      {
        id: 'cust-1',
        customerCode: 'CUST-01',
        gstin: '33AAACA1234A1Z5',
        organization: { name: 'Omega Motors' },
        salesInvoices: [{ totalAmount: 100000 }],
        finReceivables: [{ netReceivableAmount: 100000, balanceAmount: 40000 }],
      },
    ]);

    const recon = await svc.getCrmBranchDepartmentReconciliation();
    expect(recon.branches[0].netContribution).toBe(300000);
    expect(recon.branches[0].employeeCount).toBe(1);
    expect(recon.branches[0].warehouseCount).toBe(1);
    expect(recon.crmCustomers[0].financeOutstanding).toBe(40000);
    expect(recon.crmCustomers[0].unpostedDelta).toBe(0);
  });
});
