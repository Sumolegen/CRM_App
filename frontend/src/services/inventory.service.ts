import { api } from './api';
import type {
  InvBrand,
  InvCategory,
  InvCustomer,
  InvDashboardSummary,
  InvProduct,
  InvSettings,
  InvSupplier,
  InvUnit,
  InvWarehouse,
  InvWarehouseLocation,
  InvPurchaseRequisition,
  InvPurchaseOrder,
  InvGoodsReceiptNote,
  InvPurchaseInvoice,
  InvPurchaseReturn,
  InvStockBalance,
  InvStockLedgerEntry,
  InvStockTransfer,
  InvStockAdjustment,
  InvStockReservation,
  InvSalesOrder,
  InvDeliveryChallan,
  InvSalesInvoice,
  InvSalesReturn,
  InvBatch,
  InvSerialNumber,
  InvValuationLayer,
} from '../types/inventory.types';

const toQuery = (params?: Record<string, any>) => {
  if (!params) return '';
  const clean: Record<string, string> = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') clean[k] = String(v);
  });
  const str = new URLSearchParams(clean).toString();
  return str ? `?${str}` : '';
};

export const inventoryService = {
  // Dashboard
  getDashboard(params?: { warehouseId?: string; fromDate?: string; toDate?: string }): Promise<InvDashboardSummary> {
    return api.get(`/inventory/dashboard${toQuery(params)}`);
  },

  // Products
  getProducts(params?: {
    search?: string;
    categoryId?: string;
    brandId?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }): Promise<{ data: InvProduct[]; meta: any }> {
    return api.get(`/inventory/products${toQuery(params)}`);
  },
  getProduct(id: string): Promise<InvProduct> {
    return api.get(`/inventory/products/${id}`);
  },
  createProduct(payload: Partial<InvProduct>): Promise<InvProduct> {
    return api.post('/inventory/products', payload);
  },
  updateProduct(id: string, payload: Partial<InvProduct>): Promise<InvProduct> {
    return api.patch(`/inventory/products/${id}`, payload);
  },
  toggleProductStatus(id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<InvProduct> {
    return api.patch(`/inventory/products/${id}/status`, { status });
  },
  uploadProductImage(id: string, file: File): Promise<InvProduct> {
    const fd = new FormData();
    fd.append('file', file);
    return api.upload(`/inventory/products/${id}/image`, fd);
  },
  importProducts(payload: { csvText?: string; rows?: Record<string, any>[] }): Promise<{
    totalRows: number;
    createdCount: number;
    failedCount: number;
    errors: Array<{ row: number; sku?: string; error: string }>;
  }> {
    return api.post('/inventory/products/import', payload);
  },
  exportProducts(format: 'csv' | 'excel' = 'csv'): Promise<void> {
    const ext = format === 'excel' ? 'xls' : 'csv';
    return api.downloadFile(`/inventory/products/export?format=${format}`, `inventory-products.${ext}`);
  },
  getProductImageUrl(imageUrl?: string | null): string | null {
    if (!imageUrl) return null;
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
    const base = api.getApiBaseUrl().replace(/\/+$/, '');
    return `${base}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
  },

  // Categories
  getCategories(params?: { search?: string; status?: string }): Promise<{ data: InvCategory[]; meta: any }> {
    return api.get(`/inventory/categories${toQuery(params)}`);
  },
  createCategory(payload: Partial<InvCategory>): Promise<InvCategory> {
    return api.post('/inventory/categories', payload);
  },
  updateCategory(id: string, payload: Partial<InvCategory>): Promise<InvCategory> {
    return api.patch(`/inventory/categories/${id}`, payload);
  },
  deleteCategory(id: string): Promise<any> {
    return api.delete(`/inventory/categories/${id}`);
  },

  // Brands
  getBrands(params?: { search?: string; status?: string }): Promise<{ data: InvBrand[]; meta: any }> {
    return api.get(`/inventory/brands${toQuery(params)}`);
  },
  createBrand(payload: Partial<InvBrand>): Promise<InvBrand> {
    return api.post('/inventory/brands', payload);
  },
  updateBrand(id: string, payload: Partial<InvBrand>): Promise<InvBrand> {
    return api.patch(`/inventory/brands/${id}`, payload);
  },
  deleteBrand(id: string): Promise<any> {
    return api.delete(`/inventory/brands/${id}`);
  },

  // Units of Measurement
  getUnits(params?: { unitType?: string; status?: string }): Promise<{ data: InvUnit[]; meta: any }> {
    return api.get(`/inventory/units${toQuery(params)}`);
  },
  createUnit(payload: Partial<InvUnit>): Promise<InvUnit> {
    return api.post('/inventory/units', payload);
  },
  updateUnit(id: string, payload: Partial<InvUnit>): Promise<InvUnit> {
    return api.patch(`/inventory/units/${id}`, payload);
  },
  deleteUnit(id: string): Promise<any> {
    return api.delete(`/inventory/units/${id}`);
  },
  convertUnitQuantity(payload: { fromUnitId: string; toUnitId: string; quantity: number }): Promise<any> {
    return api.post('/inventory/units/convert', payload);
  },

  // Warehouses & Locations
  getWarehouses(params?: { search?: string; status?: string; branchId?: string }): Promise<{ data: InvWarehouse[]; meta: any }> {
    return api.get(`/inventory/warehouses${toQuery(params)}`);
  },
  createWarehouse(payload: Partial<InvWarehouse>): Promise<InvWarehouse> {
    return api.post('/inventory/warehouses', payload);
  },
  updateWarehouse(id: string, payload: Partial<InvWarehouse>): Promise<InvWarehouse> {
    return api.patch(`/inventory/warehouses/${id}`, payload);
  },
  deleteWarehouse(id: string): Promise<any> {
    return api.delete(`/inventory/warehouses/${id}`);
  },
  getWarehouseLocations(params?: { warehouseId?: string; zone?: string }): Promise<{ data: InvWarehouseLocation[]; meta: any }> {
    return api.get(`/inventory/warehouse-locations${toQuery(params)}`);
  },
  createWarehouseLocation(payload: Partial<InvWarehouseLocation>): Promise<InvWarehouseLocation> {
    return api.post('/inventory/warehouse-locations', payload);
  },
  updateWarehouseLocation(id: string, payload: Partial<InvWarehouseLocation>): Promise<InvWarehouseLocation> {
    return api.patch(`/inventory/warehouse-locations/${id}`, payload);
  },
  deleteWarehouseLocation(id: string): Promise<any> {
    return api.delete(`/inventory/warehouse-locations/${id}`);
  },
  getCrmBranches(): Promise<any> {
    return api.get('/hrm/branches');
  },

  // Suppliers
  getSuppliers(params?: { search?: string; status?: string; state?: string }): Promise<{ data: InvSupplier[]; meta: any }> {
    return api.get(`/inventory/suppliers${toQuery(params)}`);
  },
  getSupplier(id: string): Promise<any> {
    return api.get(`/inventory/suppliers/${id}`);
  },
  createSupplier(payload: Partial<InvSupplier>): Promise<InvSupplier> {
    return api.post('/inventory/suppliers', payload);
  },
  updateSupplier(id: string, payload: Partial<InvSupplier>): Promise<InvSupplier> {
    return api.patch(`/inventory/suppliers/${id}`, payload);
  },
  deleteSupplier(id: string): Promise<any> {
    return api.delete(`/inventory/suppliers/${id}`);
  },

  // Customers (CRM Contact Integrated)
  getCustomers(params?: { search?: string; status?: string; state?: string }): Promise<{ data: InvCustomer[]; meta: any }> {
    return api.get(`/inventory/customers${toQuery(params)}`);
  },
  getAvailableCrmContacts(search?: string): Promise<any[]> {
    return api.get(`/inventory/customers/crm-contacts${toQuery({ search })}`);
  },
  getCustomer(id: string): Promise<any> {
    return api.get(`/inventory/customers/${id}`);
  },
  createCustomer(payload: Record<string, any>): Promise<InvCustomer> {
    return api.post('/inventory/customers', payload);
  },
  updateCustomer(id: string, payload: Record<string, any>): Promise<InvCustomer> {
    return api.patch(`/inventory/customers/${id}`, payload);
  },
  deleteCustomer(id: string): Promise<any> {
    return api.delete(`/inventory/customers/${id}`);
  },

  // Settings & RBAC
  getSettings(): Promise<InvSettings> {
    return api.get('/inventory/settings');
  },
  updateSettings(payload: Partial<InvSettings>): Promise<InvSettings> {
    return api.patch('/inventory/settings', payload);
  },
  getRbacMatrix(): Promise<{ permissions: any[]; roles: Record<string, string[]> }> {
    return api.get('/inventory/settings/rbac-matrix');
  },

  // ---------- PHASE 2: PURCHASE MANAGEMENT ----------

  // Purchase Requisitions
  getPurchaseRequisitions(params?: { search?: string; warehouseId?: string; approvalStatus?: string; page?: number; limit?: number }): Promise<{ data: InvPurchaseRequisition[]; meta: any }> {
    return api.get(`/inventory/purchase-requisitions${toQuery(params)}`);
  },
  createPurchaseRequisition(payload: Record<string, any>): Promise<InvPurchaseRequisition> {
    return api.post('/inventory/purchase-requisitions', payload);
  },
  decidePurchaseRequisition(id: string, payload: { decision: 'APPROVED' | 'REJECTED'; reason?: string }): Promise<InvPurchaseRequisition> {
    return api.patch(`/inventory/purchase-requisitions/${id}/decision`, payload);
  },
  convertRequisitionToPo(id: string, payload: { supplierId: string; expectedDeliveryDate?: string; paymentTerms?: string; notes?: string }): Promise<InvPurchaseOrder> {
    return api.post(`/inventory/purchase-requisitions/${id}/convert-to-po`, payload);
  },

  // Purchase Orders
  getPurchaseOrders(params?: { search?: string; supplierId?: string; warehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvPurchaseOrder[]; meta: any }> {
    return api.get(`/inventory/purchase-orders${toQuery(params)}`);
  },
  getPurchaseOrder(id: string): Promise<InvPurchaseOrder> {
    return api.get(`/inventory/purchase-orders/${id}`);
  },
  createPurchaseOrder(payload: Record<string, any>): Promise<InvPurchaseOrder> {
    return api.post('/inventory/purchase-orders', payload);
  },
  submitPurchaseOrder(id: string): Promise<InvPurchaseOrder> {
    return api.post(`/inventory/purchase-orders/${id}/submit`);
  },
  approvePurchaseOrder(id: string): Promise<InvPurchaseOrder> {
    return api.post(`/inventory/purchase-orders/${id}/approve`);
  },
  cancelPurchaseOrder(id: string): Promise<InvPurchaseOrder> {
    return api.post(`/inventory/purchase-orders/${id}/cancel`);
  },
  closePurchaseOrder(id: string): Promise<InvPurchaseOrder> {
    return api.post(`/inventory/purchase-orders/${id}/close`);
  },

  // Goods Receipt Notes (GRN)
  getGoodsReceipts(params?: { search?: string; supplierId?: string; warehouseId?: string; purchaseOrderId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvGoodsReceiptNote[]; meta: any }> {
    return api.get(`/inventory/goods-receipts${toQuery(params)}`);
  },
  createGoodsReceipt(payload: Record<string, any>): Promise<InvGoodsReceiptNote> {
    return api.post('/inventory/goods-receipts', payload);
  },
  postGoodsReceipt(id: string, payload?: { qualityInspectionStatus?: string; remarks?: string }): Promise<InvGoodsReceiptNote> {
    return api.post(`/inventory/goods-receipts/${id}/post`, payload || {});
  },
  cancelGoodsReceipt(id: string): Promise<InvGoodsReceiptNote> {
    return api.post(`/inventory/goods-receipts/${id}/cancel`);
  },

  // Purchase Invoices
  getPurchaseInvoices(params?: { search?: string; supplierId?: string; paymentStatus?: string; page?: number; limit?: number }): Promise<{ data: InvPurchaseInvoice[]; meta: any }> {
    return api.get(`/inventory/purchase-invoices${toQuery(params)}`);
  },
  createPurchaseInvoice(payload: Record<string, any>): Promise<InvPurchaseInvoice> {
    return api.post('/inventory/purchase-invoices', payload);
  },
  updatePurchaseInvoicePayment(id: string, paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID'): Promise<InvPurchaseInvoice> {
    return api.patch(`/inventory/purchase-invoices/${id}/payment-status`, { paymentStatus });
  },
  uploadPurchaseInvoiceAttachment(id: string, file: File): Promise<InvPurchaseInvoice> {
    const fd = new FormData();
    fd.append('file', file);
    return api.upload(`/inventory/purchase-invoices/${id}/attachment`, fd);
  },

  // Purchase Returns / Debit Notes
  getPurchaseReturns(params?: { search?: string; supplierId?: string; warehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvPurchaseReturn[]; meta: any }> {
    return api.get(`/inventory/purchase-returns${toQuery(params)}`);
  },
  createPurchaseReturn(payload: Record<string, any>): Promise<InvPurchaseReturn> {
    return api.post('/inventory/purchase-returns', payload);
  },
  postPurchaseReturn(id: string): Promise<InvPurchaseReturn> {
    return api.post(`/inventory/purchase-returns/${id}/post`);
  },
  cancelPurchaseReturn(id: string): Promise<InvPurchaseReturn> {
    return api.post(`/inventory/purchase-returns/${id}/cancel`);
  },

  // ---------- PHASE 3: CORE STOCK MANAGEMENT ----------

  getStockBalances(params?: { search?: string; warehouseId?: string; categoryId?: string; stockStatus?: string; page?: number; limit?: number }): Promise<{ data: InvStockBalance[]; meta: any }> {
    return api.get(`/inventory/stock/balances${toQuery(params)}`);
  },
  getLocationStockBalances(params?: { warehouseId?: string; productId?: string }): Promise<{ data: any[]; meta: any }> {
    return api.get(`/inventory/stock/location-balances${toQuery(params)}`);
  },
  recordStockInward(payload: Record<string, any>): Promise<any> {
    return api.post('/inventory/stock/inward', payload);
  },
  recordStockOutward(payload: Record<string, any>): Promise<any> {
    return api.post('/inventory/stock/outward', payload);
  },
  getStockLedger(params?: { search?: string; warehouseId?: string; productId?: string; transactionType?: string; fromDate?: string; toDate?: string; page?: number; limit?: number }): Promise<{ data: InvStockLedgerEntry[]; meta: any }> {
    return api.get(`/inventory/stock/ledger${toQuery(params)}`);
  },
  exportStockLedger(params?: { warehouseId?: string; productId?: string; transactionType?: string; fromDate?: string; toDate?: string }): Promise<void> {
    return api.downloadFile(`/inventory/stock/ledger/export${toQuery(params)}`, 'inventory-stock-ledger.csv');
  },

  // Stock Transfers
  getStockTransfers(params?: { search?: string; sourceWarehouseId?: string; destinationWarehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvStockTransfer[]; meta: any }> {
    return api.get(`/inventory/stock-transfers${toQuery(params)}`);
  },
  createStockTransfer(payload: Record<string, any>): Promise<InvStockTransfer> {
    return api.post('/inventory/stock-transfers', payload);
  },
  submitStockTransfer(id: string): Promise<InvStockTransfer> {
    return api.post(`/inventory/stock-transfers/${id}/submit`);
  },
  approveStockTransfer(id: string): Promise<InvStockTransfer> {
    return api.post(`/inventory/stock-transfers/${id}/approve`);
  },
  dispatchStockTransfer(id: string): Promise<InvStockTransfer> {
    return api.post(`/inventory/stock-transfers/${id}/dispatch`);
  },
  receiveStockTransfer(id: string): Promise<InvStockTransfer> {
    return api.post(`/inventory/stock-transfers/${id}/receive`);
  },
  cancelStockTransfer(id: string): Promise<InvStockTransfer> {
    return api.post(`/inventory/stock-transfers/${id}/cancel`);
  },

  // Stock Adjustments
  getStockAdjustments(params?: { search?: string; warehouseId?: string; adjustmentType?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvStockAdjustment[]; meta: any }> {
    return api.get(`/inventory/stock-adjustments${toQuery(params)}`);
  },
  createStockAdjustment(payload: Record<string, any>): Promise<InvStockAdjustment> {
    return api.post('/inventory/stock-adjustments', payload);
  },
  approveAndPostAdjustment(id: string): Promise<InvStockAdjustment> {
    return api.post(`/inventory/stock-adjustments/${id}/approve-post`);
  },
  rejectStockAdjustment(id: string): Promise<InvStockAdjustment> {
    return api.post(`/inventory/stock-adjustments/${id}/reject`);
  },

  // Stock Reservations
  getStockReservations(params?: { search?: string; warehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvStockReservation[]; meta: any }> {
    return api.get(`/inventory/stock-reservations${toQuery(params)}`);
  },
  createStockReservation(payload: Record<string, any>): Promise<InvStockReservation> {
    return api.post('/inventory/stock-reservations', payload);
  },
  releaseStockReservation(id: string, payload?: { releaseQty?: number }): Promise<InvStockReservation> {
    return api.post(`/inventory/stock-reservations/${id}/release`, payload || {});
  },

  // ---------- PHASE 4: SALES MANAGEMENT ----------

  getSalesOrders(params?: { search?: string; customerId?: string; warehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvSalesOrder[]; meta: any }> {
    return api.get(`/inventory/sales-orders${toQuery(params)}`);
  },
  getSalesOrder(id: string): Promise<InvSalesOrder> {
    return api.get(`/inventory/sales-orders/${id}`);
  },
  createSalesOrder(payload: Record<string, any>): Promise<InvSalesOrder> {
    return api.post('/inventory/sales-orders', payload);
  },
  submitSalesOrder(id: string): Promise<InvSalesOrder> {
    return api.post(`/inventory/sales-orders/${id}/submit`);
  },
  approveSalesOrder(id: string): Promise<InvSalesOrder> {
    return api.post(`/inventory/sales-orders/${id}/approve`);
  },
  cancelSalesOrder(id: string): Promise<InvSalesOrder> {
    return api.post(`/inventory/sales-orders/${id}/cancel`);
  },
  closeSalesOrder(id: string): Promise<InvSalesOrder> {
    return api.post(`/inventory/sales-orders/${id}/close`);
  },

  getDeliveryChallans(params?: { search?: string; customerId?: string; warehouseId?: string; salesOrderId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvDeliveryChallan[]; meta: any }> {
    return api.get(`/inventory/delivery-challans${toQuery(params)}`);
  },
  createDeliveryChallan(payload: Record<string, any>): Promise<InvDeliveryChallan> {
    return api.post('/inventory/delivery-challans', payload);
  },
  dispatchDeliveryChallan(id: string): Promise<InvDeliveryChallan> {
    return api.post(`/inventory/delivery-challans/${id}/dispatch`);
  },
  deliverDeliveryChallan(id: string): Promise<InvDeliveryChallan> {
    return api.post(`/inventory/delivery-challans/${id}/deliver`);
  },
  cancelDeliveryChallan(id: string): Promise<InvDeliveryChallan> {
    return api.post(`/inventory/delivery-challans/${id}/cancel`);
  },

  getSalesInvoices(params?: { search?: string; customerId?: string; paymentStatus?: string; page?: number; limit?: number }): Promise<{ data: InvSalesInvoice[]; meta: any }> {
    return api.get(`/inventory/sales-invoices${toQuery(params)}`);
  },
  createSalesInvoice(payload: Record<string, any>): Promise<InvSalesInvoice> {
    return api.post('/inventory/sales-invoices', payload);
  },
  updateSalesInvoicePayment(id: string, paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID'): Promise<InvSalesInvoice> {
    return api.patch(`/inventory/sales-invoices/${id}/payment-status`, { paymentStatus });
  },

  getSalesReturns(params?: { search?: string; customerId?: string; warehouseId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvSalesReturn[]; meta: any }> {
    return api.get(`/inventory/sales-returns${toQuery(params)}`);
  },
  createSalesReturn(payload: Record<string, any>): Promise<InvSalesReturn> {
    return api.post('/inventory/sales-returns', payload);
  },
  postSalesReturn(id: string): Promise<InvSalesReturn> {
    return api.post(`/inventory/sales-returns/${id}/post`);
  },
  rejectSalesReturn(id: string): Promise<InvSalesReturn> {
    return api.post(`/inventory/sales-returns/${id}/reject`);
  },

  // ---------- PHASE 5: BATCHES, SERIALS, BARCODES & VALUATION ----------

  getBatches(params?: { search?: string; warehouseId?: string; productId?: string; status?: string; expiryWindow?: string; fefoOrder?: boolean; page?: number; limit?: number }): Promise<{ data: InvBatch[]; meta: any }> {
    return api.get(`/inventory/batches${toQuery(params)}`);
  },
  getBatchAlerts(): Promise<{ expiryAlertDays: number; expiredCount: number; nearExpiryCount: number; items: InvBatch[] }> {
    return api.get('/inventory/batches/alerts');
  },
  previewFefoPick(params: { productId: string; warehouseId: string; requiredQty: number }): Promise<any> {
    return api.get(`/inventory/batches/fefo-pick${toQuery(params)}`);
  },
  createBatch(payload: Record<string, any>): Promise<InvBatch> {
    return api.post('/inventory/batches', payload);
  },
  updateBatchStatus(id: string, status: InvBatch['status']): Promise<InvBatch> {
    return api.patch(`/inventory/batches/${id}/status`, { status });
  },
  markExpiredBatches(): Promise<{ markedExpiredCount: number }> {
    return api.post('/inventory/batches/mark-expired');
  },

  getSerialNumbers(params?: { search?: string; warehouseId?: string; productId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: InvSerialNumber[]; meta: any }> {
    return api.get(`/inventory/serial-numbers${toQuery(params)}`);
  },
  lookupSerialNumber(serial: string): Promise<InvSerialNumber[]> {
    return api.get(`/inventory/serial-numbers/lookup/${encodeURIComponent(serial)}`);
  },
  registerSerialNumbers(payload: Record<string, any>): Promise<{ count: number; data: InvSerialNumber[] }> {
    return api.post('/inventory/serial-numbers/bulk', payload);
  },
  updateSerialStatus(id: string, payload: Record<string, any>): Promise<InvSerialNumber> {
    return api.patch(`/inventory/serial-numbers/${id}/status`, payload);
  },

  scanCode(code: string): Promise<any> {
    return api.get(`/inventory/valuation/scan${toQuery({ code })}`);
  },
  generateBarcodeAndQr(productId: string): Promise<InvProduct> {
    return api.post(`/inventory/valuation/generate-barcode/${productId}`);
  },
  getValuationLayers(params?: { warehouseId?: string; productId?: string; openOnly?: boolean; page?: number; limit?: number }): Promise<{ data: InvValuationLayer[]; meta: any }> {
    return api.get(`/inventory/valuation/layers${toQuery(params)}`);
  },
  getValuationSummary(params?: { warehouseId?: string }): Promise<any> {
    return api.get(`/inventory/valuation/summary${toQuery(params)}`);
  },

  // ---------- PHASE 6: 20 REPORTS & OPERATIONAL ALERTS ----------

  getReportCatalog(): Promise<Array<{ key: string; title: string; category: string; description: string }>> {
    return api.get('/inventory/reports/catalog');
  },
  generateReport(
    reportKey: string,
    params?: {
      fromDate?: string;
      toDate?: string;
      warehouseId?: string;
      productId?: string;
      categoryId?: string;
      supplierId?: string;
      customerId?: string;
      search?: string;
    },
  ): Promise<any> {
    return api.get(`/inventory/reports/generate/${reportKey}${toQuery(params)}`);
  },
  exportReport(
    reportKey: string,
    format: 'csv' | 'excel' = 'csv',
    params?: {
      fromDate?: string;
      toDate?: string;
      warehouseId?: string;
      productId?: string;
      categoryId?: string;
      supplierId?: string;
      customerId?: string;
      search?: string;
    },
  ): Promise<void> {
    const ext = format === 'excel' ? 'xls' : 'csv';
    return api.downloadFile(
      `/inventory/reports/export/${reportKey}${toQuery({ ...params, format })}`,
      `${reportKey}-report.${ext}`,
    );
  },
  getAlertsFeed(): Promise<{ liveAlerts: any[]; inAppNotifications: any[]; unreadCount: number }> {
    return api.get('/inventory/reports/alerts/feed');
  },
  scanAlerts(sendEmails = false): Promise<{ evaluated: number; dispatchedInApp: number; dispatchedEmails: number; alerts: any[] }> {
    return api.post('/inventory/reports/alerts/scan', { sendEmails });
  },
};
