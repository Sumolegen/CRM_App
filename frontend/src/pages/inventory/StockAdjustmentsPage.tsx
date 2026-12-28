import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockAdjustment,
  type InvStockBalance,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  SlidersIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const StockAdjustmentsPage: React.FC = () => {
  const [adjustments, setAdjustments] = useState<InvStockAdjustment[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [balances, setBalances] = useState<InvStockBalance[]>([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    warehouseId: '',
    adjustmentType: 'PHYSICAL_COUNT' as InvStockAdjustment['adjustmentType'],
    reason: '',
    items: [{ productId: '', countedQty: '0', batchNumber: '' }],
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMaster = useCallback(async () => {
    const [whRes, pRes, balRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getStockBalances({ limit: 200 }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
    setBalances(balRes?.data || []);
  }, []);

  const loadAdjustments = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getStockAdjustments({
          search: search || undefined,
          adjustmentType: typeFilter,
          status: statusFilter,
        });
        setAdjustments(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load stock adjustments'));
      } finally {
        setLoading(false);
      }
    },
    [search, typeFilter, statusFilter],
  );

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadAdjustments();
  }, [loadAdjustments]);

  const getSystemQty = (whId: string, prodId: string) => {
    const b = balances.find((x) => x.warehouseId === whId && x.productId === prodId);
    return b ? b.physicalQty : 0;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createStockAdjustment({
        warehouseId: form.warehouseId,
        adjustmentType: form.adjustmentType,
        reason: form.reason.trim(),
        items: form.items.map((it) => ({
          productId: it.productId,
          countedQty: Number(it.countedQty),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Submitted adjustment ${created.adjustmentNumber} for approval`);
      setShowModal(false);
      await loadAdjustments({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit stock adjustment'));
    } finally {
      setSaving(false);
    }
  };

  const handleApprovePost = async (adj: InvStockAdjustment) => {
    if (
      !window.confirm(
        `Approve & post adjustment ${adj.adjustmentNumber}? Stock balances & ledger will update atomically.`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.approveAndPostAdjustment(adj.id);
      setSuccess(`Posted adjustment ${adj.adjustmentNumber} — stock & ledger synchronized`);
      await Promise.all([loadAdjustments({ preserveMessages: true }), loadMaster()]);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to approve stock adjustment'));
    }
  };

  const handleReject = async (adj: InvStockAdjustment) => {
    if (!window.confirm(`Reject adjustment ${adj.adjustmentNumber}?`)) return;
    try {
      await inventoryService.rejectStockAdjustment(adj.id);
      setSuccess(`Rejected ${adj.adjustmentNumber}`);
      await loadAdjustments({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to reject adjustment'));
    }
  };

  return (
    <InventoryLayout
      title="Stock Adjustments"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const wId = warehouses[0]?.id || '';
            const pId = products[0]?.id || '';
            setModalError(null);
            setForm({
              warehouseId: wId,
              adjustmentType: 'PHYSICAL_COUNT',
              reason: '',
              items: [
                { productId: pId, countedQty: String(getSystemQty(wId, pId)), batchNumber: '' },
              ],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>New Adjustment</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search adjustment # or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search stock adjustments"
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
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by adjustment type"
          >
            <option value="ALL">All Types</option>
            <option value="PHYSICAL_COUNT">PHYSICAL COUNT</option>
            <option value="EXCESS">EXCESS</option>
            <option value="SHORTAGE">SHORTAGE</option>
            <option value="DAMAGED">DAMAGED</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CORRECTION">CORRECTION</option>
          </select>
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <span className="hrm-count-pill">
            {adjustments.length} {adjustments.length === 1 ? 'record' : 'records'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadAdjustments()}
            title="Refresh"
            aria-label="Refresh stock adjustments"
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
                <th>Adjustment #</th>
                <th>Warehouse</th>
                <th>Type &amp; Reason</th>
                <th>System → Counted (Variance)</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    Loading adjustments...
                  </td>
                </tr>
              ) : adjustments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    No stock adjustments created yet.
                  </td>
                </tr>
              ) : (
                adjustments.map((adj) => (
                  <tr key={adj.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{adj.adjustmentNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(adj.adjustmentDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{adj.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{adj.warehouse?.code}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 4 }}>
                        <span className="hrm-type-badge" style={{ width: 'fit-content' }}>
                          {adj.adjustmentType.replace(/_/g, ' ')}
                        </span>
                        <span className="hrm-contact-phone">{adj.reason}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {adj.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: {formatQty(it.systemQty)} →{' '}
                            {formatQty(it.countedQty)}{' '}
                            <strong
                              style={{ color: it.varianceQty >= 0 ? '#059669' : '#dc2626' }}
                            >
                              (
                              {it.varianceQty >= 0
                                ? `+${formatQty(it.varianceQty)}`
                                : formatQty(it.varianceQty)}
                              )
                            </strong>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          adj.status === 'APPROVED_POSTED'
                            ? 'is-active'
                            : adj.status === 'REJECTED'
                              ? 'is-terminated'
                              : 'is-leave'
                        }`}
                      >
                        {adj.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {adj.status === 'PENDING_APPROVAL' || adj.status === 'DRAFT' ? (
                          <>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Approve & Post Adjustment"
                              aria-label="Approve and post adjustment"
                              onClick={() => handleApprovePost(adj)}
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Reject Adjustment"
                              aria-label="Reject adjustment"
                              onClick={() => handleReject(adj)}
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 740, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <SlidersIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">New Stock Adjustment / Physical Count</h2>
                    <div className="hrm-profile-meta">
                      <span>Cycle counts, excess, shortage, damaged &amp; expiry entries</span>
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
                    <div className="hrm-form-grid-2">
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
                        <label className="hrm-form-label">Adjustment Type *</label>
                        <select
                          className="hrm-form-control"
                          value={form.adjustmentType}
                          onChange={(e) =>
                            setForm({ ...form, adjustmentType: e.target.value as any })
                          }
                        >
                          <option value="PHYSICAL_COUNT">PHYSICAL COUNT</option>
                          <option value="EXCESS">EXCESS STOCK</option>
                          <option value="SHORTAGE">SHORTAGE STOCK</option>
                          <option value="DAMAGED">DAMAGED STOCK</option>
                          <option value="EXPIRED">EXPIRED STOCK</option>
                          <option value="CORRECTION">CORRECTION ENTRY</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Mandatory Reason *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={form.reason}
                        onChange={(e) => setForm({ ...form, reason: e.target.value })}
                        placeholder="Cycle count reconciliation / shelf damage inspection"
                      />
                    </div>

                    <div className="hrm-form-stack" style={{ gap: 10 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <label className="hrm-form-label">Counted Items *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() => {
                            const pId = products[0]?.id || '';
                            setForm({
                              ...form,
                              items: [
                                ...form.items,
                                {
                                  productId: pId,
                                  countedQty: String(getSystemQty(form.warehouseId, pId)),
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
                      {form.items.map((it, idx) => {
                        const sysQty = getSystemQty(form.warehouseId, it.productId);
                        const varQty = Number(it.countedQty || 0) - sysQty;
                        return (
                          <div
                            key={idx}
                            className="hrm-form-grid-3"
                            style={{
                              padding: 10,
                              borderRadius: 10,
                              border: '1px solid rgba(16, 185, 129, 0.16)',
                              alignItems: 'end',
                            }}
                          >
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Product (Sys: {formatQty(sysQty)})
                              </label>
                              <select
                                className="hrm-form-control"
                                required
                                value={it.productId}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].productId = e.target.value;
                                  next[idx].countedQty = String(
                                    getSystemQty(form.warehouseId, e.target.value),
                                  );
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
                                Counted (Var:{' '}
                                {varQty >= 0 ? `+${formatQty(varQty)}` : formatQty(varQty)})
                              </label>
                              <input
                                type="number"
                                step="0.001"
                                min="0"
                                className="hrm-form-control"
                                required
                                value={it.countedQty}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].countedQty = e.target.value;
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
                        );
                      })}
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
                    {saving ? 'Submitting...' : 'Submit Adjustment'}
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
