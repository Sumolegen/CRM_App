import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvCustomer,
  type InvProduct,
  type InvSalesInvoice,
  type InvSalesReturn,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

export const SalesReturnsPage: React.FC = () => {
  const [returns, setReturns] = useState<InvSalesReturn[]>([]);
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [invoices, setInvoices] = useState<InvSalesInvoice[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    warehouseId: '',
    salesInvoiceId: '',
    condition: 'GOOD' as 'GOOD' | 'DAMAGED' | 'EXPIRED',
    restockDecision: 'RESTOCK' as 'RESTOCK' | 'QUARANTINE_DAMAGED' | 'SCRAP',
    creditNoteNumber: '',
    reason: '',
    items: [{ productId: '', returnQty: '1', unitPrice: '0', batchNumber: '' }],
  });

  const loadMaster = useCallback(async () => {
    const [custRes, whRes, invRes, prodRes] = await Promise.all([
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getSalesInvoices({ limit: 100 }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setCustomers(custRes?.data || []);
    setWarehouses(whRes?.data || []);
    setInvoices(invRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadReturns = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getSalesReturns({
        search: search || undefined,
        status: statusFilter,
      });
      setReturns(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales returns');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createSalesReturn({
        customerId: form.customerId,
        warehouseId: form.warehouseId,
        salesInvoiceId: form.salesInvoiceId || undefined,
        condition: form.condition,
        restockDecision: form.restockDecision,
        creditNoteNumber: form.creditNoteNumber.trim() || undefined,
        reason: form.reason.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          returnQty: Number(it.returnQty),
          unitPrice: Number(it.unitPrice),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Created Sales Return ${created.returnNumber}`);
      setShowModal(false);
      loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to create sales return');
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (ret: InvSalesReturn) => {
    if (!window.confirm(`Accept & post ${ret.returnNumber}? Restock decision: ${ret.restockDecision}.`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postSalesReturn(ret.id);
      setSuccess(`Posted Credit Note ${ret.creditNoteNumber || ret.returnNumber}`);
      loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to post sales return');
    }
  };

  const handleReject = async (ret: InvSalesReturn) => {
    if (!window.confirm(`Reject sales return ${ret.returnNumber}?`)) return;
    try {
      await inventoryService.rejectSalesReturn(ret.id);
      setSuccess(`Rejected ${ret.returnNumber}`);
      loadReturns();
    } catch (err: any) {
      setError(err?.message || 'Failed to reject sales return');
    }
  };

  return (
    <InventoryLayout
      title="Sales Returns & Credit Notes"
      subtitle="Condition inspection & selective restocking (RESTOCK -> saleable, QUARANTINE_DAMAGED -> damaged stock, or SCRAP)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setForm({
              customerId: customers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              salesInvoiceId: '',
              condition: 'GOOD',
              restockDecision: 'RESTOCK',
              creditNoteNumber: '',
              reason: '',
              items: [{ productId: p?.id || '', returnQty: '1', unitPrice: String(p?.sellingPrice ?? 0), batchNumber: '' }],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Create Sales Return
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
            placeholder="Search by Return # or Credit Note #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="ACCEPTED_POSTED">ACCEPTED POSTED</option>
            <option value="REJECTED">REJECTED</option>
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
                <th>Return / CN #</th>
                <th>Customer & Warehouse</th>
                <th>Condition & Restock</th>
                <th>Items</th>
                <th className="is-right">Credit Total</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading sales returns...</td></tr>
              ) : returns.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No customer sales returns created yet.</td></tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.returnNumber}</strong>
                      {r.creditNoteNumber && <div style={{ fontSize: 11.5, color: '#64748b' }}>CN: <code>{r.creditNoteNumber}</code></div>}
                    </td>
                    <td>
                      <div>{r.customerName || r.customer?.customerCode}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{r.warehouse?.name}</div>
                    </td>
                    <td>
                      <span className="erp-badge erp-badge-blue">{r.condition}</span>{' '}
                      <span className="erp-badge erp-badge-cyan">{r.restockDecision.replace(/_/g, ' ')}</span>
                    </td>
                    <td>
                      {r.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: <strong>{formatQty(it.returnQty)}</strong>
                        </div>
                      ))}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(r.totalReturnAmount)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          r.status === 'ACCEPTED_POSTED'
                            ? 'erp-badge-emerald'
                            : r.status === 'REJECTED'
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
                            <CheckIcon size={14} /> Accept & Post
                          </button>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleReject(r)}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>Finalized</span>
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
              <h2 className="erp-modal-title">Create Sales Return / Credit Note</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Customer *</label>
                    <select className="erp-select" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.customerName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Receiving Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Original Invoice (Optional)</label>
                    <select className="erp-select" value={form.salesInvoiceId} onChange={(e) => setForm({ ...form, salesInvoiceId: e.target.value })}>
                      <option value="">None</option>
                      {invoices.map((i) => (
                        <option key={i.id} value={i.id}>{i.invoiceNumber}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Goods Condition</label>
                    <select className="erp-select" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as any })}>
                      <option value="GOOD">GOOD</option>
                      <option value="DAMAGED">DAMAGED</option>
                      <option value="EXPIRED">EXPIRED</option>
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Restocking Decision</label>
                    <select className="erp-select" value={form.restockDecision} onChange={(e) => setForm({ ...form, restockDecision: e.target.value as any })}>
                      <option value="RESTOCK">RESTOCK TO SALEABLE STOCK</option>
                      <option value="QUARANTINE_DAMAGED">QUARANTINE AS DAMAGED</option>
                      <option value="SCRAP">SCRAP / WRITE-OFF</option>
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Reason</label>
                    <input className="erp-input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Customer order mismatch" />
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
                            { productId: p?.id || '', returnQty: '1', unitPrice: String(p?.sellingPrice ?? 0), batchNumber: '' },
                          ],
                        });
                      }}
                    >
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="erp-form-row" style={{ marginBottom: 8 }}>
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
                            unitPrice: p ? String(p.sellingPrice ?? 0) : next[idx].unitPrice,
                          };
                          setForm({ ...form, items: next });
                        }}
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                        ))}
                      </select>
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
                      <input
                        className="erp-input"
                        placeholder="Batch # (Optional)"
                        value={it.batchNumber}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].batchNumber = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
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
