import { api } from './api';
import type {
  FinAccountGroup,
  FinAccountingOverview,
  FinAuditLog,
  FinBankAccount,
  FinBankReconciliation,
  FinBankTransaction,
  FinCashAccount,
  FinChartOfAccount,
  FinCheque,
  FinCustomerReceipt,
  FinEInvoiceRecord,
  FinEWayBillRecord,
  FinFiscalYear,
  FinGeneralLedgerResult,
  FinGstDashboard,
  FinGstReconciliation,
  FinGstTransaction,
  FinJournal,
  FinOpeningBalance,
  FinPayable,
  FinReceivable,
  FinSettings,
  FinSupplierPayment,
  FinTaxRate,
  FinTcsTransaction,
  FinTdsChallan,
  FinTdsReturn,
  FinTdsRule,
  FinTdsTransaction,
  FinApprovalRequest,
  FinApprovalWorkflowRule,
  FinAssetCategory,
  FinAssetDisposal,
  FinBudget,
  FinDepreciationEntry,
  FinExpense,
  FinExpenseCategory,
  FinExpenseClaim,
  FinFixedAsset,
  FinTrialBalanceResult,
  FinVoucher,
  SharedLookups,
} from '../types/finance.types';

const toQuery = (params?: Record<string, any>) => {
  if (!params) return '';
  const clean: Record<string, string> = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') clean[k] = String(v);
  });
  const str = new URLSearchParams(clean).toString();
  return str ? `?${str}` : '';
};

export const financeService = {
  // Settings, RBAC, Shared CRM Lookups & Immutable Audit Logs
  getSettings(): Promise<FinSettings> {
    return api.get('/finance/settings');
  },
  updateSettings(payload: Partial<FinSettings>): Promise<FinSettings> {
    return api.patch('/finance/settings', payload);
  },
  getRbacMatrix(): Promise<{ permissions: any[]; roles: Record<string, string[]> }> {
    return api.get('/finance/settings/rbac');
  },
  getSharedLookups(): Promise<SharedLookups> {
    return api.get('/finance/settings/lookups');
  },
  getAuditLogs(params?: {
    transactionType?: string;
    action?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: FinAuditLog[]; meta: any }> {
    return api.get(`/finance/settings/audit-logs${toQuery(params)}`);
  },

  // Fiscal Years & Accounting Periods (1 April - 31 March)
  getFiscalYears(): Promise<{ data: FinFiscalYear[] }> {
    return api.get('/finance/fiscal-years');
  },
  createFiscalYear(payload: {
    startYear: number;
    code?: string;
    name?: string;
    isCurrent?: boolean;
  }): Promise<FinFiscalYear> {
    return api.post('/finance/fiscal-years', payload);
  },
  setCurrentFiscalYear(id: string): Promise<FinFiscalYear> {
    return api.post(`/finance/fiscal-years/${id}/set-current`, {});
  },
  lockPeriod(periodId: string): Promise<any> {
    return api.post(`/finance/fiscal-years/periods/${periodId}/lock`, {});
  },
  reopenPeriod(periodId: string, reason: string): Promise<any> {
    return api.post(`/finance/fiscal-years/periods/${periodId}/reopen`, { reason });
  },
  closeFiscalYear(
    id: string,
    payload: { retainedEarningsAccountId?: string; carryForwardBalances?: boolean },
  ): Promise<any> {
    return api.post(`/finance/fiscal-years/${id}/close`, payload);
  },

  // Chart of Accounts, Account Groups, Cost Centres & Opening Balances
  getAccountGroups(): Promise<{ data: FinAccountGroup[] }> {
    return api.get('/finance/coa/groups');
  },
  createAccountGroup(payload: {
    code: string;
    name: string;
    classification: string;
    normalBalance: string;
    parentId?: string | null;
    scheduleRef?: string;
  }): Promise<FinAccountGroup> {
    return api.post('/finance/coa/groups', payload);
  },
  getChartOfAccounts(params?: {
    classification?: string;
    branchId?: string;
    costCenterId?: string;
    isActive?: string;
    search?: string;
  }): Promise<{ data: FinChartOfAccount[] }> {
    return api.get(`/finance/coa${toQuery(params)}`);
  },
  createAccount(payload: Partial<FinChartOfAccount>): Promise<FinChartOfAccount> {
    return api.post('/finance/coa', payload);
  },
  updateAccount(id: string, payload: Partial<FinChartOfAccount>): Promise<FinChartOfAccount> {
    return api.patch(`/finance/coa/${id}`, payload);
  },
  deleteAccount(id: string): Promise<any> {
    return api.delete(`/finance/coa/${id}`);
  },
  getCostCenters(): Promise<{ data: SharedLookups['costCenters'] }> {
    return api.get('/finance/coa/cost-centres');
  },
  createCostCenter(payload: {
    code: string;
    name: string;
    branchId?: string | null;
    departmentId?: string | null;
    budgetAmount?: number;
    status?: 'ACTIVE' | 'INACTIVE';
  }): Promise<any> {
    return api.post('/finance/coa/cost-centres', payload);
  },
  updateCostCenter(id: string, payload: any): Promise<any> {
    return api.patch(`/finance/coa/cost-centres/${id}`, payload);
  },
  getOpeningBalances(fiscalYearId?: string): Promise<{
    fiscalYearId: string | null;
    data: FinOpeningBalance[];
    totals: { totalDebit: number; totalCredit: number; difference: number; isBalanced: boolean };
  }> {
    return api.get(`/finance/coa/opening-balances${toQuery({ fiscalYearId })}`);
  },
  saveOpeningBalances(payload: {
    fiscalYearId: string;
    postOpeningJournal?: boolean;
    lines: Array<{
      accountId: string;
      branchId?: string | null;
      costCenterId?: string | null;
      debitAmount: number;
      creditAmount: number;
      notes?: string;
    }>;
  }): Promise<any> {
    return api.post('/finance/coa/opening-balances', payload);
  },

  // Double-Entry Journal Entries
  getJournals(params?: {
    status?: string;
    voucherType?: string;
    sourceModule?: string;
    fiscalYearId?: string;
    periodId?: string;
    branchId?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: FinJournal[]; meta: any }> {
    return api.get(`/finance/journals${toQuery(params)}`);
  },
  getJournal(id: string): Promise<FinJournal> {
    return api.get(`/finance/journals/${id}`);
  },
  createJournal(payload: {
    journalDate: string;
    voucherType?: string;
    narration: string;
    referenceNumber?: string;
    branchId?: string | null;
    submitForApproval?: boolean;
    postImmediately?: boolean;
    lines: Array<{
      accountId: string;
      branchId?: string | null;
      costCenterId?: string | null;
      description?: string;
      debitAmount: number;
      creditAmount: number;
    }>;
  }): Promise<FinJournal> {
    return api.post('/finance/journals', payload);
  },
  updateDraftJournal(id: string, payload: any): Promise<FinJournal> {
    return api.patch(`/finance/journals/${id}`, payload);
  },
  submitJournal(id: string): Promise<FinJournal> {
    return api.post(`/finance/journals/${id}/submit`, {});
  },
  approveJournal(id: string): Promise<FinJournal> {
    return api.post(`/finance/journals/${id}/approve`, {});
  },
  rejectJournal(id: string, reason: string): Promise<FinJournal> {
    return api.post(`/finance/journals/${id}/reject`, { reason });
  },
  postJournal(id: string): Promise<FinJournal> {
    return api.post(`/finance/journals/${id}/post`, {});
  },
  reverseJournal(id: string, reason: string, reversalDate?: string): Promise<any> {
    return api.post(`/finance/journals/${id}/reverse`, { reason, reversalDate });
  },
  deleteDraftJournal(id: string): Promise<any> {
    return api.delete(`/finance/journals/${id}`);
  },

  // General Ledger, Trial Balance & Overview
  getAccountingOverview(params?: {
    fiscalYearId?: string;
    branchId?: string;
  }): Promise<FinAccountingOverview> {
    return api.get(`/finance/general-ledger/overview${toQuery(params)}`);
  },
  getAccountLedger(
    accountId: string,
    params?: {
      fiscalYearId?: string;
      branchId?: string;
      costCenterId?: string;
      fromDate?: string;
      toDate?: string;
    },
  ): Promise<FinGeneralLedgerResult> {
    return api.get(`/finance/general-ledger/account/${accountId}${toQuery(params)}`);
  },
  getTrialBalance(params?: {
    fiscalYearId?: string;
    branchId?: string;
    asOfDate?: string;
    hideZero?: string;
  }): Promise<FinTrialBalanceResult> {
    return api.get(`/finance/general-ledger/trial-balance${toQuery(params)}`);
  },

  // Accounting Vouchers
  getVouchers(params?: {
    voucherType?: string;
    status?: string;
    branchId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: FinVoucher[]; meta: any }> {
    return api.get(`/finance/vouchers${toQuery(params)}`);
  },
  getVoucher(id: string): Promise<FinVoucher> {
    return api.get(`/finance/vouchers/${id}`);
  },
  createVoucher(payload: {
    voucherType: string;
    voucherDate: string;
    primaryAccountId?: string | null;
    partyType?: string;
    partyName?: string;
    paymentMode?: string;
    referenceNumber?: string;
    chequeNumber?: string;
    chequeDate?: string;
    narration: string;
    tdsAmount?: number;
    branchId?: string | null;
    postImmediately?: boolean;
    entries: Array<{
      accountId: string;
      costCenterId?: string | null;
      description?: string;
      amount: number;
      side?: 'DEBIT' | 'CREDIT';
    }>;
  }): Promise<FinVoucher> {
    return api.post('/finance/vouchers', payload);
  },
  approveAndPostVoucher(id: string): Promise<FinVoucher> {
    return api.post(`/finance/vouchers/${id}/approve-post`, {});
  },
  reverseVoucher(id: string, reason: string): Promise<any> {
    return api.post(`/finance/vouchers/${id}/reverse`, { reason });
  },

  // Phase 2: Accounts Payable (AP)
  getApInventoryInvoices(params?: { supplierId?: string; search?: string }): Promise<{ data: any[] }> {
    return api.get(`/finance/ap/inventory-invoices${toQuery(params)}`);
  },
  postPurchaseInvoiceToFinance(invoiceId: string, payload?: any): Promise<FinPayable> {
    return api.post(`/finance/ap/post-purchase-invoice/${invoiceId}`, payload || {});
  },
  getApOutstanding(): Promise<{ data: any[]; summary: any }> {
    return api.get('/finance/ap/outstanding');
  },
  getPayables(params?: {
    supplierId?: string;
    documentType?: string;
    status?: string;
    search?: string;
  }): Promise<{ data: FinPayable[] }> {
    return api.get(`/finance/ap/payables${toQuery(params)}`);
  },
  createSupplierCreditNote(payload: any): Promise<FinPayable> {
    return api.post('/finance/ap/credit-notes', payload);
  },
  getSupplierPayments(params?: {
    supplierId?: string;
    status?: string;
    isAdvance?: string;
  }): Promise<{ data: FinSupplierPayment[] }> {
    return api.get(`/finance/ap/payments${toQuery(params)}`);
  },
  createSupplierPayment(payload: any): Promise<FinSupplierPayment> {
    return api.post('/finance/ap/payments', payload);
  },
  approveAndPostSupplierPayment(id: string): Promise<FinSupplierPayment> {
    return api.post(`/finance/ap/payments/${id}/approve-post`, {});
  },
  allocateSupplierAdvance(
    id: string,
    allocations: Array<{ payableId: string; allocatedAmount: number }>,
  ): Promise<FinSupplierPayment> {
    return api.post(`/finance/ap/payments/${id}/allocate`, { allocations });
  },
  reverseSupplierPayment(id: string, reason: string): Promise<any> {
    return api.post(`/finance/ap/payments/${id}/reverse`, { reason });
  },
  getPayableAgeing(params?: { supplierId?: string; asOfDate?: string }): Promise<{ asOfDate: string; rows: any[] }> {
    return api.get(`/finance/ap/ageing${toQuery(params)}`);
  },

  // Phase 2: Accounts Receivable (AR)
  getArInventoryInvoices(params?: { customerId?: string; search?: string }): Promise<{ data: any[] }> {
    return api.get(`/finance/ar/inventory-invoices${toQuery(params)}`);
  },
  postSalesInvoiceToFinance(invoiceId: string, payload?: any): Promise<FinReceivable> {
    return api.post(`/finance/ar/post-sales-invoice/${invoiceId}`, payload || {});
  },
  getArOutstanding(): Promise<{ data: any[]; summary: any }> {
    return api.get('/finance/ar/outstanding');
  },
  getCustomerHistory(customerId: string): Promise<{ customer: any; receivables: any[]; receipts: any[] }> {
    return api.get(`/finance/ar/customer/${customerId}/history`);
  },
  getReceivables(params?: {
    customerId?: string;
    documentType?: string;
    status?: string;
    search?: string;
  }): Promise<{ data: FinReceivable[] }> {
    return api.get(`/finance/ar/receivables${toQuery(params)}`);
  },
  createCustomerCreditNote(payload: any): Promise<FinReceivable> {
    return api.post('/finance/ar/credit-notes', payload);
  },
  getCustomerReceipts(params?: {
    customerId?: string;
    status?: string;
    isAdvance?: string;
  }): Promise<{ data: FinCustomerReceipt[] }> {
    return api.get(`/finance/ar/receipts${toQuery(params)}`);
  },
  createCustomerReceipt(payload: any): Promise<FinCustomerReceipt> {
    return api.post('/finance/ar/receipts', payload);
  },
  approveAndPostCustomerReceipt(id: string): Promise<FinCustomerReceipt> {
    return api.post(`/finance/ar/receipts/${id}/approve-post`, {});
  },
  allocateCustomerAdvance(
    id: string,
    allocations: Array<{ receivableId: string; allocatedAmount: number }>,
  ): Promise<FinCustomerReceipt> {
    return api.post(`/finance/ar/receipts/${id}/allocate`, { allocations });
  },
  reverseCustomerReceipt(id: string, reason: string): Promise<any> {
    return api.post(`/finance/ar/receipts/${id}/reverse`, { reason });
  },
  getReceivableAgeing(params?: { customerId?: string; asOfDate?: string }): Promise<{
    asOfDate: string;
    rows: any[];
    overdueInvoices: any[];
  }> {
    return api.get(`/finance/ar/ageing${toQuery(params)}`);
  },

  // Phase 3: Banking, Cash, Cheques & Bank Reconciliation (BRS)
  getBankAccounts(): Promise<{ data: FinBankAccount[] }> {
    return api.get('/finance/banking/accounts');
  },
  revealBankAccountNumber(id: string): Promise<{ id: string; accountNumber: string; accountNumberMasked: string }> {
    return api.get(`/finance/banking/accounts/${id}/reveal`);
  },
  createBankAccount(payload: any): Promise<FinBankAccount> {
    return api.post('/finance/banking/accounts', payload);
  },
  getCashAccounts(): Promise<{ data: FinCashAccount[] }> {
    return api.get('/finance/banking/cash-accounts');
  },
  createCashAccount(payload: any): Promise<FinCashAccount> {
    return api.post('/finance/banking/cash-accounts', payload);
  },
  getBankTransactions(params?: {
    bankAccountId?: string;
    transactionType?: string;
    isReconciled?: string;
  }): Promise<{ data: FinBankTransaction[] }> {
    return api.get(`/finance/banking/transactions${toQuery(params)}`);
  },
  recordBankTransaction(payload: any): Promise<FinBankTransaction> {
    return api.post('/finance/banking/transactions', payload);
  },
  getCheques(params?: { bankAccountId?: string; direction?: string; status?: string }): Promise<{ data: FinCheque[] }> {
    return api.get(`/finance/banking/cheques${toQuery(params)}`);
  },
  createCheque(payload: any): Promise<FinCheque> {
    return api.post('/finance/banking/cheques', payload);
  },
  updateChequeStatus(id: string, payload: { status: string; clearedDate?: string; bounceReason?: string }): Promise<FinCheque> {
    return api.patch(`/finance/banking/cheques/${id}/status`, payload);
  },
  getCashFlow(params?: { fromDate?: string; toDate?: string }): Promise<any> {
    return api.get(`/finance/banking/cash-flow${toQuery(params)}`);
  },
  getReconciliations(bankAccountId?: string): Promise<{ data: FinBankReconciliation[] }> {
    return api.get(`/finance/reconciliation${toQuery({ bankAccountId })}`);
  },
  getReconciliationDetail(id: string): Promise<FinBankReconciliation> {
    return api.get(`/finance/reconciliation/${id}`);
  },
  createReconciliation(payload: any): Promise<FinBankReconciliation> {
    return api.post('/finance/reconciliation', payload);
  },
  matchBrsLine(reconciliationId: string, payload: { statementLineId: string; bankTransactionId: string }): Promise<FinBankReconciliation> {
    return api.post(`/finance/reconciliation/${reconciliationId}/match`, payload);
  },
  unmatchBrsLine(reconciliationId: string, statementLineId: string): Promise<FinBankReconciliation> {
    return api.post(`/finance/reconciliation/${reconciliationId}/unmatch`, { statementLineId });
  },
  logBrsAdjustment(reconciliationId: string, payload: { statementLineId: string; transactionType: string; counterAccountId?: string }): Promise<FinBankReconciliation> {
    return api.post(`/finance/reconciliation/${reconciliationId}/log-adjustment`, payload);
  },
  completeBrs(reconciliationId: string): Promise<any> {
    return api.post(`/finance/reconciliation/${reconciliationId}/complete`, {});
  },

  // Phase 4: Indian GST Management
  getGstDashboard(returnPeriod?: string): Promise<FinGstDashboard> {
    return api.get(`/finance/gst/dashboard${toQuery({ returnPeriod })}`);
  },
  getGstRates(): Promise<{ data: FinTaxRate[] }> {
    return api.get('/finance/gst/rates');
  },
  upsertGstRate(payload: any): Promise<FinTaxRate> {
    return api.post('/finance/gst/rates', payload);
  },
  syncGstFromInventory(): Promise<{ syncedInput: number; syncedOutput: number; totalSynced: number }> {
    return api.post('/finance/gst/sync-from-invoices', {});
  },
  getGstTransactions(params?: {
    direction?: string;
    supplyType?: string;
    returnPeriod?: string;
    gstr2bStatus?: string;
    itcEligibility?: string;
  }): Promise<{ data: FinGstTransaction[] }> {
    return api.get(`/finance/gst/transactions${toQuery(params)}`);
  },
  createGstTransaction(payload: any): Promise<FinGstTransaction> {
    return api.post('/finance/gst/transactions', payload);
  },
  updateItcStatus(
    id: string,
    payload: { itcEligibility: string; itcReversedAmount?: number; postReversalJournal?: boolean },
  ): Promise<FinGstTransaction> {
    return api.patch(`/finance/gst/transactions/${id}/itc`, payload);
  },
  prepareGstr1(returnPeriod?: string): Promise<any> {
    return api.get(`/finance/gst/gstr1${toQuery({ returnPeriod })}`);
  },
  prepareGstr3b(returnPeriod?: string): Promise<any> {
    return api.get(`/finance/gst/gstr3b${toQuery({ returnPeriod })}`);
  },
  getGstReconciliations(): Promise<{ data: FinGstReconciliation[] }> {
    return api.get('/finance/gst/reconciliations');
  },
  reconcileGstr2b(payload: {
    returnPeriod: string;
    portalRows: Array<{ partyGstin: string; documentNumber: string; taxableValue: number; totalTaxAmount: number }>;
    portalAckNumber?: string;
  }): Promise<{ reconciliation: FinGstReconciliation; lineComparison: any[] }> {
    return api.post('/finance/gst/gstr2b/reconcile', payload);
  },
  getEInvoices(): Promise<{ data: FinEInvoiceRecord[] }> {
    return api.get('/finance/gst/e-invoices');
  },
  upsertEInvoice(payload: any): Promise<FinEInvoiceRecord> {
    return api.post('/finance/gst/e-invoices', payload);
  },
  cancelEInvoice(id: string, reason: string): Promise<FinEInvoiceRecord> {
    return api.patch(`/finance/gst/e-invoices/${id}/cancel`, { reason });
  },
  getEWayBills(): Promise<{ data: FinEWayBillRecord[]; inventoryChallanEwayRefs: any[] }> {
    return api.get('/finance/gst/e-way-bills');
  },
  createEWayBill(payload: any): Promise<FinEWayBillRecord> {
    return api.post('/finance/gst/e-way-bills', payload);
  },

  // Phase 4: Indian TDS & TCS Management
  getTdsRules(params?: { taxType?: string; paymentCategory?: string; isActive?: string }): Promise<{ data: FinTdsRule[] }> {
    return api.get(`/finance/tds/rules${toQuery(params)}`);
  },
  upsertTdsRule(payload: any): Promise<FinTdsRule> {
    return api.post('/finance/tds/rules', payload);
  },
  calculateTdsTcs(payload: {
    taxType?: string;
    paymentCategory: string;
    deducteeType?: string;
    transactionDate: string;
    amount: number;
    cumulativeAnnualAmount?: number;
    deducteePan?: string;
    lowerCertNumber?: string;
    lowerCertRate?: number;
    ruleId?: string;
  }): Promise<any> {
    return api.post('/finance/tds/calculate', payload);
  },
  getTdsTransactions(params?: {
    direction?: string;
    quarter?: string;
    fiscalYearCode?: string;
    status?: string;
  }): Promise<{ data: FinTdsTransaction[] }> {
    return api.get(`/finance/tds/transactions${toQuery(params)}`);
  },
  recordTdsTransaction(payload: any): Promise<FinTdsTransaction> {
    return api.post('/finance/tds/transactions', payload);
  },
  issueTdsCertificate(id: string, certificateRef: string): Promise<FinTdsTransaction> {
    return api.patch(`/finance/tds/transactions/${id}/certificate`, { certificateRef });
  },
  getTdsChallans(): Promise<{ data: FinTdsChallan[] }> {
    return api.get('/finance/tds/challans');
  },
  recordTdsChallan(payload: any): Promise<FinTdsChallan> {
    return api.post('/finance/tds/challans', payload);
  },
  verifyTdsChallan(id: string): Promise<FinTdsChallan> {
    return api.patch(`/finance/tds/challans/${id}/verify`, {});
  },
  getTdsReturns(): Promise<{ data: FinTdsReturn[] }> {
    return api.get('/finance/tds/returns');
  },
  prepareTdsReturn(payload: {
    formType: string;
    quarter: string;
    fiscalYearCode: string;
    preparationStatus?: string;
  }): Promise<{ returnRecord: FinTdsReturn; notice: string }> {
    return api.post('/finance/tds/returns/prepare', payload);
  },
  verifyTdsReturnFiling(id: string, payload: { provisionalToken: string; filedAt?: string }): Promise<FinTdsReturn> {
    return api.patch(`/finance/tds/returns/${id}/verify-filing`, payload);
  },
  getTcsTransactions(params?: { quarter?: string; fiscalYearCode?: string; status?: string }): Promise<{ data: FinTcsTransaction[] }> {
    return api.get(`/finance/tds/tcs${toQuery(params)}`);
  },
  recordTcsTransaction(payload: any): Promise<FinTcsTransaction> {
    return api.post('/finance/tds/tcs', payload);
  },
  markTcsDeposited(id: string, challanRef: string): Promise<FinTcsTransaction> {
    return api.patch(`/finance/tds/tcs/${id}/deposit`, { challanRef });
  },
  getTdsTcsReport(params?: { quarter?: string; fiscalYearCode?: string }): Promise<any> {
    return api.get(`/finance/tds/reports${toQuery(params)}`);
  },

  // Phase 5: Expense Management & Employee Claims
  getExpenseCategories(): Promise<{ data: FinExpenseCategory[] }> {
    return api.get('/finance/expenses/categories');
  },
  upsertExpenseCategory(payload: any): Promise<FinExpenseCategory> {
    return api.post('/finance/expenses/categories', payload);
  },
  getExpenses(params?: { status?: string; categoryId?: string; branchId?: string; isRecurring?: string }): Promise<{ data: FinExpense[] }> {
    return api.get(`/finance/expenses${toQuery(params)}`);
  },
  createExpense(payload: any): Promise<FinExpense> {
    return api.post('/finance/expenses', payload);
  },
  approveAndPostExpense(id: string, payload?: { bankAccountId?: string; remarks?: string }): Promise<FinExpense> {
    return api.post(`/finance/expenses/${id}/approve-post`, payload || {});
  },
  rejectExpense(id: string, reason: string): Promise<FinExpense> {
    return api.post(`/finance/expenses/${id}/reject`, { reason });
  },
  generateRecurringExpense(id: string): Promise<FinExpense> {
    return api.post(`/finance/expenses/${id}/generate-recurring`, {});
  },
  getExpenseClaims(params?: { approvalStatus?: string; claimType?: string }): Promise<{ data: FinExpenseClaim[] }> {
    return api.get(`/finance/expenses/claims${toQuery(params)}`);
  },
  syncHrmExpenses(): Promise<{ syncedCount: number }> {
    return api.post('/finance/expenses/claims/sync-hrm', {});
  },
  createExpenseClaim(payload: any): Promise<FinExpenseClaim> {
    return api.post('/finance/expenses/claims', payload);
  },
  approveExpenseClaim(id: string): Promise<FinExpenseClaim> {
    return api.post(`/finance/expenses/claims/${id}/approve`, {});
  },
  rejectExpenseClaim(id: string, reason: string): Promise<FinExpenseClaim> {
    return api.post(`/finance/expenses/claims/${id}/reject`, { reason });
  },
  reimburseExpenseClaim(id: string, payload?: { bankAccountId?: string; paymentDate?: string }): Promise<FinExpenseClaim> {
    return api.post(`/finance/expenses/claims/${id}/reimburse`, payload || {});
  },
  getExpenseReport(): Promise<any> {
    return api.get('/finance/expenses/reports');
  },

  // Phase 5: Fixed Assets & Dual Depreciation
  getAssetCategories(): Promise<{ data: FinAssetCategory[] }> {
    return api.get('/finance/fixed-assets/categories');
  },
  upsertAssetCategory(payload: any): Promise<FinAssetCategory> {
    return api.post('/finance/fixed-assets/categories', payload);
  },
  getFixedAssets(params?: { status?: string; categoryId?: string; branchId?: string }): Promise<{ data: FinFixedAsset[] }> {
    return api.get(`/finance/fixed-assets${toQuery(params)}`);
  },
  acquireFixedAsset(payload: any): Promise<FinFixedAsset> {
    return api.post('/finance/fixed-assets', payload);
  },
  transferFixedAsset(id: string, payload: any): Promise<FinFixedAsset> {
    return api.post(`/finance/fixed-assets/${id}/transfer`, payload);
  },
  getAssetDepreciations(params?: { assetId?: string; periodCode?: string }): Promise<{ data: FinDepreciationEntry[] }> {
    return api.get(`/finance/fixed-assets/depreciation${toQuery(params)}`);
  },
  runDepreciation(payload: {
    depreciationDate: string;
    periodCode: string;
    assetIds?: string[];
    postJournal?: boolean;
    applyHalfYearTaxRule?: boolean;
  }): Promise<any> {
    return api.post('/finance/fixed-assets/depreciation/run', payload);
  },
  getAssetDisposals(): Promise<{ data: FinAssetDisposal[] }> {
    return api.get('/finance/fixed-assets/disposals');
  },
  submitAssetDisposal(assetId: string, payload: any): Promise<FinAssetDisposal> {
    return api.post(`/finance/fixed-assets/${assetId}/dispose`, payload);
  },
  approveAndPostAssetDisposal(disposalId: string, payload?: { bankAccountId?: string }): Promise<FinAssetDisposal> {
    return api.post(`/finance/fixed-assets/disposals/${disposalId}/approve-post`, payload || {});
  },
  getAssetReports(): Promise<any> {
    return api.get('/finance/fixed-assets/reports');
  },

  // Phase 5: Budgets & Approval Workflows
  getBudgets(params?: { budgetScope?: string; fiscalYearId?: string; status?: string }): Promise<{ data: FinBudget[] }> {
    return api.get(`/finance/budgets${toQuery(params)}`);
  },
  createBudget(payload: any): Promise<FinBudget> {
    return api.post('/finance/budgets', payload);
  },
  reviseBudget(id: string, payload: any): Promise<FinBudget> {
    return api.put(`/finance/budgets/${id}/revise`, payload);
  },
  approveBudget(id: string): Promise<FinBudget> {
    return api.post(`/finance/budgets/${id}/approve`, {});
  },
  rejectBudget(id: string, reason: string): Promise<FinBudget> {
    return api.post(`/finance/budgets/${id}/reject`, { reason });
  },
  getBudgetVariance(budgetId: string): Promise<any> {
    return api.get(`/finance/budgets/${budgetId}/variance`);
  },
  getApprovalRules(): Promise<{ data: FinApprovalWorkflowRule[] }> {
    return api.get('/finance/approvals/rules');
  },
  upsertApprovalRule(payload: any): Promise<FinApprovalWorkflowRule> {
    return api.post('/finance/approvals/rules', payload);
  },
  getApprovalRequests(params?: { entityType?: string; status?: string }): Promise<{ data: FinApprovalRequest[] }> {
    return api.get(`/finance/approvals/requests${toQuery(params)}`);
  },

  // Phase 6: Cross-Module Integrations (HRM Payroll, Inventory & CRM)
  getIntegrationsOverview(): Promise<any> {
    return api.get('/finance/integrations/overview');
  },
  getIntegrationPayrollRuns(): Promise<{ data: any[] }> {
    return api.get('/finance/integrations/payroll/runs');
  },
  postPayrollRunToFinance(runId: string, payload?: { postingDate?: string; narration?: string }): Promise<any> {
    return api.post(`/finance/integrations/payroll/runs/${runId}/post`, payload || {});
  },
  recordPayrollPayment(runId: string, payload?: { bankAccountId?: string; paymentDate?: string; paymentReference?: string }): Promise<any> {
    return api.post(`/finance/integrations/payroll/runs/${runId}/pay`, payload || {});
  },
  getInventoryIntegrationDocs(): Promise<{
    purchaseReturns: any[];
    salesReturns: any[];
    stockAdjustments: any[];
    cogsJournals: any[];
  }> {
    return api.get('/finance/integrations/inventory/documents');
  },
  postInventoryPurchaseReturn(id: string): Promise<any> {
    return api.post(`/finance/integrations/inventory/purchase-returns/${id}/post`, {});
  },
  postInventorySalesReturn(id: string): Promise<any> {
    return api.post(`/finance/integrations/inventory/sales-returns/${id}/post`, {});
  },
  postInventoryStockAdjustment(id: string): Promise<any> {
    return api.post(`/finance/integrations/inventory/stock-adjustments/${id}/post`, {});
  },
  getInventoryValuationReconciliation(): Promise<any> {
    return api.get('/finance/integrations/inventory/valuation');
  },
  postInventoryCogsBatch(payload: { periodCode: string; postingDate: string; warehouseId?: string }): Promise<any> {
    return api.post('/finance/integrations/inventory/cogs/post', payload);
  },
  getCrmBranchReconciliation(): Promise<{ branches: any[]; departments: any[]; crmCustomers: any[] }> {
    return api.get('/finance/integrations/crm-reconciliation');
  },

  // Phase 7: Enterprise Finance Dashboard & Financial Statements / Reports
  getEnterpriseDashboard(params?: {
    fiscalYearId?: string;
    fromDate?: string;
    toDate?: string;
    branchId?: string;
    departmentId?: string;
    classification?: string;
  }): Promise<any> {
    return api.get(`/finance/reports/dashboard${toQuery(params)}`);
  },
  getProfitAndLoss(params?: {
    fiscalYearId?: string;
    fromDate?: string;
    toDate?: string;
    branchId?: string;
    costCenterId?: string;
  }): Promise<any> {
    return api.get(`/finance/reports/profit-and-loss${toQuery(params)}`);
  },
  getBalanceSheet(params?: {
    fiscalYearId?: string;
    toDate?: string;
    branchId?: string;
    costCenterId?: string;
  }): Promise<any> {
    return api.get(`/finance/reports/balance-sheet${toQuery(params)}`);
  },
  getCashFlowStatement(params?: {
    fiscalYearId?: string;
    fromDate?: string;
    toDate?: string;
    branchId?: string;
  }): Promise<any> {
    return api.get(`/finance/reports/cash-flow${toQuery(params)}`);
  },
  getFinancialRegisters(params?: {
    registerType?: 'JOURNAL' | 'PAYMENT' | 'RECEIPT' | string;
    fiscalYearId?: string;
    fromDate?: string;
    toDate?: string;
    branchId?: string;
  }): Promise<any> {
    return api.get(`/finance/reports/registers${toQuery(params)}`);
  },
};
