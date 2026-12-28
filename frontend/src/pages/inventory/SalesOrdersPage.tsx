import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, EyeIcon, XIcon } from '../../components/common/Icons';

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
    items: [{ productId: '', quantity: '1', unitPrice: '0', discountPercent: '0', gstRate: '18', taxInclusive: false }],
  });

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

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getSalesOrders({
        search: search || undefined,
        status: statusFilter,
      });
      setOrders(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales orders');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const previewSummary = useMemo(() => {
    const cust = customers.find((c) => c.id === form.customerId);
    const wh = warehouses.find((w) => w.id === form.warehouseId);
    const isInterState =
      Boolean(cust?.state && wh?.state && cust.state.trim().toLowerCase() !== wh.state.trim().toLowerCase());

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
      setError(null);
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
      await loadOrders();
    } catch (err: any) {
      setError(err?.message || 'Failed to create Sales Order');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (so: InvSalesOrder, action: 'submit' | 'approve' | 'cancel' | 'close') => {
    try {
      setError(null);
      if (action === 'submit') await inventoryService.submitSalesOrder(so.id);
      if (action === 'approve') await inventoryService.approveSalesOrder(so.id);
      if (action === 'cancel') {
        if (!window.confirm(`Cancel Sales Order ${so.salesOrderNumber}? Reserved stock will be automatically released.`)) {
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
      loadOrders();
    } catch (err: any) {
      setError(err?.message || `Failed to ${action} Sales Order`);
    }
  };

  const statusBadge = (s: string) => {
    if (s === 'FULLY_DISPATCHED' || s === 'APPROVED') return 'erp-badge-emerald';
    if (s === 'PARTIALLY_DISPATCHED') return 'erp-badge-cyan';
    if (s === 'PENDING_APPROVAL') return 'erp-badge-amber';
    if (s === 'CANCELLED') return 'erp-badge-rose';
    return 'erp-badge-blue';
  };

  return (
    <InventoryLayout
      title="Sales Orders"
      subtitle="CRM-linked customer orders with CGST+SGST / IGST engine, auto stock reservation on approve & release on cancel"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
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
          <PlusIcon size={15} /> Create Sales Order
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by SO # or customer code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PARTIALLY_DISPATCHED">PARTIALLY DISPATCHED</option>
            <option value="FULLY_DISPATCHED">FULLY DISPATCHED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadOrders}>
            <RefreshCwIcon size={15} />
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
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading sales orders...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No sales orders created yet.</td></tr>
              ) : (
                orders.map((so) => (
                  <tr key={so.id}>
                    <td>
                      <strong>{so.salesOrderNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(so.orderDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>
                      <div>{so.customerName || so.customer?.customerCode}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{so.customer?.state || '—'}</div>
                    </td>
                    <td>{so.warehouse?.name} ({so.warehouse?.code})</td>
                    <td className="is-right">{formatInr(so.taxableAmount)}</td>
                    <td className="is-right">
                      {so.igstAmount > 0 ? `IGST: ${formatInr(so.igstAmount)}` : `C+S: ${formatInr(so.cgstAmount + so.sgstAmount)}`}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(so.totalAmount)}</td>
                    <td><span className={`erp-badge ${statusBadge(so.status)}`}>{so.status.replace(/_/g, ' ')}</span></td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewingSo(so)}>
                          <EyeIcon size={14} />
                        </button>
                        {so.status === 'DRAFT' && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleAction(so, 'submit')}>
                            Submit
                          </button>
                        )}
                        {(so.status === 'DRAFT' || so.status === 'PENDING_APPROVAL') && (
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleAction(so, 'approve')}>
                            <CheckIcon size={14} /> Approve & Reserve
                          </button>
                        )}
                        {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(so.status) && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleAction(so, 'cancel')}>
                            Cancel
                          </button>
                        )}
                        {(so.status === 'PARTIALLY_DISPATCHED' || so.status === 'FULLY_DISPATCHED') && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleAction(so, 'close')}>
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

      {showCreateModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 880, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Customer Sales Order</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowCreateModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Customer (CRM Linked) *</label>
                    <select className="erp-select" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                      <option value="">Select Customer...</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.customerName} ({c.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Fulfillment Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Select Warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Expected Delivery</label>
                    <input type="date" className="erp-input" value={form.expectedDeliveryDate} onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Payment Terms</label>
                    <input className="erp-input" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Sales Order Lines *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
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
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="erp-form-row" style={{ marginBottom: 8, alignItems: 'end' }}>
                      <div className="erp-form-group">
                        <label className="erp-label">Product</label>
                        <select className="erp-select" required value={it.productId} onChange={(e) => handleProductPick(idx, e.target.value)}>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                          ))}
                        </select>
                      </div>
                      <div className="erp-form-group">
                        <label className="erp-label">Qty</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          className="erp-input"
                          required
                          value={it.quantity}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].quantity = e.target.value;
                            setForm({ ...form, items: next });
                          }}
                        />
                      </div>
                      <div className="erp-form-group">
                        <label className="erp-label">Selling Price (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="erp-input"
                          required
                          value={it.unitPrice}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].unitPrice = e.target.value;
                            setForm({ ...form, items: next });
                          }}
                        />
                      </div>
                      <div className="erp-form-group">
                        <label className="erp-label">Disc % / GST %</label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            className="erp-input"
                            value={it.discountPercent}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].discountPercent = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="28"
                            className="erp-input"
                            value={it.gstRate}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].gstRate = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ background: '#F4FAF6', padding: 14, borderRadius: 10, border: '1px solid rgba(16,185,129,0.2)', fontSize: 13.5 }}>
                  <strong>GST Tax Supply Type:</strong>{' '}
                  {previewSummary.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'} — Taxable: {formatInr(previewSummary.taxable)} |{' '}
                  {previewSummary.isInterState
                    ? `IGST: ${formatInr(previewSummary.igst)}`
                    : `CGST: ${formatInr(previewSummary.cgst)} + SGST: ${formatInr(previewSummary.sgst)}`}{' '}
                  | <strong>Estimated Total: {formatInr(previewSummary.total)}</strong>
                </div>

                <div className="erp-form-group">
                  <label className="erp-label">Notes</label>
                  <input className="erp-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Create Sales Order'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingSo && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{viewingSo.salesOrderNumber} — {viewingSo.customerName}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setViewingSo(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body">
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
                      <td>{it.product?.name} ({it.product?.sku})</td>
                      <td className="is-right">{formatQty(it.quantity)}</td>
                      <td className="is-right">{formatQty(it.dispatchedQty ?? 0)}</td>
                      <td className="is-right">{formatInr(it.unitPrice)}</td>
                      <td className="is-right">{formatInr(it.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="erp-modal-footer">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewingSo(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
