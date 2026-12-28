import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvCustomer,
  type InvProduct,
  type InvSalesOrder,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  EyeIcon,
  SendIcon,
  FileTextIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const statusPillClass = (s: string) => {
  if (s === 'FULLY_DISPATCHED' || s === 'APPROVED' || s === 'CLOSED') return 'is-active';
  if (s === 'CANCELLED') return 'is-terminated';
  return 'is-leave';
};

export const SalesOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<InvSalesOrder[]>([]);
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [viewingSo, setViewingSo] = useState<InvSalesOrder | null>(null);
  const [form, setForm] = useState({
    customerId: '',
    warehouseId: '',
    expectedDeliveryDate: '',
    paymentTerms: 'NET_15',
    notes: '',
    submitForApproval: true,
    items: [
      {
        productId: '',
        quantity: '1',
        unitPrice: '0',
        discountPercent: '0',
        gstRate: '18',
        taxInclusive: false,
      },
    ],
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMasterData = useCallback(async () => {
    const [custRes, whRes, prodRes] = await Promise.all([
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setCustomers(custRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadOrders = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getSalesOrders({
          search: search || undefined,
          status: statusFilter,
        });
        setOrders(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load sales orders'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const previewSummary = useMemo(() => {
    const cust = customers.find((c) => c.id === form.customerId);
    const wh = warehouses.find((w) => w.id === form.warehouseId);
    const isInterState = Boolean(
      cust?.state &&
        wh?.state &&
        cust.state.trim().toLowerCase() !== wh.state.trim().toLowerCase(),
    );

    let taxable = 0;
    let gst = 0;
    let total = 0;

    for (const it of form.items) {
      const gross = Number(it.quantity || 0) * Number(it.unitPrice || 0);
      const disc = (gross * Number(it.discountPercent || 0)) / 100;
      const net = Math.max(0, gross - disc);
      const rate = Number(it.gstRate || 0);
      const t = it.taxInclusive && rate > 0 ? net / (1 + rate / 100) : net;
      const g = it.taxInclusive ? net - t : (t * rate) / 100;
      taxable += t;
      gst += g;
      total += it.taxInclusive ? net : t + g;
    }

    return {
      isInterState,
      taxable,
      cgst: isInterState ? 0 : gst / 2,
      sgst: isInterState ? 0 : gst / 2,
      igst: isInterState ? gst : 0,
      total,
    };
  }, [form, customers, warehouses]);

  const handleProductPick = (idx: number, prodId: string) => {
    const p = products.find((x) => x.id === prodId);
    const next = [...form.items];
    next[idx] = {
      ...next[idx],
      productId: prodId,
      unitPrice: p ? String(p.sellingPrice ?? 0) : next[idx].unitPrice,
      gstRate: p ? String(p.gstRate ?? 18) : next[idx].gstRate,
      taxInclusive: p ? Boolean(p.taxInclusive) : false,
    };
    setForm({ ...form, items: next });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createSalesOrder({
        customerId: form.customerId,
        warehouseId: form.warehouseId,
        expectedDeliveryDate: form.expectedDeliveryDate || undefined,
        paymentTerms: form.paymentTerms.trim() || undefined,
        notes: form.notes.trim() || undefined,
        submitForApproval: form.submitForApproval,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          discountPercent: Number(it.discountPercent || 0),
          gstRate: Number(it.gstRate || 0),
          taxInclusive: it.taxInclusive,
        })),
      });
      setSuccess(`Created Sales Order ${created.salesOrderNumber}`);
      setShowCreateModal(false);
      await loadOrders({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create Sales Order'));
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    so: InvSalesOrder,
    action: 'submit' | 'approve' | 'cancel' | 'close',
  ) => {
    try {
      setError(null);
      if (action === 'submit') await inventoryService.submitSalesOrder(so.id);
      if (action === 'approve') await inventoryService.approveSalesOrder(so.id);
      if (action === 'cancel') {
        if (
          !window.confirm(
            `Cancel Sales Order ${so.salesOrderNumber}? Reserved stock will be automatically released.`,
          )
        ) {
          return;
        }
        await inventoryService.cancelSalesOrder(so.id);
      }
      if (action === 'close') await inventoryService.closeSalesOrder(so.id);
      setSuccess(
        action === 'approve'
          ? `Approved ${so.salesOrderNumber} & reserved stock cleanly`
          : action === 'cancel'
            ? `Cancelled ${so.salesOrderNumber} & released reservations`
            : `Updated ${so.salesOrderNumber}`,
      );
      await loadOrders({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, `Failed to ${action} Sales Order`));
    }
  };

  return (
    <InventoryLayout
      title="Sales Orders"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setModalError(null);
            setForm({
              customerId: customers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              expectedDeliveryDate: '',
              paymentTerms: 'NET_15',
              notes: '',
              submitForApproval: true,
              items: [
                {
                  productId: p?.id || '',
                  quantity: '1',
                  unitPrice: String(p?.sellingPrice ?? 0),
                  discountPercent: '0',
                  gstRate: String(p?.gstRate ?? 18),
                  taxInclusive: Boolean(p?.taxInclusive),
                },
              ],
            });
            setShowCreateModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Create Sales Order</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by SO # or customer code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search sales orders"
          />
          {search && (
            <button
              type="button"
              className="hrm-search-clear-btn"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </div>
        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PARTIALLY_DISPATCHED">PARTIALLY DISPATCHED</option>
            <option value="FULLY_DISPATCHED">FULLY DISPATCHED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
          <span className="hrm-count-pill">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadOrders()}
            title="Refresh"
            aria-label="Refresh sales orders"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>SO Number</th>
                <th>Customer</th>
                <th>Warehouse</th>
                <th className="is-right">Taxable</th>
                <th className="is-right">GST</th>
                <th className="is-right">Total</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading sales orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No sales orders created yet.
                  </td>
                </tr>
              ) : (
                orders.map((so) => (
                  <tr key={so.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{so.salesOrderNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(so.orderDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">
                          {so.customerName || so.customer?.customerCode}
                        </span>
                        <span className="hrm-contact-phone">{so.customer?.state || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{so.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{so.warehouse?.code}</span>
                      </div>
                    </td>
                    <td className="is-right">{formatInr(so.taxableAmount)}</td>
                    <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                      {so.igstAmount > 0
                        ? `IGST: ${formatInr(so.igstAmount)}`
                        : `C+S: ${formatInr(so.cgstAmount + so.sgstAmount)}`}
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(so.totalAmount)}
                      </span>
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${statusPillClass(so.status)}`}>
                        {so.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="View SO Lines"
                          aria-label="View SO lines"
                          onClick={() => setViewingSo(so)}
                        >
                          <EyeIcon size={14} />
                        </button>
                        {so.status === 'DRAFT' && (
                          <button
                            type="button"
                            className="erp-btn-icon"
                            style={{ width: 30, height: 30 }}
                            title="Submit for Approval"
                            aria-label="Submit SO for approval"
                            onClick={() => handleAction(so, 'submit')}
                          >
                            <SendIcon size={14} />
                          </button>
                        )}
                        {(so.status === 'DRAFT' || so.status === 'PENDING_APPROVAL') && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Approve & Reserve Stock"
                            aria-label="Approve and reserve stock"
                            onClick={() => handleAction(so, 'approve')}
                          >
                            <CheckIcon size={14} />
                          </button>
                        )}
                        {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(so.status) && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-danger"
                            style={{ width: 30, height: 30 }}
                            title="Cancel SO"
                            aria-label="Cancel sales order"
                            onClick={() => handleAction(so, 'cancel')}
                          >
                            <XIcon size={14} />
                          </button>
                        )}
                        {(so.status === 'PARTIALLY_DISPATCHED' ||
                          so.status === 'FULLY_DISPATCHED') && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-secondary"
                            onClick={() => handleAction(so, 'close')}
                          >
                            Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreateModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowCreateModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 880, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Create Customer Sales Order</h2>
                    <div className="hrm-profile-meta">
                      <span>CRM-linked customer orders &amp; automatic stock reservation</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreate} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.customerId}
                          onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                        >
                          <option value="">Select Customer...</option>
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.customerName} ({c.state || 'IN'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.warehouseId}
                          onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                        >
                          <option value="">Select Warehouse...</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.state || 'IN'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Expected Delivery</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.expectedDeliveryDate}
                          onChange={(e) =>
                            setForm({ ...form, expectedDeliveryDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Terms</label>
                        <input
                          className="hrm-form-control"
                          value={form.paymentTerms}
                          onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-stack" style={{ gap: 10 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <label className="hrm-form-label">Sales Order Lines *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() => {
                            const p = products[0];
                            setForm({
                              ...form,
                              items: [
                                ...form.items,
                                {
                                  productId: p?.id || '',
                                  quantity: '1',
                                  unitPrice: String(p?.sellingPrice ?? 0),
                                  discountPercent: '0',
                                  gstRate: String(p?.gstRate ?? 18),
                                  taxInclusive: Boolean(p?.taxInclusive),
                                },
                              ],
                            });
                          }}
                        >
                          <PlusIcon size={13} />
                          <span>Add Line</span>
                        </button>
                      </div>
                      {form.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="hrm-form-grid-4"
                          style={{
                            padding: 10,
                            borderRadius: 10,
                            border: '1px solid rgba(16, 185, 129, 0.16)',
                            alignItems: 'end',
                          }}
                        >
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Product
                            </label>
                            <select
                              className="hrm-form-control"
                              required
                              value={it.productId}
                              onChange={(e) => handleProductPick(idx, e.target.value)}
                            >
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.sku})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Qty
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              className="hrm-form-control"
                              required
                              value={it.quantity}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].quantity = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Selling Price (₹)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="hrm-form-control"
                              required
                              value={it.unitPrice}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].unitPrice = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
                            <div className="hrm-form-field" style={{ flex: 1 }}>
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Disc%
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                className="hrm-form-control"
                                value={it.discountPercent}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].discountPercent = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            <div className="hrm-form-field" style={{ flex: 1 }}>
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                GST%
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="28"
                                className="hrm-form-control"
                                value={it.gstRate}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].gstRate = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            {form.items.length > 1 && (
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-danger"
                                style={{ width: 38, height: 38, flexShrink: 0 }}
                                title="Remove line"
                                onClick={() =>
                                  setForm({
                                    ...form,
                                    items: form.items.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <XIcon size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hrm-payroll-summary-box">
                      <div className="hrm-payroll-summary-meta">
                        <div>
                          <strong>
                            {previewSummary.isInterState
                              ? 'Inter-State (IGST)'
                              : 'Intra-State (CGST + SGST)'}
                          </strong>
                        </div>
                        <div>
                          Taxable: {formatInr(previewSummary.taxable)} ·{' '}
                          {previewSummary.isInterState
                            ? `IGST: ${formatInr(previewSummary.igst)}`
                            : `CGST: ${formatInr(previewSummary.cgst)} + SGST: ${formatInr(previewSummary.sgst)}`}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="hrm-payroll-summary-net-label">Estimated Total</div>
                        <div className="hrm-payroll-summary-net-val">
                          {formatInr(previewSummary.total)}
                        </div>
                      </div>
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Notes</label>
                      <input
                        className="hrm-form-control"
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Create Sales Order'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {viewingSo &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingSo(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 700, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">{viewingSo.salesOrderNumber}</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewingSo.customerName}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewingSo(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-panel">
                  <table className="hrm-data-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th className="is-right">Ordered</th>
                        <th className="is-right">Dispatched</th>
                        <th className="is-right">Unit Price</th>
                        <th className="is-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingSo.items.map((it, idx) => (
                        <tr key={idx}>
                          <td>
                            {it.product?.name} ({it.product?.sku})
                          </td>
                          <td className="is-right">{formatQty(it.quantity)}</td>
                          <td className="is-right">{formatQty(it.dispatchedQty ?? 0)}</td>
                          <td className="is-right">{formatInr(it.unitPrice)}</td>
                          <td className="is-right">
                            <span className="hrm-salary-val" style={{ color: '#059669' }}>
                              {formatInr(it.totalAmount)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setViewingSo(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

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
