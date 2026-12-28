import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvGoodsReceiptNote,
  type InvProduct,
  type InvPurchaseInvoice,
  type InvPurchaseReturn,
  type InvSupplier,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

export const PurchaseReturnsPage: React.FC = () => {
  const [returns, setReturns] = useState<InvPurchaseReturn[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [grns, setGrns] = useState<InvGoodsReceiptNote[]>([]);
  const [invoices, setInvoices] = useState<InvPurchaseInvoice[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    grnId: '',
    purchaseInvoiceId: '',
    debitNoteNumber: '',
    reason: '',
    items: [{ productId: '', returnQty: '1', unitPrice: '0', batchNumber: '' }],
  });

  const loadMasterData = useCallback(async () => {
    const [supRes, whRes, prodRes, grnRes, invRes] = await Promise.all([
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getGoodsReceipts({ status: 'APPROVED_POSTED', limit: 100 }),
      inventoryService.getPurchaseInvoices({ limit: 100 }),
    ]);
    setSuppliers(supRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
    setGrns(grnRes?.data || []);
    setInvoices(invRes?.data || []);
  }, []);

  const loadReturns = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getPurchaseReturns({
        search: search || undefined,
        status: statusFilter,
      });
      setReturns(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchase returns');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createPurchaseReturn({
        supplierId: form.supplierId,
        warehouseId: form.warehouseId,
        grnId: form.grnId || undefined,
        purchaseInvoiceId: form.purchaseInvoiceId || undefined,
        debitNoteNumber: form.debitNoteNumber.trim() || undefined,
        reason: form.reason.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          returnQty: Number(it.returnQty),
          unitPrice: Number(it.unitPrice),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Created draft Purchase Return ${created.returnNumber}`);
      setShowModal(false);
      await loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to create purchase return');
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (ret: InvPurchaseReturn) => {
    if (!window.confirm(`Approve & post Debit Note ${ret.returnNumber}? Available warehouse stock will be deducted.`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postPurchaseReturn(ret.id);
      setSuccess(`Posted Purchase Return ${ret.returnNumber} — stock deducted & ledger appended`);
      loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to post Purchase Return');
    }
  };

  const handleCancel = async (ret: InvPurchaseReturn) => {
    if (!window.confirm(`Cancel draft return ${ret.returnNumber}?`)) return;
    try {
      await inventoryService.cancelPurchaseReturn(ret.id);
      setSuccess(`Cancelled ${ret.returnNumber}`);
      loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel return');
    }
  };

  return (
    <InventoryLayout
      title="Purchase Returns & Debit Notes"
      subtitle="Return defective/excess goods to vendor with GST tax adjustment, stock deduction & immutable ledger audit"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setForm({
              supplierId: suppliers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              grnId: '',
              purchaseInvoiceId: '',
              debitNoteNumber: '',
              reason: '',
              items: [
                {
                  productId: p?.id || '',
                  returnQty: '1',
                  unitPrice: String(p?.purchasePrice ?? 0),
                  batchNumber: '',
                },
              ],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Create Purchase Return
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
            placeholder="Search by Return #, Debit Note #, or supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadReturns}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Return / Debit Note #</th>
                <th>Supplier & Warehouse</th>
                <th>Ref GRN / Invoice</th>
                <th>Returned Items</th>
                <th className="is-right">GST Adjust</th>
                <th className="is-right">Total Debit</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading purchase returns...</td></tr>
              ) : returns.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No purchase returns created yet.</td></tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.returnNumber}</strong>
                      {r.debitNoteNumber && <div style={{ fontSize: 11.5, color: '#64748b' }}>DN: <code>{r.debitNoteNumber}</code></div>}
                    </td>
                    <td>
                      <div>{r.supplier?.supplierName}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{r.warehouse?.name}</div>
                    </td>
                    <td>
                      {r.grn ? <div>GRN: <code>{r.grn.grnNumber}</code></div> : null}
                      {r.purchaseInvoice ? <div>Inv: <code>{r.purchaseInvoice.invoiceNumber}</code></div> : null}
                    </td>
                    <td>
                      {r.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: <strong>{formatQty(it.returnQty)}</strong>
                          {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                        </div>
                      ))}
                    </td>
                    <td className="is-right">{formatInr(r.taxAdjustmentAmt)}</td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(r.totalReturnAmount)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          r.status === 'APPROVED_POSTED'
                            ? 'erp-badge-emerald'
                            : r.status === 'CANCELLED'
                              ? 'erp-badge-rose'
                              : 'erp-badge-amber'
                        }`}
                      >
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      {r.status === 'DRAFT' ? (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handlePost(r)}>
                            <CheckIcon size={14} /> Approve & Post Return
                          </button>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleCancel(r)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>Posted</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 780, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Purchase Return / Debit Note</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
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
                        <option key={s.id} value={s.id}>{s.supplierName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Source Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Select Warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Original GRN (Optional)</label>
                    <select className="erp-select" value={form.grnId} onChange={(e) => setForm({ ...form, grnId: e.target.value })}>
                      <option value="">None</option>
                      {grns.map((g) => (
                        <option key={g.id} value={g.id}>{g.grnNumber}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Original Invoice (Optional)</label>
                    <select className="erp-select" value={form.purchaseInvoiceId} onChange={(e) => setForm({ ...form, purchaseInvoiceId: e.target.value })}>
                      <option value="">None</option>
                      {invoices.map((i) => (
                        <option key={i.id} value={i.id}>{i.invoiceNumber} ({i.supplierInvoiceNumber})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Debit Note # (Auto if blank)</label>
                    <input className="erp-input" value={form.debitNoteNumber} onChange={(e) => setForm({ ...form, debitNoteNumber: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Return Reason</label>
                    <input className="erp-input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Damaged in transit / wrong specification" />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Returned Items *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() => {
                        const p = products[0];
                        setForm({
                          ...form,
                          items: [
                            ...form.items,
                            { productId: p?.id || '', returnQty: '1', unitPrice: String(p?.purchasePrice ?? 0), batchNumber: '' },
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
                        <select
                          className="erp-select"
                          required
                          value={it.productId}
                          onChange={(e) => {
                            const p = products.find((x) => x.id === e.target.value);
                            const next = [...form.items];
                            next[idx] = {
                              ...next[idx],
                              productId: e.target.value,
                              unitPrice: p ? String(p.purchasePrice ?? 0) : next[idx].unitPrice,
                            };
                            setForm({ ...form, items: next });
                          }}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                          ))}
                        </select>
                      </div>
                      <div className="erp-form-group">
                        <label className="erp-label">Return Qty</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          className="erp-input"
                          required
                          value={it.returnQty}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].returnQty = e.target.value;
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
                        <label className="erp-label">Batch # (if batch tracked)</label>
                        <input
                          className="erp-input"
                          value={it.batchNumber}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].batchNumber = e.target.value;
                            setForm({ ...form, items: next });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Create Return Draft'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
