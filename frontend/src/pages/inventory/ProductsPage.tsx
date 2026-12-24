import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvBrand,
  type InvCategory,
  type InvProduct,
  type InvUnit,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EditIcon,
  EyeIcon,
  UploadIcon,
  DownloadIcon,
  XIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../../components/common/Icons';

type ProductFormState = {
  name: string;
  sku: string;
  productCode: string;
  barcode: string;
  description: string;
  categoryId: string;
  subcategoryId: string;
  brandId: string;
  unitId: string;
  modelNumber: string;
  hsnCode: string;
  gstRate: string;
  taxInclusive: boolean;
  purchasePrice: string;
  sellingPrice: string;
  mrp: string;
  minStockLevel: string;
  maxStockLevel: string;
  reorderLevel: string;
  trackBatch: boolean;
  trackSerial: boolean;
  trackExpiry: boolean;
  status: 'ACTIVE' | 'INACTIVE';
};

const EMPTY_FORM: ProductFormState = {
  name: '',
  sku: '',
  productCode: '',
  barcode: '',
  description: '',
  categoryId: '',
  subcategoryId: '',
  brandId: '',
  unitId: '',
  modelNumber: '',
  hsnCode: '',
  gstRate: '18',
  taxInclusive: false,
  purchasePrice: '0',
  sellingPrice: '0',
  mrp: '0',
  minStockLevel: '0',
  maxStockLevel: '0',
  reorderLevel: '10',
  trackBatch: false,
  trackSerial: false,
  trackExpiry: false,
  status: 'ACTIVE',
};

export const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [categories, setCategories] = useState<InvCategory[]>([]);
  const [brands, setBrands] = useState<InvBrand[]>([]);
  const [units, setUnits] = useState<InvUnit[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editing, setEditing] = useState<InvProduct | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [viewingProduct, setViewingProduct] = useState<InvProduct | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,sku,productCode,category,brand,unit,hsnCode,gstRate,purchasePrice,sellingPrice,mrp,reorderLevel\nSteel Bolt M10,SKU-BLT-M10,PRD-5001,,,,7318,18,12,18,20,50',
  );
  const [importResult, setImportResult] = useState<any>(null);

  const loadMasterDropdowns = useCallback(async () => {
    const [catRes, brandRes, unitRes] = await Promise.all([
      inventoryService.getCategories({ status: 'ACTIVE' }),
      inventoryService.getBrands({ status: 'ACTIVE' }),
      inventoryService.getUnits({ status: 'ACTIVE' }),
    ]);
    setCategories(catRes?.data || []);
    setBrands(brandRes?.data || []);
    setUnits(unitRes?.data || []);
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getProducts({
        search: search || undefined,
        categoryId: categoryId || undefined,
        brandId: brandId || undefined,
        status: statusFilter,
        sortBy,
        sortOrder,
        page,
        limit: 15,
      });
      setProducts(res?.data || []);
      setMeta(res?.meta || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err: any) {
      setError(err?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, brandId, statusFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    loadMasterDropdowns().catch(() => {});
  }, [loadMasterDropdowns]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setImageFile(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id || '',
      unitId: units[0]?.id || '',
    });
    setShowFormModal(true);
  };

  const openEdit = (p: InvProduct) => {
    setEditing(p);
    setImageFile(null);
    setForm({
      name: p.name,
      sku: p.sku,
      productCode: p.productCode,
      barcode: p.barcode || '',
      description: p.description || '',
      categoryId: p.categoryId,
      subcategoryId: p.subcategoryId || '',
      brandId: p.brandId || '',
      unitId: p.unitId,
      modelNumber: p.modelNumber || '',
      hsnCode: p.hsnCode || '',
      gstRate: String(p.gstRate ?? 18),
      taxInclusive: Boolean(p.taxInclusive),
      purchasePrice: String(p.purchasePrice ?? 0),
      sellingPrice: String(p.sellingPrice ?? 0),
      mrp: String(p.mrp ?? 0),
      minStockLevel: String(p.minStockLevel ?? 0),
      maxStockLevel: String(p.maxStockLevel ?? 0),
      reorderLevel: String(p.reorderLevel ?? 10),
      trackBatch: Boolean(p.trackBatch),
      trackSerial: Boolean(p.trackSerial),
      trackExpiry: Boolean(p.trackExpiry),
      status: p.status,
    });
    setShowFormModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload: any = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        productCode: form.productCode.trim().toUpperCase(),
        barcode: form.barcode.trim() || undefined,
        description: form.description.trim() || undefined,
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || undefined,
        brandId: form.brandId || undefined,
        unitId: form.unitId,
        modelNumber: form.modelNumber.trim() || undefined,
        hsnCode: form.hsnCode.trim() || undefined,
        gstRate: Number(form.gstRate || 0),
        taxInclusive: form.taxInclusive,
        purchasePrice: Number(form.purchasePrice || 0),
        sellingPrice: Number(form.sellingPrice || 0),
        mrp: Number(form.mrp || 0),
        minStockLevel: Number(form.minStockLevel || 0),
        maxStockLevel: Number(form.maxStockLevel || 0),
        reorderLevel: Number(form.reorderLevel || 0),
        trackBatch: form.trackBatch,
        trackSerial: form.trackSerial,
        trackExpiry: form.trackExpiry,
        status: form.status,
      };

      const saved = editing
        ? await inventoryService.updateProduct(editing.id, payload)
        : await inventoryService.createProduct(payload);

      if (imageFile && saved?.id) {
        await inventoryService.uploadProductImage(saved.id, imageFile);
      }

      setSuccess(editing ? `Updated product ${saved.sku}` : `Created product ${saved.sku}`);
      setShowFormModal(false);
      await loadProducts();
    } catch (err: any) {
      setError(err?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (p: InvProduct) => {
    const next = p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`${next === 'INACTIVE' ? 'Deactivate' : 'Activate'} product '${p.name}'?`)) {
      return;
    }
    try {
      await inventoryService.toggleProductStatus(p.id, next);
      setSuccess(`Product ${p.sku} marked ${next}`);
      loadProducts();
    } catch (err: any) {
      setError(err?.message || 'Failed to update product status');
    }
  };

  const handleCsvFileUpload = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleRunImport = async () => {
    try {
      setSaving(true);
      setError(null);
      const res = await inventoryService.importProducts({ csvText });
      setImportResult(res);
      setSuccess(`Imported ${res.createdCount} of ${res.totalRows} rows cleanly`);
      await loadProducts();
    } catch (err: any) {
      setError(err?.message || 'Import failed');
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetails = async (p: InvProduct) => {
    try {
      const full = await inventoryService.getProduct(p.id);
      setViewingProduct(full);
    } catch {
      setViewingProduct(p);
    }
  };

  const subcategories = categories.filter((c) => c.parentId && (!form.categoryId || c.parentId === form.categoryId));

  return (
    <InventoryLayout
      title="Products Catalog"
      subtitle="Master product catalog with unique SKU, HSN/GST slabs, barcode/QR data & bulk CSV/Excel import-export"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportProducts('csv')}
          >
            <DownloadIcon size={15} /> CSV
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportProducts('excel')}
          >
            <DownloadIcon size={15} /> Excel
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => {
              setImportResult(null);
              setShowImportModal(true);
            }}
          >
            <UploadIcon size={15} /> Import CSV
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={openCreate}>
            <PlusIcon size={15} /> Add Product
          </button>
        </div>
      }
    >
      {error && (
        <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c', fontSize: 13.5 }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857', fontSize: 13.5 }}>
          {success}
        </div>
      )}

      {/* Search, Filters & Sort Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by product name, SKU, code, barcode, or HSN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="hrm-filter-select"
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select
            className="hrm-filter-select"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              setSortBy(sb);
              setSortOrder(so as 'asc' | 'desc');
            }}
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="name:asc">Name (A-Z)</option>
            <option value="sellingPrice:asc">Price (Low-High)</option>
            <option value="sellingPrice:desc">Price (High-Low)</option>
          </select>

          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadProducts}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU / Code</th>
                <th>Category / Brand</th>
                <th>HSN & GST</th>
                <th className="is-right">Purchase / Selling</th>
                <th className="is-right">Stock</th>
                <th>Tracking</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    Loading products from PostgreSQL...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    No products match your filter criteria. Add a product or import a CSV catalog.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const imgSrc = inventoryService.getProductImageUrl(p.imageUrl);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={p.name}
                              style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', border: '1px solid #e2e8f0' }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 8,
                                background: '#EAF4ED',
                                color: '#059669',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: 13,
                              }}
                            >
                              {p.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.name}</div>
                            {p.barcode && <div style={{ fontSize: 11.5, color: '#64748b' }}>Barcode: {p.barcode}</div>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.sku}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{p.productCode}</div>
                      </td>
                      <td>
                        <div>{p.category?.name || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{p.brand?.name || 'No Brand'}</div>
                      </td>
                      <td>
                        <div>HSN: {p.hsnCode || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          GST {p.gstRate}% {p.taxInclusive ? '(Incl.)' : '(Excl.)'}
                        </div>
                      </td>
                      <td className="is-right">
                        <div style={{ fontWeight: 600 }}>{formatInr(p.sellingPrice)}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>Buy: {formatInr(p.purchasePrice)}</div>
                      </td>
                      <td className="is-right">
                        <div style={{ fontWeight: 700 }}>
                          {formatQty(p.totalStockQty ?? 0)} {p.unit?.symbol || ''}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>Reorder: {formatQty(p.reorderLevel)}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {p.trackBatch && <span className="erp-badge erp-badge-blue">Batch</span>}
                          {p.trackSerial && <span className="erp-badge erp-badge-violet">Serial</span>}
                          {p.trackExpiry && <span className="erp-badge erp-badge-amber">Expiry</span>}
                          {!p.trackBatch && !p.trackSerial && !p.trackExpiry && (
                            <span style={{ color: '#94a3b8', fontSize: 12 }}>Standard</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`erp-badge ${p.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleViewDetails(p)} title="View Details">
                            <EyeIcon size={14} />
                          </button>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => openEdit(p)} title="Edit Product">
                            <EditIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            onClick={() => handleToggleStatus(p)}
                            title={p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          >
                            {p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid #f1f5f9' }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>
            Total Products: <strong>{meta.total || 0}</strong> (Page {meta.page || 1} of {meta.totalPages || 1})
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              disabled={(meta.page || 1) <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeftIcon size={14} /> Prev
            </button>
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              disabled={(meta.page || 1) >= (meta.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRightIcon size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showFormModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? `Edit Product — ${editing.sku}` : 'Create New Product'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowFormModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Product Name *</label>
                    <input className="erp-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">SKU (Unique) *</label>
                    <input className="erp-input" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Product Code (Unique) *</label>
                    <input className="erp-input" required value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Category *</label>
                    <select className="erp-select" required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value, subcategoryId: '' })}>
                      <option value="">Select Category...</option>
                      {categories.filter((c) => !c.parentId).map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                      ))}
                      {categories.filter((c) => c.parentId).map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Subcategory</label>
                    <select className="erp-select" value={form.subcategoryId} onChange={(e) => setForm({ ...form, subcategoryId: e.target.value })}>
                      <option value="">None</option>
                      {subcategories.map((sc) => (
                        <option key={sc.id} value={sc.id}>{sc.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Brand</label>
                    <select className="erp-select" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                      <option value="">None</option>
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Unit of Measurement *</label>
                    <select className="erp-select" required value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })}>
                      <option value="">Select UOM...</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Barcode</label>
                    <input className="erp-input" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} placeholder="EAN-13 / UPC" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Model Number</label>
                    <input className="erp-input" value={form.modelNumber} onChange={(e) => setForm({ ...form, modelNumber: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">HSN Code</label>
                    <input className="erp-input" value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} placeholder="e.g. 8501" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">GST Rate (%)</label>
                    <input type="number" step="0.01" min="0" max="28" className="erp-input" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Purchase Price (INR)</label>
                    <input type="number" step="0.01" min="0" className="erp-input" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Selling Price (INR)</label>
                    <input type="number" step="0.01" min="0" className="erp-input" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">MRP (INR)</label>
                    <input type="number" step="0.01" min="0" className="erp-input" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Status</label>
                    <select className="erp-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Minimum Stock Level</label>
                    <input type="number" step="0.001" min="0" className="erp-input" value={form.minStockLevel} onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Maximum Stock Level</label>
                    <input type="number" step="0.001" min="0" className="erp-input" value={form.maxStockLevel} onChange={(e) => setForm({ ...form, maxStockLevel: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Reorder Level</label>
                    <input type="number" step="0.001" min="0" className="erp-input" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Product Image</label>
                    <input type="file" accept="image/*" className="erp-input" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', padding: '6px 0' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input type="checkbox" checked={form.taxInclusive} onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })} />
                    GST Tax-Inclusive Pricing
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input type="checkbox" checked={form.trackBatch} onChange={(e) => setForm({ ...form, trackBatch: e.target.checked })} />
                    Track Batch Number
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input type="checkbox" checked={form.trackSerial} onChange={(e) => setForm({ ...form, trackSerial: e.target.checked })} />
                    Track Serial Number
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input type="checkbox" checked={form.trackExpiry} onChange={(e) => setForm({ ...form, trackExpiry: e.target.checked })} />
                    Track Expiry Date
                  </label>
                </div>

                <div className="erp-form-group">
                  <label className="erp-label">Description</label>
                  <textarea rows={2} className="erp-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>

              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowFormModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Details Modal */}
      {viewingProduct && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{viewingProduct.name} ({viewingProduct.sku})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setViewingProduct(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body" style={{ fontSize: 13.5 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                <div><strong>Product Code:</strong> {viewingProduct.productCode}</div>
                <div><strong>Barcode:</strong> {viewingProduct.barcode || '—'}</div>
                <div><strong>Category:</strong> {viewingProduct.category?.name || '—'}</div>
                <div><strong>Brand:</strong> {viewingProduct.brand?.name || '—'}</div>
                <div><strong>HSN Code:</strong> {viewingProduct.hsnCode || '—'}</div>
                <div><strong>GST Slab:</strong> {viewingProduct.gstRate}% {viewingProduct.taxInclusive ? '(Inclusive)' : '(Exclusive)'}</div>
                <div><strong>Purchase Price:</strong> {formatInr(viewingProduct.purchasePrice)}</div>
                <div><strong>Selling Price / MRP:</strong> {formatInr(viewingProduct.sellingPrice)} / {formatInr(viewingProduct.mrp)}</div>
              </div>
              <div style={{ background: '#F4FAF6', padding: 10, borderRadius: 8 }}>
                <strong>QR Payload:</strong> <code>{viewingProduct.qrCodeData || 'N/A'}</code>
              </div>
              <div>
                <strong>Warehouse Stock Balances:</strong>
                {(viewingProduct.stockBalances || []).length === 0 ? (
                  <p style={{ color: '#64748b', margin: '6px 0 0' }}>No warehouse stock recorded yet.</p>
                ) : (
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {viewingProduct.stockBalances?.map((b: any) => (
                      <li key={b.id}>
                        {b.warehouse?.name} ({b.warehouse?.code}): Physical {formatQty(b.physicalQty)}, Available {formatQty(b.availableQty)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="erp-modal-footer">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewingProduct(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {showImportModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Bulk Import Products (CSV)</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowImportModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body">
              <div className="erp-form-group">
                <label className="erp-label">Select CSV File (or paste CSV rows below)</label>
                <input type="file" accept=".csv,text/csv" className="erp-input" onChange={(e) => handleCsvFileUpload(e.target.files?.[0])} />
              </div>
              <div className="erp-form-group">
                <label className="erp-label">CSV Content</label>
                <textarea rows={7} className="erp-textarea" style={{ fontFamily: 'monospace', fontSize: 12 }} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
              </div>
              {importResult && (
                <div style={{ padding: 12, background: '#f8fafc', borderRadius: 8, fontSize: 13 }}>
                  <strong>Result:</strong> Created {importResult.createdCount} / {importResult.totalRows} (Failed: {importResult.failedCount})
                  {importResult.errors?.length > 0 && (
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: '#be123c' }}>
                      {importResult.errors.map((er: any, idx: number) => (
                        <li key={idx}>Row {er.row} ({er.sku || 'N/A'}): {er.error}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="erp-modal-footer">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowImportModal(false)}>Close</button>
              <button type="button" className="erp-btn erp-btn-primary" disabled={saving} onClick={handleRunImport}>
                {saving ? 'Importing...' : 'Run Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
