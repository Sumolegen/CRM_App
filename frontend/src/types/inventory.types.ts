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
