import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvDashboardSummary,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  RefreshCwIcon,
  BriefcaseIcon,
  TagIcon,
  BuildingIcon,
  UsersIcon,
  AlertCircleIcon,
  TrendingUpIcon,
  DollarSignIcon,
  BarChart2Icon,
  ArrowRightIcon,
} from '../../components/common/Icons';

export const InventoryDashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<InvDashboardSummary | null>(null);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [dash, whRes] = await Promise.all([
        inventoryService.getDashboard({
          warehouseId: warehouseId || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        inventoryService.getWarehouses(),
      ]);
      setSummary(dash);
      setWarehouses(whRes?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Inventory dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, [warehouseId, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cards = summary?.summaryCards;
  const maxMovement = Math.max(
    1,
    ...(summary?.stockInwardVsOutward || []).map((m) => Math.max(m.inwardQty, m.outwardQty)),
  );
  const maxPurchase = Math.max(
    1,
    ...(summary?.monthlyPurchaseSummary || []).map((m) => m.totalAmount),
    ...(summary?.monthlySalesSummary || []).map((m) => m.totalAmount),
  );

  return (
    <InventoryLayout
      title="Inventory Dashboard"
      subtitle="Live PostgreSQL valuation, warehouse distribution, stock velocity & replenishment alerts"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/inventory/products" className="erp-btn erp-btn-primary">
            Manage Products <ArrowRightIcon size={14} />
          </Link>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData} disabled={loading}>
            <RefreshCwIcon size={15} /> Refresh
          </button>
        </div>
      }
    >
      {/* Filters Bar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-toolbar-controls" style={{ flexWrap: 'wrap', gap: 12, width: '100%' }}>
          <select
            className="hrm-filter-select"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label="Filter by Warehouse"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: '#475569' }}>From:</label>
            <input
              type="date"
              className="erp-input"
              style={{ width: 'auto', padding: '7px 10px' }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: '#475569' }}>To:</label>
            <input
              type="date"
              className="erp-input"
              style={{ width: 'auto', padding: '7px 10px' }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          {(warehouseId || fromDate || toDate) && (
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              onClick={() => {
                setWarehouseId('');
                setFromDate('');
                setToDate('');
              }}
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="erp-alert erp-alert-danger" style={{ padding: 14, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>
          {error}
        </div>
      )}

      {/* 8 Core Summary KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Products</span>
            <BriefcaseIcon size={16} />
          </div>
          <div className="erp-stat-value">{loading ? '—' : cards?.totalProducts ?? 0}</div>
          <div className="erp-stat-footer">
            <span>Categories: {cards?.totalCategories ?? 0}</span>
          </div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Warehouses</span>
            <BuildingIcon size={16} />
          </div>
          <div className="erp-stat-value">{loading ? '—' : cards?.totalWarehouses ?? 0}</div>
          <div className="erp-stat-footer">
            <span>Suppliers: {cards?.totalSuppliers ?? 0} • Customers: {cards?.totalCustomers ?? 0}</span>
          </div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Stock Quantity</span>
            <TagIcon size={16} />
          </div>
          <div className="erp-stat-value">{loading ? '—' : formatQty(cards?.totalStockQuantity)}</div>
          <div className="erp-stat-footer">Physical units across active stores</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Inventory Valuation</span>
            <DollarSignIcon size={16} />
          </div>
          <div className="erp-stat-value" style={{ fontSize: 22 }}>
            {loading ? '—' : formatInr(cards?.totalInventoryValuation)}
          </div>
          <div className="erp-stat-footer">Live INR stock ledger value</div>
        </div>

        <div className="erp-stat-card erp-stat-card-tinted">
          <div className="erp-stat-header">
            <span>Low Stock Products</span>
            <AlertCircleIcon size={16} />
          </div>
          <div className="erp-stat-value" style={{ color: '#b45309' }}>
            {loading ? '—' : cards?.lowStockProducts ?? 0}
          </div>
          <div className="erp-stat-footer">At or below reorder threshold</div>
        </div>

        <div className="erp-stat-card erp-stat-card-tinted">
          <div className="erp-stat-header">
            <span>Out of Stock Products</span>
            <AlertCircleIcon size={16} />
          </div>
          <div className="erp-stat-value" style={{ color: '#be123c' }}>
            {loading ? '—' : cards?.outOfStockProducts ?? 0}
          </div>
          <div className="erp-stat-footer">Zero physical quantity</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Active Suppliers</span>
            <UsersIcon size={16} />
          </div>
          <div className="erp-stat-value">{loading ? '—' : cards?.totalSuppliers ?? 0}</div>
          <div className="erp-stat-footer">
            <Link to="/inventory/suppliers" style={{ color: '#059669', fontWeight: 600 }}>
              View Supplier Directory →
            </Link>
          </div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Linked GST Customers</span>
            <UsersIcon size={16} />
          </div>
          <div className="erp-stat-value">{loading ? '—' : cards?.totalCustomers ?? 0}</div>
          <div className="erp-stat-footer">
            <Link to="/inventory/customers" style={{ color: '#059669', fontWeight: 600 }}>
              View CRM Customers →
            </Link>
          </div>
        </div>
      </div>

      {/* Charts Row: Monthly Purchase vs Sales + Stock Inward vs Outward */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 14px', fontSize: 15.5, color: '#062E03', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart2Icon size={16} /> Monthly Purchase vs Sales Summary
          </h3>
          {(summary?.monthlyPurchaseSummary || []).length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>No transaction periods in selected date window.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {summary?.monthlyPurchaseSummary.map((po, idx) => {
                const so = summary?.monthlySalesSummary[idx];
                const poPct = Math.min(100, Math.round((po.totalAmount / maxPurchase) * 100));
                const soPct = Math.min(100, Math.round(((so?.totalAmount || 0) / maxPurchase) * 100));
                return (
                  <div key={po.month} style={{ fontSize: 12.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong>{po.month}</strong>
                      <span style={{ color: '#475569' }}>
                        PO: {formatInr(po.totalAmount)} ({po.count}) | SO: {formatInr(so?.totalAmount || 0)} ({so?.count || 0})
                      </span>
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <div style={{ height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                        <div style={{ width: `${poPct}%`, height: '100%', background: '#0ea5e9' }} />
                      </div>
                      <div style={{ height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                        <div style={{ width: `${soPct}%`, height: '100%', background: '#10b981' }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 14px', fontSize: 15.5, color: '#062E03', display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUpIcon size={16} /> Stock Inward vs Outward Movement
          </h3>
          {(summary?.stockInwardVsOutward || []).length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>No stock ledger movements recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {summary?.stockInwardVsOutward.map((m) => (
                <div key={m.month} style={{ fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong>{m.month}</strong>
                    <span style={{ color: '#475569' }}>
                      In: +{formatQty(m.inwardQty)} | Out: -{formatQty(m.outwardQty)}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <div style={{ height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((m.inwardQty / maxMovement) * 100)}%`, height: '100%', background: '#10b981' }} />
                    </div>
                    <div style={{ height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((m.outwardQty / maxMovement) * 100)}%`, height: '100%', background: '#f59e0b' }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Warehouse Distribution & Low Stock Alerts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>
            Warehouse-wise Stock Distribution
          </h3>
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Warehouse</th>
                  <th>State</th>
                  <th className="is-right">SKUs</th>
                  <th className="is-right">Qty</th>
                  <th className="is-right">Valuation</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.warehouseDistribution || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                      No active warehouses created yet.
                    </td>
                  </tr>
                ) : (
                  summary?.warehouseDistribution.map((w) => (
                    <tr key={w.warehouseId}>
                      <td>
                        <strong>{w.name}</strong>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{w.code}</div>
                      </td>
                      <td>{w.state || '—'}</td>
                      <td className="is-right">{w.productCount}</td>
                      <td className="is-right">{formatQty(w.totalQty)}</td>
                      <td className="is-right">{formatInr(w.totalValue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>
            Low Stock & Out of Stock Alerts
          </h3>
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="is-right">Current</th>
                  <th className="is-right">Reorder</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.lowStockAlerts || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>
                      All active products are adequately stocked.
                    </td>
                  </tr>
                ) : (
                  summary?.lowStockAlerts.map((item) => (
                    <tr key={item.productId}>
                      <td>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{item.sku}</div>
                      </td>
                      <td className="is-right">
                        {formatQty(item.currentStock)} {item.unitSymbol}
                      </td>
                      <td className="is-right">{formatQty(item.reorderLevel)}</td>
                      <td>
                        <span
                          className={`erp-badge ${
                            item.stockStatus === 'OUT_OF_STOCK' ? 'erp-badge-rose' : 'erp-badge-amber'
                          }`}
                        >
                          {item.stockStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Top/Slow Moving & Recent Activity */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>Top Moving vs Slow Moving</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#047857', marginBottom: 8 }}>TOP MOVING</div>
              {(summary?.topMovingProducts || []).length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#64748b' }}>No outward movement yet.</div>
              ) : (
                summary?.topMovingProducts.map((p) => (
                  <div key={p.productId} style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12.5 }}>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ color: '#64748b' }}>Out: {formatQty(p.outwardQty)} {p.unitSymbol}</div>
                  </div>
                ))
              )}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#b45309', marginBottom: 8 }}>SLOW MOVING</div>
              {(summary?.slowMovingProducts || []).length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#64748b' }}>No slow stock identified.</div>
              ) : (
                summary?.slowMovingProducts.map((p) => (
                  <div key={p.productId} style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12.5 }}>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ color: '#64748b' }}>Stock: {formatQty(p.currentStock)} (Out: {formatQty(p.outwardQty)})</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>
            Recent Stock Ledger, Purchase & Sales Orders
          </h3>
          {(summary?.recentTransactions || []).length === 0 &&
          (summary?.recentPurchaseOrders || []).length === 0 &&
          (summary?.recentSalesOrders || []).length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>
              Recent stock transactions, purchase orders, and sales orders will appear automatically as documents are created and posted.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              {summary?.recentTransactions.slice(0, 5).map((tx: any) => (
                <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
                  <span>
                    <strong>{tx.transactionNumber}</strong> — {tx.product?.name} ({tx.warehouse?.code})
                  </span>
                  <span className="erp-badge erp-badge-blue">{tx.transactionType}</span>
                </div>
              ))}
              {summary?.recentPurchaseOrders.slice(0, 3).map((po: any) => (
                <div key={po.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
                  <span>PO <strong>{po.poNumber}</strong> ({po.supplier?.supplierName})</span>
                  <span>{formatInr(po.totalAmount)}</span>
                </div>
              ))}
              {summary?.recentSalesOrders.slice(0, 3).map((so: any) => (
                <div key={so.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
                  <span>SO <strong>{so.salesOrderNumber}</strong></span>
                  <span>{formatInr(so.totalAmount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </InventoryLayout>
  );
};
