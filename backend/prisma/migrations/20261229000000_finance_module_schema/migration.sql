-- CreateTable
CREATE TABLE "FinSettings" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "companyLegalName" TEXT NOT NULL DEFAULT 'CRM Enterprise Pvt Ltd',
    "gstin" TEXT,
    "panNumber" TEXT,
    "tanNumber" TEXT,
    "state" TEXT NOT NULL DEFAULT 'Tamil Nadu',
    "stateCode" TEXT NOT NULL DEFAULT '33',
    "accountingStandard" TEXT NOT NULL DEFAULT 'IND_AS',
    "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 4,
    "currentFiscalYearCode" TEXT NOT NULL DEFAULT 'FY-2026-27',
    "allowBackdatedPosting" BOOLEAN NOT NULL DEFAULT true,
    "requireJournalApproval" BOOLEAN NOT NULL DEFAULT true,
    "requirePaymentApproval" BOOLEAN NOT NULL DEFAULT true,
    "requireExpenseApproval" BOOLEAN NOT NULL DEFAULT true,
    "requireBudgetApproval" BOOLEAN NOT NULL DEFAULT true,
    "enforceMakerChecker" BOOLEAN NOT NULL DEFAULT true,
    "journalPrefix" TEXT NOT NULL DEFAULT 'JV-',
    "paymentVoucherPrefix" TEXT NOT NULL DEFAULT 'PV-',
    "receiptVoucherPrefix" TEXT NOT NULL DEFAULT 'RV-',
    "contraVoucherPrefix" TEXT NOT NULL DEFAULT 'CV-',
    "debitNotePrefix" TEXT NOT NULL DEFAULT 'DN-',
    "creditNotePrefix" TEXT NOT NULL DEFAULT 'CN-',
    "payablePaymentPrefix" TEXT NOT NULL DEFAULT 'SPAY-',
    "receivableReceiptPrefix" TEXT NOT NULL DEFAULT 'CREC-',
    "expensePrefix" TEXT NOT NULL DEFAULT 'EXP-',
    "assetPrefix" TEXT NOT NULL DEFAULT 'AST-',
    "budgetPrefix" TEXT NOT NULL DEFAULT 'BUD-',
    "defaultCashAccountId" TEXT,
    "defaultBankAccountId" TEXT,
    "defaultArAccountId" TEXT,
    "defaultApAccountId" TEXT,
    "defaultSalesAccountId" TEXT,
    "defaultPurchaseAccountId" TEXT,
    "defaultCogsAccountId" TEXT,
    "defaultInventoryAccountId" TEXT,
    "defaultInputCgstAccountId" TEXT,
    "defaultInputSgstAccountId" TEXT,
    "defaultInputIgstAccountId" TEXT,
    "defaultOutputCgstAccountId" TEXT,
    "defaultOutputSgstAccountId" TEXT,
    "defaultOutputIgstAccountId" TEXT,
    "defaultTdsPayableAccountId" TEXT,
    "defaultTdsReceivableAccountId" TEXT,
    "defaultTcsPayableAccountId" TEXT,
    "defaultSalaryExpenseAccountId" TEXT,
    "defaultSalaryPayableAccountId" TEXT,
    "defaultEmployerStatAccountId" TEXT,
    "defaultStatPayableAccountId" TEXT,
    "defaultRetainedEarningsAccountId" TEXT,
    "defaultDepExpenseAccountId" TEXT,
    "defaultAccumDepAccountId" TEXT,
    "defaultFixedAssetAccountId" TEXT,
    "defaultBankChargesAccountId" TEXT,
    "defaultInterestIncomeAccountId" TEXT,
    "defaultRoundOffAccountId" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinFiscalYear" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "closingJournalId" TEXT,
    "retainedEarningsAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "closedBy" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinFiscalYear_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinAccountingPeriod" (
    "id" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "periodNumber" INTEGER NOT NULL,
    "periodCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "lockedBy" TEXT,
    "lockedAt" TIMESTAMP(3),
    "reopenedBy" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenReason" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinAccountingPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinAccountGroup" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "normalBalance" TEXT NOT NULL,
    "parentId" TEXT,
    "scheduleRef" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinAccountGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinChartOfAccount" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "parentId" TEXT,
    "classification" TEXT NOT NULL,
    "accountSubType" TEXT NOT NULL DEFAULT 'GENERAL',
    "normalBalance" TEXT NOT NULL,
    "openingBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "openingBalanceType" TEXT NOT NULL DEFAULT 'DEBIT',
    "branchId" TEXT,
    "costCenterId" TEXT,
    "description" TEXT,
    "isPostable" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinChartOfAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinOpeningBalance" (
    "id" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "branchId" TEXT,
    "costCenterId" TEXT,
    "debitAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "creditAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "asOfDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "journalId" TEXT,
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinOpeningBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinJournal" (
    "id" TEXT NOT NULL,
    "journalNumber" TEXT NOT NULL,
    "journalDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fiscalYearId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "voucherType" TEXT NOT NULL DEFAULT 'JOURNAL',
    "narration" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "sourceModule" TEXT NOT NULL DEFAULT 'MANUAL',
    "sourceDocumentId" TEXT,
    "branchId" TEXT,
    "totalDebit" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalCredit" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "reversalOfId" TEXT,
    "reversedByJournalId" TEXT,
    "supportingDocUrl" TEXT,
    "submittedBy" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedBy" TEXT,
    "rejectionReason" TEXT,
    "postedBy" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinJournal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinJournalEntry" (
    "id" TEXT NOT NULL,
    "journalId" TEXT NOT NULL,
    "lineOrder" INTEGER NOT NULL DEFAULT 1,
    "accountId" TEXT NOT NULL,
    "branchId" TEXT,
    "costCenterId" TEXT,
    "description" TEXT,
    "debitAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "creditAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "partyType" TEXT,
    "partyId" TEXT,
    "partyName" TEXT,
    "taxComponent" TEXT,
    "entryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinJournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinVoucher" (
    "id" TEXT NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "voucherType" TEXT NOT NULL,
    "voucherDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fiscalYearId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "partyType" TEXT,
    "partyId" TEXT,
    "partyName" TEXT,
    "primaryAccountId" TEXT,
    "paymentMode" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "referenceNumber" TEXT,
    "chequeNumber" TEXT,
    "chequeDate" TIMESTAMP(3),
    "narration" TEXT NOT NULL,
    "totalAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "tdsAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "netAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "branchId" TEXT,
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinVoucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinVoucherEntry" (
    "id" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "lineOrder" INTEGER NOT NULL DEFAULT 1,
    "accountId" TEXT NOT NULL,
    "branchId" TEXT,
    "costCenterId" TEXT,
    "description" TEXT,
    "debitAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "creditAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "FinVoucherEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinPayable" (
    "id" TEXT NOT NULL,
    "payableNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseInvoiceId" TEXT,
    "purchaseReturnId" TEXT,
    "branchId" TEXT,
    "journalId" TEXT,
    "documentType" TEXT NOT NULL DEFAULT 'PURCHASE_INVOICE',
    "documentNumber" TEXT NOT NULL,
    "documentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "taxableAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "grossAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "tdsSection" TEXT,
    "tdsDeducted" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "netPayableAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "balanceAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinPayable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinSupplierPayment" (
    "id" TEXT NOT NULL,
    "paymentNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMode" TEXT NOT NULL DEFAULT 'NEFT',
    "bankAccountId" TEXT,
    "cashAccountId" TEXT,
    "isAdvance" BOOLEAN NOT NULL DEFAULT false,
    "grossAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "tdsSection" TEXT,
    "tdsDeducted" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "netPaidAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "allocatedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "unallocatedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "referenceNumber" TEXT,
    "chequeNumber" TEXT,
    "chequeDate" TIMESTAMP(3),
    "narration" TEXT,
    "branchId" TEXT,
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinSupplierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinPaymentAllocation" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "payableId" TEXT NOT NULL,
    "allocatedAmount" DECIMAL(16,2) NOT NULL,
    "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "FinPaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinReceivable" (
    "id" TEXT NOT NULL,
    "receivableNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "salesInvoiceId" TEXT,
    "salesReturnId" TEXT,
    "branchId" TEXT,
    "journalId" TEXT,
    "documentType" TEXT NOT NULL DEFAULT 'SALES_INVOICE',
    "documentNumber" TEXT NOT NULL,
    "documentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "taxableAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "grossAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "tdsReceivable" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "receivedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "balanceAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinReceivable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinCustomerReceipt" (
    "id" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMode" TEXT NOT NULL DEFAULT 'NEFT',
    "bankAccountId" TEXT,
    "cashAccountId" TEXT,
    "isAdvance" BOOLEAN NOT NULL DEFAULT false,
    "grossAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "tdsDeductedByCust" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "netReceivedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "allocatedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "unallocatedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "referenceNumber" TEXT,
    "chequeNumber" TEXT,
    "chequeDate" TIMESTAMP(3),
    "narration" TEXT,
    "branchId" TEXT,
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinCustomerReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinReceiptAllocation" (
    "id" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "receivableId" TEXT NOT NULL,
    "allocatedAmount" DECIMAL(16,2) NOT NULL,
    "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "FinReceiptAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBankAccount" (
    "id" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumberEncrypted" TEXT NOT NULL,
    "accountNumberMasked" TEXT NOT NULL,
    "ifscCode" TEXT NOT NULL,
    "bankBranch" TEXT,
    "accountType" TEXT NOT NULL DEFAULT 'CURRENT',
    "coaAccountId" TEXT NOT NULL,
    "branchId" TEXT,
    "openingBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currentBookBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "lastReconciledBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "lastReconciledDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinCashAccount" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "coaAccountId" TEXT NOT NULL,
    "branchId" TEXT,
    "custodianEmployeeId" TEXT,
    "openingBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currentBalance" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinCashAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBankTransaction" (
    "id" TEXT NOT NULL,
    "transactionNumber" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transactionType" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "counterAccountId" TEXT,
    "referenceNumber" TEXT,
    "description" TEXT NOT NULL,
    "journalId" TEXT,
    "isReconciled" BOOLEAN NOT NULL DEFAULT false,
    "reconciliationId" TEXT,
    "reconciledAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinBankTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBankReconciliation" (
    "id" TEXT NOT NULL,
    "reconciliationNumber" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "statementFromDate" TIMESTAMP(3) NOT NULL,
    "statementToDate" TIMESTAMP(3) NOT NULL,
    "statementClosingBal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "bookClosingBal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "reconciledDifference" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "matchedCount" INTEGER NOT NULL DEFAULT 0,
    "unmatchedStatementCnt" INTEGER NOT NULL DEFAULT 0,
    "unmatchedBookCnt" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "completedAt" TIMESTAMP(3),
    "completedBy" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinBankReconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBankStatementLine" (
    "id" TEXT NOT NULL,
    "reconciliationId" TEXT NOT NULL,
    "txnDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "debitAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "creditAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "balance" DECIMAL(16,2),
    "matchStatus" TEXT NOT NULL DEFAULT 'UNMATCHED',
    "matchedBankTxnId" TEXT,
    "suggestedBankTxnId" TEXT,
    "notes" TEXT,

    CONSTRAINT "FinBankStatementLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinCheque" (
    "id" TEXT NOT NULL,
    "chequeNumber" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "partyType" TEXT,
    "partyId" TEXT,
    "partyName" TEXT NOT NULL,
    "chequeDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "clearedDate" TIMESTAMP(3),
    "bounceReason" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinCheque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTaxRate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "taxType" TEXT NOT NULL DEFAULT 'GST',
    "hsnSacCode" TEXT,
    "ratePercent" DECIMAL(6,2) NOT NULL,
    "cgstRate" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "sgstRate" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "igstRate" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "cessRate" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "isReverseChargeEligible" BOOLEAN NOT NULL DEFAULT false,
    "itcEligible" BOOLEAN NOT NULL DEFAULT true,
    "supplyCategory" TEXT NOT NULL DEFAULT 'TAXABLE',
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinTaxRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinGstTransaction" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "supplyType" TEXT NOT NULL DEFAULT 'B2B',
    "documentNumber" TEXT NOT NULL,
    "documentDate" TIMESTAMP(3) NOT NULL,
    "partyName" TEXT NOT NULL,
    "partyGstin" TEXT,
    "placeOfSupplyCode" TEXT NOT NULL,
    "companyStateCode" TEXT NOT NULL DEFAULT '33',
    "isInterState" BOOLEAN NOT NULL DEFAULT false,
    "hsnSacCode" TEXT,
    "gstRate" DECIMAL(6,2) NOT NULL DEFAULT 18,
    "taxableValue" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "cessAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalTaxAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "isReverseCharge" BOOLEAN NOT NULL DEFAULT false,
    "itcEligibility" TEXT NOT NULL DEFAULT 'ELIGIBLE',
    "itcReversedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "gstr2bStatus" TEXT NOT NULL DEFAULT 'UNMATCHED',
    "returnPeriod" TEXT NOT NULL,
    "sourceModule" TEXT NOT NULL,
    "sourceDocumentId" TEXT,
    "journalId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinGstTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinGstReconciliation" (
    "id" TEXT NOT NULL,
    "returnPeriod" TEXT NOT NULL,
    "returnType" TEXT NOT NULL,
    "bookTaxableTotal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "bookTaxTotal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "portalTaxableTotal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "portalTaxTotal" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "matchedCount" INTEGER NOT NULL DEFAULT 0,
    "mismatchCount" INTEGER NOT NULL DEFAULT 0,
    "missingInPortalCnt" INTEGER NOT NULL DEFAULT 0,
    "missingInBooksCnt" INTEGER NOT NULL DEFAULT 0,
    "preparationStatus" TEXT NOT NULL DEFAULT 'PREPARED',
    "portalAckNumber" TEXT,
    "notes" TEXT,
    "reconciledBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinGstReconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinEInvoiceRecord" (
    "id" TEXT NOT NULL,
    "salesInvoiceId" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "irn" TEXT,
    "ackNumber" TEXT,
    "ackDate" TIMESTAMP(3),
    "signedInvoiceRef" TEXT,
    "qrCodeRef" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_IRP',
    "cancellationReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinEInvoiceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinEWayBillRecord" (
    "id" TEXT NOT NULL,
    "ewayBillNumber" TEXT NOT NULL,
    "documentNumber" TEXT NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "transporterName" TEXT,
    "transporterId" TEXT,
    "vehicleNumber" TEXT,
    "dispatchFrom" TEXT,
    "deliverTo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECORDED',
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinEWayBillRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTdsRule" (
    "id" TEXT NOT NULL,
    "ruleCode" TEXT NOT NULL,
    "actReference" TEXT NOT NULL DEFAULT 'Income-tax Act, 2025',
    "provisionRef" TEXT NOT NULL,
    "paymentCategory" TEXT NOT NULL,
    "deducteeType" TEXT NOT NULL DEFAULT 'RESIDENT_ALL',
    "ratePercent" DECIMAL(6,2) NOT NULL,
    "higherRateNoPan" DECIMAL(6,2) NOT NULL DEFAULT 20,
    "singleTxnThreshold" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "annualThreshold" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "taxType" TEXT NOT NULL DEFAULT 'TDS',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "lowerCertAllowed" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinTdsRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTdsTransaction" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "ruleId" TEXT,
    "provisionRef" TEXT NOT NULL,
    "deductorTan" TEXT,
    "deducteeName" TEXT NOT NULL,
    "deducteePan" TEXT,
    "lowerCertNumber" TEXT,
    "paymentAmount" DECIMAL(16,2) NOT NULL,
    "tdsRate" DECIMAL(6,2) NOT NULL,
    "tdsAmount" DECIMAL(16,2) NOT NULL,
    "deductionDate" TIMESTAMP(3) NOT NULL,
    "depositDueDate" TIMESTAMP(3) NOT NULL,
    "quarter" TEXT NOT NULL,
    "fiscalYearCode" TEXT NOT NULL,
    "challanId" TEXT,
    "certificateRef" TEXT,
    "sourceModule" TEXT,
    "sourceDocumentId" TEXT,
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DEDUCTED',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinTdsTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTdsChallan" (
    "id" TEXT NOT NULL,
    "challanNumber" TEXT NOT NULL,
    "bsrCode" TEXT,
    "depositDate" TIMESTAMP(3) NOT NULL,
    "quarter" TEXT NOT NULL,
    "fiscalYearCode" TEXT NOT NULL,
    "provisionRef" TEXT NOT NULL,
    "tdsAmount" DECIMAL(16,2) NOT NULL,
    "interestAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lateFeeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalPaid" DECIMAL(16,2) NOT NULL,
    "bankReference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECORDED',
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinTdsChallan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTdsReturn" (
    "id" TEXT NOT NULL,
    "formType" TEXT NOT NULL DEFAULT '26Q',
    "quarter" TEXT NOT NULL,
    "fiscalYearCode" TEXT NOT NULL,
    "totalDeducted" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalDeposited" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "transactionCount" INTEGER NOT NULL DEFAULT 0,
    "preparationStatus" TEXT NOT NULL DEFAULT 'DRAFT_PREPARED',
    "provisionalToken" TEXT,
    "filedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinTdsReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinTcsTransaction" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT,
    "provisionRef" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerPan" TEXT,
    "taxableValue" DECIMAL(16,2) NOT NULL,
    "tcsRate" DECIMAL(6,2) NOT NULL,
    "tcsAmount" DECIMAL(16,2) NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL,
    "depositDueDate" TIMESTAMP(3) NOT NULL,
    "quarter" TEXT NOT NULL,
    "fiscalYearCode" TEXT NOT NULL,
    "challanRef" TEXT,
    "sourceDocumentId" TEXT,
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COLLECTED',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinTcsTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinExpenseCategory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "coaAccountId" TEXT,
    "defaultGstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinExpenseCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinExpense" (
    "id" TEXT NOT NULL,
    "expenseNumber" TEXT NOT NULL,
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "categoryId" TEXT NOT NULL,
    "coaAccountId" TEXT,
    "employeeId" TEXT,
    "departmentId" TEXT,
    "branchId" TEXT,
    "costCenterId" TEXT,
    "amount" DECIMAL(16,2) NOT NULL,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tdsAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPayableAmount" DECIMAL(16,2) NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "description" TEXT NOT NULL,
    "billAttachmentUrl" TEXT,
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "recurringFrequency" TEXT,
    "nextDueDate" TIMESTAMP(3),
    "journalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinExpenseClaim" (
    "id" TEXT NOT NULL,
    "claimNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "hrmExpenseId" TEXT,
    "claimType" TEXT NOT NULL DEFAULT 'BUSINESS',
    "claimDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAmount" DECIMAL(16,2) NOT NULL,
    "advanceAdjustedAmt" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "netRepayableAmount" DECIMAL(16,2) NOT NULL,
    "description" TEXT NOT NULL,
    "receiptUrl" TEXT,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "reimbursementStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "reimbursedAt" TIMESTAMP(3),
    "journalId" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinExpenseClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinAssetCategory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bookMethod" TEXT NOT NULL DEFAULT 'SLM',
    "defaultUsefulLifeYr" INTEGER NOT NULL DEFAULT 5,
    "defaultBookRatePct" DECIMAL(6,2) NOT NULL DEFAULT 18,
    "taxBlockName" TEXT,
    "defaultTaxRatePct" DECIMAL(6,2) NOT NULL DEFAULT 15,
    "assetAccountId" TEXT,
    "depExpenseAccountId" TEXT,
    "accumDepAccountId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinAssetCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinFixedAsset" (
    "id" TEXT NOT NULL,
    "assetCode" TEXT NOT NULL,
    "assetName" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "purchaseDate" TIMESTAMP(3) NOT NULL,
    "putToUseDate" TIMESTAMP(3),
    "purchaseCost" DECIMAL(16,2) NOT NULL,
    "salvageValue" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "supplierId" TEXT,
    "invoiceRef" TEXT,
    "usefulLifeYears" INTEGER NOT NULL DEFAULT 5,
    "depreciationMethod" TEXT NOT NULL DEFAULT 'SLM',
    "depreciationRatePct" DECIMAL(6,2) NOT NULL,
    "taxDepreciationRatePct" DECIMAL(6,2) NOT NULL DEFAULT 15,
    "accumulatedDepreciation" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "taxAccumulatedDep" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currentBookValue" DECIMAL(16,2) NOT NULL,
    "currentTaxWdv" DECIMAL(16,2) NOT NULL,
    "branchId" TEXT,
    "locationText" TEXT,
    "assignedEmployeeId" TEXT,
    "acquisitionJournalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinFixedAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinDepreciationEntry" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "depreciationDate" TIMESTAMP(3) NOT NULL,
    "fiscalYearCode" TEXT NOT NULL,
    "periodCode" TEXT NOT NULL,
    "bookDepreciationAmt" DECIMAL(16,2) NOT NULL,
    "taxDepreciationAmt" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "closingBookValue" DECIMAL(16,2) NOT NULL,
    "closingTaxWdv" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "journalId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinDepreciationEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinAssetDisposal" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "disposalType" TEXT NOT NULL DEFAULT 'SALE',
    "disposalDate" TIMESTAMP(3) NOT NULL,
    "proceedsAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "bookValueAtDisp" DECIMAL(16,2) NOT NULL,
    "gainOrLossAmount" DECIMAL(16,2) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "approvedBy" TEXT,
    "journalId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinAssetDisposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBudget" (
    "id" TEXT NOT NULL,
    "budgetCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "budgetScope" TEXT NOT NULL DEFAULT 'ANNUAL',
    "budgetType" TEXT NOT NULL DEFAULT 'EXPENSE',
    "fiscalYearId" TEXT NOT NULL,
    "branchId" TEXT,
    "departmentId" TEXT,
    "costCenterId" TEXT,
    "totalAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "revisionNumber" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinBudgetEntry" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "periodNumber" INTEGER,
    "allocatedAmt" DECIMAL(16,2) NOT NULL,
    "revisedAmt" DECIMAL(16,2),
    "notes" TEXT,

    CONSTRAINT "FinBudgetEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinApprovalWorkflowRule" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "requireApproval" BOOLEAN NOT NULL DEFAULT true,
    "thresholdAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "enforceMakerCheck" BOOLEAN NOT NULL DEFAULT true,
    "approverRoleName" TEXT NOT NULL DEFAULT 'FINANCE_MANAGER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinApprovalWorkflowRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinApprovalRequest" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "documentNumber" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "requestedBy" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "remarks" TEXT,
    "workspaceId" TEXT,

    CONSTRAINT "FinApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userEmail" TEXT,
    "userName" TEXT,
    "action" TEXT NOT NULL,
    "transactionType" TEXT NOT NULL,
    "transactionNumber" TEXT,
    "entityId" TEXT,
    "previousValues" JSONB DEFAULT '{}',
    "updatedValues" JSONB DEFAULT '{}',
    "ipAddress" TEXT,
    "approvalInfo" JSONB DEFAULT '{}',
    "reversalReference" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinDocumentAttachment" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "filePath" TEXT NOT NULL,
    "uploadedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinDocumentAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinSettings_workspaceId_key" ON "FinSettings"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinFiscalYear_code_key" ON "FinFiscalYear"("code");

-- CreateIndex
CREATE INDEX "FinFiscalYear_status_idx" ON "FinFiscalYear"("status");

-- CreateIndex
CREATE INDEX "FinFiscalYear_isCurrent_idx" ON "FinFiscalYear"("isCurrent");

-- CreateIndex
CREATE INDEX "FinFiscalYear_workspaceId_idx" ON "FinFiscalYear"("workspaceId");

-- CreateIndex
CREATE INDEX "FinAccountingPeriod_startDate_endDate_idx" ON "FinAccountingPeriod"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "FinAccountingPeriod_status_idx" ON "FinAccountingPeriod"("status");

-- CreateIndex
CREATE INDEX "FinAccountingPeriod_workspaceId_idx" ON "FinAccountingPeriod"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinAccountingPeriod_fiscalYearId_periodNumber_key" ON "FinAccountingPeriod"("fiscalYearId", "periodNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FinAccountGroup_code_key" ON "FinAccountGroup"("code");

-- CreateIndex
CREATE INDEX "FinAccountGroup_classification_idx" ON "FinAccountGroup"("classification");

-- CreateIndex
CREATE INDEX "FinAccountGroup_parentId_idx" ON "FinAccountGroup"("parentId");

-- CreateIndex
CREATE INDEX "FinAccountGroup_workspaceId_idx" ON "FinAccountGroup"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinChartOfAccount_code_key" ON "FinChartOfAccount"("code");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_groupId_idx" ON "FinChartOfAccount"("groupId");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_parentId_idx" ON "FinChartOfAccount"("parentId");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_classification_idx" ON "FinChartOfAccount"("classification");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_accountSubType_idx" ON "FinChartOfAccount"("accountSubType");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_branchId_idx" ON "FinChartOfAccount"("branchId");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_isActive_isDeleted_idx" ON "FinChartOfAccount"("isActive", "isDeleted");

-- CreateIndex
CREATE INDEX "FinChartOfAccount_workspaceId_idx" ON "FinChartOfAccount"("workspaceId");

-- CreateIndex
CREATE INDEX "FinOpeningBalance_fiscalYearId_accountId_idx" ON "FinOpeningBalance"("fiscalYearId", "accountId");

-- CreateIndex
CREATE INDEX "FinOpeningBalance_branchId_idx" ON "FinOpeningBalance"("branchId");

-- CreateIndex
CREATE INDEX "FinOpeningBalance_workspaceId_idx" ON "FinOpeningBalance"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinJournal_journalNumber_key" ON "FinJournal"("journalNumber");

-- CreateIndex
CREATE INDEX "FinJournal_journalDate_idx" ON "FinJournal"("journalDate");

-- CreateIndex
CREATE INDEX "FinJournal_fiscalYearId_periodId_idx" ON "FinJournal"("fiscalYearId", "periodId");

-- CreateIndex
CREATE INDEX "FinJournal_voucherType_idx" ON "FinJournal"("voucherType");

-- CreateIndex
CREATE INDEX "FinJournal_status_idx" ON "FinJournal"("status");

-- CreateIndex
CREATE INDEX "FinJournal_branchId_idx" ON "FinJournal"("branchId");

-- CreateIndex
CREATE INDEX "FinJournal_workspaceId_idx" ON "FinJournal"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinJournal_sourceModule_sourceDocumentId_key" ON "FinJournal"("sourceModule", "sourceDocumentId");

-- CreateIndex
CREATE INDEX "FinJournalEntry_journalId_idx" ON "FinJournalEntry"("journalId");

-- CreateIndex
CREATE INDEX "FinJournalEntry_accountId_entryDate_idx" ON "FinJournalEntry"("accountId", "entryDate");

-- CreateIndex
CREATE INDEX "FinJournalEntry_branchId_idx" ON "FinJournalEntry"("branchId");

-- CreateIndex
CREATE INDEX "FinJournalEntry_costCenterId_idx" ON "FinJournalEntry"("costCenterId");

-- CreateIndex
CREATE INDEX "FinJournalEntry_partyType_partyId_idx" ON "FinJournalEntry"("partyType", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "FinVoucher_voucherNumber_key" ON "FinVoucher"("voucherNumber");

-- CreateIndex
CREATE INDEX "FinVoucher_voucherType_status_idx" ON "FinVoucher"("voucherType", "status");

-- CreateIndex
CREATE INDEX "FinVoucher_voucherDate_idx" ON "FinVoucher"("voucherDate");

-- CreateIndex
CREATE INDEX "FinVoucher_fiscalYearId_periodId_idx" ON "FinVoucher"("fiscalYearId", "periodId");

-- CreateIndex
CREATE INDEX "FinVoucher_branchId_idx" ON "FinVoucher"("branchId");

-- CreateIndex
CREATE INDEX "FinVoucher_workspaceId_idx" ON "FinVoucher"("workspaceId");

-- CreateIndex
CREATE INDEX "FinVoucherEntry_voucherId_idx" ON "FinVoucherEntry"("voucherId");

-- CreateIndex
CREATE INDEX "FinVoucherEntry_accountId_idx" ON "FinVoucherEntry"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "FinPayable_payableNumber_key" ON "FinPayable"("payableNumber");

-- CreateIndex
CREATE INDEX "FinPayable_supplierId_status_idx" ON "FinPayable"("supplierId", "status");

-- CreateIndex
CREATE INDEX "FinPayable_purchaseInvoiceId_idx" ON "FinPayable"("purchaseInvoiceId");

-- CreateIndex
CREATE INDEX "FinPayable_dueDate_idx" ON "FinPayable"("dueDate");

-- CreateIndex
CREATE INDEX "FinPayable_workspaceId_idx" ON "FinPayable"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinSupplierPayment_paymentNumber_key" ON "FinSupplierPayment"("paymentNumber");

-- CreateIndex
CREATE INDEX "FinSupplierPayment_supplierId_status_idx" ON "FinSupplierPayment"("supplierId", "status");

-- CreateIndex
CREATE INDEX "FinSupplierPayment_paymentDate_idx" ON "FinSupplierPayment"("paymentDate");

-- CreateIndex
CREATE INDEX "FinSupplierPayment_workspaceId_idx" ON "FinSupplierPayment"("workspaceId");

-- CreateIndex
CREATE INDEX "FinPaymentAllocation_paymentId_idx" ON "FinPaymentAllocation"("paymentId");

-- CreateIndex
CREATE INDEX "FinPaymentAllocation_payableId_idx" ON "FinPaymentAllocation"("payableId");

-- CreateIndex
CREATE UNIQUE INDEX "FinReceivable_receivableNumber_key" ON "FinReceivable"("receivableNumber");

-- CreateIndex
CREATE INDEX "FinReceivable_customerId_status_idx" ON "FinReceivable"("customerId", "status");

-- CreateIndex
CREATE INDEX "FinReceivable_salesInvoiceId_idx" ON "FinReceivable"("salesInvoiceId");

-- CreateIndex
CREATE INDEX "FinReceivable_dueDate_idx" ON "FinReceivable"("dueDate");

-- CreateIndex
CREATE INDEX "FinReceivable_workspaceId_idx" ON "FinReceivable"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinCustomerReceipt_receiptNumber_key" ON "FinCustomerReceipt"("receiptNumber");

-- CreateIndex
CREATE INDEX "FinCustomerReceipt_customerId_status_idx" ON "FinCustomerReceipt"("customerId", "status");

-- CreateIndex
CREATE INDEX "FinCustomerReceipt_receiptDate_idx" ON "FinCustomerReceipt"("receiptDate");

-- CreateIndex
CREATE INDEX "FinCustomerReceipt_workspaceId_idx" ON "FinCustomerReceipt"("workspaceId");

-- CreateIndex
CREATE INDEX "FinReceiptAllocation_receiptId_idx" ON "FinReceiptAllocation"("receiptId");

-- CreateIndex
CREATE INDEX "FinReceiptAllocation_receivableId_idx" ON "FinReceiptAllocation"("receivableId");

-- CreateIndex
CREATE INDEX "FinBankAccount_coaAccountId_idx" ON "FinBankAccount"("coaAccountId");

-- CreateIndex
CREATE INDEX "FinBankAccount_branchId_idx" ON "FinBankAccount"("branchId");

-- CreateIndex
CREATE INDEX "FinBankAccount_status_idx" ON "FinBankAccount"("status");

-- CreateIndex
CREATE INDEX "FinBankAccount_workspaceId_idx" ON "FinBankAccount"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinCashAccount_code_key" ON "FinCashAccount"("code");

-- CreateIndex
CREATE INDEX "FinCashAccount_coaAccountId_idx" ON "FinCashAccount"("coaAccountId");

-- CreateIndex
CREATE INDEX "FinCashAccount_branchId_idx" ON "FinCashAccount"("branchId");

-- CreateIndex
CREATE INDEX "FinCashAccount_workspaceId_idx" ON "FinCashAccount"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinBankTransaction_transactionNumber_key" ON "FinBankTransaction"("transactionNumber");

-- CreateIndex
CREATE INDEX "FinBankTransaction_bankAccountId_transactionDate_idx" ON "FinBankTransaction"("bankAccountId", "transactionDate");

-- CreateIndex
CREATE INDEX "FinBankTransaction_isReconciled_idx" ON "FinBankTransaction"("isReconciled");

-- CreateIndex
CREATE INDEX "FinBankTransaction_workspaceId_idx" ON "FinBankTransaction"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinBankReconciliation_reconciliationNumber_key" ON "FinBankReconciliation"("reconciliationNumber");

-- CreateIndex
CREATE INDEX "FinBankReconciliation_bankAccountId_status_idx" ON "FinBankReconciliation"("bankAccountId", "status");

-- CreateIndex
CREATE INDEX "FinBankReconciliation_workspaceId_idx" ON "FinBankReconciliation"("workspaceId");

-- CreateIndex
CREATE INDEX "FinBankStatementLine_reconciliationId_matchStatus_idx" ON "FinBankStatementLine"("reconciliationId", "matchStatus");

-- CreateIndex
CREATE INDEX "FinCheque_status_chequeDate_idx" ON "FinCheque"("status", "chequeDate");

-- CreateIndex
CREATE INDEX "FinCheque_workspaceId_idx" ON "FinCheque"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinCheque_bankAccountId_chequeNumber_direction_key" ON "FinCheque"("bankAccountId", "chequeNumber", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "FinTaxRate_code_key" ON "FinTaxRate"("code");

-- CreateIndex
CREATE INDEX "FinTaxRate_taxType_isActive_idx" ON "FinTaxRate"("taxType", "isActive");

-- CreateIndex
CREATE INDEX "FinTaxRate_hsnSacCode_idx" ON "FinTaxRate"("hsnSacCode");

-- CreateIndex
CREATE INDEX "FinGstTransaction_direction_returnPeriod_idx" ON "FinGstTransaction"("direction", "returnPeriod");

-- CreateIndex
CREATE INDEX "FinGstTransaction_supplyType_idx" ON "FinGstTransaction"("supplyType");

-- CreateIndex
CREATE INDEX "FinGstTransaction_gstr2bStatus_idx" ON "FinGstTransaction"("gstr2bStatus");

-- CreateIndex
CREATE INDEX "FinGstTransaction_sourceModule_sourceDocumentId_idx" ON "FinGstTransaction"("sourceModule", "sourceDocumentId");

-- CreateIndex
CREATE INDEX "FinGstTransaction_workspaceId_idx" ON "FinGstTransaction"("workspaceId");

-- CreateIndex
CREATE INDEX "FinGstReconciliation_returnPeriod_returnType_idx" ON "FinGstReconciliation"("returnPeriod", "returnType");

-- CreateIndex
CREATE UNIQUE INDEX "FinEInvoiceRecord_invoiceNumber_key" ON "FinEInvoiceRecord"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FinEWayBillRecord_ewayBillNumber_key" ON "FinEWayBillRecord"("ewayBillNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FinTdsRule_ruleCode_key" ON "FinTdsRule"("ruleCode");

-- CreateIndex
CREATE INDEX "FinTdsRule_taxType_paymentCategory_effectiveFrom_idx" ON "FinTdsRule"("taxType", "paymentCategory", "effectiveFrom");

-- CreateIndex
CREATE INDEX "FinTdsRule_isActive_idx" ON "FinTdsRule"("isActive");

-- CreateIndex
CREATE INDEX "FinTdsTransaction_direction_quarter_fiscalYearCode_idx" ON "FinTdsTransaction"("direction", "quarter", "fiscalYearCode");

-- CreateIndex
CREATE INDEX "FinTdsTransaction_status_idx" ON "FinTdsTransaction"("status");

-- CreateIndex
CREATE INDEX "FinTdsTransaction_workspaceId_idx" ON "FinTdsTransaction"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinTdsChallan_challanNumber_key" ON "FinTdsChallan"("challanNumber");

-- CreateIndex
CREATE INDEX "FinTdsChallan_quarter_fiscalYearCode_idx" ON "FinTdsChallan"("quarter", "fiscalYearCode");

-- CreateIndex
CREATE INDEX "FinTcsTransaction_quarter_fiscalYearCode_idx" ON "FinTcsTransaction"("quarter", "fiscalYearCode");

-- CreateIndex
CREATE UNIQUE INDEX "FinExpenseCategory_code_key" ON "FinExpenseCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "FinExpense_expenseNumber_key" ON "FinExpense"("expenseNumber");

-- CreateIndex
CREATE INDEX "FinExpense_categoryId_expenseDate_idx" ON "FinExpense"("categoryId", "expenseDate");

-- CreateIndex
CREATE INDEX "FinExpense_branchId_departmentId_idx" ON "FinExpense"("branchId", "departmentId");

-- CreateIndex
CREATE INDEX "FinExpense_status_idx" ON "FinExpense"("status");

-- CreateIndex
CREATE INDEX "FinExpense_workspaceId_idx" ON "FinExpense"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinExpenseClaim_claimNumber_key" ON "FinExpenseClaim"("claimNumber");

-- CreateIndex
CREATE INDEX "FinExpenseClaim_employeeId_approvalStatus_idx" ON "FinExpenseClaim"("employeeId", "approvalStatus");

-- CreateIndex
CREATE INDEX "FinExpenseClaim_workspaceId_idx" ON "FinExpenseClaim"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FinAssetCategory_code_key" ON "FinAssetCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "FinFixedAsset_assetCode_key" ON "FinFixedAsset"("assetCode");

-- CreateIndex
CREATE INDEX "FinFixedAsset_categoryId_status_idx" ON "FinFixedAsset"("categoryId", "status");

-- CreateIndex
CREATE INDEX "FinFixedAsset_branchId_idx" ON "FinFixedAsset"("branchId");

-- CreateIndex
CREATE INDEX "FinFixedAsset_workspaceId_idx" ON "FinFixedAsset"("workspaceId");

-- CreateIndex
CREATE INDEX "FinDepreciationEntry_fiscalYearCode_periodCode_idx" ON "FinDepreciationEntry"("fiscalYearCode", "periodCode");

-- CreateIndex
CREATE UNIQUE INDEX "FinDepreciationEntry_assetId_periodCode_key" ON "FinDepreciationEntry"("assetId", "periodCode");

-- CreateIndex
CREATE UNIQUE INDEX "FinBudget_budgetCode_key" ON "FinBudget"("budgetCode");

-- CreateIndex
CREATE INDEX "FinBudget_fiscalYearId_budgetScope_status_idx" ON "FinBudget"("fiscalYearId", "budgetScope", "status");

-- CreateIndex
CREATE INDEX "FinBudget_branchId_departmentId_idx" ON "FinBudget"("branchId", "departmentId");

-- CreateIndex
CREATE INDEX "FinBudget_workspaceId_idx" ON "FinBudget"("workspaceId");

-- CreateIndex
CREATE INDEX "FinBudgetEntry_budgetId_accountId_idx" ON "FinBudgetEntry"("budgetId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "FinApprovalWorkflowRule_entityType_key" ON "FinApprovalWorkflowRule"("entityType");

-- CreateIndex
CREATE INDEX "FinApprovalRequest_entityType_entityId_idx" ON "FinApprovalRequest"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "FinApprovalRequest_status_idx" ON "FinApprovalRequest"("status");

-- CreateIndex
CREATE INDEX "FinApprovalRequest_workspaceId_idx" ON "FinApprovalRequest"("workspaceId");

-- CreateIndex
CREATE INDEX "FinAuditLog_transactionType_entityId_idx" ON "FinAuditLog"("transactionType", "entityId");

-- CreateIndex
CREATE INDEX "FinAuditLog_userId_idx" ON "FinAuditLog"("userId");

-- CreateIndex
CREATE INDEX "FinAuditLog_createdAt_idx" ON "FinAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "FinAuditLog_workspaceId_idx" ON "FinAuditLog"("workspaceId");

-- CreateIndex
CREATE INDEX "FinDocumentAttachment_entityType_entityId_idx" ON "FinDocumentAttachment"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "FinAccountingPeriod" ADD CONSTRAINT "FinAccountingPeriod_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FinFiscalYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAccountGroup" ADD CONSTRAINT "FinAccountGroup_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "FinAccountGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinChartOfAccount" ADD CONSTRAINT "FinChartOfAccount_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "FinAccountGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinChartOfAccount" ADD CONSTRAINT "FinChartOfAccount_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinChartOfAccount" ADD CONSTRAINT "FinChartOfAccount_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinChartOfAccount" ADD CONSTRAINT "FinChartOfAccount_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinOpeningBalance" ADD CONSTRAINT "FinOpeningBalance_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FinFiscalYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinOpeningBalance" ADD CONSTRAINT "FinOpeningBalance_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinOpeningBalance" ADD CONSTRAINT "FinOpeningBalance_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinOpeningBalance" ADD CONSTRAINT "FinOpeningBalance_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournal" ADD CONSTRAINT "FinJournal_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FinFiscalYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournal" ADD CONSTRAINT "FinJournal_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "FinAccountingPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournal" ADD CONSTRAINT "FinJournal_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournalEntry" ADD CONSTRAINT "FinJournalEntry_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournalEntry" ADD CONSTRAINT "FinJournalEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournalEntry" ADD CONSTRAINT "FinJournalEntry_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinJournalEntry" ADD CONSTRAINT "FinJournalEntry_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucher" ADD CONSTRAINT "FinVoucher_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FinFiscalYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucher" ADD CONSTRAINT "FinVoucher_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "FinAccountingPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucher" ADD CONSTRAINT "FinVoucher_primaryAccountId_fkey" FOREIGN KEY ("primaryAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucher" ADD CONSTRAINT "FinVoucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucher" ADD CONSTRAINT "FinVoucher_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucherEntry" ADD CONSTRAINT "FinVoucherEntry_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "FinVoucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucherEntry" ADD CONSTRAINT "FinVoucherEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucherEntry" ADD CONSTRAINT "FinVoucherEntry_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinVoucherEntry" ADD CONSTRAINT "FinVoucherEntry_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPayable" ADD CONSTRAINT "FinPayable_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPayable" ADD CONSTRAINT "FinPayable_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "InvPurchaseInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPayable" ADD CONSTRAINT "FinPayable_purchaseReturnId_fkey" FOREIGN KEY ("purchaseReturnId") REFERENCES "InvPurchaseReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPayable" ADD CONSTRAINT "FinPayable_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPayable" ADD CONSTRAINT "FinPayable_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinSupplierPayment" ADD CONSTRAINT "FinSupplierPayment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinSupplierPayment" ADD CONSTRAINT "FinSupplierPayment_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinBankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinSupplierPayment" ADD CONSTRAINT "FinSupplierPayment_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "FinCashAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinSupplierPayment" ADD CONSTRAINT "FinSupplierPayment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinSupplierPayment" ADD CONSTRAINT "FinSupplierPayment_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPaymentAllocation" ADD CONSTRAINT "FinPaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "FinSupplierPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinPaymentAllocation" ADD CONSTRAINT "FinPaymentAllocation_payableId_fkey" FOREIGN KEY ("payableId") REFERENCES "FinPayable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceivable" ADD CONSTRAINT "FinReceivable_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceivable" ADD CONSTRAINT "FinReceivable_salesInvoiceId_fkey" FOREIGN KEY ("salesInvoiceId") REFERENCES "InvSalesInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceivable" ADD CONSTRAINT "FinReceivable_salesReturnId_fkey" FOREIGN KEY ("salesReturnId") REFERENCES "InvSalesReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceivable" ADD CONSTRAINT "FinReceivable_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceivable" ADD CONSTRAINT "FinReceivable_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCustomerReceipt" ADD CONSTRAINT "FinCustomerReceipt_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCustomerReceipt" ADD CONSTRAINT "FinCustomerReceipt_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinBankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCustomerReceipt" ADD CONSTRAINT "FinCustomerReceipt_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "FinCashAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCustomerReceipt" ADD CONSTRAINT "FinCustomerReceipt_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCustomerReceipt" ADD CONSTRAINT "FinCustomerReceipt_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceiptAllocation" ADD CONSTRAINT "FinReceiptAllocation_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "FinCustomerReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinReceiptAllocation" ADD CONSTRAINT "FinReceiptAllocation_receivableId_fkey" FOREIGN KEY ("receivableId") REFERENCES "FinReceivable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankAccount" ADD CONSTRAINT "FinBankAccount_coaAccountId_fkey" FOREIGN KEY ("coaAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankAccount" ADD CONSTRAINT "FinBankAccount_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCashAccount" ADD CONSTRAINT "FinCashAccount_coaAccountId_fkey" FOREIGN KEY ("coaAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCashAccount" ADD CONSTRAINT "FinCashAccount_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCashAccount" ADD CONSTRAINT "FinCashAccount_custodianEmployeeId_fkey" FOREIGN KEY ("custodianEmployeeId") REFERENCES "HrmEmployee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankTransaction" ADD CONSTRAINT "FinBankTransaction_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankTransaction" ADD CONSTRAINT "FinBankTransaction_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankReconciliation" ADD CONSTRAINT "FinBankReconciliation_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBankStatementLine" ADD CONSTRAINT "FinBankStatementLine_reconciliationId_fkey" FOREIGN KEY ("reconciliationId") REFERENCES "FinBankReconciliation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinCheque" ADD CONSTRAINT "FinCheque_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinGstTransaction" ADD CONSTRAINT "FinGstTransaction_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinTdsTransaction" ADD CONSTRAINT "FinTdsTransaction_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "FinTdsRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinTdsTransaction" ADD CONSTRAINT "FinTdsTransaction_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "FinTdsChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinTdsTransaction" ADD CONSTRAINT "FinTdsTransaction_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinTcsTransaction" ADD CONSTRAINT "FinTcsTransaction_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "FinTdsRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinTcsTransaction" ADD CONSTRAINT "FinTcsTransaction_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpenseCategory" ADD CONSTRAINT "FinExpenseCategory_coaAccountId_fkey" FOREIGN KEY ("coaAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_coaAccountId_fkey" FOREIGN KEY ("coaAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "HrmDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpense" ADD CONSTRAINT "FinExpense_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinExpenseClaim" ADD CONSTRAINT "FinExpenseClaim_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAssetCategory" ADD CONSTRAINT "FinAssetCategory_assetAccountId_fkey" FOREIGN KEY ("assetAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAssetCategory" ADD CONSTRAINT "FinAssetCategory_depExpenseAccountId_fkey" FOREIGN KEY ("depExpenseAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAssetCategory" ADD CONSTRAINT "FinAssetCategory_accumDepAccountId_fkey" FOREIGN KEY ("accumDepAccountId") REFERENCES "FinChartOfAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinFixedAsset" ADD CONSTRAINT "FinFixedAsset_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinAssetCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinFixedAsset" ADD CONSTRAINT "FinFixedAsset_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinFixedAsset" ADD CONSTRAINT "FinFixedAsset_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinFixedAsset" ADD CONSTRAINT "FinFixedAsset_assignedEmployeeId_fkey" FOREIGN KEY ("assignedEmployeeId") REFERENCES "HrmEmployee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinDepreciationEntry" ADD CONSTRAINT "FinDepreciationEntry_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "FinFixedAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinDepreciationEntry" ADD CONSTRAINT "FinDepreciationEntry_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAssetDisposal" ADD CONSTRAINT "FinAssetDisposal_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "FinFixedAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinAssetDisposal" ADD CONSTRAINT "FinAssetDisposal_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FinJournal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudget" ADD CONSTRAINT "FinBudget_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FinFiscalYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudget" ADD CONSTRAINT "FinBudget_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudget" ADD CONSTRAINT "FinBudget_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "HrmDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudget" ADD CONSTRAINT "FinBudget_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudgetEntry" ADD CONSTRAINT "FinBudgetEntry_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "FinBudget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinBudgetEntry" ADD CONSTRAINT "FinBudgetEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinChartOfAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

