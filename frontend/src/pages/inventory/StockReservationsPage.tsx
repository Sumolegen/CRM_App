import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockBalance,
  type InvStockReservation,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, XIcon } from '../../components/common/Icons';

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
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    productId: '',
    warehouseId: '',
    referenceType: 'SALES_ORDER',
    referenceId: '',
    reservedQty: '5',
  });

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

  const loadReservations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getStockReservations({
        search: search || undefined,
        status: statusFilter,
      });
      setReservations(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock reservations');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  const selectedBalance = useMemo(
    () => balances.find((b) => b.productId === form.productId && b.warehouseId === form.warehouseId),
    [balances, form.productId, form.warehouseId],
  );

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await inventoryService.createStockReservation({
        productId: form.productId,
        warehouseId: form.warehouseId,
        referenceType: form.referenceType,
        referenceId: form.referenceId.trim(),
        reservedQty: Number(form.reservedQty),
      });
      setSuccess(`Reserved stock cleanly for ${form.referenceType}:${form.referenceId}`);
      setShowModal(false);
      await Promise.all([loadReservations(), loadMaster()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to reserve stock');
    } finally {
      setSaving(false);
    }
  };

  const handleRelease = async (resv: InvStockReservation) => {
    if (!window.confirm(`Release remaining ${formatQty(resv.remainingReservedQty)} reserved units back to Available Stock?`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.releaseStockReservation(resv.id);
      setSuccess(`Released reservation for ${resv.referenceId}`);
      await Promise.all([loadReservations(), loadMaster()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to release reservation');
    }
  };

  return (
    <InventoryLayout
      title="Stock Reservations"
      subtitle="Lock stock against approved orders (Available Stock = Physical - Reserved; prevents over-reservation)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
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
          <PlusIcon size={15} /> Reserve Stock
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
            placeholder="Search by order reference #, product, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="RELEASED">RELEASED</option>
            <option value="FULFILLED">FULFILLED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadReservations}>
            <RefreshCwIcon size={15} />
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
                <th className="is-right">Remaining Locked</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading stock reservations...</td></tr>
              ) : reservations.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No active or historical stock reservations yet.</td></tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.referenceType}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}><code>{r.referenceId}</code></div>
                    </td>
                    <td>
                      <strong>{r.product?.name}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{r.product?.sku}</div>
                    </td>
                    <td>{r.warehouse?.name} ({r.warehouse?.code})</td>
                    <td className="is-right">{formatQty(r.reservedQty)}</td>
                    <td className="is-right">{formatQty(r.releasedQty)}</td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatQty(r.remainingReservedQty)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          r.status === 'ACTIVE'
                            ? 'erp-badge-amber'
                            : r.status === 'FULFILLED'
                              ? 'erp-badge-emerald'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="is-right">
                      {r.status === 'ACTIVE' && (
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleRelease(r)}>
                          Release Lock
                        </button>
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
          <div className="erp-modal" style={{ maxWidth: 560 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Reserve Available Warehouse Stock</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleReserve}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Product *</label>
                    <select className="erp-select" required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ padding: 10, background: '#F4FAF6', borderRadius: 8, fontSize: 13 }}>
                  Physical: <strong>{formatQty(selectedBalance?.physicalQty ?? 0)}</strong> | Reserved:{' '}
                  <strong>{formatQty(selectedBalance?.reservedQty ?? 0)}</strong> | Available:{' '}
                  <strong style={{ color: '#047857' }}>{formatQty(selectedBalance?.availableQty ?? 0)}</strong>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Reference Type *</label>
                    <select className="erp-select" value={form.referenceType} onChange={(e) => setForm({ ...form, referenceType: e.target.value })}>
                      <option value="SALES_ORDER">SALES_ORDER</option>
                      <option value="MANUAL">MANUAL_HOLD</option>
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Reference Document # *</label>
                    <input className="erp-input" required value={form.referenceId} onChange={(e) => setForm({ ...form, referenceId: e.target.value })} placeholder="SO-2026-1001" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Reserve Qty *</label>
                    <input type="number" step="0.001" min="0.001" className="erp-input" required value={form.reservedQty} onChange={(e) => setForm({ ...form, reservedQty: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Reserving...' : 'Confirm Reservation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
