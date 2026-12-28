export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export const formatInr = (val?: number | string | null): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
};

export const formatQty = (val?: number | string | null): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(Number.isFinite(num) ? num : 0);
};

export interface InvCategory {
  id: string;
  name: string;
  code: string;
  parentId?: string | null;
  parent?: { id: string; name: string; code: string } | null;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  _count?: { children: number; products: number };
}

export interface InvBrand {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  _count?: { products: number };
}

export interface InvUnit {
  id: string;
  name: string;
  symbol: string;
  unitType: 'COUNT' | 'WEIGHT' | 'VOLUME' | 'LENGTH' | 'PACK';
  baseUnitId?: string | null;
  baseUnit?: { id: string; name: string; symbol: string } | null;
  conversionFactor: number;
  status: 'ACTIVE' | 'INACTIVE';
  _count?: { products: number };
}

export interface InvWarehouse {
  id: string;
  name: string;
  code: string;
  branchId?: string | null;
  branch?: { id: string; name: string; code?: string; state?: string; gstin?: string } | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  gstin?: string | null;
  contactPerson?: string | null;
  contactNumber?: string | null;
  email?: string | null;
  isDefault: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  _count?: { locations: number; stockBalances: number };
}

export interface InvWarehouseLocation {
  id: string;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string } | null;
  zone: string;
  rack: string;
  shelf: string;
  bin: string;
  locationCode: string;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface InvProduct {
  id: string;
  name: string;
  sku: string;
  productCode: string;
  barcode?: string | null;
  qrCodeData?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  categoryId: string;
  category?: { id: string; name: string; code: string } | null;
  subcategoryId?: string | null;
  subcategory?: { id: string; name: string; code: string } | null;
  brandId?: string | null;
  brand?: { id: string; name: string; code: string } | null;
  unitId: string;
  unit?: { id: string; name: string; symbol: string } | null;
  modelNumber?: string | null;
  hsnCode?: string | null;
  gstRate: number;
  taxInclusive: boolean;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  minStockLevel: number;
  maxStockLevel: number;
  reorderLevel: number;
  trackBatch: boolean;
  trackSerial: boolean;
  trackExpiry: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  totalStockQty?: number;
  totalAvailableQty?: number;
  stockBalances?: any[];
}

export interface InvSupplier {
  id: string;
  supplierName: string;
  supplierCode: string;
  contactPerson?: string | null;
  mobile?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  gstin?: string | null;
  panNumber?: string | null;
  paymentTerms: string;
  openingBalance: number;
  outstandingBalance: number;
  status: 'ACTIVE' | 'INACTIVE';
  _count?: { purchaseOrders: number; goodsReceipts: number; purchaseInvoices: number };
}

export interface InvCustomer {
  id: string;
  customerCode: string;
  contactId: string;
  organizationId?: string | null;
  customerName: string;
  contactPerson?: string | null;
  email?: string | null;
  mobile?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  gstin?: string | null;
  panNumber?: string | null;
  creditLimit: number;
  paymentTerms: string;
  openingBalance: number;
  receivableBalance: number;
  status: 'ACTIVE' | 'INACTIVE';
  contact?: { id: string; firstName: string; lastName: string; email: string; phone?: string | null; stage: string };
  organization?: { id: string; name: string } | null;
  _count?: { salesOrders: number; salesInvoices: number; deliveryChallans: number };
}

export interface InvSettings {
  id: string;
  valuationMethod: 'FIFO' | 'WEIGHTED_AVERAGE';
  defaultWarehouseId?: string | null;
  defaultUnitId?: string | null;
  defaultGstRate: number;
  defaultCompanyState: string;
  autoGenerateSku: boolean;
  skuPrefix: string;
  barcodePrefix: string;
  allowNegativeStock: boolean;
  requirePurchaseApproval: boolean;
  requireTransferApproval: boolean;
  requireAdjustmentApproval: boolean;
  lowStockAlertThresholdPct: number;
  expiryAlertDays: number;
  poNumberPrefix: string;
  grnNumberPrefix: string;
  soNumberPrefix: string;
  transferNumberPrefix: string;
  adjustmentNumberPrefix: string;
  financialYearStartMonth: number;
  financialYearLabel: string;
}

export interface InvDashboardSummary {
  filters: {
    warehouseId: string | null;
    fromDate: string;
    toDate: string;
  };
  summaryCards: {
    totalProducts: number;
    totalCategories: number;
    totalWarehouses: number;
    totalSuppliers: number;
    totalCustomers: number;
    totalStockQuantity: number;
    totalInventoryValuation: number;
    lowStockProducts: number;
    outOfStockProducts: number;
  };
  monthlyPurchaseSummary: Array<{ month: string; count: number; totalAmount: number }>;
  monthlySalesSummary: Array<{ month: string; count: number; totalAmount: number }>;
  stockInwardVsOutward: Array<{ month: string; inwardQty: number; outwardQty: number }>;
  warehouseDistribution: Array<{
    warehouseId: string;
    name: string;
    code: string;
    state?: string | null;
    status: string;
    totalQty: number;
    totalValue: number;
    productCount: number;
  }>;
  topMovingProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    unitSymbol: string;
    currentStock: number;
    inwardQty: number;
    outwardQty: number;
  }>;
  slowMovingProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    unitSymbol: string;
    currentStock: number;
    inwardQty: number;
    outwardQty: number;
  }>;
  lowStockAlerts: Array<{
    productId: string;
    name: string;
    sku: string;
    categoryName?: string | null;
    unitSymbol: string;
    currentStock: number;
    reorderLevel: number;
    minStockLevel: number;
    stockStatus: 'LOW_STOCK' | 'OUT_OF_STOCK';
  }>;
  recentTransactions: any[];
  recentPurchaseOrders: any[];
  recentSalesOrders: any[];
}

// ---------- PHASE 2: PURCHASE MANAGEMENT ----------

export interface InvPurchaseRequisitionItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  quantity: number;
  remarks?: string | null;
}

export interface InvPurchaseRequisition {
  id: string;
  requisitionNumber: string;
  requisitionDate: string;
  requestedBy: string;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string; state?: string | null };
  requiredDate?: string | null;
  reason?: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONVERTED';
  approvedBy?: string | null;
  approvedAt?: string | null;
  items: InvPurchaseRequisitionItem[];
}

export interface InvPurchaseOrderItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  quantity: number;
  receivedQty?: number;
  unitPrice: number;
  discountPercent?: number;
  gstRate?: number;
  taxInclusive?: boolean;
  taxableAmount?: number;
  gstAmount?: number;
  totalAmount?: number;
}

export interface InvPurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplier?: { id: string; supplierName: string; supplierCode: string; gstin?: string | null; state?: string | null };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string; state?: string | null };
  requisitionId?: string | null;
  poDate: string;
  expectedDeliveryDate?: string | null;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentTerms?: string | null;
  notes?: string | null;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PARTIALLY_RECEIVED' | 'FULLY_RECEIVED' | 'CANCELLED' | 'CLOSED';
  items: InvPurchaseOrderItem[];
  _count?: { goodsReceipts: number; invoices: number };
}

export interface InvGrnItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  orderedQty?: number;
  receivedQty: number;
  acceptedQty: number;
  rejectedQty?: number;
  unitCost?: number;
  batchNumber?: string | null;
  mfgDate?: string | null;
  expiryDate?: string | null;
  serialNumbers?: string[];
  locationId?: string | null;
  remarks?: string | null;
}

export interface InvGoodsReceiptNote {
  id: string;
  grnNumber: string;
  purchaseOrderId?: string | null;
  purchaseOrder?: { id: string; poNumber: string; status: string } | null;
  supplierId: string;
  supplier?: { id: string; supplierName: string; supplierCode: string };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  receiptDate: string;
  qualityInspectionStatus: 'PENDING' | 'PASSED' | 'PARTIAL' | 'REJECTED';
  status: 'DRAFT' | 'APPROVED_POSTED' | 'CANCELLED';
  postedAt?: string | null;
  postedBy?: string | null;
  remarks?: string | null;
  items: InvGrnItem[];
}

export interface InvPurchaseInvoice {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplier?: { id: string; supplierName: string; supplierCode: string; gstin?: string | null };
  supplierInvoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  purchaseOrderId?: string | null;
  purchaseOrder?: { id: string; poNumber: string; totalAmount?: number } | null;
  grnId?: string | null;
  grn?: { id: string; grnNumber: string; status?: string } | null;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  attachmentUrl?: string | null;
}

export interface InvPurchaseReturnItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  returnQty: number;
  unitPrice: number;
  taxAmount?: number;
  totalAmount?: number;
  batchNumber?: string | null;
}

export interface InvPurchaseReturn {
  id: string;
  returnNumber: string;
  supplierId: string;
  supplier?: { id: string; supplierName: string; supplierCode: string };
  grnId?: string | null;
  grn?: { id: string; grnNumber: string } | null;
  purchaseInvoiceId?: string | null;
  purchaseInvoice?: { id: string; invoiceNumber: string } | null;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  returnDate: string;
  reason?: string | null;
  taxAdjustmentAmt: number;
  totalReturnAmount: number;
  debitNoteNumber?: string | null;
  status: 'DRAFT' | 'APPROVED_POSTED' | 'CANCELLED';
  postedAt?: string | null;
  items: InvPurchaseReturnItem[];
}

// ---------- PHASE 3: CORE STOCK MANAGEMENT ----------

export interface InvStockBalance {
  id: string;
  productId: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    productCode: string;
    reorderLevel: number;
    minStockLevel: number;
    unit?: { symbol: string; name: string } | null;
    category?: { id: string; name: string } | null;
  };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string; state?: string | null };
  openingStock: number;
  totalInward: number;
  totalOutward: number;
  physicalQty: number;
  reservedQty: number;
  damagedQty: number;
  inTransitQty: number;
  availableQty: number;
  weightedAvgCost: number;
  totalValue: number;
  reorderLevel: number;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  lastMovedAt?: string | null;
}

export interface InvStockLedgerEntry {
  id: string;
  transactionNumber: string;
  transactionDate: string;
  transactionType: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit?: { symbol: string } | null };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  batch?: { id: string; batchNumber: string } | null;
  inwardQty: number;
  outwardQty: number;
  runningBalance: number;
  unitCost: number;
  totalValue: number;
  referenceType: string;
  referenceId: string;
  referenceNumber?: string | null;
  remarks?: string | null;
  createdBy?: string | null;
  approvedBy?: string | null;
}

export interface InvStockTransferItem {
  id?: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit?: { symbol: string } | null };
  quantity: number;
  dispatchedQty?: number;
  receivedQty?: number;
  batchNumber?: string | null;
}

export interface InvStockTransfer {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouse?: { id: string; name: string; code: string };
  destinationWarehouseId: string;
  destinationWarehouse?: { id: string; name: string; code: string };
  transferDate: string;
  expectedArrivalDate?: string | null;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED';
  notes?: string | null;
  approvedBy?: string | null;
  items: InvStockTransferItem[];
}

export interface InvStockAdjustmentItem {
  id?: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit?: { symbol: string } | null };
  systemQty: number;
  countedQty: number;
  varianceQty: number;
  unitCost: number;
  batchNumber?: string | null;
  notes?: string | null;
}

export interface InvStockAdjustment {
  id: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  adjustmentDate: string;
  adjustmentType: 'PHYSICAL_COUNT' | 'EXCESS' | 'SHORTAGE' | 'DAMAGED' | 'EXPIRED' | 'CORRECTION';
  reason: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED_POSTED' | 'REJECTED';
  approvedBy?: string | null;
  approvedAt?: string | null;
  items: InvStockAdjustmentItem[];
}

export interface InvStockReservation {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit?: { symbol: string } | null };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  referenceType: string;
  referenceId: string;
  reservedQty: number;
  releasedQty: number;
  remainingReservedQty: number;
  status: 'ACTIVE' | 'PARTIALLY_FULFILLED' | 'FULFILLED' | 'RELEASED';
  reservedBy?: string | null;
  createdAt: string;
}

// ---------- PHASE 4: SALES MANAGEMENT ----------

export interface InvSalesOrderItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  quantity: number;
  dispatchedQty?: number;
  unitPrice: number;
  discountPercent?: number;
  gstRate?: number;
  taxInclusive?: boolean;
  taxableAmount?: number;
  gstAmount?: number;
  totalAmount?: number;
}

export interface InvSalesOrder {
  id: string;
  salesOrderNumber: string;
  customerId: string;
  customerName?: string;
  customer?: InvCustomer;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string; state?: string | null };
  orderDate: string;
  expectedDeliveryDate?: string | null;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentTerms?: string | null;
  notes?: string | null;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PARTIALLY_DISPATCHED' | 'FULLY_DISPATCHED' | 'CANCELLED' | 'CLOSED';
  items: InvSalesOrderItem[];
}

export interface InvDeliveryChallanItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  quantity: number;
  batchNumber?: string | null;
  serialNumbers?: string[];
  locationId?: string | null;
}

export interface InvDeliveryChallan {
  id: string;
  challanNumber: string;
  customerId: string;
  customerName?: string;
  customer?: InvCustomer;
  salesOrderId?: string | null;
  salesOrder?: { id: string; salesOrderNumber: string; status: string } | null;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  dispatchDate: string;
  transportDetails?: string | null;
  vehicleNumber?: string | null;
  ewayBillRef?: string | null;
  remarks?: string | null;
  status: 'DRAFT' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
  dispatchedAt?: string | null;
  items: InvDeliveryChallanItem[];
}

export interface InvSalesInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName?: string;
  customer?: InvCustomer;
  salesOrderId?: string | null;
  salesOrder?: { id: string; salesOrderNumber: string } | null;
  deliveryChallanId?: string | null;
  deliveryChallan?: { id: string; challanNumber: string; ewayBillRef?: string | null } | null;
  invoiceDate: string;
  dueDate?: string | null;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  ewayBillRef?: string | null;
  lineItemsJson?: any[];
}

export interface InvSalesReturnItem {
  id?: string;
  productId: string;
  product?: InvProduct;
  returnQty: number;
  unitPrice: number;
  taxAmount?: number;
  totalAmount?: number;
  batchNumber?: string | null;
}

export interface InvSalesReturn {
  id: string;
  returnNumber: string;
  customerId: string;
  customerName?: string;
  customer?: InvCustomer;
  salesInvoiceId?: string | null;
  salesInvoice?: { id: string; invoiceNumber: string } | null;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  returnDate: string;
  reason?: string | null;
  condition: 'GOOD' | 'DAMAGED' | 'EXPIRED';
  restockDecision: 'RESTOCK' | 'QUARANTINE_DAMAGED' | 'SCRAP';
  taxAdjustmentAmt: number;
  totalReturnAmount: number;
  creditNoteNumber?: string | null;
  status: 'DRAFT' | 'ACCEPTED_POSTED' | 'REJECTED';
  postedAt?: string | null;
  items: InvSalesReturnItem[];
}

// ---------- PHASE 5: ADVANCED INVENTORY (BATCH, SERIAL, BARCODE & VALUATION) ----------

export interface InvBatch {
  id: string;
  batchNumber: string;
  productId: string;
  product?: { id: string; name: string; sku: string; trackExpiry?: boolean; unit?: { symbol: string } | null };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  supplierId?: string | null;
  supplier?: { id: string; supplierName: string } | null;
  grnId?: string | null;
  grn?: { id: string; grnNumber: string } | null;
  mfgDate?: string | null;
  expiryDate?: string | null;
  receivedQty: number;
  availableQty: number;
  unitCost: number;
  status: 'ACTIVE' | 'EXPIRED' | 'DEPLETED' | 'QUARANTINE';
  daysToExpiry?: number | null;
  expiryAlertLevel?: 'EXPIRED' | 'NEAR_EXPIRY' | 'OK' | 'NO_EXPIRY';
}

export interface InvSerialNumber {
  id: string;
  serialNumber: string;
  productId: string;
  product?: { id: string; name: string; sku: string };
  warehouseId?: string | null;
  warehouse?: { id: string; name: string; code: string } | null;
  batchId?: string | null;
  batch?: { id: string; batchNumber: string; expiryDate?: string | null } | null;
  purchaseRef?: string | null;
  saleRef?: string | null;
  status: 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'RETURNED' | 'DAMAGED';
  warrantyMonths?: number | null;
  warrantyExpiryDate?: string | null;
  warrantyActive?: boolean | null;
}

export interface InvValuationLayer {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string; unit?: { symbol: string } | null };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  method: string;
  sourceType: string;
  sourceId: string;
  receivedDate: string;
  initialQty: number;
  remainingQty: number;
  unitCost: number;
  remainingValue: number;
}




