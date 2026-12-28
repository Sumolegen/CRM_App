import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  FileTextIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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

  const loadReturns = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getSalesReturns({
          search: search || undefined,
          status: statusFilter,
        });
        setReturns(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load sales returns'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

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
      setModalError(null);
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
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create sales return'));
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (ret: InvSalesReturn) => {
    if (
      !window.confirm(
        `Accept & post ${ret.returnNumber}? Restock decision: ${ret.restockDecision}.`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postSalesReturn(ret.id);
      setSuccess(`Posted Credit Note ${ret.creditNoteNumber || ret.returnNumber}`);
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to post sales return'));
    }
  };

  const handleReject = async (ret: InvSalesReturn) => {
    if (!window.confirm(`Reject sales return ${ret.returnNumber}?`)) return;
    try {
      await inventoryService.rejectSalesReturn(ret.id);
      setSuccess(`Rejected ${ret.returnNumber}`);
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to reject sales return'));
    }
  };

  return (
    <InventoryLayout
      title="Sales Returns & Credit Notes"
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
              salesInvoiceId: '',
              condition: 'GOOD',
              restockDecision: 'RESTOCK',
              creditNoteNumber: '',
              reason: '',
              items: [
                {
                  productId: p?.id || '',
                  returnQty: '1',
                  unitPrice: String(p?.sellingPrice ?? 0),
                  batchNumber: '',
                },
              ],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Create Return</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by Return # or Credit Note #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search sales returns"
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
            <option value="ACCEPTED_POSTED">ACCEPTED POSTED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <span className="hrm-count-pill">
            {returns.length} {returns.length === 1 ? 'return' : 'returns'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadReturns()}
            title="Refresh"
            aria-label="Refresh sales returns"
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
                <th>Return / CN #</th>
                <th>Customer &amp; Warehouse</th>
                <th>Condition &amp; Restock</th>
                <th>Items</th>
                <th className="is-right">Credit Total</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading sales returns...
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No customer sales returns created yet.
                  </td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{r.returnNumber}</span>
                        {r.creditNoteNumber && (
                          <span className="hrm-contact-phone">CN: {r.creditNoteNumber}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">
                          {r.customerName || r.customer?.customerCode}
                        </span>
                        <span className="hrm-contact-phone">{r.warehouse?.name}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="hrm-type-badge">{r.condition}</span>
                        <span className="hrm-type-badge">
                          {r.restockDecision.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {r.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: <strong>{formatQty(it.returnQty)}</strong>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(r.totalReturnAmount)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          r.status === 'ACCEPTED_POSTED'
                            ? 'is-active'
                            : r.status === 'REJECTED'
                              ? 'is-terminated'
                              : 'is-leave'
                        }`}
                      >
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {r.status === 'DRAFT' ? (
                          <>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Accept & Post Return"
                              aria-label="Accept and post sales return"
                              onClick={() => handlePost(r)}
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Reject Return"
                              aria-label="Reject sales return"
                              onClick={() => handleReject(r)}
                            >
                              <XIcon size={14} />
                            </button>
                          </>
                        ) : (
                          <span className="hrm-status-pill is-inactive">Finalized</span>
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

      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 780, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Create Sales Return / Credit Note</h2>
                    <div className="hrm-profile-meta">
                      <span>Condition inspection &amp; selective restocking decision</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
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
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.customerId}
                          onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                        >
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.customerName}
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
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Original Invoice</label>
                        <select
                          className="hrm-form-control"
                          value={form.salesInvoiceId}
                          onChange={(e) => setForm({ ...form, salesInvoiceId: e.target.value })}
                        >
                          <option value="">None</option>
                          {invoices.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.invoiceNumber}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Goods Condition</label>
                        <select
                          className="hrm-form-control"
                          value={form.condition}
                          onChange={(e) => setForm({ ...form, condition: e.target.value as any })}
                        >
                          <option value="GOOD">GOOD</option>
                          <option value="DAMAGED">DAMAGED</option>
                          <option value="EXPIRED">EXPIRED</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Restocking Decision</label>
                        <select
                          className="hrm-form-control"
                          value={form.restockDecision}
                          onChange={(e) =>
                            setForm({ ...form, restockDecision: e.target.value as any })
                          }
                        >
                          <option value="RESTOCK">RESTOCK TO SALEABLE STOCK</option>
                          <option value="QUARANTINE_DAMAGED">QUARANTINE AS DAMAGED</option>
                          <option value="SCRAP">SCRAP / WRITE-OFF</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reason</label>
                        <input
                          className="hrm-form-control"
                          value={form.reason}
                          onChange={(e) => setForm({ ...form, reason: e.target.value })}
                          placeholder="Customer order mismatch"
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
                        <label className="hrm-form-label">Returned Items *</label>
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
                                  returnQty: '1',
                                  unitPrice: String(p?.sellingPrice ?? 0),
                                  batchNumber: '',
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
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.sku})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Return Qty
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              className="hrm-form-control"
                              required
                              value={it.returnQty}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].returnQty = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Unit Price (₹)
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
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Batch # (Optional)
                            </label>
                            <input
                              className="hrm-form-control"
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
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Create Return Draft'}
                  </button>
                </div>
              </form>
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
