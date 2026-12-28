import React, { useCallback, useEffect, useState } from 'react';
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
import { RefreshCwIcon, SearchIcon, ArrowRightIcon } from '../../components/common/Icons';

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
      subtitle="Real-time warehouse stock levels: Available = Physical - Reserved, plus In-Transit & Damaged quantities"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/inventory/stock-inward" className="erp-btn erp-btn-primary">
            + Record Inward
          </Link>
          <Link to="/inventory/stock-transfers" className="erp-btn erp-btn-secondary">
            Transfer Stock <ArrowRightIcon size={14} />
          </Link>
        </div>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}

      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Physical Stock</span></div>
          <div className="erp-stat-value">{formatQty(totals.physical)}</div>
          <div className="erp-stat-footer">Total on-hand units</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Available Stock</span></div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>{formatQty(totals.available)}</div>
          <div className="erp-stat-footer">Reserved: {formatQty(totals.reserved)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>In-Transit / Damaged</span></div>
          <div className="erp-stat-value">{formatQty(totals.inTransit)}</div>
          <div className="erp-stat-footer">Damaged/Expired: {formatQty(totals.damaged)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Stock Valuation (INR)</span></div>
          <div className="erp-stat-value" style={{ fontSize: 22 }}>{formatInr(totals.value)}</div>
          <div className="erp-stat-footer">Weighted Avg / Layer Value</div>
        </div>
      </div>

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by product name, SKU, or warehouse..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={stockStatus} onChange={(e) => setStockStatus(e.target.value)}>
            <option value="ALL">All Stock Statuses</option>
            <option value="IN_STOCK">IN STOCK</option>
            <option value="LOW_STOCK">LOW STOCK</option>
            <option value="OUT_OF_STOCK">OUT OF STOCK</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadBalances}>
            <RefreshCwIcon size={15} />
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
                <th className="is-right">Inward / Outward</th>
                <th className="is-right">Physical</th>
                <th className="is-right">Reserved</th>
                <th className="is-right">Available</th>
                <th className="is-right">In-Transit / Dmg</th>
                <th className="is-right">Value (INR)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24 }}>Loading live warehouse balances...</td></tr>
              ) : balances.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No warehouse stock balances yet. Post a GRN or record Opening Stock Inward.</td></tr>
              ) : (
                balances.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.product?.name}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{b.product?.sku} • Reorder: {formatQty(b.reorderLevel)}</div>
                    </td>
                    <td>{b.warehouse?.name} ({b.warehouse?.code})</td>
                    <td className="is-right">{formatQty(b.openingStock)}</td>
                    <td className="is-right" style={{ fontSize: 12.5 }}>
                      <span style={{ color: '#047857' }}>+{formatQty(b.totalInward)}</span> /{' '}
                      <span style={{ color: '#b45309' }}>-{formatQty(b.totalOutward)}</span>
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {formatQty(b.physicalQty)} {b.product?.unit?.symbol || ''}
                    </td>
                    <td className="is-right">{formatQty(b.reservedQty)}</td>
                    <td className="is-right" style={{ fontWeight: 700, color: '#047857' }}>
                      {formatQty(b.availableQty)}
                    </td>
                    <td className="is-right" style={{ fontSize: 12 }}>
                      {formatQty(b.inTransitQty)} / {formatQty(b.damagedQty)}
                    </td>
                    <td className="is-right">{formatInr(b.totalValue)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          b.stockStatus === 'IN_STOCK'
                            ? 'erp-badge-emerald'
                            : b.stockStatus === 'LOW_STOCK'
                              ? 'erp-badge-amber'
                              : 'erp-badge-rose'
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
    </InventoryLayout>
  );
};
