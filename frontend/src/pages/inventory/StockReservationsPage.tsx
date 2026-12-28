import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockBalance,
  type InvStockReservation,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  LockIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const StockReservationsPage: React.FC = () => {
  const [reservations, setReservations] = useState<InvStockReservation[]>([]);
  const [balances, setBalances] = useState<InvStockBalance[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    productId: '',
    warehouseId: '',
    referenceType: 'SALES_ORDER',
    referenceId: '',
    reservedQty: '5',
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMaster = useCallback(async () => {
    const [pRes, whRes, balRes] = await Promise.all([
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getStockBalances({ limit: 200 }),
    ]);
    setProducts(pRes?.data || []);
    setWarehouses(whRes?.data || []);
    setBalances(balRes?.data || []);
  }, []);

  const loadReservations = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getStockReservations({
          search: search || undefined,
          status: statusFilter,
        });
        setReservations(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load stock reservations'));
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
    loadReservations();
  }, [loadReservations]);

  const selectedBalance = useMemo(
    () =>
      balances.find((b) => b.productId === form.productId && b.warehouseId === form.warehouseId),
    [balances, form.productId, form.warehouseId],
  );

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      await inventoryService.createStockReservation({
        productId: form.productId,
        warehouseId: form.warehouseId,
        referenceType: form.referenceType,
        referenceId: form.referenceId.trim(),
        reservedQty: Number(form.reservedQty),
      });
      setSuccess(`Reserved stock cleanly for ${form.referenceType}:${form.referenceId}`);
      setShowModal(false);
      await Promise.all([loadReservations({ preserveMessages: true }), loadMaster()]);
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to reserve stock'));
    } finally {
      setSaving(false);
    }
  };

  const handleRelease = async (resv: InvStockReservation) => {
    if (
      !window.confirm(
        `Release remaining ${formatQty(resv.remainingReservedQty)} reserved units back to Available Stock?`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.releaseStockReservation(resv.id);
      setSuccess(`Released reservation for ${resv.referenceId}`);
      await Promise.all([loadReservations({ preserveMessages: true }), loadMaster()]);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to release reservation'));
    }
  };

  return (
    <InventoryLayout
      title="Stock Reservations"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setModalError(null);
            setForm({
              productId: products[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              referenceType: 'SALES_ORDER',
              referenceId: '',
              reservedQty: '1',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Reserve Stock</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by order reference #, product, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search stock reservations"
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
            <option value="ACTIVE">ACTIVE</option>
            <option value="RELEASED">RELEASED</option>
            <option value="FULFILLED">FULFILLED</option>
          </select>
          <span className="hrm-count-pill">
            {reservations.length} {reservations.length === 1 ? 'lock' : 'locks'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadReservations()}
            title="Refresh"
            aria-label="Refresh stock reservations"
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
                <th>Reference Document</th>
                <th>Product</th>
                <th>Warehouse</th>
                <th className="is-right">Reserved</th>
                <th className="is-right">Released</th>
                <th className="is-right">Remaining</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading stock reservations...
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No active or historical stock reservations yet.
                  </td>
                </tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-emp-name">{r.referenceType}</span>
                        <span className="hrm-id-badge">{r.referenceId}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{r.product?.name}</span>
                        <span className="hrm-contact-phone">{r.product?.sku}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{r.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{r.warehouse?.code}</span>
                      </div>
                    </td>
                    <td className="is-right">{formatQty(r.reservedQty)}</td>
                    <td className="is-right">{formatQty(r.releasedQty)}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#059669' }}>
                      {formatQty(r.remainingReservedQty)}
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          r.status === 'FULFILLED'
                            ? 'is-active'
                            : r.status === 'ACTIVE'
                              ? 'is-leave'
                              : 'is-inactive'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {r.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-danger"
                            style={{ width: 30, height: 30 }}
                            title="Release Stock Lock"
                            aria-label="Release reservation lock"
                            onClick={() => handleRelease(r)}
                          >
                            <XIcon size={14} />
                          </button>
                        ) : (
                          <span className="hrm-status-pill is-inactive">
                            {r.status === 'FULFILLED' ? 'Done' : 'Released'}
                          </span>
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
            <div className="erp-modal hrm-lifecycle-modal" style={{ maxWidth: 580, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <LockIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Reserve Available Warehouse Stock</h2>
                    <div className="hrm-profile-meta">
                      <span>Prevents over-allocation against pending orders</span>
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
              <form onSubmit={handleReserve} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.productId}
                          onChange={(e) => setForm({ ...form, productId: e.target.value })}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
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
                    </div>

                    <div className="hrm-payroll-meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}>
                      <div>
                        <div className="hrm-contact-phone">Physical</div>
                        <strong>{formatQty(selectedBalance?.physicalQty ?? 0)}</strong>
                      </div>
                      <div>
                        <div className="hrm-contact-phone">Reserved</div>
                        <strong>{formatQty(selectedBalance?.reservedQty ?? 0)}</strong>
                      </div>
                      <div>
                        <div className="hrm-contact-phone">Available</div>
                        <strong style={{ color: '#059669' }}>
                          {formatQty(selectedBalance?.availableQty ?? 0)}
                        </strong>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reference Type *</label>
                        <select
                          className="hrm-form-control"
                          value={form.referenceType}
                          onChange={(e) => setForm({ ...form, referenceType: e.target.value })}
                        >
                          <option value="SALES_ORDER">SALES_ORDER</option>
                          <option value="MANUAL">MANUAL_HOLD</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reference # *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.referenceId}
                          onChange={(e) => setForm({ ...form, referenceId: e.target.value })}
                          placeholder="SO-2026-1001"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reserve Qty *</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          className="hrm-form-control"
                          required
                          value={form.reservedQty}
                          onChange={(e) => setForm({ ...form, reservedQty: e.target.value })}
                        />
                      </div>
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
                    {saving ? 'Reserving...' : 'Confirm Reservation'}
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
