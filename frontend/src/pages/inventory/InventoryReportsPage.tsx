import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type {
  InvCategory,
  InvCustomer,
  InvProduct,
  InvSupplier,
  InvWarehouse,
} from '../../types/inventory.types';
import {
  DownloadIcon,
  FileTextIcon,
  RefreshCwIcon,
  SearchIcon,
  BellIcon,
} from '../../components/common/Icons';

export const InventoryReportsPage: React.FC = () => {
  const [catalog, setCatalog] = useState<Array<{ key: string; title: string; category: string; description: string }>>([]);
  const [activeKey, setActiveKey] = useState('stock-summary');
  const [report, setReport] = useState<any | null>(null);

  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [categories, setCategories] = useState<InvCategory[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [customers, setCustomers] = useState<InvCustomer[]>([]);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [search, setSearch] = useState('');

  const [alertsFeed, setAlertsFeed] = useState<{ liveAlerts: any[]; unreadCount: number }>({
    liveAlerts: [],
    unreadCount: 0,
  });
  const [sendEmails, setSendEmails] = useState(false);

  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadMaster = useCallback(async () => {
    const [catLog, whRes, prodRes, catRes, supRes, custRes, feedRes] = await Promise.all([
      inventoryService.getReportCatalog(),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getCategories({ status: 'ACTIVE' }),
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getAlertsFeed().catch(() => ({ liveAlerts: [], unreadCount: 0 })),
    ]);
    setCatalog(Array.isArray(catLog) ? catLog : []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
    setCategories(catRes?.data || []);
    setSuppliers(supRes?.data || []);
    setCustomers(custRes?.data || []);
    setAlertsFeed(feedRes || { liveAlerts: [], unreadCount: 0 });
  }, []);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.generateReport(activeKey, {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        warehouseId: warehouseId || undefined,
        productId: productId || undefined,
        categoryId: categoryId || undefined,
        supplierId: supplierId || undefined,
        customerId: customerId || undefined,
        search: search || undefined,
      });
      setReport(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate inventory report');
    } finally {
      setLoading(false);
    }
  }, [activeKey, fromDate, toDate, warehouseId, productId, categoryId, supplierId, customerId, search]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleScanAlerts = async () => {
    try {
      setScanning(true);
      setError(null);
      const res = await inventoryService.scanAlerts(sendEmails);
      setSuccess(
        `Evaluated ${res.evaluated} trigger(s) — dispatched ${res.dispatchedInApp} CRM notification(s)${
          sendEmails ? ` and ${res.dispatchedEmails} email alert(s)` : ''
        }.`,
      );
      const feed = await inventoryService.getAlertsFeed().catch(() => null);
      if (feed) setAlertsFeed(feed);
    } catch (err: any) {
      setError(err?.message || 'Failed to dispatch inventory alerts');
    } finally {
      setScanning(false);
    }
  };

  const exportParams = {
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    warehouseId: warehouseId || undefined,
    productId: productId || undefined,
    categoryId: categoryId || undefined,
    supplierId: supplierId || undefined,
    customerId: customerId || undefined,
    search: search || undefined,
  };

  return (
    <InventoryLayout
      title="Inventory & GST Reports + Operational Alerts"
      subtitle="20 live PostgreSQL analytical, valuation, velocity & GST registers with CSV, Excel & Print-PDF export"
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportReport(activeKey, 'csv', exportParams)}
          >
            <DownloadIcon size={15} /> CSV
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportReport(activeKey, 'excel', exportParams)}
          >
            <DownloadIcon size={15} /> Excel (.xls)
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => window.print()}
          >
            <FileTextIcon size={15} /> Print / PDF
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadReport}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      {/* Operational Alerts & Notification Trigger Strip */}
      <div className="hrm-table-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BellIcon size={16} />
            <strong>Live Operational Alerts ({alertsFeed.liveAlerts.length})</strong>
            <span className="erp-badge erp-badge-blue">Unread CRM Alerts: {alertsFeed.unreadCount}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={sendEmails} onChange={(e) => setSendEmails(e.target.checked)} />
              Also email managers
            </label>
            <button type="button" className="erp-btn erp-btn-primary" disabled={scanning} onClick={handleScanAlerts}>
              {scanning ? 'Dispatching...' : 'Dispatch CRM Notifications'}
            </button>
          </div>
        </div>
        {alertsFeed.liveAlerts.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10, marginTop: 12 }}>
            {alertsFeed.liveAlerts.map((al: any, idx: number) => (
              <Link
                key={idx}
                to={al.link || '/inventory'}
                style={{
                  textDecoration: 'none',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: al.severity === 'ALERT' ? '#fff1f2' : al.severity === 'WARNING' ? '#fffbeb' : '#eff6ff',
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  color: '#0f172a',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>{al.title}</div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{al.message}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Report Picker Pills across all 20 Reports */}
      <div className="hrm-table-card" style={{ padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#062E03', marginBottom: 10 }}>
          Select Report ({catalog.length} Available)
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {catalog.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`erp-btn ${activeKey === c.key ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() => setActiveKey(c.key)}
              title={c.description}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="hrm-toolbar-card" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Filter report rows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls" style={{ flexWrap: 'wrap' }}>
          <input type="date" className="erp-input" style={{ width: 'auto' }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="date" className="erp-input" style={{ width: 'auto' }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <select className="hrm-filter-select" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.supplierName}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.customerName}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Generated Report Table & Summary */}
      <div className="hrm-table-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, color: '#062E03' }}>{report?.title || 'Inventory Report'}</h3>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>
              {report?.description} • Matching Rows: <strong>{report?.rows?.length ?? 0}</strong>
            </div>
          </div>
          {report?.summary && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {Object.entries(report.summary).map(([k, v]) => (
                <span key={k} className="erp-badge erp-badge-emerald">
                  {k}: {String(v)}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                {(report?.columns || []).map((col: any) => (
                  <th key={col.key}>{col.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, report?.columns?.length || 1)} style={{ textAlign: 'center', padding: 24 }}>
                    Generating report from PostgreSQL...
                  </td>
                </tr>
              ) : (report?.rows || []).length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, report?.columns?.length || 1)} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                    No records match the selected report filters and date window.
                  </td>
                </tr>
              ) : (
                report.rows.map((row: any, rIdx: number) => (
                  <tr key={rIdx}>
                    {report.columns.map((col: any) => (
                      <td key={col.key}>{String(row[col.key] ?? '—')}</td>
                    ))}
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
