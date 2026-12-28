import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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

  const loadReturns = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getPurchaseReturns({
          search: search || undefined,
          status: statusFilter,
        });
        setReturns(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load purchase returns'));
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
    loadReturns();
  }, [loadReturns]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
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
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create purchase return'));
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (ret: InvPurchaseReturn) => {
    if (
      !window.confirm(
        `Approve & post Debit Note ${ret.returnNumber}? Available warehouse stock will be deducted.`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postPurchaseReturn(ret.id);
      setSuccess(`Posted Purchase Return ${ret.returnNumber} — stock deducted & ledger appended`);
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to post Purchase Return'));
    }
  };

  const handleCancel = async (ret: InvPurchaseReturn) => {
    if (!window.confirm(`Cancel draft return ${ret.returnNumber}?`)) return;
    try {
      await inventoryService.cancelPurchaseReturn(ret.id);
      setSuccess(`Cancelled ${ret.returnNumber}`);
      await loadReturns({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to cancel return'));
    }
  };

  return (
    <InventoryLayout
      title="Purchase Returns & Debit Notes"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setModalError(null);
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
            placeholder="Search by Return #, Debit Note #, or supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search purchase returns"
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
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="CANCELLED">CANCELLED</option>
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
            aria-label="Refresh purchase returns"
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
                <th>Return / DN #</th>
                <th>Supplier &amp; Warehouse</th>
                <th>Ref GRN / Inv</th>
                <th>Returned Items</th>
                <th className="is-right">GST Adjust</th>
                <th className="is-right">Total Debit</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading purchase returns...
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No purchase returns created yet.
                  </td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{r.returnNumber}</span>
                        {r.debitNoteNumber && (
                          <span className="hrm-contact-phone">DN: {r.debitNoteNumber}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{r.supplier?.supplierName}</span>
                        <span className="hrm-contact-phone">{r.warehouse?.name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        {r.grn && (
                          <span className="hrm-contact-phone">GRN: {r.grn.grnNumber}</span>
                        )}
                        {r.purchaseInvoice && (
                          <span className="hrm-contact-phone">
                            Inv: {r.purchaseInvoice.invoiceNumber}
                          </span>
                        )}
                        {!r.grn && !r.purchaseInvoice && (
                          <span className="hrm-contact-phone">—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {r.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: <strong>{formatQty(it.returnQty)}</strong>
                            {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="is-right">{formatInr(r.taxAdjustmentAmt)}</td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(r.totalReturnAmount)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          r.status === 'APPROVED_POSTED'
                            ? 'is-active'
                            : r.status === 'CANCELLED'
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
                              title="Approve & Post Return"
                              aria-label="Approve and post return"
                              onClick={() => handlePost(r)}
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Cancel Draft Return"
                              aria-label="Cancel draft return"
                              onClick={() => handleCancel(r)}
                            >
                              <XIcon size={14} />
                            </button>
                          </>
                        ) : (
                          <span className="hrm-status-pill is-inactive">Posted</span>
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
                    <h2 className="hrm-profile-name">Create Purchase Return / Debit Note</h2>
                    <div className="hrm-profile-meta">
                      <span>GST adjustment &amp; warehouse stock deduction</span>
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
                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supplier *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.supplierId}
                          onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                        >
                          <option value="">Select Supplier...</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.supplierName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Source Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.warehouseId}
                          onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                        >
                          <option value="">Select Warehouse...</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Original GRN</label>
                        <select
                          className="hrm-form-control"
                          value={form.grnId}
                          onChange={(e) => setForm({ ...form, grnId: e.target.value })}
                        >
                          <option value="">None</option>
                          {grns.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.grnNumber}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Original Invoice</label>
                        <select
                          className="hrm-form-control"
                          value={form.purchaseInvoiceId}
                          onChange={(e) => setForm({ ...form, purchaseInvoiceId: e.target.value })}
                        >
                          <option value="">None</option>
                          {invoices.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.invoiceNumber} ({i.supplierInvoiceNumber})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Debit Note # (Auto if blank)</label>
                        <input
                          className="hrm-form-control"
                          value={form.debitNoteNumber}
                          onChange={(e) => setForm({ ...form, debitNoteNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Return Reason</label>
                        <input
                          className="hrm-form-control"
                          value={form.reason}
                          onChange={(e) => setForm({ ...form, reason: e.target.value })}
                          placeholder="Damaged in transit / wrong specification"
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
                                  unitPrice: String(p?.purchasePrice ?? 0),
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
                                  unitPrice: p ? String(p.purchasePrice ?? 0) : next[idx].unitPrice,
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
                              Batch #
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
