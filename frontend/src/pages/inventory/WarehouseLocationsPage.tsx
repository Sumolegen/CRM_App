import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvWarehouse, InvWarehouseLocation } from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  EditIcon,
  TrashIcon,
  BuildingIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const WarehouseLocationsPage: React.FC = () => {
  const [locations, setLocations] = useState<InvWarehouseLocation[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvWarehouseLocation | null>(null);
  const [form, setForm] = useState({
    warehouseId: '',
    zone: 'ZONE-A',
    rack: 'R1',
    shelf: 'S1',
    bin: 'B01',
    locationCode: '',
    description: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const [locRes, whRes] = await Promise.all([
          inventoryService.getWarehouseLocations({ warehouseId: warehouseFilter || undefined }),
          inventoryService.getWarehouses({ status: 'ACTIVE' }),
        ]);
        setLocations(locRes?.data || []);
        setWarehouses(whRes?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load warehouse storage locations'));
      } finally {
        setLoading(false);
      }
    },
    [warehouseFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const payload = {
        warehouseId: form.warehouseId,
        zone: form.zone.trim().toUpperCase(),
        rack: form.rack.trim().toUpperCase(),
        shelf: form.shelf.trim().toUpperCase(),
        bin: form.bin.trim().toUpperCase(),
        locationCode: form.locationCode.trim().toUpperCase() || undefined,
        description: form.description.trim() || undefined,
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateWarehouseLocation(editing.id, payload);
        setSuccess('Updated bin location');
      } else {
        await inventoryService.createWarehouseLocation(payload);
        setSuccess('Created bin location');
      }
      setShowModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save bin location'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (loc: InvWarehouseLocation) => {
    if (!window.confirm(`Delete storage location '${loc.locationCode}'?`)) return;
    try {
      await inventoryService.deleteWarehouseLocation(loc.id);
      setSuccess(`Deleted '${loc.locationCode}'`);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to delete location'));
    }
  };

  return (
    <InventoryLayout
      title="Bin Locations (Zone / Rack / Shelf / Bin)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setModalError(null);
            setForm({
              warehouseId: warehouseFilter || warehouses[0]?.id || '',
              zone: 'ZONE-A',
              rack: 'R1',
              shelf: 'S1',
              bin: 'B01',
              locationCode: '',
              description: '',
              status: 'ACTIVE',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Add Location</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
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
        <div className="hrm-toolbar-controls">
          <span className="hrm-count-pill">
            {locations.length} {locations.length === 1 ? 'location' : 'locations'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadData()}
            title="Refresh"
            aria-label="Refresh locations"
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
                <th>Location Code</th>
                <th>Warehouse</th>
                <th>Zone</th>
                <th>Rack</th>
                <th>Shelf</th>
                <th>Bin</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading bin locations...
                  </td>
                </tr>
              ) : locations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No storage bins configured yet.
                  </td>
                </tr>
              ) : (
                locations.map((loc) => (
                  <tr key={loc.id}>
                    <td>
                      <span className="hrm-id-badge">{loc.locationCode}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{loc.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{loc.warehouse?.code}</span>
                      </div>
                    </td>
                    <td>
                      <span className="hrm-type-badge">{loc.zone}</span>
                    </td>
                    <td>{loc.rack}</td>
                    <td>{loc.shelf}</td>
                    <td>{loc.bin}</td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          loc.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {loc.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="Edit Location"
                          aria-label="Edit location"
                          onClick={() => {
                            setEditing(loc);
                            setModalError(null);
                            setForm({
                              warehouseId: loc.warehouseId,
                              zone: loc.zone,
                              rack: loc.rack,
                              shelf: loc.shelf,
                              bin: loc.bin,
                              locationCode: loc.locationCode,
                              description: loc.description || '',
                              status: loc.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          style={{ width: 30, height: 30 }}
                          title="Delete Location"
                          aria-label="Delete location"
                          onClick={() => handleDelete(loc)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 580, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <BuildingIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing ? 'Edit Storage Location' : 'Create Storage Location'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Zone, rack, shelf &amp; bin assignment</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Warehouse *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={form.warehouseId}
                        onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                      >
                        <option value="">Select Warehouse...</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({w.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Zone *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.zone}
                          onChange={(e) => setForm({ ...form, zone: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Rack *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.rack}
                          onChange={(e) => setForm({ ...form, rack: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Shelf *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.shelf}
                          onChange={(e) => setForm({ ...form, shelf: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bin *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.bin}
                          onChange={(e) => setForm({ ...form, bin: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Location Code (Optional)</label>
                        <input
                          className="hrm-form-control"
                          value={form.locationCode}
                          onChange={(e) => setForm({ ...form, locationCode: e.target.value })}
                          placeholder="Auto: WH-ZONE-R1-S1-B01"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.status}
                          onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Notes / Aisle Info</label>
                      <input
                        className="hrm-form-control"
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Location'}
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
