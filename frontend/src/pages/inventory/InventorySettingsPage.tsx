import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  INDIAN_STATES,
  type InvSettings,
  type InvUnit,
  type InvWarehouse,
} from '../../types/inventory.types';
import { RefreshCwIcon, CheckIcon, ShieldIcon, XIcon } from '../../components/common/Icons';

export const InventorySettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<InvSettings | null>(null);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [units, setUnits] = useState<InvUnit[]>([]);
  const [rbac, setRbac] = useState<{ permissions: any[]; roles: Record<string, string[]> } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-secondary"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      {loading || !settings ? (
        <div className="hrm-table-card">
          <div className="hrm-table-empty">Loading inventory settings...</div>
        </div>
      ) : (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Valuation & Defaults */}
          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Valuation Engine &amp; Defaults</span>
            </div>
            <div style={{ padding: 20 }} className="hrm-form-stack">
              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Inventory Valuation Method</label>
                  <select
                    className="hrm-form-control"
                    value={settings.valuationMethod}
                    onChange={(e) =>
                      setSettings({ ...settings, valuationMethod: e.target.value as any })
                    }
                  >
                    <option value="FIFO">FIFO (First In, First Out)</option>
                    <option value="WEIGHTED_AVERAGE">Weighted Average Cost</option>
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Default Warehouse</label>
                  <select
                    className="hrm-form-control"
                    value={settings.defaultWarehouseId || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultWarehouseId: e.target.value || null })
                    }
                  >
                    <option value="">None Selected</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Default Unit of Measurement</label>
                  <select
                    className="hrm-form-control"
                    value={settings.defaultUnitId || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultUnitId: e.target.value || null })
                    }
                  >
                    <option value="">None Selected</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Company Primary State (GST)</label>
                  <select
                    className="hrm-form-control"
                    value={settings.defaultCompanyState}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultCompanyState: e.target.value })
                    }
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Default GST Rate (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="hrm-form-control"
                    value={settings.defaultGstRate}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultGstRate: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Financial Year Label</label>
                  <input
                    className="hrm-form-control"
                    value={settings.financialYearLabel}
                    onChange={(e) =>
                      setSettings({ ...settings, financialYearLabel: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Document Number Prefixes */}
          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Document Number Prefixes &amp; Alerts</span>
            </div>
            <div style={{ padding: 20 }}>
              <div className="hrm-form-grid-4">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">SKU Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.skuPrefix}
                    onChange={(e) => setSettings({ ...settings, skuPrefix: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">GS1 Barcode Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.barcodePrefix}
                    onChange={(e) => setSettings({ ...settings, barcodePrefix: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">PO Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.poNumberPrefix}
                    onChange={(e) => setSettings({ ...settings, poNumberPrefix: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">GRN Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.grnNumberPrefix}
                    onChange={(e) => setSettings({ ...settings, grnNumberPrefix: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Sales Order Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.soNumberPrefix}
                    onChange={(e) => setSettings({ ...settings, soNumberPrefix: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Transfer Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.transferNumberPrefix}
                    onChange={(e) =>
                      setSettings({ ...settings, transferNumberPrefix: e.target.value })
                    }
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Adjustment Prefix</label>
                  <input
                    className="hrm-form-control"
                    value={settings.adjustmentNumberPrefix}
                    onChange={(e) =>
                      setSettings({ ...settings, adjustmentNumberPrefix: e.target.value })
                    }
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Expiry Alert Lead Days</label>
                  <input
                    type="number"
                    className="hrm-form-control"
                    value={settings.expiryAlertDays}
                    onChange={(e) =>
                      setSettings({ ...settings, expiryAlertDays: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Approval Gates & Policies */}
          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Approval Gates &amp; Stock Policies</span>
              <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                <CheckIcon size={15} />
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
            <div style={{ padding: 20 }}>
              <div className="hrm-check-grid">
                <label className="hrm-check-card">
                  <input
                    type="checkbox"
                    checked={settings.autoGenerateSku}
                    onChange={(e) =>
                      setSettings({ ...settings, autoGenerateSku: e.target.checked })
                    }
                  />
                  <span>Auto-generate SKU hints</span>
                </label>
                <label className="hrm-check-card">
                  <input
                    type="checkbox"
                    checked={settings.allowNegativeStock}
                    onChange={(e) =>
                      setSettings({ ...settings, allowNegativeStock: e.target.checked })
                    }
                  />
                  <span>Allow Negative Stock</span>
                </label>
                <label className="hrm-check-card">
                  <input
                    type="checkbox"
                    checked={settings.requirePurchaseApproval}
                    onChange={(e) =>
                      setSettings({ ...settings, requirePurchaseApproval: e.target.checked })
                    }
                  />
                  <span>Require PO Approval</span>
                </label>
                <label className="hrm-check-card">
                  <input
                    type="checkbox"
                    checked={settings.requireTransferApproval}
                    onChange={(e) =>
                      setSettings({ ...settings, requireTransferApproval: e.target.checked })
                    }
                  />
                  <span>Require Stock Transfer Approval</span>
                </label>
                <label className="hrm-check-card">
                  <input
                    type="checkbox"
                    checked={settings.requireAdjustmentApproval}
                    onChange={(e) =>
                      setSettings({ ...settings, requireAdjustmentApproval: e.target.checked })
                    }
                  />
                  <span>Require Stock Adjustment Approval</span>
                </label>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Enforced Inventory RBAC Matrix */}
      {rbac && (
        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ShieldIcon size={16} />
              <span>Enforced Inventory RBAC Matrix</span>
            </span>
            <span className="hrm-count-pill">{Object.keys(rbac.roles).length} roles</span>
          </div>
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th style={{ width: 220 }}>Role</th>
                  <th>Granted Permissions</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(rbac.roles).map(([role, perms]) => (
                  <tr key={role}>
                    <td>
                      <span className="hrm-emp-name">{role}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {perms.map((p) => (
                          <span key={p} className="hrm-type-badge">
                            {p}
                          </span>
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

      {/* Floating Feedback Toasts */}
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
