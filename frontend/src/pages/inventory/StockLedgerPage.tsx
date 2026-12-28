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
} from '../../types/inventory.types';
import {
  DownloadIcon,
  RefreshCwIcon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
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
      actions={
        <>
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
            <DownloadIcon size={15} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={loadLedger}
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-toolbar-card hrm-toolbar-stacked">
        <div className="hrm-filter-row">
          <div className="hrm-search-field" style={{ flex: '1 1 280px' }}>
            <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
            <input
              type="text"
              className="hrm-search-field-input"
              placeholder="Search Tx #, reference #, product, or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search stock ledger"
            />
            {search && (
              <button
                type="button"
                className="hrm-search-clear-btn"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <XIcon size={14} />
              </button>
            )}
          </div>
          <span className="hrm-count-pill">{meta.total || 0} entries</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid rgba(16, 185, 129, 0.14)',
            width: '100%',
          }}
        >
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Warehouse
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={warehouseId}
              onChange={(e) => {
                setWarehouseId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Product
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Tx Type
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={transactionType}
              onChange={(e) => {
                setTransactionType(e.target.value);
                setPage(1);
              }}
            >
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
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              From Date
            </label>
            <input
              type="date"
              className="hrm-form-control"
              style={{ height: 38 }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              To Date
            </label>
            <input
              type="date"
              className="hrm-form-control"
              style={{ height: 38 }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Tx #</th>
                <th>Type</th>
                <th>Product / Batch</th>
                <th>Warehouse</th>
                <th className="is-right">Inward</th>
                <th className="is-right">Outward</th>
                <th className="is-right">Running Bal</th>
                <th className="is-right">Value (₹)</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="hrm-table-empty">
                    Loading immutable ledger...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="hrm-table-empty">
                    No ledger transactions match the selected criteria.
                  </td>
                </tr>
              ) : (
                entries.map((l) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {new Date(l.transactionDate).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className="hrm-id-badge">{l.transactionNumber}</span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${l.inwardQty > 0 ? 'is-active' : 'is-leave'}`}
                      >
                        {l.transactionType}
                      </span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{l.product?.name}</span>
                        <span className="hrm-contact-phone">
                          {l.product?.sku} {l.batch ? `· Batch ${l.batch.batchNumber}` : ''}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{l.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{l.warehouse?.code}</span>
                      </div>
                    </td>
                    <td className="is-right" style={{ color: '#059669', fontWeight: 600 }}>
                      {l.inwardQty > 0 ? `+${formatQty(l.inwardQty)}` : '—'}
                    </td>
                    <td className="is-right" style={{ color: '#64748b', fontWeight: 600 }}>
                      {l.outwardQty > 0 ? `-${formatQty(l.outwardQty)}` : '—'}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {formatQty(l.runningBalance)}
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(l.totalValue)}
                      </span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        <span className="hrm-id-badge">{l.referenceNumber || l.referenceId}</span>
                        {l.remarks && <span className="hrm-contact-phone">{l.remarks}</span>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 18px',
            borderTop: '1px solid rgba(16, 185, 129, 0.14)',
            fontSize: 12.5,
            color: '#475569',
          }}
        >
          <span>
            Total: <strong>{meta.total || 0}</strong> · Page <strong>{meta.page || 1}</strong> of{' '}
            <strong>{meta.totalPages || 1}</strong>
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-secondary"
              disabled={(meta.page || 1) <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeftIcon size={14} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-secondary"
              disabled={(meta.page || 1) >= (meta.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              <span>Next</span>
              <ChevronRightIcon size={14} />
            </button>
          </div>
        </div>
      </div>

      {error &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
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
          </div>,
          document.body,
        )}
    </InventoryLayout>
  );
};
