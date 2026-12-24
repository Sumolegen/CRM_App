import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  INDIAN_STATES,
  type InvSettings,
  type InvUnit,
  type InvWarehouse,
} from '../../types/inventory.types';
import { RefreshCwIcon, CheckIcon, ShieldIcon } from '../../components/common/Icons';

export const InventorySettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<InvSettings | null>(null);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [units, setUnits] = useState<InvUnit[]>([]);
  const [rbac, setRbac] = useState<{ permissions: any[]; roles: Record<string, string[]> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [sRes, whRes, uRes, rRes] = await Promise.all([
        inventoryService.getSettings(),
        inventoryService.getWarehouses({ status: 'ACTIVE' }),
        inventoryService.getUnits({ status: 'ACTIVE' }),
        inventoryService.getRbacMatrix().catch(() => null),
      ]);
      setSettings(sRes);
      setWarehouses(whRes?.data || []);
      setUnits(uRes?.data || []);
      setRbac(rRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load inventory settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setSaving(true);
      setError(null);
      const updated = await inventoryService.updateSettings({
        valuationMethod: settings.valuationMethod,
        defaultWarehouseId: settings.defaultWarehouseId || null,
        defaultUnitId: settings.defaultUnitId || null,
        defaultGstRate: Number(settings.defaultGstRate),
        defaultCompanyState: settings.defaultCompanyState,
        autoGenerateSku: settings.autoGenerateSku,
        skuPrefix: settings.skuPrefix,
        barcodePrefix: settings.barcodePrefix,
        allowNegativeStock: settings.allowNegativeStock,
        requirePurchaseApproval: settings.requirePurchaseApproval,
        requireTransferApproval: settings.requireTransferApproval,
        requireAdjustmentApproval: settings.requireAdjustmentApproval,
        lowStockAlertThresholdPct: Number(settings.lowStockAlertThresholdPct),
        expiryAlertDays: Number(settings.expiryAlertDays),
        poNumberPrefix: settings.poNumberPrefix,
        grnNumberPrefix: settings.grnNumberPrefix,
        soNumberPrefix: settings.soNumberPrefix,
        transferNumberPrefix: settings.transferNumberPrefix,
        adjustmentNumberPrefix: settings.adjustmentNumberPrefix,
        financialYearStartMonth: Number(settings.financialYearStartMonth),
        financialYearLabel: settings.financialYearLabel,
      });
      setSettings(updated);
      setSuccess('Inventory configuration saved and audit-logged');
    } catch (err: any) {
      setError(err?.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <InventoryLayout
      title="Inventory Settings & RBAC Policies"
      subtitle="Valuation engine (FIFO / Weighted Average), Indian GST defaults, document prefixes & approval gates"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
          <RefreshCwIcon size={15} /> Refresh
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      {loading || !settings ? (
        <div className="hrm-table-card" style={{ padding: 28, textAlign: 'center' }}>Loading settings...</div>
      ) : (
        <form onSubmit={handleSave} className="hrm-table-card" style={{ padding: 24, display: 'grid', gap: 20 }}>
          <div className="erp-form-row">
            <div className="erp-form-group">
              <label className="erp-label">Inventory Valuation Method</label>
              <select
                className="erp-select"
                value={settings.valuationMethod}
                onChange={(e) => setSettings({ ...settings, valuationMethod: e.target.value as any })}
              >
                <option value="FIFO">FIFO (First In, First Out)</option>
                <option value="WEIGHTED_AVERAGE">Weighted Average Cost</option>
              </select>
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Default Warehouse</label>
              <select
                className="erp-select"
                value={settings.defaultWarehouseId || ''}
                onChange={(e) => setSettings({ ...settings, defaultWarehouseId: e.target.value || null })}
              >
                <option value="">None Selected</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Default Unit of Measurement</label>
              <select
                className="erp-select"
                value={settings.defaultUnitId || ''}
                onChange={(e) => setSettings({ ...settings, defaultUnitId: e.target.value || null })}
              >
                <option value="">None Selected</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label className="erp-label">Company Primary State (GST CGST/SGST vs IGST)</label>
              <select
                className="erp-select"
                value={settings.defaultCompanyState}
                onChange={(e) => setSettings({ ...settings, defaultCompanyState: e.target.value })}
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Default GST Rate (%)</label>
              <input
                type="number"
                step="0.01"
                className="erp-input"
                value={settings.defaultGstRate}
                onChange={(e) => setSettings({ ...settings, defaultGstRate: Number(e.target.value) })}
              />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Financial Year Label</label>
              <input
                className="erp-input"
                value={settings.financialYearLabel}
                onChange={(e) => setSettings({ ...settings, financialYearLabel: e.target.value })}
              />
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label className="erp-label">SKU Prefix</label>
              <input className="erp-input" value={settings.skuPrefix} onChange={(e) => setSettings({ ...settings, skuPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Barcode GS1 India Prefix</label>
              <input className="erp-input" value={settings.barcodePrefix} onChange={(e) => setSettings({ ...settings, barcodePrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">PO Prefix</label>
              <input className="erp-input" value={settings.poNumberPrefix} onChange={(e) => setSettings({ ...settings, poNumberPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">GRN Prefix</label>
              <input className="erp-input" value={settings.grnNumberPrefix} onChange={(e) => setSettings({ ...settings, grnNumberPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Sales Order Prefix</label>
              <input className="erp-input" value={settings.soNumberPrefix} onChange={(e) => setSettings({ ...settings, soNumberPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Transfer Prefix</label>
              <input className="erp-input" value={settings.transferNumberPrefix} onChange={(e) => setSettings({ ...settings, transferNumberPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Adjustment Prefix</label>
              <input className="erp-input" value={settings.adjustmentNumberPrefix} onChange={(e) => setSettings({ ...settings, adjustmentNumberPrefix: e.target.value })} />
            </div>
            <div className="erp-form-group">
              <label className="erp-label">Expiry Alert Lead Days</label>
              <input type="number" className="erp-input" value={settings.expiryAlertDays} onChange={(e) => setSettings({ ...settings, expiryAlertDays: Number(e.target.value) })} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={settings.autoGenerateSku} onChange={(e) => setSettings({ ...settings, autoGenerateSku: e.target.checked })} />
              Auto-generate SKU hints
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={settings.allowNegativeStock} onChange={(e) => setSettings({ ...settings, allowNegativeStock: e.target.checked })} />
              Allow Negative Stock (Not Recommended)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={settings.requirePurchaseApproval} onChange={(e) => setSettings({ ...settings, requirePurchaseApproval: e.target.checked })} />
              Require PO Approval
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={settings.requireTransferApproval} onChange={(e) => setSettings({ ...settings, requireTransferApproval: e.target.checked })} />
              Require Stock Transfer Approval
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={settings.requireAdjustmentApproval} onChange={(e) => setSettings({ ...settings, requireAdjustmentApproval: e.target.checked })} />
              Require Stock Adjustment Approval
            </label>
          </div>

          <div>
            <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
              <CheckIcon size={15} /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {rbac && (
        <div className="hrm-table-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, color: '#062E03', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldIcon size={16} /> Enforced Inventory RBAC Matrix
          </h3>
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Granted Permissions</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(rbac.roles).map(([role, perms]) => (
                  <tr key={role}>
                    <td><strong>{role}</strong></td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {perms.map((p) => (
                          <span key={p} className="erp-badge erp-badge-blue" style={{ fontSize: 11 }}>{p}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
