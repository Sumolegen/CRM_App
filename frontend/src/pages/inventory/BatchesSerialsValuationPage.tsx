import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  formatQty,
  type InvBatch,
  type InvProduct,
  type InvSerialNumber,
  type InvValuationLayer,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  AlertCircleIcon,
  TagIcon,
  DollarSignIcon,
  BarChart2Icon,
  CheckIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const BarcodeSvgPreview: React.FC<{ value: string }> = ({ value }) => {
  const digits = (value || '8900000000000').replace(/[^0-9A-Za-z]/g, '');
  let x = 4;
  const bars: Array<{ x: number; w: number }> = [];
  for (let i = 0; i < digits.length; i++) {
    const code = digits.charCodeAt(i);
    const w1 = (code % 3) + 1;
    const gap = ((code >> 2) % 2) + 1;
    bars.push({ x, w: w1 });
    x += w1 + gap;
    bars.push({ x, w: 1 });
    x += 2;
  }
  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: '#ffffff',
        padding: '6px 10px',
        border: '1px solid rgba(16, 185, 129, 0.22)',
        borderRadius: 8,
      }}
    >
      <svg width={Math.max(110, x + 4)} height={32} aria-label={`Barcode ${value}`}>
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={26} fill="#062e03" />
        ))}
      </svg>
      <span style={{ fontSize: 11, fontFamily: 'monospace', letterSpacing: 1.2, marginTop: 2 }}>
        {value}
      </span>
    </div>
  );
};

export const BatchesSerialsValuationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'BATCHES' | 'SERIALS' | 'BARCODE' | 'VALUATION'>(
    'BATCHES',
  );

  const [products, setProducts] = useState<InvProduct[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [search, setSearch] = useState('');

  // Batches state
  const [batches, setBatches] = useState<InvBatch[]>([]);
  const [batchAlerts, setBatchAlerts] = useState<{
    expiryAlertDays: number;
    expiredCount: number;
    nearExpiryCount: number;
  }>({
    expiryAlertDays: 30,
    expiredCount: 0,
    nearExpiryCount: 0,
  });
  const [expiryWindow, setExpiryWindow] = useState('ALL');
  const [fefoOrder, setFefoOrder] = useState(true);
  const [fefoQuery, setFefoQuery] = useState({ productId: '', warehouseId: '', requiredQty: '5' });
  const [fefoPlan, setFefoPlan] = useState<any | null>(null);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    batchNumber: '',
    productId: '',
    warehouseId: '',
    mfgDate: '',
    expiryDate: '',
    receivedQty: '10',
    unitCost: '0',
  });

  // Serials state
  const [serials, setSerials] = useState<InvSerialNumber[]>([]);
  const [serialStatusFilter, setSerialStatusFilter] = useState('ALL');
  const [showSerialModal, setShowSerialModal] = useState(false);
  const [serialForm, setSerialForm] = useState({
    productId: '',
    warehouseId: '',
    warrantyMonths: '12',
    purchaseRef: '',
    serialsText: '',
  });

  // Barcode / Scanner state
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<any | null>(null);

  // Valuation state
  const [valSummary, setValSummary] = useState<any | null>(null);
  const [valLayers, setValLayers] = useState<InvValuationLayer[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMaster = useCallback(async () => {
    const [pRes, whRes] = await Promise.all([
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
    ]);
    const pList = pRes?.data || [];
    const wList = whRes?.data || [];
    setProducts(pList);
    setWarehouses(wList);
    setFefoQuery((prev) => ({
      ...prev,
      productId: prev.productId || pList[0]?.id || '',
      warehouseId: prev.warehouseId || wList[0]?.id || '',
    }));
  }, []);

  const loadTabData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        if (activeTab === 'BATCHES') {
          const [bRes, alertRes] = await Promise.all([
            inventoryService.getBatches({
              search: search || undefined,
              warehouseId: warehouseFilter || undefined,
              expiryWindow,
              fefoOrder,
            }),
            inventoryService.getBatchAlerts(),
          ]);
          setBatches(bRes?.data || []);
          setBatchAlerts({
            expiryAlertDays: alertRes.expiryAlertDays,
            expiredCount: alertRes.expiredCount,
            nearExpiryCount: alertRes.nearExpiryCount,
          });
        } else if (activeTab === 'SERIALS') {
          const sRes = await inventoryService.getSerialNumbers({
            search: search || undefined,
            warehouseId: warehouseFilter || undefined,
            status: serialStatusFilter,
          });
          setSerials(sRes?.data || []);
        } else if (activeTab === 'VALUATION') {
          const [sumRes, layerRes] = await Promise.all([
            inventoryService.getValuationSummary({ warehouseId: warehouseFilter || undefined }),
            inventoryService.getValuationLayers({
              warehouseId: warehouseFilter || undefined,
              limit: 50,
            }),
          ]);
          setValSummary(sumRes);
          setValLayers(layerRes?.data || []);
        }
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load advanced inventory records'));
      } finally {
        setLoading(false);
      }
    },
    [activeTab, search, warehouseFilter, expiryWindow, fefoOrder, serialStatusFilter],
  );

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  const handleFefoPreview = async () => {
    try {
      setError(null);
      const res = await inventoryService.previewFefoPick({
        productId: fefoQuery.productId,
        warehouseId: fefoQuery.warehouseId,
        requiredQty: Number(fefoQuery.requiredQty || 1),
      });
      setFefoPlan(res);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to compute FEFO pick plan'));
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createBatch({
        batchNumber: batchForm.batchNumber.trim(),
        productId: batchForm.productId,
        warehouseId: batchForm.warehouseId,
        mfgDate: batchForm.mfgDate || undefined,
        expiryDate: batchForm.expiryDate || undefined,
        receivedQty: Number(batchForm.receivedQty),
        unitCost: Number(batchForm.unitCost || 0),
      });
      setSuccess(`Registered batch ${created.batchNumber}`);
      setShowBatchModal(false);
      await loadTabData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to register batch'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkExpired = async () => {
    try {
      const res = await inventoryService.markExpiredBatches();
      setSuccess(`Scanned batches: flagged ${res.markedExpiredCount} overdue lot(s) EXPIRED`);
      await loadTabData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to scan expired lots'));
    }
  };

  const handleRegisterSerials = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const list = serialForm.serialsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await inventoryService.registerSerialNumbers({
        productId: serialForm.productId,
        warehouseId: serialForm.warehouseId || undefined,
        warrantyMonths: Number(serialForm.warrantyMonths || 0),
        purchaseRef: serialForm.purchaseRef.trim() || undefined,
        serialNumbers: list,
      });
      setSuccess(`Registered ${res.count} serial number(s) cleanly`);
      setShowSerialModal(false);
      await loadTabData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to register serial numbers'));
    } finally {
      setSaving(false);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const res = await inventoryService.scanCode(scanInput);
      setScanResult(res);
    } catch (err: any) {
      setScanResult(null);
      setError(getErrorMessage(err, 'No matching item found for scan code'));
    }
  };

  const handleGenerateBarcode = async (prodId: string) => {
    try {
      setError(null);
      const updated = await inventoryService.generateBarcodeAndQr(prodId);
      setSuccess(
        `Generated GS1-India EAN-13 barcode ${updated.barcode} & QR payload for ${updated.sku}`,
      );
      await loadMaster();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to generate barcode'));
    }
  };

  return (
    <InventoryLayout
      title="Batches (FEFO), Serials, Barcodes & Valuation"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-secondary"
          onClick={() => loadTabData()}
          disabled={loading}
        >
          <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      {/* Unified Mode Switcher */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs-scroll" style={{ flex: '1 1 auto' }}>
          <div className="hrm-segmented-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'BATCHES'}
              className={`hrm-segmented-tab ${activeTab === 'BATCHES' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('BATCHES')}
            >
              <span>Batches &amp; FEFO</span>
              <span className="hrm-segmented-count">
                {batchAlerts.expiredCount + batchAlerts.nearExpiryCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'SERIALS'}
              className={`hrm-segmented-tab ${activeTab === 'SERIALS' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('SERIALS')}
            >
              <span>Serial Numbers</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'BARCODE'}
              className={`hrm-segmented-tab ${activeTab === 'BARCODE' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('BARCODE')}
            >
              <span>Barcode / QR</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'VALUATION'}
              className={`hrm-segmented-tab ${activeTab === 'VALUATION' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('VALUATION')}
            >
              <span>Valuation</span>
            </button>
          </div>
        </div>

        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            aria-label="Filter by warehouse"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: BATCHES & FEFO */}
      {activeTab === 'BATCHES' && (
        <>
          <div className="hrm-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            <div
              className="hrm-kpi-card"
              style={{
                ['--kpi-accent' as any]: '#10b981',
                ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
              }}
            >
              <div className="hrm-kpi-top">
                <span className="hrm-kpi-label">Expired Lots In Stock</span>
                <span className="hrm-kpi-icon-box">
                  <AlertCircleIcon size={18} />
                </span>
              </div>
              <div className="hrm-kpi-value">{batchAlerts.expiredCount}</div>
              <div className="hrm-kpi-sub">
                <button
                  type="button"
                  className="erp-btn erp-btn-sm erp-btn-secondary"
                  style={{ marginTop: 4 }}
                  onClick={handleMarkExpired}
                >
                  Auto-Flag Expired Batches
                </button>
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
                <span className="hrm-kpi-label">
                  Near-Expiry (≤ {batchAlerts.expiryAlertDays} days)
                </span>
                <span className="hrm-kpi-icon-box">
                  <AlertCircleIcon size={18} />
                </span>
              </div>
              <div className="hrm-kpi-value">{batchAlerts.nearExpiryCount}</div>
              <div className="hrm-kpi-sub">Prioritized first under FEFO picking</div>
            </div>
          </div>

          {/* FEFO Pick Simulator */}
          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>FEFO Picking Simulator</span>
              <button
                type="button"
                className="erp-btn erp-btn-sm erp-btn-primary"
                onClick={() => {
                  setModalError(null);
                  setBatchForm({
                    batchNumber: '',
                    productId: products[0]?.id || '',
                    warehouseId: warehouses[0]?.id || '',
                    mfgDate: '',
                    expiryDate: '',
                    receivedQty: '10',
                    unitCost: String(products[0]?.purchasePrice ?? 0),
                  });
                  setShowBatchModal(true);
                }}
              >
                <PlusIcon size={13} />
                <span>Register Batch</span>
              </button>
            </div>
            <div style={{ padding: 16 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 120px auto',
                  gap: 10,
                  alignItems: 'end',
                }}
              >
                <div className="hrm-form-field">
                  <label className="hrm-form-label" style={{ fontSize: 11 }}>
                    Product
                  </label>
                  <select
                    className="hrm-form-control"
                    style={{ height: 38 }}
                    value={fefoQuery.productId}
                    onChange={(e) => setFefoQuery({ ...fefoQuery, productId: e.target.value })}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label" style={{ fontSize: 11 }}>
                    Warehouse
                  </label>
                  <select
                    className="hrm-form-control"
                    style={{ height: 38 }}
                    value={fefoQuery.warehouseId}
                    onChange={(e) => setFefoQuery({ ...fefoQuery, warehouseId: e.target.value })}
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label" style={{ fontSize: 11 }}>
                    Required Qty
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    className="hrm-form-control"
                    style={{ height: 38 }}
                    value={fefoQuery.requiredQty}
                    onChange={(e) => setFefoQuery({ ...fefoQuery, requiredQty: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  style={{ height: 38 }}
                  onClick={handleFefoPreview}
                >
                  Compute FEFO
                </button>
              </div>
              {fefoPlan && (
                <div className="hrm-lifecycle-note" style={{ marginTop: 12 }}>
                  Requested: <strong>{formatQty(fefoPlan.requestedQty)}</strong> · Fulfilled:{' '}
                  <strong>{formatQty(fefoPlan.fulfilledQty)}</strong> · Shortfall:{' '}
                  {formatQty(fefoPlan.shortfallQty)}
                  {fefoPlan.allocations?.length > 0 && (
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {fefoPlan.allocations.map((a: any) => (
                        <li key={a.batchId}>
                          Batch <strong>{a.batchNumber}</strong> (Exp:{' '}
                          {a.expiryDate
                            ? new Date(a.expiryDate).toLocaleDateString('en-IN')
                            : 'None'}
                          ) → Pick <strong>{formatQty(a.pickQty)}</strong> (Rem:{' '}
                          {formatQty(a.batchAvailableAfterPick)})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="hrm-toolbar-card">
            <div className="hrm-search-field">
              <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search batch #, product, or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search batches"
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
                value={expiryWindow}
                onChange={(e) => setExpiryWindow(e.target.value)}
              >
                <option value="ALL">All Expiry Windows</option>
                <option value="NEAR_EXPIRY">Near Expiry Only</option>
                <option value="EXPIRED">Expired Only</option>
              </select>
              <label
                className="hrm-check-card"
                style={{ padding: '7px 12px', height: 38, boxSizing: 'border-box' }}
              >
                <input
                  type="checkbox"
                  checked={fefoOrder}
                  onChange={(e) => setFefoOrder(e.target.checked)}
                />
                <span>FEFO Order</span>
              </label>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Batch #</th>
                    <th>Product &amp; SKU</th>
                    <th>Warehouse</th>
                    <th>Mfg / Expiry</th>
                    <th className="is-right">Avail / Rec Qty</th>
                    <th>Alert / Status</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        Loading batches...
                      </td>
                    </tr>
                  ) : batches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        No batch lots found.
                      </td>
                    </tr>
                  ) : (
                    batches.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <div className="hrm-contact-cell" style={{ gap: 3 }}>
                            <span className="hrm-id-badge">{b.batchNumber}</span>
                            {b.grn && (
                              <span className="hrm-contact-phone">GRN: {b.grn.grnNumber}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{b.product?.name}</span>
                            <span className="hrm-contact-phone">{b.product?.sku}</span>
                          </div>
                        </td>
                        <td>{b.warehouse?.name}</td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                          <div>
                            Mfg: {b.mfgDate ? new Date(b.mfgDate).toLocaleDateString('en-IN') : '—'}
                          </div>
                          <div className="hrm-contact-phone">
                            Exp:{' '}
                            {b.expiryDate
                              ? new Date(b.expiryDate).toLocaleDateString('en-IN')
                              : 'No Expiry'}
                          </div>
                        </td>
                        <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                          <strong>{formatQty(b.availableQty)}</strong> /{' '}
                          {formatQty(b.receivedQty)} {b.product?.unit?.symbol || ''}
                        </td>
                        <td>
                          <span
                            className={`hrm-status-pill ${
                              b.expiryAlertLevel === 'EXPIRED'
                                ? 'is-terminated'
                                : b.expiryAlertLevel === 'NEAR_EXPIRY'
                                  ? 'is-leave'
                                  : 'is-active'
                            }`}
                          >
                            {b.expiryAlertLevel === 'OK' || b.expiryAlertLevel === 'NO_EXPIRY'
                              ? b.status
                              : `${b.expiryAlertLevel} (${b.daysToExpiry}d)`}
                          </span>
                        </td>
                        <td className="is-right">
                          <div className="hrm-actions-group">
                            {b.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                className="erp-btn erp-btn-sm erp-btn-secondary"
                                onClick={async () => {
                                  await inventoryService.updateBatchStatus(b.id, 'QUARANTINE');
                                  await loadTabData({ preserveMessages: true });
                                }}
                              >
                                Quarantine
                              </button>
                            ) : b.status === 'QUARANTINE' ? (
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-primary"
                                style={{ width: 30, height: 30 }}
                                title="Reactivate Batch"
                                aria-label="Reactivate batch"
                                onClick={async () => {
                                  await inventoryService.updateBatchStatus(b.id, 'ACTIVE');
                                  await loadTabData({ preserveMessages: true });
                                }}
                              >
                                <CheckIcon size={14} />
                              </button>
                            ) : (
                              <span className="hrm-status-pill is-inactive">Locked</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: SERIAL NUMBERS & WARRANTY */}
      {activeTab === 'SERIALS' && (
        <>
          <div className="hrm-toolbar-card">
            <div className="hrm-search-field">
              <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search serial #, purchase ref, sale ref, or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search serial numbers"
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
                value={serialStatusFilter}
                onChange={(e) => setSerialStatusFilter(e.target.value)}
              >
                <option value="ALL">All Serial Statuses</option>
                <option value="IN_STOCK">IN STOCK</option>
                <option value="RESERVED">RESERVED</option>
                <option value="SOLD">SOLD</option>
                <option value="RETURNED">RETURNED</option>
                <option value="DAMAGED">DAMAGED</option>
              </select>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => {
                  setModalError(null);
                  setSerialForm({
                    productId: products[0]?.id || '',
                    warehouseId: warehouses[0]?.id || '',
                    warrantyMonths: '12',
                    purchaseRef: '',
                    serialsText: '',
                  });
                  setShowSerialModal(true);
                }}
              >
                <PlusIcon size={14} />
                <span>Register Serials</span>
              </button>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Serial Number</th>
                    <th>Product</th>
                    <th>Warehouse / Batch</th>
                    <th>Purchase / Sale Ref</th>
                    <th>Warranty</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="hrm-table-empty">
                        Loading serial numbers...
                      </td>
                    </tr>
                  ) : serials.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="hrm-table-empty">
                        No serial numbers registered yet.
                      </td>
                    </tr>
                  ) : (
                    serials.map((sn) => (
                      <tr key={sn.id}>
                        <td>
                          <span className="hrm-id-badge">{sn.serialNumber}</span>
                        </td>
                        <td>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{sn.product?.name}</span>
                            <span className="hrm-contact-phone">{sn.product?.sku}</span>
                          </div>
                        </td>
                        <td>
                          {sn.warehouse?.name || '—'}{' '}
                          {sn.batch ? `· ${sn.batch.batchNumber}` : ''}
                        </td>
                        <td style={{ fontSize: 12.5 }}>
                          <div>In: {sn.purchaseRef || '—'}</div>
                          <div className="hrm-contact-phone">Out: {sn.saleRef || '—'}</div>
                        </td>
                        <td>
                          {sn.warrantyExpiryDate ? (
                            <span
                              className={`hrm-status-pill ${
                                sn.warrantyActive ? 'is-active' : 'is-terminated'
                              }`}
                            >
                              {sn.warrantyActive ? 'Active' : 'Expired'} (
                              {new Date(sn.warrantyExpiryDate).toLocaleDateString('en-IN')})
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span
                            className={`hrm-status-pill ${
                              sn.status === 'IN_STOCK' || sn.status === 'SOLD'
                                ? 'is-active'
                                : 'is-leave'
                            }`}
                          >
                            {sn.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 3: BARCODE & QR SCANNER / LABELS */}
      {activeTab === 'BARCODE' && (
        <>
          <form onSubmit={handleScan} className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Barcode / QR / Serial Unified Lookup</span>
            </div>
            <div style={{ padding: 16 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="hrm-search-field" style={{ flex: 1, minWidth: 240 }}>
                  <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
                  <input
                    className="hrm-search-field-input"
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder="Scan or enter EAN-13 Barcode, SKU, Serial #, Batch #, or QR JSON..."
                  />
                </div>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Scan / Lookup
                </button>
              </div>
              {scanResult && (
                <div className="hrm-lifecycle-note" style={{ marginTop: 12 }}>
                  <strong>Match ({scanResult.matchType}):</strong>{' '}
                  {scanResult.product
                    ? `${scanResult.product.name} (${scanResult.product.sku}) — MRP ${formatInr(scanResult.product.mrp)}`
                    : scanResult.serial
                      ? `Serial ${scanResult.serial.serialNumber} (${scanResult.serial.product?.name}) — Status: ${scanResult.serial.status}`
                      : `Batch ${scanResult.batch?.batchNumber} (${scanResult.batch?.product?.name}) — Avail: ${formatQty(scanResult.batch?.availableQty)}`}
                </div>
              )}
            </div>
          </form>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Product &amp; SKU</th>
                    <th>GS1 Barcode Visual</th>
                    <th>QR Code Data</th>
                    <th className="is-right">MRP / Selling</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{p.name}</span>
                          <span className="hrm-contact-phone">
                            SKU: {p.sku} · HSN: {p.hsnCode || '—'}
                          </span>
                        </div>
                      </td>
                      <td>
                        {p.barcode ? (
                          <BarcodeSvgPreview value={p.barcode} />
                        ) : (
                          <span className="hrm-contact-phone">Not Assigned</span>
                        )}
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        <code style={{ fontSize: 11, wordBreak: 'break-all' }}>
                          {p.qrCodeData || '—'}
                        </code>
                      </td>
                      <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                        {formatInr(p.mrp)} /{' '}
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(p.sellingPrice)}
                        </span>
                      </td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() => handleGenerateBarcode(p.id)}
                        >
                          {p.barcode ? 'Refresh QR' : 'Generate EAN-13'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 4: STOCK VALUATION */}
      {activeTab === 'VALUATION' && (
        <>
          <div className="hrm-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <div
              className="hrm-kpi-card"
              style={{
                ['--kpi-accent' as any]: '#10b981',
                ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
              }}
            >
              <div className="hrm-kpi-top">
                <span className="hrm-kpi-label">Active Method</span>
                <span className="hrm-kpi-icon-box">
                  <BarChart2Icon size={18} />
                </span>
              </div>
              <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
                {valSummary?.configuredMethod || 'FIFO'}
              </div>
              <div className="hrm-kpi-sub">Configured in Inventory Settings</div>
            </div>
            <div
              className="hrm-kpi-card"
              style={{
                ['--kpi-accent' as any]: '#059669',
                ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
              }}
            >
              <div className="hrm-kpi-top">
                <span className="hrm-kpi-label">FIFO Layer Value</span>
                <span className="hrm-kpi-icon-box">
                  <DollarSignIcon size={18} />
                </span>
              </div>
              <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
                {formatInr(valSummary?.totalFifoValue)}
              </div>
              <div className="hrm-kpi-sub">Sum of open FIFO receipt layers</div>
            </div>
            <div
              className="hrm-kpi-card"
              style={{
                ['--kpi-accent' as any]: '#10b981',
                ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
              }}
            >
              <div className="hrm-kpi-top">
                <span className="hrm-kpi-label">Weighted Avg Value</span>
                <span className="hrm-kpi-icon-box">
                  <DollarSignIcon size={18} />
                </span>
              </div>
              <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
                {formatInr(valSummary?.totalWeightedValue)}
              </div>
              <div className="hrm-kpi-sub">Physical Qty × Weighted Avg Cost</div>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Product × Warehouse Valuation Comparison</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th className="is-right">Physical Qty</th>
                    <th className="is-right">Weighted Cost</th>
                    <th className="is-right">Weighted Value</th>
                    <th className="is-right">FIFO Value</th>
                    <th className="is-right">Effective Value</th>
                  </tr>
                </thead>
                <tbody>
                  {(valSummary?.items || []).map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{it.productName}</span>
                          <span className="hrm-contact-phone">{it.sku}</span>
                        </div>
                      </td>
                      <td>
                        {it.warehouseName} ({it.warehouseCode})
                      </td>
                      <td className="is-right">
                        {formatQty(it.physicalQty)} {it.unitSymbol}
                      </td>
                      <td className="is-right">{formatInr(it.weightedAvgCost)}</td>
                      <td className="is-right">{formatInr(it.weightedValue)}</td>
                      <td className="is-right">{formatInr(it.fifoValue)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(it.effectiveValue)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Auditable Cost Valuation Layers</span>
              <span className="hrm-count-pill">{valLayers.length} layers</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Received Date</th>
                    <th>Source / Method</th>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th className="is-right">Initial</th>
                    <th className="is-right">Remaining</th>
                    <th className="is-right">Unit Cost</th>
                    <th className="is-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {valLayers.map((l) => (
                    <tr key={l.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {new Date(l.receivedDate).toLocaleDateString('en-IN')}
                      </td>
                      <td>
                        <span className="hrm-type-badge">
                          {l.sourceType} ({l.method})
                        </span>
                      </td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{l.product?.name}</span>
                          <span className="hrm-contact-phone">{l.product?.sku}</span>
                        </div>
                      </td>
                      <td>{l.warehouse?.name}</td>
                      <td className="is-right">{formatQty(l.initialQty)}</td>
                      <td className="is-right">{formatQty(l.remainingQty)}</td>
                      <td className="is-right">{formatInr(l.unitCost)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(l.remainingValue)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Batch Modal */}
      {showBatchModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowBatchModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" style={{ maxWidth: 560, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <TagIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Register Batch Lot</h2>
                    <div className="hrm-profile-meta">
                      <span>Track manufacturing &amp; expiry dates for FEFO</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowBatchModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateBatch} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Batch Number *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={batchForm.batchNumber}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, batchNumber: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={batchForm.productId}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, productId: e.target.value })
                          }
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={batchForm.warehouseId}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, warehouseId: e.target.value })
                          }
                        >
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Quantity *</label>
                        <input
                          type="number"
                          step="0.001"
                          className="hrm-form-control"
                          required
                          value={batchForm.receivedQty}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, receivedQty: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Mfg Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={batchForm.mfgDate}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, mfgDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Expiry Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={batchForm.expiryDate}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, expiryDate: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowBatchModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Batch'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Bulk Serial Modal */}
      {showSerialModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowSerialModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" style={{ maxWidth: 560, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <TagIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Bulk Register Serial Numbers</h2>
                    <div className="hrm-profile-meta">
                      <span>Warranty tracking &amp; unit-level traceability</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowSerialModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleRegisterSerials} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Product *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={serialForm.productId}
                          onChange={(e) =>
                            setSerialForm({ ...serialForm, productId: e.target.value })
                          }
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse</label>
                        <select
                          className="hrm-form-control"
                          value={serialForm.warehouseId}
                          onChange={(e) =>
                            setSerialForm({ ...serialForm, warehouseId: e.target.value })
                          }
                        >
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warranty (Months)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={serialForm.warrantyMonths}
                          onChange={(e) =>
                            setSerialForm({ ...serialForm, warrantyMonths: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Purchase Reference</label>
                        <input
                          className="hrm-form-control"
                          value={serialForm.purchaseRef}
                          onChange={(e) =>
                            setSerialForm({ ...serialForm, purchaseRef: e.target.value })
                          }
                          placeholder="GRN-2026-1001"
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">
                        Serial Numbers (comma or newline separated) *
                      </label>
                      <textarea
                        rows={4}
                        className="hrm-form-textarea"
                        required
                        value={serialForm.serialsText}
                        onChange={(e) =>
                          setSerialForm({ ...serialForm, serialsText: e.target.value })
                        }
                        placeholder="SN-1001, SN-1002, SN-1003"
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowSerialModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Register Serials'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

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
