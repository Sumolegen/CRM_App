import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { RefreshCwIcon } from '../../components/common/Icons';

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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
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
      setError(err?.message || 'Failed to load stock outward data');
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
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to issue outward stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <InventoryLayout
      title="Stock Outward"
      subtitle="Authorized manual outward issues with strict negative-stock protection & ledger tracking"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
          <RefreshCwIcon size={15} /> Refresh
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <form onSubmit={handleSubmit} className="hrm-table-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: '#062E03' }}>Issue Authorized Stock Outward</h3>
        <div className="erp-form-row">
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
            <label className="erp-label">Product *</label>
            <select className="erp-select" required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">Select Product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
              ))}
            </select>
          </div>
          <div className="erp-form-group">
            <label className="erp-label">
              Outward Qty * (Available: {formatQty(currentBal?.availableQty ?? 0)})
            </label>
            <input type="number" step="0.001" min="0.001" className="erp-input" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Batch # (Optional)</label>
            <input className="erp-input" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} />
          </div>
        </div>

        <div className="erp-form-row">
          <div className="erp-form-group">
            <label className="erp-label">Reference Number</label>
            <input className="erp-input" value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} placeholder="ISS-001" />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Authorization Reason / Remarks *</label>
            <input className="erp-input" required value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Internal production consumption / sample dispatch" />
          </div>
        </div>

        <div>
          <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
            {saving ? 'Issuing...' : 'Post Stock Outward'}
          </button>
        </div>
      </form>

      <div className="hrm-table-card">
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
                <th className="is-right">Value (INR)</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading outward entries...</td></tr>
              ) : outwardLogs.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No outward transactions yet.</td></tr>
              ) : (
                outwardLogs.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.transactionNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(l.transactionDate).toLocaleString('en-IN')}</div>
                    </td>
                    <td><span className="erp-badge erp-badge-amber">{l.transactionType}</span></td>
                    <td>{l.product?.name} ({l.product?.sku})</td>
                    <td>{l.warehouse?.name}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#b45309' }}>-{formatQty(l.outwardQty)}</td>
                    <td className="is-right">{formatQty(l.runningBalance)}</td>
                    <td className="is-right">{formatInr(l.totalValue)}</td>
                    <td><code>{l.referenceNumber || l.referenceType}</code></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </InventoryLayout>
  );
};
