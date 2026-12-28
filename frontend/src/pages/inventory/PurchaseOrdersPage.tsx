import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvProduct,
  type InvPurchaseOrder,
  type InvSupplier,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, EyeIcon, XIcon } from '../../components/common/Icons';

export const PurchaseOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<InvPurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [viewingPo, setViewingPo] = useState<InvPurchaseOrder | null>(null);
  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    expectedDeliveryDate: '',
    paymentTerms: 'NET_30',
    notes: '',
    submitForApproval: true,
    items: [{ productId: '', quantity: '10', unitPrice: '0', discountPercent: '0', gstRate: '18', taxInclusive: false }],
  });

  const loadMasterData = useCallback(async () => {
    const [supRes, whRes, prodRes] = await Promise.all([
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setSuppliers(supRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getPurchaseOrders({
        search: search || undefined,
        status: statusFilter,
      });
      setOrders(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchase orders');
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
    const sup = suppliers.find((s) => s.id === form.supplierId);
    const wh = warehouses.find((w) => w.id === form.warehouseId);
    const isInterState =
      Boolean(sup?.state && wh?.state && sup.state.trim().toLowerCase() !== wh.state.trim().toLowerCase());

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
  }, [form, suppliers, warehouses]);

  const handleProductPick = (idx: number, prodId: string) => {
    const p = products.find((x) => x.id === prodId);
    const next = [...form.items];
    next[idx] = {
      ...next[idx],
      productId: prodId,
      unitPrice: p ? String(p.purchasePrice ?? 0) : next[idx].unitPrice,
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
      const created = await inventoryService.createPurchaseOrder({
        supplierId: form.supplierId,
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
      setSuccess(`Created PO ${created.poNumber} (${created.status})`);
      setShowCreateModal(false);
      await loadOrders();
    } catch (err: any) {
      setError(err?.message || 'Failed to create Purchase Order');
    } finally {
      setSaving(false);
    }
  };

  const handlePoAction = async (po: InvPurchaseOrder, action: 'submit' | 'approve' | 'cancel' | 'close') => {
    try {
      setError(null);
      if (action === 'submit') await inventoryService.submitPurchaseOrder(po.id);
      if (action === 'approve') await inventoryService.approvePurchaseOrder(po.id);
      if (action === 'cancel') {
        if (!window.confirm(`Cancel PO ${po.poNumber}?`)) return;
        await inventoryService.cancelPurchaseOrder(po.id);
      }
      if (action === 'close') await inventoryService.closePurchaseOrder(po.id);
      setSuccess(`Updated PO ${po.poNumber} (${action})`);
      await loadOrders();
    } catch (err: any) {
      setError(err?.message || `Failed to ${action} PO`);
    }
  };

  const statusBadge = (s: string) => {
    if (s === 'FULLY_RECEIVED' || s === 'APPROVED') return 'erp-badge-emerald';
    if (s === 'PARTIALLY_RECEIVED') return 'erp-badge-cyan';
    if (s === 'PENDING_APPROVAL') return 'erp-badge-amber';
    if (s === 'CANCELLED') return 'erp-badge-rose';
    return 'erp-badge-blue';
  };

  return (
    <InventoryLayout
      title="Purchase Orders"
      subtitle="Indian GST Purchase Orders (CGST+SGST intra-state / IGST inter-state), approvals & partial receipt tracking"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setForm({
              supplierId: suppliers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              expectedDeliveryDate: '',
              paymentTerms: 'NET_30',
              notes: '',
              submitForApproval: true,
              items: [
                {
                  productId: p?.id || '',
                  quantity: '10',
                  unitPrice: String(p?.purchasePrice ?? 0),
                  discountPercent: '0',
                  gstRate: String(p?.gstRate ?? 18),
                  taxInclusive: Boolean(p?.taxInclusive),
                },
              ],
            });
            setShowCreateModal(true);
          }}
        >
          <PlusIcon size={15} /> Create Purchase Order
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
            placeholder="Search by PO number or supplier name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All PO Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PARTIALLY_RECEIVED">PARTIALLY RECEIVED</option>
            <option value="FULLY_RECEIVED">FULLY RECEIVED</option>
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
                <th>PO Number</th>
                <th>Supplier</th>
                <th>Warehouse</th>
                <th className="is-right">Taxable</th>
                <th className="is-right">GST (C+S / I)</th>
                <th className="is-right">Total Amount</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading purchase orders...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No purchase orders created yet.</td></tr>
              ) : (
                orders.map((po) => (
                  <tr key={po.id}>
                    <td>
                      <strong>{po.poNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(po.poDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>
                      <div>{po.supplier?.supplierName}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{po.supplier?.state || '—'}</div>
                    </td>
                    <td>{po.warehouse?.name} ({po.warehouse?.code})</td>
                    <td className="is-right">{formatInr(po.taxableAmount)}</td>
                    <td className="is-right">
                      {po.igstAmount > 0 ? (
                        <span>IGST: {formatInr(po.igstAmount)}</span>
                      ) : (
                        <span>C+S: {formatInr(po.cgstAmount + po.sgstAmount)}</span>
                      )}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(po.totalAmount)}</td>
                    <td><span className={`erp-badge ${statusBadge(po.status)}`}>{po.status.replace(/_/g, ' ')}</span></td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewingPo(po)} title="View PO Lines">
                          <EyeIcon size={14} />
                        </button>
                        {po.status === 'DRAFT' && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handlePoAction(po, 'submit')}>
                            Submit
                          </button>
                        )}
                        {(po.status === 'DRAFT' || po.status === 'PENDING_APPROVAL') && (
                          <>
                            <button type="button" className="erp-btn erp-btn-primary" onClick={() => handlePoAction(po, 'approve')}>
                              <CheckIcon size={14} /> Approve
                            </button>
                            <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handlePoAction(po, 'cancel')}>
                              Cancel
                            </button>
                          </>
                        )}
                        {(po.status === 'APPROVED' || po.status === 'PARTIALLY_RECEIVED' || po.status === 'FULLY_RECEIVED') && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handlePoAction(po, 'close')}>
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

      {/* Create PO Modal */}
      {showCreateModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 880, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Purchase Order</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowCreateModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Supplier *</label>
                    <select className="erp-select" required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                      <option value="">Select Supplier...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>{s.supplierName} ({s.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse *</label>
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
                    <strong>PO Line Items *</strong>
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
                              unitPrice: String(p?.purchasePrice ?? 0),
                              discountPercent: '0',
                              gstRate: String(p?.gstRate ?? 18),
                              taxInclusive: Boolean(p?.taxInclusive),
                            },
                          ],
                        });
                      }}
                    >
                      <PlusIcon size={14} /> Add Product Line
                    </button>
                  </div>

                  {form.items.map((it, idx) => (
                    <div key={idx} className="erp-form-row" style={{ marginBottom: 8, alignItems: 'end' }}>
                      <div className="erp-form-group">
                        <label className="erp-label">Product</label>
                        <select className="erp-select" required value={it.productId} onChange={(e) => handleProductPick(idx, e.target.value)}>
                          <option value="">Select Product...</option>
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
                        <label className="erp-label">Unit Price (INR)</label>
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
                            placeholder="Disc"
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
                            placeholder="GST"
                            value={it.gstRate}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].gstRate = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                      {form.items.length > 1 && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Live GST Summary Banner */}
                <div style={{ background: '#F4FAF6', padding: 14, borderRadius: 10, border: '1px solid rgba(16,185,129,0.2)', fontSize: 13.5 }}>
                  <strong>GST Tax Supply Type:</strong>{' '}
                  {previewSummary.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'} — Taxable: {formatInr(previewSummary.taxable)} |{' '}
                  {previewSummary.isInterState
                    ? `IGST: ${formatInr(previewSummary.igst)}`
                    : `CGST: ${formatInr(previewSummary.cgst)} + SGST: ${formatInr(previewSummary.sgst)}`}{' '}
                  | <strong>Estimated Total: {formatInr(previewSummary.total)}</strong>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={form.submitForApproval}
                    onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked })}
                  />
                  Submit immediately for Approval (or auto-approve per Inventory Settings)
                </label>

                <div className="erp-form-group">
                  <label className="erp-label">Notes</label>
                  <input className="erp-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Purchase Order'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO Detail Modal */}
      {viewingPo && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 700 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{viewingPo.poNumber} — {viewingPo.supplier?.supplierName}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setViewingPo(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="is-right">Ordered</th>
                    <th className="is-right">Received</th>
                    <th className="is-right">Unit Price</th>
                    <th className="is-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewingPo.items.map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.product?.name} ({it.product?.sku})</td>
                      <td className="is-right">{formatQty(it.quantity)}</td>
                      <td className="is-right">{formatQty(it.receivedQty ?? 0)}</td>
                      <td className="is-right">{formatInr(it.unitPrice)}</td>
                      <td className="is-right">{formatInr(it.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="erp-modal-footer">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewingPo(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
