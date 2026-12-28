import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvProduct,
  type InvStockLedgerEntry,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  DownloadIcon,
  RefreshCwIcon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../../components/common/Icons';

export const StockLedgerPage: React.FC = () => {
  const [entries, setEntries] = useState<InvStockLedgerEntry[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 30, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [transactionType, setTransactionType] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMaster = useCallback(async () => {
    const [whRes, pRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
  }, []);

  const loadLedger = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getStockLedger({
        search: search || undefined,
        warehouseId: warehouseId || undefined,
        productId: productId || undefined,
        transactionType,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        limit: 30,
      });
      setEntries(res?.data || []);
      setMeta(res?.meta || { page: 1, limit: 30, total: 0, totalPages: 1 });
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock ledger');
    } finally {
      setLoading(false);
    }
  }, [search, warehouseId, productId, transactionType, fromDate, toDate, page]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  return (
    <InventoryLayout
      title="Immutable Stock Transaction Ledger"
      subtitle="Append-only chronological audit ledger across all GRNs, transfers, adjustments, returns & dispatches"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() =>
              inventoryService.exportStockLedger({
                warehouseId: warehouseId || undefined,
                productId: productId || undefined,
                transactionType,
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
              })
            }
          >
            <DownloadIcon size={15} /> Export CSV
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadLedger}>
            <RefreshCwIcon size={15} /> Refresh
          </button>
        </div>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}

      <div className="hrm-toolbar-card" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search Tx #, reference #, product, or SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="hrm-toolbar-controls" style={{ flexWrap: 'wrap' }}>
          <select className="hrm-filter-select" value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setPage(1); }}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={productId} onChange={(e) => { setProductId(e.target.value); setPage(1); }}>
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={transactionType} onChange={(e) => { setTransactionType(e.target.value); setPage(1); }}>
            <option value="ALL">All Tx Types</option>
            <option value="OPENING">OPENING</option>
            <option value="GRN_IN">GRN IN</option>
            <option value="TRANSFER_OUT">TRANSFER OUT</option>
            <option value="TRANSFER_IN">TRANSFER IN</option>
            <option value="ADJUSTMENT_IN">ADJUSTMENT IN</option>
            <option value="ADJUSTMENT_OUT">ADJUSTMENT OUT</option>
            <option value="PURCHASE_RETURN_OUT">PURCHASE RETURN OUT</option>
            <option value="SALES_DISPATCH_OUT">SALES DISPATCH OUT</option>
            <option value="SALES_RETURN_IN">SALES RETURN IN</option>
            <option value="MANUAL_IN">MANUAL IN</option>
            <option value="MANUAL_OUT">MANUAL OUT</option>
          </select>
          <input type="date" className="erp-input" style={{ width: 'auto' }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="date" className="erp-input" style={{ width: 'auto' }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Tx Number</th>
                <th>Type</th>
                <th>Product / Batch</th>
                <th>Warehouse</th>
                <th className="is-right">Inward</th>
                <th className="is-right">Outward</th>
                <th className="is-right">Running Bal</th>
                <th className="is-right">Value (INR)</th>
                <th>Reference Doc</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24 }}>Loading immutable ledger...</td></tr>
              ) : entries.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No ledger transactions match the selected criteria.</td></tr>
              ) : (
                entries.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontSize: 12 }}>{new Date(l.transactionDate).toLocaleString('en-IN')}</td>
                    <td><code>{l.transactionNumber}</code></td>
                    <td>
                      <span className={`erp-badge ${l.inwardQty > 0 ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {l.transactionType}
                      </span>
                    </td>
                    <td>
                      <strong>{l.product?.name}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {l.product?.sku} {l.batch ? `• Batch ${l.batch.batchNumber}` : ''}
                      </div>
                    </td>
                    <td>{l.warehouse?.name} ({l.warehouse?.code})</td>
                    <td className="is-right" style={{ color: '#047857', fontWeight: 600 }}>
                      {l.inwardQty > 0 ? `+${formatQty(l.inwardQty)}` : '—'}
                    </td>
                    <td className="is-right" style={{ color: '#b45309', fontWeight: 600 }}>
                      {l.outwardQty > 0 ? `-${formatQty(l.outwardQty)}` : '—'}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatQty(l.runningBalance)}</td>
                    <td className="is-right">{formatInr(l.totalValue)}</td>
                    <td>
                      <code>{l.referenceNumber || l.referenceId}</code>
                      {l.remarks && <div style={{ fontSize: 11, color: '#64748b' }}>{l.remarks}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid #f1f5f9' }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>
            Total Ledger Entries: <strong>{meta.total || 0}</strong> (Page {meta.page || 1} of {meta.totalPages || 1})
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="erp-btn erp-btn-secondary" disabled={(meta.page || 1) <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeftIcon size={14} /> Prev
            </button>
            <button type="button" className="erp-btn erp-btn-secondary" disabled={(meta.page || 1) >= (meta.totalPages || 1)} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRightIcon size={14} />
            </button>
          </div>
        </div>
      </div>
    </InventoryLayout>
  );
};
