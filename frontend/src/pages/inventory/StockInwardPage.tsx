import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvProduct,
  type InvStockLedgerEntry,
  type InvWarehouse,
  type InvWarehouseLocation,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const StockInwardPage: React.FC = () => {
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [locations, setLocations] = useState<InvWarehouseLocation[]>([]);
  const [inwardLogs, setInwardLogs] = useState<InvStockLedgerEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState({
    transactionType: 'OPENING' as 'OPENING' | 'MANUAL_IN',
    warehouseId: '',
    locationId: '',
    productId: '',
    quantity: '10',
    unitCost: '0',
    referenceNumber: '',
    batchNumber: '',
    expiryDate: '',
    serialsCsv: '',
    remarks: '',
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) setError(null);
      const [prodRes, whRes, ledRes, locRes] = await Promise.all([
        inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
        inventoryService.getWarehouses({ status: 'ACTIVE' }),
        inventoryService.getStockLedger({ limit: 50 }),
        inventoryService.getWarehouseLocations(),
      ]);
      const prodList = prodRes?.data || [];
      const whList = whRes?.data || [];
      setProducts(prodList);
      setWarehouses(whList);
      setLocations(locRes?.data || []);
      setInwardLogs((ledRes?.data || []).filter((e) => e.inwardQty > 0));
      setForm((prev) => ({
        ...prev,
        productId: prev.productId || prodList[0]?.id || '',
        warehouseId: prev.warehouseId || whList[0]?.id || '',
        unitCost:
          prev.unitCost === '0' && prodList[0]
            ? String(prodList[0].purchasePrice ?? 0)
            : prev.unitCost,
      }));
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load stock inward data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const res = await inventoryService.recordStockInward({
        transactionType: form.transactionType,
        warehouseId: form.warehouseId,
        locationId: form.locationId || undefined,
        productId: form.productId,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost || 0),
        referenceNumber: form.referenceNumber.trim() || undefined,
        batchNumber: form.batchNumber.trim() || undefined,
        expiryDate: form.expiryDate || undefined,
        serialNumbers: form.serialsCsv
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        remarks: form.remarks.trim() || undefined,
      });
      setSuccess(`Recorded Inward ${res.ledger?.transactionNumber || ''} cleanly`);
      setForm((prev) => ({
        ...prev,
        referenceNumber: '',
        batchNumber: '',
        serialsCsv: '',
        remarks: '',
      }));
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to record stock inward'));
    } finally {
      setSaving(false);
    }
  };

  const warehouseBins = locations.filter(
    (l) => !form.warehouseId || l.warehouseId === form.warehouseId,
  );

  return (
    <InventoryLayout
      title="Stock Inward & Opening Stock"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-secondary"
          onClick={() => loadData()}
          disabled={loading}
        >
          <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="hrm-table-card">
        <div className="hrm-panel-header">
          <span>Post Stock Inward Entry</span>
          <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
            <PlusIcon size={15} />
            <span>{saving ? 'Posting...' : 'Post Inward Entry'}</span>
          </button>
        </div>
        <div style={{ padding: 20 }} className="hrm-form-stack">
          <div className="hrm-form-grid-4">
            <div className="hrm-form-field">
              <label className="hrm-form-label">Inward Type</label>
              <select
                className="hrm-form-control"
                value={form.transactionType}
                onChange={(e) => setForm({ ...form, transactionType: e.target.value as any })}
              >
                <option value="OPENING">OPENING STOCK</option>
                <option value="MANUAL_IN">AUTHORIZED MANUAL INWARD</option>
              </select>
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Warehouse *</label>
              <select
                className="hrm-form-control"
                required
                value={form.warehouseId}
                onChange={(e) =>
                  setForm({ ...form, warehouseId: e.target.value, locationId: '' })
                }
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
              <label className="hrm-form-label">Bin Location</label>
              <select
                className="hrm-form-control"
                value={form.locationId}
                onChange={(e) => setForm({ ...form, locationId: e.target.value })}
              >
                <option value="">General Warehouse</option>
                {warehouseBins.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.locationCode}
                  </option>
                ))}
              </select>
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Product *</label>
              <select
                className="hrm-form-control"
                required
                value={form.productId}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  setForm({
                    ...form,
                    productId: e.target.value,
                    unitCost: p ? String(p.purchasePrice ?? 0) : form.unitCost,
                  });
                }}
              >
                <option value="">Select Product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="hrm-form-grid-4">
            <div className="hrm-form-field">
              <label className="hrm-form-label">Quantity *</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                className="hrm-form-control"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Unit Cost (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="hrm-form-control"
                required
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Batch #</label>
              <input
                className="hrm-form-control"
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Expiry Date</label>
              <input
                type="date"
                className="hrm-form-control"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </div>
          </div>

          <div className="hrm-form-grid-3">
            <div className="hrm-form-field">
              <label className="hrm-form-label">Reference Number</label>
              <input
                className="hrm-form-control"
                value={form.referenceNumber}
                onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
                placeholder="Auto-generated if empty"
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Serial Numbers (comma-separated)</label>
              <input
                className="hrm-form-control"
                value={form.serialsCsv}
                onChange={(e) => setForm({ ...form, serialsCsv: e.target.value })}
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Remarks</label>
              <input
                className="hrm-form-control"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
            </div>
          </div>
        </div>
      </form>

      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <span>Recent Inward Transactions</span>
          <span className="hrm-count-pill">{inwardLogs.length} entries</span>
        </div>
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Date / Tx #</th>
                <th>Type</th>
                <th>Product</th>
                <th>Warehouse</th>
                <th className="is-right">Inward Qty</th>
                <th className="is-right">Running Bal</th>
                <th className="is-right">Value (₹)</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading inward entries...
                  </td>
                </tr>
              ) : inwardLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No inward transactions yet.
                  </td>
                </tr>
              ) : (
                inwardLogs.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{l.transactionNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(l.transactionDate).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="hrm-status-pill is-active">{l.transactionType}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{l.product?.name}</span>
                        <span className="hrm-contact-phone">{l.product?.sku}</span>
                      </div>
                    </td>
                    <td>{l.warehouse?.name}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#059669' }}>
                      +{formatQty(l.inwardQty)}
                    </td>
                    <td className="is-right">{formatQty(l.runningBalance)}</td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(l.totalValue)}
                      </span>
                    </td>
                    <td>
                      <span className="hrm-id-badge">{l.referenceNumber || l.referenceType}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
