import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const InventoryReportsPage: React.FC = () => {
  const [catalog, setCatalog] = useState<
    Array<{ key: string; title: string; category: string; description: string }>
  >([]);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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
      setError(getErrorMessage(err, 'Failed to generate inventory report'));
    } finally {
      setLoading(false);
    }
  }, [
    activeKey,
    fromDate,
    toDate,
    warehouseId,
    productId,
    categoryId,
    supplierId,
    customerId,
    search,
  ]);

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
      setError(getErrorMessage(err, 'Failed to dispatch inventory alerts'));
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
      title="Inventory & GST Reports"
      actions={
        <>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportReport(activeKey, 'csv', exportParams)}
          >
            <DownloadIcon size={15} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => inventoryService.exportReport(activeKey, 'excel', exportParams)}
          >
            <DownloadIcon size={15} />
            <span>Excel</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => window.print()}
          >
            <FileTextIcon size={15} />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={loadReport}
            title="Refresh"
            aria-label="Refresh report"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          </button>
        </>
      }
    >
      {/* Operational Alerts Strip */}
      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <BellIcon size={16} />
            <span>Live Operational Alerts</span>
            <span className="hrm-count-pill">{alertsFeed.liveAlerts.length} active</span>
            <span className="hrm-type-badge">Unread CRM: {alertsFeed.unreadCount}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label
              className="hrm-check-card"
              style={{ padding: '6px 12px', height: 34, boxSizing: 'border-box' }}
            >
              <input
                type="checkbox"
                checked={sendEmails}
                onChange={(e) => setSendEmails(e.target.checked)}
              />
              <span>Email managers</span>
            </label>
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-primary"
              disabled={scanning}
              onClick={handleScanAlerts}
            >
              {scanning ? 'Dispatching...' : 'Dispatch Alerts'}
            </button>
          </div>
        </div>
        {alertsFeed.liveAlerts.length > 0 && (
          <div
            style={{
              padding: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 10,
            }}
          >
            {alertsFeed.liveAlerts.map((al: any, idx: number) => (
              <Link
                key={idx}
                to={al.link || '/inventory'}
                style={{
                  textDecoration: 'none',
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: '#f8fcfa',
                  border: '1px solid rgba(16, 185, 129, 0.22)',
                  color: '#062e03',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>{al.title}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{al.message}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Report Picker + Filters Card */}
      <div className="hrm-toolbar-card hrm-toolbar-stacked">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            width: '100%',
          }}
        >
          <strong style={{ fontSize: 13.5, color: '#062e03' }}>
            Select Report ({catalog.length} Available)
          </strong>
        </div>
        <div className="hrm-segmented-tabs-scroll">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
            {catalog.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`erp-btn erp-btn-sm ${
                  activeKey === c.key ? 'erp-btn-primary' : 'erp-btn-secondary'
                }`}
                onClick={() => setActiveKey(c.key)}
                title={c.description}
              >
                {c.title}
              </button>
            ))}
          </div>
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
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Warehouse
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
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
              Category
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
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
              onChange={(e) => setProductId(e.target.value)}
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
              Supplier
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplierName}
                </option>
              ))}
            </select>
          </div>
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Customer
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Generated Report Table */}
      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <div style={{ minWidth: 220, flex: '1 1 280px' }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              {report?.title || 'Inventory Report'}
            </div>
            <div style={{ fontSize: 12, fontWeight: 500, color: '#64748b', marginTop: 2 }}>
              {report?.description} · Matching Rows:{' '}
              <strong>{report?.rows?.length ?? 0}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="hrm-search-field" style={{ width: 240, minWidth: 180 }}>
              <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Filter report rows..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="hrm-search-clear-btn"
                  onClick={() => setSearch('')}
                  aria-label="Clear filter"
                >
                  <XIcon size={14} />
                </button>
              )}
            </div>
            {report?.summary &&
              Object.entries(report.summary).map(([k, v]) => (
                <span key={k} className="hrm-status-pill is-active">
                  {k}: {String(v)}
                </span>
              ))}
          </div>
        </div>

        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                {(report?.columns || []).map((col: any) => (
                  <th key={col.key} style={{ whiteSpace: 'nowrap' }}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={Math.max(1, report?.columns?.length || 1)}
                    className="hrm-table-empty"
                  >
                    Generating report...
                  </td>
                </tr>
              ) : (report?.rows || []).length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, report?.columns?.length || 1)}
                    className="hrm-table-empty"
                  >
                    No records match the selected report filters and date window.
                  </td>
                </tr>
              ) : (
                report.rows.map((row: any, rIdx: number) => (
                  <tr key={rIdx}>
                    {report.columns.map((col: any) => (
                      <td key={col.key} style={{ whiteSpace: 'nowrap' }}>
                        {String(row[col.key] ?? '—')}
                      </td>
                    ))}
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
