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
};
