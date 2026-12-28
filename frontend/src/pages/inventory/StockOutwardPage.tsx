import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvProduct,
  type InvStockBalance,
  type InvStockLedgerEntry,
  type InvWarehouse,
} from '../../types/inventory.types';
import { RefreshCwIcon, SendIcon, XIcon } from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const StockOutwardPage: React.FC = () => {
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [balances, setBalances] = useState<InvStockBalance[]>([]);
  const [outwardLogs, setOutwardLogs] = useState<InvStockLedgerEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState({
    warehouseId: '',
    productId: '',
    quantity: '1',
    batchNumber: '',
    referenceNumber: '',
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
      const [prodRes, whRes, balRes, ledRes] = await Promise.all([
        inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
        inventoryService.getWarehouses({ status: 'ACTIVE' }),
        inventoryService.getStockBalances({ limit: 200 }),
        inventoryService.getStockLedger({ limit: 50 }),
      ]);
      const pList = prodRes?.data || [];
      const wList = whRes?.data || [];
      setProducts(pList);
      setWarehouses(wList);
      setBalances(balRes?.data || []);
      setOutwardLogs((ledRes?.data || []).filter((e) => e.outwardQty > 0));
      setForm((prev) => ({
        ...prev,
        productId: prev.productId || pList[0]?.id || '',
        warehouseId: prev.warehouseId || wList[0]?.id || '',
      }));
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load stock outward data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentBal = useMemo(
    () =>
      balances.find(
        (b) => b.productId === form.productId && b.warehouseId === form.warehouseId,
      ),
    [balances, form.productId, form.warehouseId],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const res = await inventoryService.recordStockOutward({
        warehouseId: form.warehouseId,
        productId: form.productId,
        quantity: Number(form.quantity),
        batchNumber: form.batchNumber.trim() || undefined,
        referenceNumber: form.referenceNumber.trim() || undefined,
        remarks: form.remarks.trim() || undefined,
      });
      setSuccess(`Issued Outward ${res.ledger?.transactionNumber || ''} cleanly`);
      setForm((prev) => ({ ...prev, referenceNumber: '', batchNumber: '', remarks: '' }));
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to issue outward stock'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <InventoryLayout
      title="Stock Outward"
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
          <span>Issue Authorized Stock Outward</span>
          <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
            <SendIcon size={14} />
            <span>{saving ? 'Issuing...' : 'Post Stock Outward'}</span>
          </button>
        </div>
        <div style={{ padding: 20 }} className="hrm-form-stack">
          <div className="hrm-form-grid-4">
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
              <label className="hrm-form-label">Product *</label>
              <select
                className="hrm-form-control"
                required
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
              >
                <option value="">Select Product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">
                Outward Qty * (Avail: {formatQty(currentBal?.availableQty ?? 0)})
              </label>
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
              <label className="hrm-form-label">Batch # (Optional)</label>
              <input
                className="hrm-form-control"
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              />
            </div>
          </div>

          <div className="hrm-form-grid-2">
            <div className="hrm-form-field">
              <label className="hrm-form-label">Reference Number</label>
              <input
                className="hrm-form-control"
                value={form.referenceNumber}
                onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
                placeholder="ISS-001"
              />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Authorization Reason / Remarks *</label>
              <input
                className="hrm-form-control"
                required
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="Internal production consumption / sample dispatch"
              />
            </div>
          </div>
        </div>
      </form>

      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <span>Recent Outward Transactions</span>
          <span className="hrm-count-pill">{outwardLogs.length} entries</span>
        </div>
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Date / Tx #</th>
                <th>Type</th>
                <th>Product</th>
                <th>Warehouse</th>
                <th className="is-right">Outward Qty</th>
                <th className="is-right">Running Bal</th>
                <th className="is-right">Value (₹)</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading outward entries...
                  </td>
                </tr>
              ) : outwardLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No outward transactions yet.
                  </td>
                </tr>
              ) : (
                outwardLogs.map((l) => (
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
                      <span className="hrm-status-pill is-leave">{l.transactionType}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{l.product?.name}</span>
                        <span className="hrm-contact-phone">{l.product?.sku}</span>
                      </div>
                    </td>
                    <td>{l.warehouse?.name}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#64748b' }}>
                      -{formatQty(l.outwardQty)}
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
