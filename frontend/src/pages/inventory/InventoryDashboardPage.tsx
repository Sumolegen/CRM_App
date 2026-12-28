import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  XIcon,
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
      actions={
        <>
          <Link to="/inventory/products" className="erp-btn erp-btn-primary">
            <span>Manage Products</span>
            <ArrowRightIcon size={14} />
          </Link>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Filters Bar */}
      <div className="hrm-toolbar-card">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            width: '100%',
            alignItems: 'end',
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

          {(warehouseId || fromDate || toDate) && (
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                style={{ height: 38 }}
                onClick={() => {
                  setWarehouseId('');
                  setFromDate('');
                  setToDate('');
                }}
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 8 Core Summary KPI Cards (Unified CRM Green Theme) */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Products</span>
            <span className="hrm-kpi-icon-box">
              <BriefcaseIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.totalProducts ?? 0}</div>
          <div className="hrm-kpi-sub">Categories: {cards?.totalCategories ?? 0}</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Warehouses</span>
            <span className="hrm-kpi-icon-box">
              <BuildingIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.totalWarehouses ?? 0}</div>
          <div className="hrm-kpi-sub">
            Suppliers: {cards?.totalSuppliers ?? 0} · Customers: {cards?.totalCustomers ?? 0}
          </div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Stock Quantity</span>
            <span className="hrm-kpi-icon-box">
              <TagIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">
            {loading ? '—' : formatQty(cards?.totalStockQuantity)}
          </div>
          <div className="hrm-kpi-sub">Physical units across stores</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Inventory Valuation</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
            {loading ? '—' : formatInr(cards?.totalInventoryValuation)}
          </div>
          <div className="hrm-kpi-sub">Live INR stock ledger value</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Low Stock Products</span>
            <span className="hrm-kpi-icon-box">
              <AlertCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.lowStockProducts ?? 0}</div>
          <div className="hrm-kpi-sub">At or below reorder threshold</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Out of Stock</span>
            <span className="hrm-kpi-icon-box">
              <AlertCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.outOfStockProducts ?? 0}</div>
          <div className="hrm-kpi-sub">Zero physical quantity</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Active Suppliers</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.totalSuppliers ?? 0}</div>
          <div className="hrm-kpi-sub">
            <Link to="/inventory/suppliers" style={{ color: '#059669', fontWeight: 600 }}>
              View Directory →
            </Link>
          </div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Linked Customers</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : cards?.totalCustomers ?? 0}</div>
          <div className="hrm-kpi-sub">
            <Link to="/inventory/customers" style={{ color: '#059669', fontWeight: 600 }}>
              View CRM Customers →
            </Link>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 16,
        }}
      >
        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <BarChart2Icon size={16} />
              <span>Monthly Purchase vs Sales Summary</span>
            </span>
            <div style={{ display: 'inline-flex', gap: 8, fontSize: 11.5, fontWeight: 600 }}>
              <span style={{ color: '#059669' }}>● PO</span>
              <span style={{ color: '#34d399' }}>● SO</span>
            </div>
          </div>
          <div style={{ padding: 18 }}>
            {(summary?.monthlyPurchaseSummary || []).length === 0 ? (
              <div className="hrm-table-empty" style={{ padding: 20 }}>
                No transaction periods in selected date window.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {summary?.monthlyPurchaseSummary.map((po, idx) => {
                  const so = summary?.monthlySalesSummary[idx];
                  const poPct = Math.min(100, Math.round((po.totalAmount / maxPurchase) * 100));
                  const soPct = Math.min(
                    100,
                    Math.round(((so?.totalAmount || 0) / maxPurchase) * 100),
                  );
                  return (
                    <div key={po.month} style={{ fontSize: 12.5 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginBottom: 5,
                        }}
                      >
                        <strong>{po.month}</strong>
                        <span style={{ color: '#64748b' }}>
                          PO: {formatInr(po.totalAmount)} ({po.count}) · SO:{' '}
                          {formatInr(so?.totalAmount || 0)} ({so?.count || 0})
                        </span>
                      </div>
                      <div style={{ display: 'grid', gap: 4 }}>
                        <div
                          style={{
                            height: 7,
                            background: 'rgba(16, 185, 129, 0.12)',
                            borderRadius: 9999,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${poPct}%`,
                              height: '100%',
                              background: '#059669',
                              borderRadius: 9999,
                            }}
                          />
                        </div>
                        <div
                          style={{
                            height: 7,
                            background: 'rgba(16, 185, 129, 0.12)',
                            borderRadius: 9999,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${soPct}%`,
                              height: '100%',
                              background: '#34d399',
                              borderRadius: 9999,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <TrendingUpIcon size={16} />
              <span>Stock Inward vs Outward Movement</span>
            </span>
            <div style={{ display: 'inline-flex', gap: 8, fontSize: 11.5, fontWeight: 600 }}>
              <span style={{ color: '#10b981' }}>● Inward</span>
              <span style={{ color: '#065f46' }}>● Outward</span>
            </div>
          </div>
          <div style={{ padding: 18 }}>
            {(summary?.stockInwardVsOutward || []).length === 0 ? (
              <div className="hrm-table-empty" style={{ padding: 20 }}>
                No stock ledger movements recorded yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {summary?.stockInwardVsOutward.map((m) => (
                  <div key={m.month} style={{ fontSize: 12.5 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 5,
                      }}
                    >
                      <strong>{m.month}</strong>
                      <span style={{ color: '#64748b' }}>
                        In: +{formatQty(m.inwardQty)} · Out: -{formatQty(m.outwardQty)}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <div
                        style={{
                          height: 7,
                          background: 'rgba(16, 185, 129, 0.12)',
                          borderRadius: 9999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.round((m.inwardQty / maxMovement) * 100)}%`,
                            height: '100%',
                            background: '#10b981',
                            borderRadius: 9999,
                          }}
                        />
                      </div>
                      <div
                        style={{
                          height: 7,
                          background: 'rgba(16, 185, 129, 0.12)',
                          borderRadius: 9999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.round((m.outwardQty / maxMovement) * 100)}%`,
                            height: '100%',
                            background: '#065f46',
                            borderRadius: 9999,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Warehouse Distribution & Low Stock Alerts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 16,
        }}
      >
        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span>Warehouse-wise Stock Distribution</span>
            <span className="hrm-count-pill">
              {(summary?.warehouseDistribution || []).length} stores
            </span>
          </div>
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
                    <td colSpan={5} className="hrm-table-empty">
                      No active warehouses created yet.
                    </td>
                  </tr>
                ) : (
                  summary?.warehouseDistribution.map((w) => (
                    <tr key={w.warehouseId}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{w.name}</span>
                          <span className="hrm-contact-phone">{w.code}</span>
                        </div>
                      </td>
                      <td>{w.state || '—'}</td>
                      <td className="is-right">{w.productCount}</td>
                      <td className="is-right">{formatQty(w.totalQty)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(w.totalValue)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span>Low Stock &amp; Out of Stock Alerts</span>
            <span className="hrm-count-pill">{(summary?.lowStockAlerts || []).length} alerts</span>
          </div>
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
                    <td colSpan={4} className="hrm-table-empty">
                      All active products are adequately stocked.
                    </td>
                  </tr>
                ) : (
                  summary?.lowStockAlerts.map((item) => (
                    <tr key={item.productId}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{item.name}</span>
                          <span className="hrm-contact-phone">{item.sku}</span>
                        </div>
                      </td>
                      <td className="is-right">
                        {formatQty(item.currentStock)} {item.unitSymbol}
                      </td>
                      <td className="is-right">{formatQty(item.reorderLevel)}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            item.stockStatus === 'OUT_OF_STOCK' ? 'is-terminated' : 'is-leave'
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
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 16,
        }}
      >
        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span>Top Moving vs Slow Moving</span>
          </div>
          <div style={{ padding: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#059669',
                  letterSpacing: '0.04em',
                  marginBottom: 8,
                }}
              >
                TOP MOVING
              </div>
              {(summary?.topMovingProducts || []).length === 0 ? (
                <div className="hrm-contact-phone">No outward movement yet.</div>
              ) : (
                summary?.topMovingProducts.map((p) => (
                  <div
                    key={p.productId}
                    style={{
                      padding: '8px 0',
                      borderBottom: '1px solid rgba(16, 185, 129, 0.12)',
                      fontSize: 12.5,
                    }}
                  >
                    <div className="hrm-emp-name">{p.name}</div>
                    <div className="hrm-contact-phone">
                      Out: {formatQty(p.outwardQty)} {p.unitSymbol}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#065f46',
                  letterSpacing: '0.04em',
                  marginBottom: 8,
                }}
              >
                SLOW MOVING
              </div>
              {(summary?.slowMovingProducts || []).length === 0 ? (
                <div className="hrm-contact-phone">No slow stock identified.</div>
              ) : (
                summary?.slowMovingProducts.map((p) => (
                  <div
                    key={p.productId}
                    style={{
                      padding: '8px 0',
                      borderBottom: '1px solid rgba(16, 185, 129, 0.12)',
                      fontSize: 12.5,
                    }}
                  >
                    <div className="hrm-emp-name">{p.name}</div>
                    <div className="hrm-contact-phone">
                      Stock: {formatQty(p.currentStock)} (Out: {formatQty(p.outwardQty)})
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span>Recent Ledger &amp; Orders</span>
          </div>
          <div style={{ padding: 18 }}>
            {(summary?.recentTransactions || []).length === 0 &&
            (summary?.recentPurchaseOrders || []).length === 0 &&
            (summary?.recentSalesOrders || []).length === 0 ? (
              <div className="hrm-table-empty" style={{ padding: 20 }}>
                Recent stock transactions, purchase orders, and sales orders will appear as
                documents are posted.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
                {summary?.recentTransactions.slice(0, 5).map((tx: any) => (
                  <div
                    key={tx.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid rgba(16, 185, 129, 0.12)',
                      paddingBottom: 8,
                      gap: 10,
                    }}
                  >
                    <span>
                      <strong>{tx.transactionNumber}</strong> — {tx.product?.name} (
                      {tx.warehouse?.code})
                    </span>
                    <span className="hrm-type-badge">{tx.transactionType}</span>
                  </div>
                ))}
                {summary?.recentPurchaseOrders.slice(0, 3).map((po: any) => (
                  <div
                    key={po.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid rgba(16, 185, 129, 0.12)',
                      paddingBottom: 8,
                    }}
                  >
                    <span>
                      PO <strong>{po.poNumber}</strong> ({po.supplier?.supplierName})
                    </span>
                    <span className="hrm-salary-val" style={{ color: '#059669' }}>
                      {formatInr(po.totalAmount)}
                    </span>
                  </div>
                ))}
                {summary?.recentSalesOrders.slice(0, 3).map((so: any) => (
                  <div
                    key={so.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid rgba(16, 185, 129, 0.12)',
                      paddingBottom: 8,
                    }}
                  >
                    <span>
                      SO <strong>{so.salesOrderNumber}</strong>
                    </span>
                    <span className="hrm-salary-val" style={{ color: '#059669' }}>
                      {formatInr(so.totalAmount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Feedback Toast */}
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
