import React, { useCallback, useEffect, useState } from 'react';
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
  XIcon,
} from '../../components/common/Icons';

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
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', background: '#fff', padding: '6px 10px', border: '1px solid #e2e8f0', borderRadius: 8 }}>
      <svg width={Math.max(110, x + 4)} height={34} aria-label={`Barcode ${value}`}>
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={28} fill="#0f172a" />
        ))}
      </svg>
      <span style={{ fontSize: 11, fontFamily: 'monospace', letterSpacing: 1.2, marginTop: 2 }}>{value}</span>
    </div>
  );
};

export const BatchesSerialsValuationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'BATCHES' | 'SERIALS' | 'BARCODE' | 'VALUATION'>('BATCHES');

  const [products, setProducts] = useState<InvProduct[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [search, setSearch] = useState('');

  // Batches state
  const [batches, setBatches] = useState<InvBatch[]>([]);
  const [batchAlerts, setBatchAlerts] = useState<{ expiryAlertDays: number; expiredCount: number; nearExpiryCount: number }>({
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
  const [success, setSuccess] = useState<string | null>(null);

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

  const loadTabData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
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
          inventoryService.getValuationLayers({ warehouseId: warehouseFilter || undefined, limit: 50 }),
        ]);
        setValSummary(sumRes);
        setValLayers(layerRes?.data || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load advanced inventory records');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, warehouseFilter, expiryWindow, fefoOrder, serialStatusFilter]);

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
      setError(err?.message || 'Failed to compute FEFO pick plan');
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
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
      loadTabData();
    } catch (err: any) {
      setError(err?.message || 'Failed to register batch');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkExpired = async () => {
    try {
      const res = await inventoryService.markExpiredBatches();
      setSuccess(`Scanned batches: flagged ${res.markedExpiredCount} overdue lot(s) EXPIRED`);
      loadTabData();
    } catch (err: any) {
      setError(err?.message || 'Failed to scan expired lots');
    }
  };

  const handleRegisterSerials = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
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
      loadTabData();
    } catch (err: any) {
      setError(err?.message || 'Failed to register serial numbers');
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
      setError(err?.message || 'No matching item found for scan code');
    }
  };

  const handleGenerateBarcode = async (prodId: string) => {
    try {
      setError(null);
      const updated = await inventoryService.generateBarcodeAndQr(prodId);
      setSuccess(`Generated GS1-India EAN-13 barcode ${updated.barcode} & QR payload for ${updated.sku}`);
      loadMaster();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate barcode');
    }
  };

  return (
    <InventoryLayout
      title="Batch (FEFO), Serial Numbers, Barcodes & Stock Valuation"
      subtitle="Lot expiry alerts, FEFO picking, unit serial warranties, GS1-India barcodes & FIFO/Weighted cost layers"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadTabData}>
          <RefreshCwIcon size={15} /> Refresh
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      {/* Mode Switcher */}
      <div className="hrm-toolbar-card" style={{ gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'BATCHES' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('BATCHES')}
          >
            Batches & FEFO Expiry ({batchAlerts.expiredCount + batchAlerts.nearExpiryCount} Alerts)
          </button>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'SERIALS' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('SERIALS')}
          >
            Serial Numbers & Warranty
          </button>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'BARCODE' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('BARCODE')}
          >
            Barcode / QR Scanner & Labels
          </button>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'VALUATION' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('VALUATION')}
          >
            FIFO vs Weighted Valuation
          </button>
        </div>

        <select
          className="hrm-filter-select"
          value={warehouseFilter}
          onChange={(e) => setWarehouseFilter(e.target.value)}
        >
          <option value="">All Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
          ))}
        </select>
      </div>

      {/* TAB 1: BATCHES & FEFO */}
      {activeTab === 'BATCHES' && (
        <>
          <div className="erp-stats-grid">
            <div className="erp-stat-card erp-stat-card-tinted">
              <div className="erp-stat-header"><span>Expired Lots In Stock</span><AlertCircleIcon size={16} /></div>
              <div className="erp-stat-value" style={{ color: '#be123c' }}>{batchAlerts.expiredCount}</div>
              <div className="erp-stat-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={handleMarkExpired}>
                  Auto-Flag Expired Batches
                </button>
              </div>
            </div>
            <div className="erp-stat-card erp-stat-card-tinted">
              <div className="erp-stat-header"><span>Near-Expiry (&lt;= {batchAlerts.expiryAlertDays} days)</span><AlertCircleIcon size={16} /></div>
              <div className="erp-stat-value" style={{ color: '#b45309' }}>{batchAlerts.nearExpiryCount}</div>
              <div className="erp-stat-footer">Prioritized first under FEFO picking</div>
            </div>
          </div>

          {/* FEFO Pick Simulator */}
          <div className="hrm-table-card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5, color: '#062E03' }}>FEFO Picking Simulator:</strong>
              <select className="hrm-filter-select" value={fefoQuery.productId} onChange={(e) => setFefoQuery({ ...fefoQuery, productId: e.target.value })}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                ))}
              </select>
              <select className="hrm-filter-select" value={fefoQuery.warehouseId} onChange={(e) => setFefoQuery({ ...fefoQuery, warehouseId: e.target.value })}>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.001"
                className="erp-input"
                style={{ width: 95 }}
                value={fefoQuery.requiredQty}
                onChange={(e) => setFefoQuery({ ...fefoQuery, requiredQty: e.target.value })}
              />
              <button type="button" className="erp-btn erp-btn-secondary" onClick={handleFefoPreview}>
                Compute FEFO Lots
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => {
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
                <PlusIcon size={14} /> Register Batch
              </button>
            </div>
            {fefoPlan && (
              <div style={{ marginTop: 10, padding: 10, background: '#F4FAF6', borderRadius: 8, fontSize: 13 }}>
                Requested: <strong>{formatQty(fefoPlan.requestedQty)}</strong> | Fulfilled:{' '}
                <strong>{formatQty(fefoPlan.fulfilledQty)}</strong> | Shortfall: {formatQty(fefoPlan.shortfallQty)}
                {fefoPlan.allocations?.length > 0 && (
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {fefoPlan.allocations.map((a: any) => (
                      <li key={a.batchId}>
                        Batch <strong>{a.batchNumber}</strong> (Exp:{' '}
                        {a.expiryDate ? new Date(a.expiryDate).toLocaleDateString('en-IN') : 'None'}) → Pick{' '}
                        <strong>{formatQty(a.pickQty)}</strong> (Rem after: {formatQty(a.batchAvailableAfterPick)})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="hrm-toolbar-card">
            <div className="hrm-search-field">
              <SearchIcon size={16} className="hrm-search-field-icon" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search batch #, product, or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="hrm-toolbar-controls">
              <select className="hrm-filter-select" value={expiryWindow} onChange={(e) => setExpiryWindow(e.target.value)}>
                <option value="ALL">All Expiry Windows</option>
                <option value="NEAR_EXPIRY">Near Expiry Only</option>
                <option value="EXPIRED">Expired Only</option>
              </select>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input type="checkbox" checked={fefoOrder} onChange={(e) => setFefoOrder(e.target.checked)} />
                FEFO Order
              </label>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Batch #</th>
                    <th>Product & SKU</th>
                    <th>Warehouse</th>
                    <th>Mfg / Expiry</th>
                    <th className="is-right">Avail / Rec Qty</th>
                    <th>Alert / Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading batches...</td></tr>
                  ) : batches.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No batch lots found.</td></tr>
                  ) : (
                    batches.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <strong><code>{b.batchNumber}</code></strong>
                          {b.grn && <div style={{ fontSize: 11.5, color: '#64748b' }}>GRN: {b.grn.grnNumber}</div>}
                        </td>
                        <td>{b.product?.name} ({b.product?.sku})</td>
                        <td>{b.warehouse?.name}</td>
                        <td style={{ fontSize: 12 }}>
                          <div>Mfg: {b.mfgDate ? new Date(b.mfgDate).toLocaleDateString('en-IN') : '—'}</div>
                          <div>Exp: {b.expiryDate ? new Date(b.expiryDate).toLocaleDateString('en-IN') : 'No Expiry'}</div>
                        </td>
                        <td className="is-right">
                          <strong>{formatQty(b.availableQty)}</strong> / {formatQty(b.receivedQty)} {b.product?.unit?.symbol || ''}
                        </td>
                        <td>
                          <span
                            className={`erp-badge ${
                              b.expiryAlertLevel === 'EXPIRED'
                                ? 'erp-badge-rose'
                                : b.expiryAlertLevel === 'NEAR_EXPIRY'
                                  ? 'erp-badge-amber'
                                  : 'erp-badge-emerald'
                            }`}
                          >
                            {b.expiryAlertLevel === 'OK' || b.expiryAlertLevel === 'NO_EXPIRY'
                              ? b.status
                              : `${b.expiryAlertLevel} (${b.daysToExpiry}d)`}
                          </span>
                        </td>
                        <td className="is-right">
                          {b.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              className="erp-btn erp-btn-secondary"
                              onClick={async () => {
                                await inventoryService.updateBatchStatus(b.id, 'QUARANTINE');
                                loadTabData();
                              }}
                            >
                              Quarantine
                            </button>
                          ) : b.status === 'QUARANTINE' ? (
                            <button
                              type="button"
                              className="erp-btn erp-btn-primary"
                              onClick={async () => {
                                await inventoryService.updateBatchStatus(b.id, 'ACTIVE');
                                loadTabData();
                              }}
                            >
                              Reactivate
                            </button>
                          ) : null}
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
              <SearchIcon size={16} className="hrm-search-field-icon" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search serial #, purchase ref, sale ref, or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="hrm-toolbar-controls">
              <select className="hrm-filter-select" value={serialStatusFilter} onChange={(e) => setSerialStatusFilter(e.target.value)}>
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
                <PlusIcon size={14} /> Bulk Register Serials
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
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Loading serial numbers...</td></tr>
                  ) : serials.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No serial numbers registered yet.</td></tr>
                  ) : (
                    serials.map((sn) => (
                      <tr key={sn.id}>
                        <td><strong><code>{sn.serialNumber}</code></strong></td>
                        <td>{sn.product?.name} ({sn.product?.sku})</td>
                        <td>{sn.warehouse?.name || '—'} {sn.batch ? `• ${sn.batch.batchNumber}` : ''}</td>
                        <td style={{ fontSize: 12 }}>
                          <div>In: {sn.purchaseRef || '—'}</div>
                          <div>Out: {sn.saleRef || '—'}</div>
                        </td>
                        <td>
                          {sn.warrantyExpiryDate ? (
                            <span className={`erp-badge ${sn.warrantyActive ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                              {sn.warrantyActive ? 'Active' : 'Expired'} ({new Date(sn.warrantyExpiryDate).toLocaleDateString('en-IN')})
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span className={`erp-badge ${sn.status === 'IN_STOCK' ? 'erp-badge-emerald' : sn.status === 'SOLD' ? 'erp-badge-blue' : 'erp-badge-amber'}`}>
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
          <form onSubmit={handleScan} className="hrm-table-card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 14, color: '#062E03' }}>Barcode / QR / Serial Unified Lookup:</strong>
              <input
                className="erp-input"
                style={{ flex: 1, minWidth: 240 }}
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan or enter EAN-13 Barcode, SKU, Serial #, Batch #, or QR JSON..."
              />
              <button type="submit" className="erp-btn erp-btn-primary">Scan / Lookup</button>
            </div>
            {scanResult && (
              <div style={{ marginTop: 12, padding: 12, background: '#F4FAF6', borderRadius: 10, fontSize: 13 }}>
                <strong>Match ({scanResult.matchType}):</strong>{' '}
                {scanResult.product
                  ? `${scanResult.product.name} (${scanResult.product.sku}) — MRP ${formatInr(scanResult.product.mrp)}`
                  : scanResult.serial
                    ? `Serial ${scanResult.serial.serialNumber} (${scanResult.serial.product?.name}) — Status: ${scanResult.serial.status}`
                    : `Batch ${scanResult.batch?.batchNumber} (${scanResult.batch?.product?.name}) — Avail: ${formatQty(scanResult.batch?.availableQty)}`}
              </div>
            )}
          </form>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Product & SKU</th>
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
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: 12, color: '#64748b' }}>SKU: {p.sku} • HSN: {p.hsnCode || '—'}</div>
                      </td>
                      <td>
                        {p.barcode ? (
                          <BarcodeSvgPreview value={p.barcode} />
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: 12.5 }}>Not Assigned</span>
                        )}
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        <code style={{ fontSize: 11, wordBreak: 'break-all' }}>{p.qrCodeData || '—'}</code>
                      </td>
                      <td className="is-right">{formatInr(p.mrp)} / {formatInr(p.sellingPrice)}</td>
                      <td className="is-right">
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleGenerateBarcode(p.id)}>
                          {p.barcode ? 'Refresh QR/Label' : 'Generate EAN-13'}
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
          <div className="erp-stats-grid">
            <div className="erp-stat-card">
              <div className="erp-stat-header"><span>Active Valuation Method</span></div>
              <div className="erp-stat-value" style={{ fontSize: 22 }}>{valSummary?.configuredMethod || 'FIFO'}</div>
              <div className="erp-stat-footer">Configured in Inventory Settings</div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header"><span>FIFO Layer Valuation</span></div>
              <div className="erp-stat-value" style={{ fontSize: 22 }}>{formatInr(valSummary?.totalFifoValue)}</div>
              <div className="erp-stat-footer">Sum of open FIFO receipt layers</div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header"><span>Weighted Avg Valuation</span></div>
              <div className="erp-stat-value" style={{ fontSize: 22 }}>{formatInr(valSummary?.totalWeightedValue)}</div>
              <div className="erp-stat-footer">Physical Qty x Weighted Avg Cost</div>
            </div>
          </div>

          <div className="hrm-table-card" style={{ padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>Product x Warehouse Valuation Comparison</h3>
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
                    <th className="is-right">Effective Book Value</th>
                  </tr>
                </thead>
                <tbody>
                  {(valSummary?.items || []).map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td><strong>{it.productName}</strong> ({it.sku})</td>
                      <td>{it.warehouseName} ({it.warehouseCode})</td>
                      <td className="is-right">{formatQty(it.physicalQty)} {it.unitSymbol}</td>
                      <td className="is-right">{formatInr(it.weightedAvgCost)}</td>
                      <td className="is-right">{formatInr(it.weightedValue)}</td>
                      <td className="is-right">{formatInr(it.fifoValue)}</td>
                      <td className="is-right" style={{ fontWeight: 700, color: '#047857' }}>{formatInr(it.effectiveValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="hrm-table-card" style={{ padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03' }}>Auditable Cost Valuation Layers</h3>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Received Date</th>
                    <th>Source / Method</th>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th className="is-right">Initial Qty</th>
                    <th className="is-right">Remaining Qty</th>
                    <th className="is-right">Unit Cost</th>
                    <th className="is-right">Remaining Value</th>
                  </tr>
                </thead>
                <tbody>
                  {valLayers.map((l) => (
                    <tr key={l.id}>
                      <td>{new Date(l.receivedDate).toLocaleDateString('en-IN')}</td>
                      <td><span className="erp-badge erp-badge-blue">{l.sourceType} ({l.method})</span></td>
                      <td>{l.product?.name} ({l.product?.sku})</td>
                      <td>{l.warehouse?.name}</td>
                      <td className="is-right">{formatQty(l.initialQty)}</td>
                      <td className="is-right">{formatQty(l.remainingQty)}</td>
                      <td className="is-right">{formatInr(l.unitCost)}</td>
                      <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(l.remainingValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Batch Modal */}
      {showBatchModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 560 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Register Batch Lot</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowBatchModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateBatch}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Batch Number *</label>
                    <input className="erp-input" required value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Product *</label>
                    <select className="erp-select" required value={batchForm.productId} onChange={(e) => setBatchForm({ ...batchForm, productId: e.target.value })}>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse *</label>
                    <select className="erp-select" required value={batchForm.warehouseId} onChange={(e) => setBatchForm({ ...batchForm, warehouseId: e.target.value })}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Quantity *</label>
                    <input type="number" step="0.001" className="erp-input" required value={batchForm.receivedQty} onChange={(e) => setBatchForm({ ...batchForm, receivedQty: e.target.value })} />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Mfg Date</label>
                    <input type="date" className="erp-input" value={batchForm.mfgDate} onChange={(e) => setBatchForm({ ...batchForm, mfgDate: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Expiry Date</label>
                    <input type="date" className="erp-input" value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowBatchModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Batch'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Serial Modal */}
      {showSerialModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 560 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Bulk Register Serial Numbers</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowSerialModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleRegisterSerials}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Product *</label>
                    <select className="erp-select" required value={serialForm.productId} onChange={(e) => setSerialForm({ ...serialForm, productId: e.target.value })}>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse</label>
                    <select className="erp-select" value={serialForm.warehouseId} onChange={(e) => setSerialForm({ ...serialForm, warehouseId: e.target.value })}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Warranty (Months)</label>
                    <input type="number" className="erp-input" value={serialForm.warrantyMonths} onChange={(e) => setSerialForm({ ...serialForm, warrantyMonths: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Purchase Reference</label>
                    <input className="erp-input" value={serialForm.purchaseRef} onChange={(e) => setSerialForm({ ...serialForm, purchaseRef: e.target.value })} placeholder="GRN-2026-1001" />
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Serial Numbers (comma or newline separated) *</label>
                  <textarea rows={4} className="erp-textarea" required value={serialForm.serialsText} onChange={(e) => setSerialForm({ ...serialForm, serialsText: e.target.value })} placeholder="SN-1001, SN-1002, SN-1003" />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowSerialModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Register Serials'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
