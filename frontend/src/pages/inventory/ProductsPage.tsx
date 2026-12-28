import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  CheckCircleIcon,
  XIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TagIcon,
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

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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

  const loadProducts = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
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
        setError(getErrorMessage(err, 'Failed to load products'));
      } finally {
        setLoading(false);
      }
    },
    [search, categoryId, brandId, statusFilter, sortBy, sortOrder, page],
  );

  useEffect(() => {
    loadMasterDropdowns().catch(() => {});
  }, [loadMasterDropdowns]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setImageFile(null);
    setModalError(null);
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
    setModalError(null);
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
      setModalError(null);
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
      await loadProducts({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save product'));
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
      await loadProducts({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update product status'));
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
      setModalError(null);
      const res = await inventoryService.importProducts({ csvText });
      setImportResult(res);
      setSuccess(`Imported ${res.createdCount} of ${res.totalRows} rows cleanly`);
      await loadProducts({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Import failed'));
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

  const subcategories = categories.filter(
    (c) => c.parentId && (!form.categoryId || c.parentId === form.categoryId),
  );

  return (
    <InventoryLayout
      title="Products Catalog"
      actions={
        <>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportProducts('csv')}
          >
            <DownloadIcon size={15} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportProducts('excel')}
          >
            <DownloadIcon size={15} />
            <span>Excel</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => {
              setModalError(null);
              setImportResult(null);
              setShowImportModal(true);
            }}
          >
            <UploadIcon size={15} />
            <span>Import</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={openCreate}>
            <PlusIcon size={15} />
            <span>Add Product</span>
          </button>
        </>
      }
    >
      {/* Search, Filters & Sort Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by product name, SKU, code, barcode, or HSN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search products"
          />
          {search && (
            <button
              type="button"
              className="hrm-search-clear-btn"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </div>
        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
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
            aria-label="Filter by brand"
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
            aria-label="Filter by status"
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
            aria-label="Sort products"
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="name:asc">Name (A-Z)</option>
            <option value="sellingPrice:asc">Price (Low-High)</option>
            <option value="sellingPrice:desc">Price (High-Low)</option>
          </select>

          <span className="hrm-count-pill">{meta.total || 0} products</span>

          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadProducts()}
            title="Refresh"
            aria-label="Refresh products"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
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
                <th>HSN &amp; GST</th>
                <th className="is-right">Pricing</th>
                <th className="is-right">Stock</th>
                <th>Tracking</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="hrm-table-empty">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="hrm-table-empty">
                    No products match your filter criteria. Add a product or import a CSV catalog.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const imgSrc = inventoryService.getProductImageUrl(p.imageUrl);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={p.name}
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 10,
                                objectFit: 'cover',
                                border: '1px solid rgba(16, 185, 129, 0.2)',
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <span className="hrm-emp-avatar" aria-hidden="true">
                              {p.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{p.name}</span>
                            {p.barcode && (
                              <span className="hrm-contact-phone">Barcode: {p.barcode}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="hrm-contact-cell" style={{ gap: 3 }}>
                          <span className="hrm-id-badge">{p.sku}</span>
                          <span className="hrm-contact-phone">{p.productCode}</span>
                        </div>
                      </td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-cell-text">{p.category?.name || '—'}</span>
                          <span className="hrm-contact-phone">{p.brand?.name || 'No Brand'}</span>
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="hrm-contact-cell">
                          <span className="hrm-cell-text">HSN: {p.hsnCode || '—'}</span>
                          <span className="hrm-contact-phone">
                            GST {p.gstRate}% {p.taxInclusive ? '(Incl.)' : '(Excl.)'}
                          </span>
                        </div>
                      </td>
                      <td className="is-right">
                        <div className="hrm-contact-cell" style={{ alignItems: 'flex-end' }}>
                          <span className="hrm-salary-val" style={{ color: '#059669' }}>
                            {formatInr(p.sellingPrice)}
                          </span>
                          <span className="hrm-contact-phone">
                            Buy: {formatInr(p.purchasePrice)}
                          </span>
                        </div>
                      </td>
                      <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                        <div className="hrm-contact-cell" style={{ alignItems: 'flex-end' }}>
                          <span className="hrm-emp-name">
                            {formatQty(p.totalStockQty ?? 0)} {p.unit?.symbol || ''}
                          </span>
                          <span className="hrm-contact-phone">
                            Reorder: {formatQty(p.reorderLevel)}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {p.trackBatch && <span className="hrm-type-badge">Batch</span>}
                          {p.trackSerial && <span className="hrm-type-badge">Serial</span>}
                          {p.trackExpiry && <span className="hrm-type-badge">Expiry</span>}
                          {!p.trackBatch && !p.trackSerial && !p.trackExpiry && (
                            <span className="hrm-contact-phone">Standard</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            p.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          <button
                            type="button"
                            className="erp-btn-icon"
                            style={{ width: 30, height: 30 }}
                            onClick={() => handleViewDetails(p)}
                            title="View Details"
                            aria-label="View product details"
                          >
                            <EyeIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className="erp-btn-icon"
                            style={{ width: 30, height: 30 }}
                            onClick={() => openEdit(p)}
                            title="Edit Product"
                            aria-label="Edit product"
                          >
                            <EditIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className={`erp-btn-icon ${
                              p.status === 'ACTIVE' ? 'erp-btn-icon-danger' : 'erp-btn-icon-primary'
                            }`}
                            style={{ width: 30, height: 30 }}
                            onClick={() => handleToggleStatus(p)}
                            title={p.status === 'ACTIVE' ? 'Deactivate Product' : 'Activate Product'}
                            aria-label={
                              p.status === 'ACTIVE' ? 'Deactivate product' : 'Activate product'
                            }
                          >
                            {p.status === 'ACTIVE' ? (
                              <XIcon size={14} />
                            ) : (
                              <CheckCircleIcon size={14} />
                            )}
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
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 18px',
            borderTop: '1px solid rgba(16, 185, 129, 0.14)',
            fontSize: 12.5,
            color: '#475569',
          }}
        >
          <span>
            Total: <strong>{meta.total || 0}</strong> · Page <strong>{meta.page || 1}</strong> of{' '}
            <strong>{meta.totalPages || 1}</strong>
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-secondary"
              disabled={(meta.page || 1) <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeftIcon size={14} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-secondary"
              disabled={(meta.page || 1) >= (meta.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              <span>Next</span>
              <ChevronRightIcon size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showFormModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowFormModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 820, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <TagIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing ? `Edit Product — ${editing.sku}` : 'Create New Product'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>SKU, HSN/GST slab, pricing &amp; stock tracking policy</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowFormModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">SKU (Unique) *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.sku}
                          onChange={(e) => setForm({ ...form, sku: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product Code (Unique) *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.productCode}
                          onChange={(e) => setForm({ ...form, productCode: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.categoryId}
                          onChange={(e) =>
                            setForm({ ...form, categoryId: e.target.value, subcategoryId: '' })
                          }
                        >
                          <option value="">Select Category...</option>
                          {categories
                            .filter((c) => !c.parentId)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.code})
                              </option>
                            ))}
                          {categories
                            .filter((c) => c.parentId)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.code})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Subcategory</label>
                        <select
                          className="hrm-form-control"
                          value={form.subcategoryId}
                          onChange={(e) => setForm({ ...form, subcategoryId: e.target.value })}
                        >
                          <option value="">None</option>
                          {subcategories.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              {sc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Brand</label>
                        <select
                          className="hrm-form-control"
                          value={form.brandId}
                          onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                        >
                          <option value="">None</option>
                          {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Unit (UOM) *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.unitId}
                          onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                        >
                          <option value="">Select UOM...</option>
                          {units.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.symbol})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Barcode</label>
                        <input
                          className="hrm-form-control"
                          value={form.barcode}
                          onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                          placeholder="EAN-13 / UPC"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Model Number</label>
                        <input
                          className="hrm-form-control"
                          value={form.modelNumber}
                          onChange={(e) => setForm({ ...form, modelNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">HSN Code</label>
                        <input
                          className="hrm-form-control"
                          value={form.hsnCode}
                          onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                          placeholder="e.g. 8501"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">GST Rate (%)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="28"
                          className="hrm-form-control"
                          value={form.gstRate}
                          onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Purchase Price (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={form.purchasePrice}
                          onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Selling Price (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={form.sellingPrice}
                          onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">MRP (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={form.mrp}
                          onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.status}
                          onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Min Stock Level</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="hrm-form-control"
                          value={form.minStockLevel}
                          onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Max Stock Level</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="hrm-form-control"
                          value={form.maxStockLevel}
                          onChange={(e) => setForm({ ...form, maxStockLevel: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reorder Level</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="hrm-form-control"
                          value={form.reorderLevel}
                          onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product Image</label>
                        <input
                          type="file"
                          accept="image/*"
                          className="hrm-form-control"
                          style={{ paddingTop: 7 }}
                          onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                        />
                      </div>
                    </div>

                    <div className="hrm-check-grid">
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.taxInclusive}
                          onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })}
                        />
                        <span>GST Tax-Inclusive</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.trackBatch}
                          onChange={(e) => setForm({ ...form, trackBatch: e.target.checked })}
                        />
                        <span>Track Batch #</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.trackSerial}
                          onChange={(e) => setForm({ ...form, trackSerial: e.target.checked })}
                        />
                        <span>Track Serial #</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.trackExpiry}
                          onChange={(e) => setForm({ ...form, trackExpiry: e.target.checked })}
                        />
                        <span>Track Expiry Date</span>
                      </label>
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Description</label>
                      <textarea
                        rows={2}
                        className="hrm-form-textarea"
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowFormModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Product Details Modal */}
      {viewingProduct &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingProduct(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 680, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {viewingProduct.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">{viewingProduct.name}</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewingProduct.sku}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewingProduct(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-meta-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <div className="hrm-contact-phone">Product Code</div>
                    <strong>{viewingProduct.productCode}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Barcode</div>
                    <strong>{viewingProduct.barcode || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Category</div>
                    <strong>{viewingProduct.category?.name || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Brand</div>
                    <strong>{viewingProduct.brand?.name || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">HSN Code</div>
                    <strong>{viewingProduct.hsnCode || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">GST Slab</div>
                    <strong>
                      {viewingProduct.gstRate}%{' '}
                      {viewingProduct.taxInclusive ? '(Inclusive)' : '(Exclusive)'}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Purchase Price</div>
                    <strong>{formatInr(viewingProduct.purchasePrice)}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Selling / MRP</div>
                    <strong>
                      {formatInr(viewingProduct.sellingPrice)} / {formatInr(viewingProduct.mrp)}
                    </strong>
                  </div>
                </div>

                <div className="hrm-lifecycle-note" style={{ marginBottom: 14 }}>
                  <strong>QR Payload:</strong> <code>{viewingProduct.qrCodeData || 'N/A'}</code>
                </div>

                <div className="hrm-form-field">
                  <label className="hrm-form-label">Warehouse Stock Balances</label>
                  {(viewingProduct.stockBalances || []).length === 0 ? (
                    <div className="hrm-contact-phone">No warehouse stock recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {viewingProduct.stockBalances?.map((b: any) => (
                        <div
                          key={b.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 10,
                            background: '#f8fcfa',
                            border: '1px solid rgba(16, 185, 129, 0.16)',
                            fontSize: 13,
                          }}
                        >
                          <strong>
                            {b.warehouse?.name} ({b.warehouse?.code})
                          </strong>
                          <span>
                            Physical {formatQty(b.physicalQty)} · Available{' '}
                            {formatQty(b.availableQty)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setViewingProduct(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Bulk CSV Import Modal */}
      {showImportModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowImportModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 680, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <UploadIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Bulk Import Products (CSV)</h2>
                    <div className="hrm-profile-meta">
                      <span>Upload a CSV file or paste rows below</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowImportModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                {modalError && (
                  <div className="hrm-modal-error" role="alert">
                    <span>{modalError}</span>
                  </div>
                )}
                <div className="hrm-form-stack">
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Select CSV File</label>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hrm-form-control"
                      style={{ paddingTop: 7 }}
                      onChange={(e) => handleCsvFileUpload(e.target.files?.[0])}
                    />
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">CSV Content</label>
                    <textarea
                      rows={8}
                      className="hrm-code-pre"
                      style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace' }}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                    />
                  </div>
                  {importResult && (
                    <div className="hrm-lifecycle-note">
                      <strong>Result:</strong> Created {importResult.createdCount} /{' '}
                      {importResult.totalRows} (Failed: {importResult.failedCount})
                      {importResult.errors?.length > 0 && (
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: '#be123c' }}>
                          {importResult.errors.map((er: any, idx: number) => (
                            <li key={idx}>
                              Row {er.row} ({er.sku || 'N/A'}): {er.error}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  disabled={saving}
                  onClick={() => setShowImportModal(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-primary"
                  disabled={saving}
                  onClick={handleRunImport}
                >
                  {saving ? 'Importing...' : 'Run Import'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Floating Feedback Toasts */}
      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss notification"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </InventoryLayout>
  );
};
