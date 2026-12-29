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
  employees?: Array<{
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    departmentId?: string | null;
    branchId?: string | null;
  }>;
  suppliers?: Array<{
    id: string;
    supplierCode: string;
    supplierName: string;
    gstin?: string | null;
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

// Phase 4: Indian GST Management
export interface FinTaxRate {
  id: string;
  code: string;
  name: string;
  taxType: 'GST' | 'CESS' | string;
  hsnSacCode?: string | null;
  ratePercent: number | string;
  cgstRate: number | string;
  sgstRate: number | string;
  igstRate: number | string;
  cessRate: number | string;
  isReverseChargeEligible: boolean;
  itcEligible: boolean;
  supplyCategory: 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST' | string;
  isActive: boolean;
}

export interface FinGstTransaction {
  id: string;
  direction: 'INPUT' | 'OUTPUT' | string;
  supplyType: string;
  documentNumber: string;
  documentDate: string;
  partyName: string;
  partyGstin?: string | null;
  placeOfSupplyCode: string;
  companyStateCode: string;
  isInterState: boolean;
  hsnSacCode?: string | null;
  gstRate: number | string;
  taxableValue: number | string;
  cgstAmount: number | string;
  sgstAmount: number | string;
  igstAmount: number | string;
  cessAmount: number | string;
  totalTaxAmount: number | string;
  isReverseCharge: boolean;
  itcEligibility: 'ELIGIBLE' | 'INELIGIBLE' | 'REVERSED' | 'NOT_APPLICABLE' | string;
  itcReversedAmount: number | string;
  gstr2bStatus: 'UNMATCHED' | 'MATCHED' | 'MISMATCH' | 'PENDING_PORTAL' | string;
  returnPeriod: string;
  sourceModule: string;
  sourceDocumentId?: string | null;
  journalId?: string | null;
}

export interface FinGstDashboard {
  returnPeriod: string;
  kpis: {
    totalInputGst: number;
    eligibleItc: number;
    reversedItc: number;
    ineligibleItc: number;
    totalOutputGst: number;
    rcmLiability: number;
    netGstPayable: number;
    itcCarryForward: number;
  };
  headwise: {
    output: { cgst: number; sgst: number; igst: number };
    inputEligible: { cgst: number; sgst: number; igst: number };
  };
  transactionCount: number;
}

export interface FinGstReconciliation {
  id: string;
  returnPeriod: string;
  returnType: string;
  bookTaxableTotal: number | string;
  bookTaxTotal: number | string;
  portalTaxableTotal: number | string;
  portalTaxTotal: number | string;
  matchedCount: number;
  mismatchCount: number;
  missingInPortalCnt: number;
  missingInBooksCnt: number;
  preparationStatus: string;
  portalAckNumber?: string | null;
  createdAt: string;
}

export interface FinEInvoiceRecord {
  id: string;
  salesInvoiceId?: string | null;
  invoiceNumber: string;
  irn?: string | null;
  ackNumber?: string | null;
  ackDate?: string | null;
  signedInvoiceRef?: string | null;
  qrCodeRef?: string | null;
  status: 'PENDING_IRP' | 'IRN_RECORDED' | 'CANCELLED' | string;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
}

export interface FinEWayBillRecord {
  id: string;
  ewayBillNumber: string;
  documentNumber: string;
  validFrom: string;
  validUntil?: string | null;
  transporterName?: string | null;
  transporterId?: string | null;
  vehicleNumber?: string | null;
  dispatchFrom?: string | null;
  deliverTo?: string | null;
  status: string;
}

// Phase 4: Indian TDS & TCS Management
export interface FinTdsRule {
  id: string;
  ruleCode: string;
  actReference: string;
  provisionRef: string;
  paymentCategory: string;
  deducteeType: string;
  ratePercent: number | string;
  higherRateNoPan: number | string;
  singleTxnThreshold: number | string;
  annualThreshold: number | string;
  taxType: 'TDS' | 'TCS' | string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  lowerCertAllowed: boolean;
  isActive: boolean;
}

export interface FinTdsTransaction {
  id: string;
  direction: 'PAYABLE' | 'RECEIVABLE' | string;
  ruleId?: string | null;
  rule?: {
    id: string;
    ruleCode: string;
    actReference: string;
    provisionRef: string;
    paymentCategory: string;
  } | null;
  provisionRef: string;
  deductorTan?: string | null;
  deducteeName: string;
  deducteePan?: string | null;
  lowerCertNumber?: string | null;
  paymentAmount: number | string;
  tdsRate: number | string;
  tdsAmount: number | string;
  deductionDate: string;
  depositDueDate: string;
  quarter: string;
  fiscalYearCode: string;
  challanId?: string | null;
  challan?: { id: string; challanNumber: string; bsrCode?: string | null; depositDate: string } | null;
  certificateRef?: string | null;
  journalId?: string | null;
  status: 'DEDUCTED' | 'DEPOSITED' | 'REPORTED' | 'CERTIFICATE_ISSUED' | string;
}

export interface FinTdsChallan {
  id: string;
  challanNumber: string;
  bsrCode?: string | null;
  depositDate: string;
  quarter: string;
  fiscalYearCode: string;
  provisionRef: string;
  tdsAmount: number | string;
  interestAmount: number | string;
  lateFeeAmount: number | string;
  totalPaid: number | string;
  bankReference?: string | null;
  status: string;
  transactions?: Array<{ id: string; deducteeName: string; tdsAmount: number | string; status: string }>;
}

export interface FinTdsReturn {
  id: string;
  formType: '24Q' | '26Q' | '27Q' | '27EQ' | string;
  quarter: string;
  fiscalYearCode: string;
  totalDeducted: number | string;
  totalDeposited: number | string;
  transactionCount: number;
  preparationStatus: string;
  provisionalToken?: string | null;
  filedAt?: string | null;
  createdAt: string;
}

export interface FinTcsTransaction {
  id: string;
  ruleId?: string | null;
  rule?: { id: string; ruleCode: string; actReference: string; provisionRef: string } | null;
  provisionRef: string;
  buyerName: string;
  buyerPan?: string | null;
  taxableValue: number | string;
  tcsRate: number | string;
  tcsAmount: number | string;
  collectionDate: string;
  depositDueDate: string;
  quarter: string;
  fiscalYearCode: string;
  challanRef?: string | null;
  sourceDocumentId?: string | null;
  status: 'COLLECTED' | 'DEPOSITED' | 'REPORTED' | string;
}

// Phase 5: Expenses, Fixed Assets, Budgets & Approval Workflows
export interface FinExpenseCategory {
  id: string;
  code: string;
  name: string;
  coaAccountId?: string | null;
  coaAccount?: { id: string; code: string; name: string } | null;
  defaultGstRate: number | string;
  description?: string | null;
  isActive: boolean;
}

export interface FinExpense {
  id: string;
  expenseNumber: string;
  expenseDate: string;
  categoryId: string;
  category?: { id: string; code: string; name: string };
  coaAccountId?: string | null;
  coaAccount?: { id: string; code: string; name: string } | null;
  employeeId?: string | null;
  departmentId?: string | null;
  department?: { id: string; name: string } | null;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  amount: number | string;
  gstAmount: number | string;
  tdsAmount: number | string;
  netPayableAmount: number | string;
  paymentMethod: string;
  description: string;
  billAttachmentUrl?: string | null;
  isRecurring: boolean;
  recurringFrequency?: string | null;
  nextDueDate?: string | null;
  journalId?: string | null;
  journal?: { id: string; journalNumber: string; status: string } | null;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'POSTED' | string;
}

export interface FinExpenseClaim {
  id: string;
  claimNumber: string;
  employeeId: string;
  employee?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    departmentId?: string | null;
    branchId?: string | null;
  };
  hrmExpenseId?: string | null;
  claimType: 'TRAVEL' | 'BUSINESS' | 'REIMBURSEMENT' | string;
  claimDate: string;
  claimedAmount: number | string;
  advanceAdjustedAmt: number | string;
  netRepayableAmount: number | string;
  description: string;
  receiptUrl?: string | null;
  approvalStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'REIMBURSED' | string;
  reimbursementStatus: 'UNPAID' | 'SCHEDULED' | 'PAID' | string;
  journalId?: string | null;
}

export interface FinAssetCategory {
  id: string;
  code: string;
  name: string;
  bookMethod: 'SLM' | 'WDV' | string;
  defaultUsefulLifeYr: number;
  defaultBookRatePct: number | string;
  taxBlockName?: string | null;
  defaultTaxRatePct: number | string;
  assetAccountId?: string | null;
  depExpenseAccountId?: string | null;
  accumDepAccountId?: string | null;
  isActive: boolean;
}

export interface FinFixedAsset {
  id: string;
  assetCode: string;
  assetName: string;
  categoryId: string;
  category?: FinAssetCategory;
  purchaseDate: string;
  putToUseDate?: string | null;
  purchaseCost: number | string;
  salvageValue: number | string;
  supplierId?: string | null;
  supplier?: { id: string; supplierCode: string; supplierName: string } | null;
  invoiceRef?: string | null;
  usefulLifeYears: number;
  depreciationMethod: 'SLM' | 'WDV' | string;
  depreciationRatePct: number | string;
  taxDepreciationRatePct: number | string;
  accumulatedDepreciation: number | string;
  taxAccumulatedDep: number | string;
  currentBookValue: number | string;
  currentTaxWdv: number | string;
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  locationText?: string | null;
  assignedEmployeeId?: string | null;
  assignedEmployee?: { id: string; employeeNumber: string; firstName: string; lastName: string } | null;
  status: 'ACTIVE' | 'FULLY_DEPRECIATED' | 'DISPOSED' | 'WRITTEN_OFF' | string;
}

export interface FinDepreciationEntry {
  id: string;
  assetId: string;
  asset?: { id: string; assetCode: string; assetName: string; depreciationMethod: string };
  depreciationDate: string;
  fiscalYearCode: string;
  periodCode: string;
  bookDepreciationAmt: number | string;
  taxDepreciationAmt: number | string;
  closingBookValue: number | string;
  closingTaxWdv: number | string;
  journal?: { id: string; journalNumber: string; status: string } | null;
}

export interface FinAssetDisposal {
  id: string;
  assetId: string;
  asset?: { id: string; assetCode: string; assetName: string; purchaseCost: number | string };
  disposalType: string;
  disposalDate: string;
  proceedsAmount: number | string;
  bookValueAtDisp: number | string;
  gainOrLossAmount: number | string;
  reason?: string | null;
  status: string;
  journal?: { id: string; journalNumber: string; status: string } | null;
}

export interface FinBudgetEntry {
  id: string;
  budgetId: string;
  accountId: string;
  account?: { id: string; code: string; name: string; classification: string };
  periodNumber?: number | null;
  allocatedAmt: number | string;
  revisedAmt?: number | string | null;
  notes?: string | null;
}

export interface FinBudget {
  id: string;
  budgetCode: string;
  name: string;
  budgetScope: 'ANNUAL' | 'MONTHLY' | 'DEPARTMENT' | 'BRANCH' | 'COST_CENTRE' | string;
  budgetType: 'INCOME' | 'EXPENSE' | 'COMBINED' | string;
  fiscalYearId: string;
  fiscalYear?: { id: string; code: string; name: string };
  branchId?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  departmentId?: string | null;
  department?: { id: string; code?: string | null; name: string } | null;
  costCenterId?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  totalAmount: number | string;
  revisionNumber: number;
  status: string;
  notes?: string | null;
  entries?: FinBudgetEntry[];
}

export interface FinApprovalWorkflowRule {
  id: string;
  entityType: string;
  requireApproval: boolean;
  thresholdAmount: number | string;
  enforceMakerCheck: boolean;
  approverRoleName: string;
  isActive: boolean;
}

export interface FinApprovalRequest {
  id: string;
  entityType: string;
  entityId: string;
  documentNumber: string;
  amount: number | string;
  requestedBy: string;
  requestedAt: string;
  status: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  remarks?: string | null;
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
