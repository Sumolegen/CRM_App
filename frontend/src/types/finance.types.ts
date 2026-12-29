export type FinClassification = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
export type FinBalanceSide = 'DEBIT' | 'CREDIT';
export type FinJournalStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'POSTED'
  | 'REVERSED'
  | 'CANCELLED';

export type FinVoucherType =
  | 'PAYMENT'
  | 'RECEIPT'
  | 'CONTRA'
  | 'DEBIT_NOTE'
  | 'CREDIT_NOTE'
  | 'JOURNAL';

export interface FinSettings {
  id: string;
  workspaceId?: string | null;
  companyLegalName: string;
  gstin?: string | null;
  panNumber?: string | null;
  tanNumber?: string | null;
  state: string;
  stateCode: string;
  accountingStandard: string;
  currencyCode: string;
  fiscalYearStartMonth: number;
  currentFiscalYearCode: string;
  allowBackdatedPosting: boolean;
  requireJournalApproval: boolean;
  requirePaymentApproval: boolean;
  requireExpenseApproval: boolean;
  requireBudgetApproval: boolean;
  enforceMakerChecker: boolean;
  journalPrefix: string;
  paymentVoucherPrefix: string;
  receiptVoucherPrefix: string;
  contraVoucherPrefix: string;
  debitNotePrefix: string;
  creditNotePrefix: string;
  payablePaymentPrefix: string;
  receivableReceiptPrefix: string;
  expensePrefix: string;
  assetPrefix: string;
  budgetPrefix: string;
  defaultCashAccountId?: string | null;
  defaultBankAccountId?: string | null;
  defaultArAccountId?: string | null;
  defaultApAccountId?: string | null;
  defaultSalesAccountId?: string | null;
  defaultPurchaseAccountId?: string | null;
  defaultCogsAccountId?: string | null;
  defaultInventoryAccountId?: string | null;
  defaultInputCgstAccountId?: string | null;
  defaultInputSgstAccountId?: string | null;
  defaultInputIgstAccountId?: string | null;
  defaultOutputCgstAccountId?: string | null;
  defaultOutputSgstAccountId?: string | null;
  defaultOutputIgstAccountId?: string | null;
  defaultTdsPayableAccountId?: string | null;
  defaultTdsReceivableAccountId?: string | null;
  defaultTcsPayableAccountId?: string | null;
  defaultSalaryExpenseAccountId?: string | null;
  defaultSalaryPayableAccountId?: string | null;
  defaultEmployerStatAccountId?: string | null;
  defaultStatPayableAccountId?: string | null;
  defaultRetainedEarningsAccountId?: string | null;
  defaultDepExpenseAccountId?: string | null;
  defaultAccumDepAccountId?: string | null;
  defaultFixedAssetAccountId?: string | null;
  defaultBankChargesAccountId?: string | null;
  defaultInterestIncomeAccountId?: string | null;
  defaultRoundOffAccountId?: string | null;
}

export interface FinAccountingPeriod {
  id: string;
  fiscalYearId: string;
  periodNumber: number;
  periodCode: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'LOCKED' | 'CLOSED';
  lockedBy?: string | null;
  lockedAt?: string | null;
  reopenedBy?: string | null;
  reopenedAt?: string | null;
  reopenReason?: string | null;
}

export interface FinFiscalYear {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'OPEN' | 'LOCKED' | 'CLOSED';
  closingJournalId?: string | null;
  retainedEarningsAmount: number | string;
  closedAt?: string | null;
  periods: FinAccountingPeriod[];
}

export interface FinAccountGroup {
  id: string;
  code: string;
  name: string;
  classification: FinClassification;
  normalBalance: FinBalanceSide;
  parentId?: string | null;
  parent?: { id: string; code: string; name: string } | null;
  scheduleRef?: string | null;
  isSystem: boolean;
  isActive: boolean;
}

export interface FinChartOfAccount {
  id: string;
  code: string;
  name: string;
  groupId: string;
  group?: { id: string; code: string; name: string; scheduleRef?: string | null };
  parentId?: string | null;
  parent?: { id: string; code: string; name: string } | null;
  classification: FinClassification;
  accountSubType: string;
  normalBalance: FinBalanceSide;
  openingBalance: number | string;
  openingBalanceType: FinBalanceSide;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  description?: string | null;
  isPostable: boolean;
  isSystem: boolean;
  isActive: boolean;
  openingDebit?: number;
  openingCredit?: number;
  periodDebit?: number;
  periodCredit?: number;
  closingBalanceAbs?: number;
  closingBalanceSigned?: number;
  closingBalanceSide?: FinBalanceSide;
}

export interface FinOpeningBalance {
  id: string;
  fiscalYearId: string;
  accountId: string;
  account: {
    id: string;
    code: string;
    name: string;
    classification: FinClassification;
    normalBalance: FinBalanceSide;
  };
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  debitAmount: number | string;
  creditAmount: number | string;
  asOfDate: string;
  notes?: string | null;
}

export interface FinJournalEntry {
  id: string;
  journalId: string;
  lineOrder: number;
  accountId: string;
  account?: { id: string; code: string; name: string; classification?: string };
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  description?: string | null;
  debitAmount: number | string;
  creditAmount: number | string;
  partyType?: string | null;
  partyName?: string | null;
  taxComponent?: string | null;
  entryDate: string;
}

export interface FinJournal {
  id: string;
  journalNumber: string;
  journalDate: string;
  fiscalYearId: string;
  fiscalYear?: { id: string; code: string; name: string };
  periodId: string;
  period?: { id: string; name: string; periodCode: string; status: string };
  voucherType: string;
  narration: string;
  referenceNumber?: string | null;
  sourceModule: string;
  sourceDocumentId?: string | null;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  totalDebit: number | string;
  totalCredit: number | string;
  status: FinJournalStatus;
  reversalOfId?: string | null;
  reversedByJournalId?: string | null;
  createdBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  postedBy?: string | null;
  postedAt?: string | null;
  rejectedBy?: string | null;
  rejectionReason?: string | null;
  entries: FinJournalEntry[];
  auditHistory?: FinAuditLog[];
  createdAt: string;
}

export interface FinVoucherEntry {
  id: string;
  lineOrder: number;
  accountId: string;
  account?: { id: string; code: string; name: string };
  branchId?: string | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  description?: string | null;
  debitAmount: number | string;
  creditAmount: number | string;
  taxRate?: number | string;
  taxAmount?: number | string;
}

export interface FinVoucher {
  id: string;
  voucherNumber: string;
  voucherType: FinVoucherType;
  voucherDate: string;
  fiscalYearId: string;
  periodId: string;
  partyType?: string | null;
  partyId?: string | null;
  partyName?: string | null;
  primaryAccountId?: string | null;
  primaryAccount?: { id: string; code: string; name: string } | null;
  paymentMode: string;
  referenceNumber?: string | null;
  chequeNumber?: string | null;
  chequeDate?: string | null;
  narration: string;
  totalAmount: number | string;
  tdsAmount: number | string;
  netAmount: number | string;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  journalId?: string | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  status: FinJournalStatus;
  entries: FinVoucherEntry[];
  createdAt: string;
}

export interface FinGeneralLedgerResult {
  account: {
    id: string;
    code: string;
    name: string;
    classification: FinClassification;
    normalBalance: FinBalanceSide;
    group?: { name: string; code: string };
  };
  fiscalYear?: { id: string; code: string; name: string } | null;
  openingBalance: number;
  openingBalanceSide: FinBalanceSide;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingBalanceSide: FinBalanceSide;
  entries: Array<{
    id: string;
    journalId: string;
    journalNumber: string;
    journalDate: string;
    voucherType: string;
    referenceNumber?: string | null;
    sourceModule: string;
    description: string;
    branch?: { code: string; name: string } | null;
    costCenter?: { code: string; name: string } | null;
    partyName?: string | null;
    debitAmount: number;
    creditAmount: number;
    runningBalanceAbs: number;
    runningBalanceSide: FinBalanceSide;
  }>;
}

export interface FinTrialBalanceResult {
  fiscalYear?: { id: string; code: string; name: string } | null;
  asOfDate: string;
  rows: Array<{
    accountId: string;
    code: string;
    name: string;
    classification: FinClassification;
    groupName?: string;
    openingDebit: number;
    openingCredit: number;
    periodDebit: number;
    periodCredit: number;
    closingDebit: number;
    closingCredit: number;
  }>;
  totals: {
    openingDebit: number;
    openingCredit: number;
    periodDebit: number;
    periodCredit: number;
    closingDebit: number;
    closingCredit: number;
    isBalanced: boolean;
    difference: number;
  };
}

export interface FinAccountingOverview {
  fiscalYear?: { id: string; code: string; name: string } | null;
  kpis: {
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    cashBalance: number;
    bankBalance: number;
    postedJournalsCount: number;
    pendingApprovalJournals: number;
    draftVouchersCount: number;
    coaCount: number;
    trialBalanceBalanced: boolean;
  };
  recentJournals: FinJournal[];
}

export interface FinAuditLog {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  action: string;
  transactionType: string;
  transactionNumber?: string | null;
  entityId?: string | null;
  previousValues?: any;
  updatedValues?: any;
  approvalInfo?: any;
  reversalReference?: string | null;
  createdAt: string;
}

export interface SharedLookups {
  branches: Array<{
    id: string;
    code: string;
    name: string;
    state: string;
    city?: string | null;
    gstin?: string | null;
    panNumber?: string | null;
    isHeadquarters: boolean;
  }>;
  departments: Array<{
    id: string;
    code?: string | null;
    name: string;
    branchId?: string | null;
    annualBudget?: number | null;
  }>;
  costCenters: Array<{
    id: string;
    code: string;
    name: string;
    branchId?: string | null;
    departmentId?: string | null;
    budgetAmount?: number | null;
    branch?: { id: string; code: string; name: string } | null;
    department?: { id: string; code?: string | null; name: string } | null;
    status?: string;
  }>;
}

export interface FinPayable {
  id: string;
  payableNumber: string;
  supplierId: string;
  supplier?: { id: string; supplierCode: string; supplierName: string; gstin?: string | null };
  purchaseInvoiceId?: string | null;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  journalId?: string | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  documentType: string;
  documentNumber: string;
  documentDate: string;
  dueDate?: string | null;
  taxableAmount: number | string;
  cgstAmount: number | string;
  sgstAmount: number | string;
  igstAmount: number | string;
  grossAmount: number | string;
  tdsSection?: string | null;
  tdsDeducted: number | string;
  netPayableAmount: number | string;
  paidAmount: number | string;
  balanceAmount: number | string;
  status: string;
  notes?: string | null;
}

export interface FinSupplierPayment {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplier?: { id: string; supplierCode: string; supplierName: string };
  paymentDate: string;
  paymentMode: string;
  isAdvance: boolean;
  grossAmount: number | string;
  tdsSection?: string | null;
  tdsDeducted: number | string;
  netPaidAmount: number | string;
  allocatedAmount: number | string;
  unallocatedAmount: number | string;
  referenceNumber?: string | null;
  chequeNumber?: string | null;
  narration?: string | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  status: string;
  allocations?: Array<{
    id: string;
    payableId: string;
    allocatedAmount: number | string;
    payable?: { id: string; payableNumber: string; documentNumber: string };
  }>;
}

export interface FinReceivable {
  id: string;
  receivableNumber: string;
  customerId: string;
  customerDisplayName?: string;
  salesInvoiceId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  documentType: string;
  documentNumber: string;
  documentDate: string;
  dueDate?: string | null;
  taxableAmount: number | string;
  cgstAmount: number | string;
  sgstAmount: number | string;
  igstAmount: number | string;
  grossAmount: number | string;
  tdsReceivable: number | string;
  receivedAmount: number | string;
  balanceAmount: number | string;
  status: string;
  notes?: string | null;
}

export interface FinCustomerReceipt {
  id: string;
  receiptNumber: string;
  customerId: string;
  customerDisplayName?: string;
  receiptDate: string;
  paymentMode: string;
  isAdvance: boolean;
  grossAmount: number | string;
  tdsDeductedByCust: number | string;
  netReceivedAmount: number | string;
  allocatedAmount: number | string;
  unallocatedAmount: number | string;
  referenceNumber?: string | null;
  chequeNumber?: string | null;
  narration?: string | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  status: string;
  allocations?: Array<{
    id: string;
    receivableId: string;
    allocatedAmount: number | string;
    receivable?: { id: string; receivableNumber: string; documentNumber: string };
  }>;
}

export interface FinBankAccount {
  id: string;
  accountName: string;
  bankName: string;
  accountNumberMasked: string;
  ifscCode: string;
  bankBranch?: string | null;
  accountType: string;
  coaAccountId: string;
  coaAccount?: { id: string; code: string; name: string };
  branch?: { id: string; code: string; name: string } | null;
  openingBalance: number | string;
  currentBookBalance: number | string;
  lastReconciledBalance: number | string;
  lastReconciledDate?: string | null;
  status: string;
}

export interface FinCashAccount {
  id: string;
  code: string;
  name: string;
  coaAccountId: string;
  coaAccount?: { id: string; code: string; name: string };
  branch?: { id: string; code: string; name: string } | null;
  custodianEmployee?: { id: string; employeeNumber: string; firstName: string; lastName: string } | null;
  openingBalance: number | string;
  currentBalance: number | string;
  status: string;
}

export interface FinBankTransaction {
  id: string;
  transactionNumber: string;
  bankAccountId: string;
  bankAccount?: { id: string; accountName: string; bankName: string; accountNumberMasked: string };
  transactionDate: string;
  transactionType: string;
  direction: 'INFLOW' | 'OUTFLOW';
  amount: number | string;
  referenceNumber?: string | null;
  description: string;
  isReconciled: boolean;
  journal?: { id: string; journalNumber: string; status: string } | null;
}

export interface FinCheque {
  id: string;
  chequeNumber: string;
  direction: 'ISSUED' | 'RECEIVED';
  bankAccountId: string;
  bankAccount?: { id: string; accountName: string; bankName: string; accountNumberMasked: string };
  partyName: string;
  chequeDate: string;
  amount: number | string;
  status: string;
  clearedDate?: string | null;
  bounceReason?: string | null;
}

export interface FinBankReconciliation {
  id: string;
  reconciliationNumber: string;
  bankAccountId: string;
  bankAccount?: FinBankAccount;
  statementFromDate: string;
  statementToDate: string;
  statementClosingBal: number | string;
  bookClosingBal: number | string;
  reconciledDifference: number | string;
  matchedCount: number;
  unmatchedStatementCnt: number;
  unmatchedBookCnt: number;
  status: 'IN_PROGRESS' | 'COMPLETED';
  statementLines?: any[];
  bookTransactions?: FinBankTransaction[];
}

export function formatInr(val?: number | string | null): string {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}
