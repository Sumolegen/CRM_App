-- CreateTable
CREATE TABLE "InvCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "parentId" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvBrand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvBrand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvUnitOfMeasurement" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "unitType" TEXT NOT NULL DEFAULT 'COUNT',
    "baseUnitId" TEXT,
    "conversionFactor" DECIMAL(14,4) NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvUnitOfMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvWarehouse" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "branchId" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pinCode" TEXT,
    "gstin" TEXT,
    "contactPerson" TEXT,
    "contactNumber" TEXT,
    "email" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvWarehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvWarehouseLocation" (
    "id" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "rack" TEXT NOT NULL,
    "shelf" TEXT NOT NULL,
    "bin" TEXT NOT NULL,
    "locationCode" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvWarehouseLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvProduct" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "barcode" TEXT,
    "qrCodeData" TEXT,
    "description" TEXT,
    "imageUrl" TEXT,
    "imageFileId" TEXT,
    "categoryId" TEXT NOT NULL,
    "subcategoryId" TEXT,
    "brandId" TEXT,
    "unitId" TEXT NOT NULL,
    "modelNumber" TEXT,
    "hsnCode" TEXT,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "taxInclusive" BOOLEAN NOT NULL DEFAULT false,
    "purchasePrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sellingPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mrp" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "minStockLevel" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "maxStockLevel" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reorderLevel" DECIMAL(14,3) NOT NULL DEFAULT 10,
    "trackBatch" BOOLEAN NOT NULL DEFAULT false,
    "trackSerial" BOOLEAN NOT NULL DEFAULT false,
    "trackExpiry" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSupplier" (
    "id" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "supplierCode" TEXT NOT NULL,
    "contactPerson" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pinCode" TEXT,
    "gstin" TEXT,
    "panNumber" TEXT,
    "paymentTerms" TEXT DEFAULT 'NET_30',
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "erpVendorId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSupplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvCustomerProfile" (
    "id" TEXT NOT NULL,
    "customerCode" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "organizationId" TEXT,
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pinCode" TEXT,
    "gstin" TEXT,
    "panNumber" TEXT,
    "creditLimit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentTerms" TEXT DEFAULT 'IMMEDIATE',
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvCustomerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSettings" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "valuationMethod" TEXT NOT NULL DEFAULT 'FIFO',
    "defaultWarehouseId" TEXT,
    "defaultUnitId" TEXT,
    "defaultGstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "defaultCompanyState" TEXT NOT NULL DEFAULT 'Tamil Nadu',
    "autoGenerateSku" BOOLEAN NOT NULL DEFAULT true,
    "skuPrefix" TEXT NOT NULL DEFAULT 'SKU-',
    "barcodePrefix" TEXT NOT NULL DEFAULT '890',
    "allowNegativeStock" BOOLEAN NOT NULL DEFAULT false,
    "requirePurchaseApproval" BOOLEAN NOT NULL DEFAULT true,
    "requireTransferApproval" BOOLEAN NOT NULL DEFAULT true,
    "requireAdjustmentApproval" BOOLEAN NOT NULL DEFAULT true,
    "lowStockAlertThresholdPct" INTEGER NOT NULL DEFAULT 20,
    "expiryAlertDays" INTEGER NOT NULL DEFAULT 30,
    "poNumberPrefix" TEXT NOT NULL DEFAULT 'PO-',
    "grnNumberPrefix" TEXT NOT NULL DEFAULT 'GRN-',
    "soNumberPrefix" TEXT NOT NULL DEFAULT 'SO-',
    "transferNumberPrefix" TEXT NOT NULL DEFAULT 'STR-',
    "adjustmentNumberPrefix" TEXT NOT NULL DEFAULT 'ADJ-',
    "financialYearStartMonth" INTEGER NOT NULL DEFAULT 4,
    "financialYearLabel" TEXT NOT NULL DEFAULT '2026-27',
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseRequisition" (
    "id" TEXT NOT NULL,
    "requisitionNumber" TEXT NOT NULL,
    "requisitionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestedBy" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "requiredDate" TIMESTAMP(3),
    "reason" TEXT,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvPurchaseRequisition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseRequisitionItem" (
    "id" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "remarks" TEXT,

    CONSTRAINT "InvPurchaseRequisitionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseOrder" (
    "id" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "requisitionId" TEXT,
    "poDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDeliveryDate" TIMESTAMP(3),
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentTerms" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvPurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "receivedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "InvPurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvGoodsReceiptNote" (
    "id" TEXT NOT NULL,
    "grnNumber" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "supplierId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "qualityInspectionStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "remarks" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvGoodsReceiptNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvGrnItem" (
    "id" TEXT NOT NULL,
    "grnId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "orderedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "receivedQty" DECIMAL(14,3) NOT NULL,
    "acceptedQty" DECIMAL(14,3) NOT NULL,
    "rejectedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unitCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "batchNumber" TEXT,
    "mfgDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "serialNumbers" JSONB DEFAULT '[]',
    "locationId" TEXT,
    "remarks" TEXT,

    CONSTRAINT "InvGrnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseInvoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "supplierInvoiceNumber" TEXT NOT NULL,
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "purchaseOrderId" TEXT,
    "grnId" TEXT,
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "attachmentUrl" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvPurchaseInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseReturn" (
    "id" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "grnId" TEXT,
    "purchaseInvoiceId" TEXT,
    "warehouseId" TEXT NOT NULL,
    "returnDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "taxAdjustmentAmt" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalReturnAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "debitNoteNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvPurchaseReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvPurchaseReturnItem" (
    "id" TEXT NOT NULL,
    "purchaseReturnId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "returnQty" DECIMAL(14,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "batchNumber" TEXT,

    CONSTRAINT "InvPurchaseReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSalesOrder" (
    "id" TEXT NOT NULL,
    "salesOrderNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDeliveryDate" TIMESTAMP(3),
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentTerms" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSalesOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSalesOrderItem" (
    "id" TEXT NOT NULL,
    "salesOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "dispatchedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "InvSalesOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvDeliveryChallan" (
    "id" TEXT NOT NULL,
    "challanNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "salesOrderId" TEXT,
    "warehouseId" TEXT NOT NULL,
    "dispatchDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transportDetails" TEXT,
    "vehicleNumber" TEXT,
    "ewayBillRef" TEXT,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "dispatchedBy" TEXT,
    "dispatchedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvDeliveryChallan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvDeliveryChallanItem" (
    "id" TEXT NOT NULL,
    "deliveryChallanId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "batchNumber" TEXT,
    "serialNumbers" JSONB DEFAULT '[]',
    "locationId" TEXT,

    CONSTRAINT "InvDeliveryChallanItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSalesInvoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "salesOrderId" TEXT,
    "deliveryChallanId" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "ewayBillRef" TEXT,
    "lineItemsJson" JSONB DEFAULT '[]',
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSalesInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSalesReturn" (
    "id" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "salesInvoiceId" TEXT,
    "warehouseId" TEXT NOT NULL,
    "returnDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "condition" TEXT NOT NULL DEFAULT 'GOOD',
    "restockDecision" TEXT NOT NULL DEFAULT 'RESTOCK',
    "taxAdjustmentAmt" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalReturnAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "creditNoteNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "postedBy" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSalesReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSalesReturnItem" (
    "id" TEXT NOT NULL,
    "salesReturnId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "returnQty" DECIMAL(14,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "batchNumber" TEXT,

    CONSTRAINT "InvSalesReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockBalance" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "openingStock" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "totalInward" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "totalOutward" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "physicalQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reservedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "damagedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "inTransitQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "availableQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "weightedAvgCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lastMovedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvStockBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvLocationStockBalance" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvLocationStockBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockLedger" (
    "id" TEXT NOT NULL,
    "transactionNumber" TEXT NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transactionType" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "locationId" TEXT,
    "batchId" TEXT,
    "inwardQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "outwardQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "runningBalance" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "referenceType" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "remarks" TEXT,
    "createdBy" TEXT,
    "approvedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvStockLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockTransfer" (
    "id" TEXT NOT NULL,
    "transferNumber" TEXT NOT NULL,
    "sourceWarehouseId" TEXT NOT NULL,
    "destinationWarehouseId" TEXT NOT NULL,
    "transferDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedArrivalDate" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "approvedBy" TEXT,
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvStockTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockTransferItem" (
    "id" TEXT NOT NULL,
    "stockTransferId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "dispatchedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "receivedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "batchNumber" TEXT,

    CONSTRAINT "InvStockTransferItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockAdjustment" (
    "id" TEXT NOT NULL,
    "adjustmentNumber" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "adjustmentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adjustmentType" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvStockAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockAdjustmentItem" (
    "id" TEXT NOT NULL,
    "stockAdjustmentId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "systemQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "countedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "varianceQty" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "batchNumber" TEXT,
    "notes" TEXT,

    CONSTRAINT "InvStockAdjustmentItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvStockReservation" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "referenceType" TEXT NOT NULL DEFAULT 'SALES_ORDER',
    "referenceId" TEXT NOT NULL,
    "reservedQty" DECIMAL(14,3) NOT NULL,
    "releasedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "reservedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvStockReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvBatch" (
    "id" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "supplierId" TEXT,
    "grnId" TEXT,
    "mfgDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "receivedQty" DECIMAL(14,3) NOT NULL,
    "availableQty" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvSerialNumber" (
    "id" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT,
    "batchId" TEXT,
    "purchaseRef" TEXT,
    "saleRef" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_STOCK',
    "warrantyMonths" INTEGER DEFAULT 12,
    "warrantyExpiryDate" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvSerialNumber_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvValuationLayer" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'FIFO',
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initialQty" DECIMAL(14,3) NOT NULL,
    "remainingQty" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,2) NOT NULL,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvValuationLayer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InvCategory_code_key" ON "InvCategory"("code");

-- CreateIndex
CREATE INDEX "InvCategory_parentId_idx" ON "InvCategory"("parentId");

-- CreateIndex
CREATE INDEX "InvCategory_status_idx" ON "InvCategory"("status");

-- CreateIndex
CREATE INDEX "InvCategory_isDeleted_idx" ON "InvCategory"("isDeleted");

-- CreateIndex
CREATE INDEX "InvCategory_workspaceId_idx" ON "InvCategory"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvBrand_code_key" ON "InvBrand"("code");

-- CreateIndex
CREATE INDEX "InvBrand_status_idx" ON "InvBrand"("status");

-- CreateIndex
CREATE INDEX "InvBrand_isDeleted_idx" ON "InvBrand"("isDeleted");

-- CreateIndex
CREATE INDEX "InvBrand_workspaceId_idx" ON "InvBrand"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvUnitOfMeasurement_symbol_key" ON "InvUnitOfMeasurement"("symbol");

-- CreateIndex
CREATE INDEX "InvUnitOfMeasurement_unitType_idx" ON "InvUnitOfMeasurement"("unitType");

-- CreateIndex
CREATE INDEX "InvUnitOfMeasurement_status_idx" ON "InvUnitOfMeasurement"("status");

-- CreateIndex
CREATE INDEX "InvUnitOfMeasurement_isDeleted_idx" ON "InvUnitOfMeasurement"("isDeleted");

-- CreateIndex
CREATE INDEX "InvUnitOfMeasurement_workspaceId_idx" ON "InvUnitOfMeasurement"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvWarehouse_code_key" ON "InvWarehouse"("code");

-- CreateIndex
CREATE INDEX "InvWarehouse_branchId_idx" ON "InvWarehouse"("branchId");

-- CreateIndex
CREATE INDEX "InvWarehouse_state_idx" ON "InvWarehouse"("state");

-- CreateIndex
CREATE INDEX "InvWarehouse_status_idx" ON "InvWarehouse"("status");

-- CreateIndex
CREATE INDEX "InvWarehouse_isDeleted_idx" ON "InvWarehouse"("isDeleted");

-- CreateIndex
CREATE INDEX "InvWarehouse_workspaceId_idx" ON "InvWarehouse"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvWarehouseLocation_locationCode_key" ON "InvWarehouseLocation"("locationCode");

-- CreateIndex
CREATE INDEX "InvWarehouseLocation_warehouseId_idx" ON "InvWarehouseLocation"("warehouseId");

-- CreateIndex
CREATE INDEX "InvWarehouseLocation_zone_idx" ON "InvWarehouseLocation"("zone");

-- CreateIndex
CREATE INDEX "InvWarehouseLocation_status_idx" ON "InvWarehouseLocation"("status");

-- CreateIndex
CREATE INDEX "InvWarehouseLocation_isDeleted_idx" ON "InvWarehouseLocation"("isDeleted");

-- CreateIndex
CREATE INDEX "InvWarehouseLocation_workspaceId_idx" ON "InvWarehouseLocation"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvProduct_sku_key" ON "InvProduct"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "InvProduct_productCode_key" ON "InvProduct"("productCode");

-- CreateIndex
CREATE UNIQUE INDEX "InvProduct_barcode_key" ON "InvProduct"("barcode");

-- CreateIndex
CREATE INDEX "InvProduct_categoryId_idx" ON "InvProduct"("categoryId");

-- CreateIndex
CREATE INDEX "InvProduct_subcategoryId_idx" ON "InvProduct"("subcategoryId");

-- CreateIndex
CREATE INDEX "InvProduct_brandId_idx" ON "InvProduct"("brandId");

-- CreateIndex
CREATE INDEX "InvProduct_unitId_idx" ON "InvProduct"("unitId");

-- CreateIndex
CREATE INDEX "InvProduct_hsnCode_idx" ON "InvProduct"("hsnCode");

-- CreateIndex
CREATE INDEX "InvProduct_status_idx" ON "InvProduct"("status");

-- CreateIndex
CREATE INDEX "InvProduct_isDeleted_idx" ON "InvProduct"("isDeleted");

-- CreateIndex
CREATE INDEX "InvProduct_workspaceId_idx" ON "InvProduct"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSupplier_supplierCode_key" ON "InvSupplier"("supplierCode");

-- CreateIndex
CREATE INDEX "InvSupplier_gstin_idx" ON "InvSupplier"("gstin");

-- CreateIndex
CREATE INDEX "InvSupplier_status_idx" ON "InvSupplier"("status");

-- CreateIndex
CREATE INDEX "InvSupplier_isDeleted_idx" ON "InvSupplier"("isDeleted");

-- CreateIndex
CREATE INDEX "InvSupplier_workspaceId_idx" ON "InvSupplier"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvCustomerProfile_customerCode_key" ON "InvCustomerProfile"("customerCode");

-- CreateIndex
CREATE UNIQUE INDEX "InvCustomerProfile_contactId_key" ON "InvCustomerProfile"("contactId");

-- CreateIndex
CREATE INDEX "InvCustomerProfile_organizationId_idx" ON "InvCustomerProfile"("organizationId");

-- CreateIndex
CREATE INDEX "InvCustomerProfile_gstin_idx" ON "InvCustomerProfile"("gstin");

-- CreateIndex
CREATE INDEX "InvCustomerProfile_status_idx" ON "InvCustomerProfile"("status");

-- CreateIndex
CREATE INDEX "InvCustomerProfile_isDeleted_idx" ON "InvCustomerProfile"("isDeleted");

-- CreateIndex
CREATE INDEX "InvCustomerProfile_workspaceId_idx" ON "InvCustomerProfile"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSettings_workspaceId_key" ON "InvSettings"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvPurchaseRequisition_requisitionNumber_key" ON "InvPurchaseRequisition"("requisitionNumber");

-- CreateIndex
CREATE INDEX "InvPurchaseRequisition_warehouseId_idx" ON "InvPurchaseRequisition"("warehouseId");

-- CreateIndex
CREATE INDEX "InvPurchaseRequisition_approvalStatus_idx" ON "InvPurchaseRequisition"("approvalStatus");

-- CreateIndex
CREATE INDEX "InvPurchaseRequisition_workspaceId_idx" ON "InvPurchaseRequisition"("workspaceId");

-- CreateIndex
CREATE INDEX "InvPurchaseRequisitionItem_requisitionId_idx" ON "InvPurchaseRequisitionItem"("requisitionId");

-- CreateIndex
CREATE INDEX "InvPurchaseRequisitionItem_productId_idx" ON "InvPurchaseRequisitionItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvPurchaseOrder_poNumber_key" ON "InvPurchaseOrder"("poNumber");

-- CreateIndex
CREATE INDEX "InvPurchaseOrder_supplierId_idx" ON "InvPurchaseOrder"("supplierId");

-- CreateIndex
CREATE INDEX "InvPurchaseOrder_warehouseId_idx" ON "InvPurchaseOrder"("warehouseId");

-- CreateIndex
CREATE INDEX "InvPurchaseOrder_status_idx" ON "InvPurchaseOrder"("status");

-- CreateIndex
CREATE INDEX "InvPurchaseOrder_poDate_idx" ON "InvPurchaseOrder"("poDate");

-- CreateIndex
CREATE INDEX "InvPurchaseOrder_workspaceId_idx" ON "InvPurchaseOrder"("workspaceId");

-- CreateIndex
CREATE INDEX "InvPurchaseOrderItem_purchaseOrderId_idx" ON "InvPurchaseOrderItem"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "InvPurchaseOrderItem_productId_idx" ON "InvPurchaseOrderItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvGoodsReceiptNote_grnNumber_key" ON "InvGoodsReceiptNote"("grnNumber");

-- CreateIndex
CREATE INDEX "InvGoodsReceiptNote_purchaseOrderId_idx" ON "InvGoodsReceiptNote"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "InvGoodsReceiptNote_supplierId_idx" ON "InvGoodsReceiptNote"("supplierId");

-- CreateIndex
CREATE INDEX "InvGoodsReceiptNote_warehouseId_idx" ON "InvGoodsReceiptNote"("warehouseId");

-- CreateIndex
CREATE INDEX "InvGoodsReceiptNote_status_idx" ON "InvGoodsReceiptNote"("status");

-- CreateIndex
CREATE INDEX "InvGoodsReceiptNote_workspaceId_idx" ON "InvGoodsReceiptNote"("workspaceId");

-- CreateIndex
CREATE INDEX "InvGrnItem_grnId_idx" ON "InvGrnItem"("grnId");

-- CreateIndex
CREATE INDEX "InvGrnItem_productId_idx" ON "InvGrnItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvPurchaseInvoice_invoiceNumber_key" ON "InvPurchaseInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "InvPurchaseInvoice_purchaseOrderId_idx" ON "InvPurchaseInvoice"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "InvPurchaseInvoice_grnId_idx" ON "InvPurchaseInvoice"("grnId");

-- CreateIndex
CREATE INDEX "InvPurchaseInvoice_paymentStatus_idx" ON "InvPurchaseInvoice"("paymentStatus");

-- CreateIndex
CREATE INDEX "InvPurchaseInvoice_workspaceId_idx" ON "InvPurchaseInvoice"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvPurchaseInvoice_supplierId_supplierInvoiceNumber_key" ON "InvPurchaseInvoice"("supplierId", "supplierInvoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "InvPurchaseReturn_returnNumber_key" ON "InvPurchaseReturn"("returnNumber");

-- CreateIndex
CREATE INDEX "InvPurchaseReturn_supplierId_idx" ON "InvPurchaseReturn"("supplierId");

-- CreateIndex
CREATE INDEX "InvPurchaseReturn_warehouseId_idx" ON "InvPurchaseReturn"("warehouseId");

-- CreateIndex
CREATE INDEX "InvPurchaseReturn_status_idx" ON "InvPurchaseReturn"("status");

-- CreateIndex
CREATE INDEX "InvPurchaseReturn_workspaceId_idx" ON "InvPurchaseReturn"("workspaceId");

-- CreateIndex
CREATE INDEX "InvPurchaseReturnItem_purchaseReturnId_idx" ON "InvPurchaseReturnItem"("purchaseReturnId");

-- CreateIndex
CREATE INDEX "InvPurchaseReturnItem_productId_idx" ON "InvPurchaseReturnItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSalesOrder_salesOrderNumber_key" ON "InvSalesOrder"("salesOrderNumber");

-- CreateIndex
CREATE INDEX "InvSalesOrder_customerId_idx" ON "InvSalesOrder"("customerId");

-- CreateIndex
CREATE INDEX "InvSalesOrder_warehouseId_idx" ON "InvSalesOrder"("warehouseId");

-- CreateIndex
CREATE INDEX "InvSalesOrder_status_idx" ON "InvSalesOrder"("status");

-- CreateIndex
CREATE INDEX "InvSalesOrder_orderDate_idx" ON "InvSalesOrder"("orderDate");

-- CreateIndex
CREATE INDEX "InvSalesOrder_workspaceId_idx" ON "InvSalesOrder"("workspaceId");

-- CreateIndex
CREATE INDEX "InvSalesOrderItem_salesOrderId_idx" ON "InvSalesOrderItem"("salesOrderId");

-- CreateIndex
CREATE INDEX "InvSalesOrderItem_productId_idx" ON "InvSalesOrderItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvDeliveryChallan_challanNumber_key" ON "InvDeliveryChallan"("challanNumber");

-- CreateIndex
CREATE INDEX "InvDeliveryChallan_customerId_idx" ON "InvDeliveryChallan"("customerId");

-- CreateIndex
CREATE INDEX "InvDeliveryChallan_salesOrderId_idx" ON "InvDeliveryChallan"("salesOrderId");

-- CreateIndex
CREATE INDEX "InvDeliveryChallan_warehouseId_idx" ON "InvDeliveryChallan"("warehouseId");

-- CreateIndex
CREATE INDEX "InvDeliveryChallan_status_idx" ON "InvDeliveryChallan"("status");

-- CreateIndex
CREATE INDEX "InvDeliveryChallan_workspaceId_idx" ON "InvDeliveryChallan"("workspaceId");

-- CreateIndex
CREATE INDEX "InvDeliveryChallanItem_deliveryChallanId_idx" ON "InvDeliveryChallanItem"("deliveryChallanId");

-- CreateIndex
CREATE INDEX "InvDeliveryChallanItem_productId_idx" ON "InvDeliveryChallanItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSalesInvoice_invoiceNumber_key" ON "InvSalesInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "InvSalesInvoice_customerId_idx" ON "InvSalesInvoice"("customerId");

-- CreateIndex
CREATE INDEX "InvSalesInvoice_salesOrderId_idx" ON "InvSalesInvoice"("salesOrderId");

-- CreateIndex
CREATE INDEX "InvSalesInvoice_deliveryChallanId_idx" ON "InvSalesInvoice"("deliveryChallanId");

-- CreateIndex
CREATE INDEX "InvSalesInvoice_paymentStatus_idx" ON "InvSalesInvoice"("paymentStatus");

-- CreateIndex
CREATE INDEX "InvSalesInvoice_workspaceId_idx" ON "InvSalesInvoice"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSalesReturn_returnNumber_key" ON "InvSalesReturn"("returnNumber");

-- CreateIndex
CREATE INDEX "InvSalesReturn_customerId_idx" ON "InvSalesReturn"("customerId");

-- CreateIndex
CREATE INDEX "InvSalesReturn_warehouseId_idx" ON "InvSalesReturn"("warehouseId");

-- CreateIndex
CREATE INDEX "InvSalesReturn_status_idx" ON "InvSalesReturn"("status");

-- CreateIndex
CREATE INDEX "InvSalesReturn_workspaceId_idx" ON "InvSalesReturn"("workspaceId");

-- CreateIndex
CREATE INDEX "InvSalesReturnItem_salesReturnId_idx" ON "InvSalesReturnItem"("salesReturnId");

-- CreateIndex
CREATE INDEX "InvSalesReturnItem_productId_idx" ON "InvSalesReturnItem"("productId");

-- CreateIndex
CREATE INDEX "InvStockBalance_warehouseId_idx" ON "InvStockBalance"("warehouseId");

-- CreateIndex
CREATE INDEX "InvStockBalance_availableQty_idx" ON "InvStockBalance"("availableQty");

-- CreateIndex
CREATE INDEX "InvStockBalance_workspaceId_idx" ON "InvStockBalance"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvStockBalance_productId_warehouseId_key" ON "InvStockBalance"("productId", "warehouseId");

-- CreateIndex
CREATE INDEX "InvLocationStockBalance_locationId_idx" ON "InvLocationStockBalance"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "InvLocationStockBalance_productId_warehouseId_locationId_key" ON "InvLocationStockBalance"("productId", "warehouseId", "locationId");

-- CreateIndex
CREATE UNIQUE INDEX "InvStockLedger_transactionNumber_key" ON "InvStockLedger"("transactionNumber");

-- CreateIndex
CREATE INDEX "InvStockLedger_productId_warehouseId_transactionDate_idx" ON "InvStockLedger"("productId", "warehouseId", "transactionDate");

-- CreateIndex
CREATE INDEX "InvStockLedger_transactionType_idx" ON "InvStockLedger"("transactionType");

-- CreateIndex
CREATE INDEX "InvStockLedger_referenceType_referenceId_idx" ON "InvStockLedger"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "InvStockLedger_workspaceId_idx" ON "InvStockLedger"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvStockTransfer_transferNumber_key" ON "InvStockTransfer"("transferNumber");

-- CreateIndex
CREATE INDEX "InvStockTransfer_sourceWarehouseId_idx" ON "InvStockTransfer"("sourceWarehouseId");

-- CreateIndex
CREATE INDEX "InvStockTransfer_destinationWarehouseId_idx" ON "InvStockTransfer"("destinationWarehouseId");

-- CreateIndex
CREATE INDEX "InvStockTransfer_status_idx" ON "InvStockTransfer"("status");

-- CreateIndex
CREATE INDEX "InvStockTransfer_workspaceId_idx" ON "InvStockTransfer"("workspaceId");

-- CreateIndex
CREATE INDEX "InvStockTransferItem_stockTransferId_idx" ON "InvStockTransferItem"("stockTransferId");

-- CreateIndex
CREATE INDEX "InvStockTransferItem_productId_idx" ON "InvStockTransferItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "InvStockAdjustment_adjustmentNumber_key" ON "InvStockAdjustment"("adjustmentNumber");

-- CreateIndex
CREATE INDEX "InvStockAdjustment_warehouseId_idx" ON "InvStockAdjustment"("warehouseId");

-- CreateIndex
CREATE INDEX "InvStockAdjustment_status_idx" ON "InvStockAdjustment"("status");

-- CreateIndex
CREATE INDEX "InvStockAdjustment_workspaceId_idx" ON "InvStockAdjustment"("workspaceId");

-- CreateIndex
CREATE INDEX "InvStockAdjustmentItem_stockAdjustmentId_idx" ON "InvStockAdjustmentItem"("stockAdjustmentId");

-- CreateIndex
CREATE INDEX "InvStockAdjustmentItem_productId_idx" ON "InvStockAdjustmentItem"("productId");

-- CreateIndex
CREATE INDEX "InvStockReservation_productId_warehouseId_idx" ON "InvStockReservation"("productId", "warehouseId");

-- CreateIndex
CREATE INDEX "InvStockReservation_referenceType_referenceId_idx" ON "InvStockReservation"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "InvStockReservation_status_idx" ON "InvStockReservation"("status");

-- CreateIndex
CREATE INDEX "InvStockReservation_workspaceId_idx" ON "InvStockReservation"("workspaceId");

-- CreateIndex
CREATE INDEX "InvBatch_expiryDate_idx" ON "InvBatch"("expiryDate");

-- CreateIndex
CREATE INDEX "InvBatch_status_idx" ON "InvBatch"("status");

-- CreateIndex
CREATE INDEX "InvBatch_workspaceId_idx" ON "InvBatch"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvBatch_productId_warehouseId_batchNumber_key" ON "InvBatch"("productId", "warehouseId", "batchNumber");

-- CreateIndex
CREATE INDEX "InvSerialNumber_warehouseId_idx" ON "InvSerialNumber"("warehouseId");

-- CreateIndex
CREATE INDEX "InvSerialNumber_status_idx" ON "InvSerialNumber"("status");

-- CreateIndex
CREATE INDEX "InvSerialNumber_workspaceId_idx" ON "InvSerialNumber"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "InvSerialNumber_productId_serialNumber_key" ON "InvSerialNumber"("productId", "serialNumber");

-- CreateIndex
CREATE INDEX "InvValuationLayer_productId_warehouseId_receivedDate_idx" ON "InvValuationLayer"("productId", "warehouseId", "receivedDate");

-- CreateIndex
CREATE INDEX "InvValuationLayer_remainingQty_idx" ON "InvValuationLayer"("remainingQty");

-- CreateIndex
CREATE INDEX "InvValuationLayer_workspaceId_idx" ON "InvValuationLayer"("workspaceId");

-- AddForeignKey
ALTER TABLE "InvCategory" ADD CONSTRAINT "InvCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "InvCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvUnitOfMeasurement" ADD CONSTRAINT "InvUnitOfMeasurement_baseUnitId_fkey" FOREIGN KEY ("baseUnitId") REFERENCES "InvUnitOfMeasurement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvWarehouse" ADD CONSTRAINT "InvWarehouse_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvWarehouseLocation" ADD CONSTRAINT "InvWarehouseLocation_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvProduct" ADD CONSTRAINT "InvProduct_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "InvCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvProduct" ADD CONSTRAINT "InvProduct_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "InvCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvProduct" ADD CONSTRAINT "InvProduct_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "InvBrand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvProduct" ADD CONSTRAINT "InvProduct_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "InvUnitOfMeasurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvCustomerProfile" ADD CONSTRAINT "InvCustomerProfile_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvCustomerProfile" ADD CONSTRAINT "InvCustomerProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseRequisition" ADD CONSTRAINT "InvPurchaseRequisition_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseRequisitionItem" ADD CONSTRAINT "InvPurchaseRequisitionItem_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "InvPurchaseRequisition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseRequisitionItem" ADD CONSTRAINT "InvPurchaseRequisitionItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseOrder" ADD CONSTRAINT "InvPurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseOrder" ADD CONSTRAINT "InvPurchaseOrder_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseOrderItem" ADD CONSTRAINT "InvPurchaseOrderItem_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "InvPurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseOrderItem" ADD CONSTRAINT "InvPurchaseOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvGoodsReceiptNote" ADD CONSTRAINT "InvGoodsReceiptNote_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "InvPurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvGoodsReceiptNote" ADD CONSTRAINT "InvGoodsReceiptNote_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvGoodsReceiptNote" ADD CONSTRAINT "InvGoodsReceiptNote_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvGrnItem" ADD CONSTRAINT "InvGrnItem_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "InvGoodsReceiptNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvGrnItem" ADD CONSTRAINT "InvGrnItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseInvoice" ADD CONSTRAINT "InvPurchaseInvoice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseInvoice" ADD CONSTRAINT "InvPurchaseInvoice_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "InvPurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseInvoice" ADD CONSTRAINT "InvPurchaseInvoice_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "InvGoodsReceiptNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturn" ADD CONSTRAINT "InvPurchaseReturn_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturn" ADD CONSTRAINT "InvPurchaseReturn_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "InvGoodsReceiptNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturn" ADD CONSTRAINT "InvPurchaseReturn_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "InvPurchaseInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturn" ADD CONSTRAINT "InvPurchaseReturn_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturnItem" ADD CONSTRAINT "InvPurchaseReturnItem_purchaseReturnId_fkey" FOREIGN KEY ("purchaseReturnId") REFERENCES "InvPurchaseReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvPurchaseReturnItem" ADD CONSTRAINT "InvPurchaseReturnItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesOrder" ADD CONSTRAINT "InvSalesOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesOrder" ADD CONSTRAINT "InvSalesOrder_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesOrderItem" ADD CONSTRAINT "InvSalesOrderItem_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "InvSalesOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesOrderItem" ADD CONSTRAINT "InvSalesOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvDeliveryChallan" ADD CONSTRAINT "InvDeliveryChallan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvDeliveryChallan" ADD CONSTRAINT "InvDeliveryChallan_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "InvSalesOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvDeliveryChallan" ADD CONSTRAINT "InvDeliveryChallan_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvDeliveryChallanItem" ADD CONSTRAINT "InvDeliveryChallanItem_deliveryChallanId_fkey" FOREIGN KEY ("deliveryChallanId") REFERENCES "InvDeliveryChallan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvDeliveryChallanItem" ADD CONSTRAINT "InvDeliveryChallanItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesInvoice" ADD CONSTRAINT "InvSalesInvoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesInvoice" ADD CONSTRAINT "InvSalesInvoice_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "InvSalesOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesInvoice" ADD CONSTRAINT "InvSalesInvoice_deliveryChallanId_fkey" FOREIGN KEY ("deliveryChallanId") REFERENCES "InvDeliveryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesReturn" ADD CONSTRAINT "InvSalesReturn_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "InvCustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesReturn" ADD CONSTRAINT "InvSalesReturn_salesInvoiceId_fkey" FOREIGN KEY ("salesInvoiceId") REFERENCES "InvSalesInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesReturn" ADD CONSTRAINT "InvSalesReturn_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesReturnItem" ADD CONSTRAINT "InvSalesReturnItem_salesReturnId_fkey" FOREIGN KEY ("salesReturnId") REFERENCES "InvSalesReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSalesReturnItem" ADD CONSTRAINT "InvSalesReturnItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockBalance" ADD CONSTRAINT "InvStockBalance_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockBalance" ADD CONSTRAINT "InvStockBalance_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvLocationStockBalance" ADD CONSTRAINT "InvLocationStockBalance_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvLocationStockBalance" ADD CONSTRAINT "InvLocationStockBalance_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvLocationStockBalance" ADD CONSTRAINT "InvLocationStockBalance_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "InvWarehouseLocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockLedger" ADD CONSTRAINT "InvStockLedger_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockLedger" ADD CONSTRAINT "InvStockLedger_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockLedger" ADD CONSTRAINT "InvStockLedger_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "InvWarehouseLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockLedger" ADD CONSTRAINT "InvStockLedger_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "InvBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockTransfer" ADD CONSTRAINT "InvStockTransfer_sourceWarehouseId_fkey" FOREIGN KEY ("sourceWarehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockTransfer" ADD CONSTRAINT "InvStockTransfer_destinationWarehouseId_fkey" FOREIGN KEY ("destinationWarehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockTransferItem" ADD CONSTRAINT "InvStockTransferItem_stockTransferId_fkey" FOREIGN KEY ("stockTransferId") REFERENCES "InvStockTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockTransferItem" ADD CONSTRAINT "InvStockTransferItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockAdjustment" ADD CONSTRAINT "InvStockAdjustment_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockAdjustmentItem" ADD CONSTRAINT "InvStockAdjustmentItem_stockAdjustmentId_fkey" FOREIGN KEY ("stockAdjustmentId") REFERENCES "InvStockAdjustment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockAdjustmentItem" ADD CONSTRAINT "InvStockAdjustmentItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockReservation" ADD CONSTRAINT "InvStockReservation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvStockReservation" ADD CONSTRAINT "InvStockReservation_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvBatch" ADD CONSTRAINT "InvBatch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvBatch" ADD CONSTRAINT "InvBatch_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvBatch" ADD CONSTRAINT "InvBatch_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InvSupplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvBatch" ADD CONSTRAINT "InvBatch_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "InvGoodsReceiptNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSerialNumber" ADD CONSTRAINT "InvSerialNumber_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSerialNumber" ADD CONSTRAINT "InvSerialNumber_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvSerialNumber" ADD CONSTRAINT "InvSerialNumber_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "InvBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvValuationLayer" ADD CONSTRAINT "InvValuationLayer_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InvProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvValuationLayer" ADD CONSTRAINT "InvValuationLayer_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "InvWarehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

