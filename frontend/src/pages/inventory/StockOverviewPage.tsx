import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvCategory,
  type InvStockBalance,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  RefreshCwIcon,
  SearchIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CheckCircleIcon,
  ClockIcon,
  DollarSignIcon,
  PlusIcon,
  XIcon,
} from '../../components/common/Icons';

export const StockOverviewPage: React.FC = () => {
  const [balances, setBalances] = useState<InvStockBalance[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [categories, setCategories] = useState<InvCategory[]>([]);

  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMaster = useCallback(async () => {
    const [whRes, catRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getCategories({ status: 'ACTIVE' }),
    ]);
    setWarehouses(whRes?.data || []);
    setCategories(catRes?.data || []);
  }, []);

  const loadBalances = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getStockBalances({
        search: search || undefined,
        warehouseId: warehouseId || undefined,
        categoryId: categoryId || undefined,
        stockStatus,
        limit: 100,
      });
      setBalances(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock balances');
    } finally {
      setLoading(false);
    }
  }, [search, warehouseId, categoryId, stockStatus]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadBalances();
  }, [loadBalances]);

  const totals = balances.reduce(
    (acc, b) => ({
      physical: acc.physical + b.physicalQty,
      reserved: acc.reserved + b.reservedQty,
      available: acc.available + b.availableQty,
      inTransit: acc.inTransit + b.inTransitQty,
      damaged: acc.damaged + b.damagedQty,
      value: acc.value + b.totalValue,
    }),
    { physical: 0, reserved: 0, available: 0, inTransit: 0, damaged: 0, value: 0 },
  );

  return (
    <InventoryLayout
      title="Stock Overview"
      actions={
        <>
          <Link to="/inventory/stock-inward" className="erp-btn erp-btn-primary">
            <PlusIcon size={15} />
            <span>Record Inward</span>
          </Link>
          <Link to="/inventory/stock-transfers" className="erp-btn erp-btn-secondary">
            <span>Transfer Stock</span>
            <ArrowRightIcon size={14} />
          </Link>
        </>
      }
    >
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Physical Stock</span>
            <span className="hrm-kpi-icon-box">
              <BriefcaseIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatQty(totals.physical)}</div>
          <div className="hrm-kpi-sub">Total on-hand units</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Available Stock</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatQty(totals.available)}</div>
          <div className="hrm-kpi-sub">Reserved: {formatQty(totals.reserved)}</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">In-Transit</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatQty(totals.inTransit)}</div>
          <div className="hrm-kpi-sub">Damaged / Expired: {formatQty(totals.damaged)}</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Stock Valuation</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
            {formatInr(totals.value)}
          </div>
          <div className="hrm-kpi-sub">Weighted avg / layer value</div>
        </div>
      </div>

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by product name, SKU, or warehouse..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search stock balances"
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
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label="Filter by warehouse"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
          <select
            className="hrm-filter-select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="hrm-filter-select"
            value={stockStatus}
            onChange={(e) => setStockStatus(e.target.value)}
            aria-label="Filter by stock status"
          >
            <option value="ALL">All Statuses</option>
            <option value="IN_STOCK">IN STOCK</option>
            <option value="LOW_STOCK">LOW STOCK</option>
            <option value="OUT_OF_STOCK">OUT OF STOCK</option>
          </select>
          <span className="hrm-count-pill">
            {balances.length} {balances.length === 1 ? 'balance' : 'balances'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={loadBalances}
            title="Refresh"
            aria-label="Refresh stock balances"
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
                <th>Product / SKU</th>
                <th>Warehouse</th>
                <th className="is-right">Opening</th>
                <th className="is-right">In / Out</th>
                <th className="is-right">Physical</th>
                <th className="is-right">Reserved</th>
                <th className="is-right">Available</th>
                <th className="is-right">Transit / Dmg</th>
                <th className="is-right">Value (₹)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="hrm-table-empty">
                    Loading live warehouse balances...
                  </td>
                </tr>
              ) : balances.length === 0 ? (
                <tr>
                  <td colSpan={10} className="hrm-table-empty">
                    No warehouse stock balances yet. Post a GRN or record Opening Stock Inward.
                  </td>
                </tr>
              ) : (
                balances.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{b.product?.name}</span>
                        <span className="hrm-contact-phone">
                          {b.product?.sku} · Reorder: {formatQty(b.reorderLevel)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{b.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{b.warehouse?.code}</span>
                      </div>
                    </td>
                    <td className="is-right">{formatQty(b.openingStock)}</td>
                    <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ color: '#059669', fontWeight: 600 }}>
                        +{formatQty(b.totalInward)}
                      </span>{' '}
                      /{' '}
                      <span style={{ color: '#64748b', fontWeight: 600 }}>
                        -{formatQty(b.totalOutward)}
                      </span>
                    </td>
                    <td className="is-right" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatQty(b.physicalQty)} {b.product?.unit?.symbol || ''}
                    </td>
                    <td className="is-right">{formatQty(b.reservedQty)}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#059669' }}>
                      {formatQty(b.availableQty)}
                    </td>
                    <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                      {formatQty(b.inTransitQty)} / {formatQty(b.damagedQty)}
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(b.totalValue)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          b.stockStatus === 'IN_STOCK'
                            ? 'is-active'
                            : b.stockStatus === 'LOW_STOCK'
                              ? 'is-leave'
                              : 'is-terminated'
                        }`}
                      >
                        {b.stockStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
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
