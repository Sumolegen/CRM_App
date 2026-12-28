import React, { useCallback, useEffect, useState } from 'react';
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
import { PlusIcon, RefreshCwIcon } from '../../components/common/Icons';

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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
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
        unitCost: prev.unitCost === '0' && prodList[0] ? String(prodList[0].purchasePrice ?? 0) : prev.unitCost,
      }));
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock inward data');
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
        serialNumbers: form.serialsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        remarks: form.remarks.trim() || undefined,
      });
      setSuccess(`Recorded Inward ${res.ledger?.transactionNumber || ''} cleanly`);
      setForm((prev) => ({ ...prev, referenceNumber: '', batchNumber: '', serialsCsv: '', remarks: '' }));
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to record stock inward');
    } finally {
      setSaving(false);
    }
  };

  const warehouseBins = locations.filter((l) => !form.warehouseId || l.warehouseId === form.warehouseId);

  return (
    <InventoryLayout
      title="Stock Inward & Opening Stock"
      subtitle="Post opening balances & manual receipts into warehouse stock and immutable ledger"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
          <RefreshCwIcon size={15} /> Refresh
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <form onSubmit={handleSubmit} className="hrm-table-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: '#062E03' }}>Post Stock Inward Entry</h3>
        <div className="erp-form-row">
          <div className="erp-form-group">
            <label className="erp-label">Inward Type</label>
            <select className="erp-select" value={form.transactionType} onChange={(e) => setForm({ ...form, transactionType: e.target.value as any })}>
              <option value="OPENING">OPENING STOCK</option>
              <option value="MANUAL_IN">AUTHORIZED MANUAL INWARD</option>
            </select>
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Warehouse *</label>
            <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value, locationId: '' })}>
              <option value="">Select Warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
              ))}
            </select>
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Bin Location (Optional)</label>
            <select className="erp-select" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">General Warehouse</option>
              {warehouseBins.map((b) => (
                <option key={b.id} value={b.id}>{b.locationCode}</option>
              ))}
            </select>
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Product *</label>
            <select
              className="erp-select"
              required
              value={form.productId}
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                setForm({ ...form, productId: e.target.value, unitCost: p ? String(p.purchasePrice ?? 0) : form.unitCost });
              }}
            >
              <option value="">Select Product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="erp-form-row">
          <div className="erp-form-group">
            <label className="erp-label">Quantity *</label>
            <input type="number" step="0.001" min="0.001" className="erp-input" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Unit Cost (INR)</label>
            <input type="number" step="0.01" min="0" className="erp-input" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Batch # (if tracked)</label>
            <input className="erp-input" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Expiry Date (if tracked)</label>
            <input type="date" className="erp-input" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
          </div>
        </div>

        <div className="erp-form-row">
          <div className="erp-form-group">
            <label className="erp-label">Reference Number</label>
            <input className="erp-input" value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} placeholder="Auto-generated if empty" />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Serial Numbers (comma-separated if serialized)</label>
            <input className="erp-input" value={form.serialsCsv} onChange={(e) => setForm({ ...form, serialsCsv: e.target.value })} />
          </div>
          <div className="erp-form-group">
            <label className="erp-label">Remarks</label>
            <input className="erp-input" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </div>
        </div>

        <div>
          <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
            <PlusIcon size={15} /> {saving ? 'Posting...' : 'Post Inward Entry'}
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
                <th className="is-right">Inward Qty</th>
                <th className="is-right">Running Bal</th>
                <th className="is-right">Value (INR)</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading inward entries...</td></tr>
              ) : inwardLogs.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No inward transactions yet.</td></tr>
              ) : (
                inwardLogs.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.transactionNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(l.transactionDate).toLocaleString('en-IN')}</div>
                    </td>
                    <td><span className="erp-badge erp-badge-emerald">{l.transactionType}</span></td>
                    <td>{l.product?.name} ({l.product?.sku})</td>
                    <td>{l.warehouse?.name}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#047857' }}>+{formatQty(l.inwardQty)}</td>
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
