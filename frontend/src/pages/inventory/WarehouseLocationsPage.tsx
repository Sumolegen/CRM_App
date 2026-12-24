import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvWarehouse, InvWarehouseLocation } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const WarehouseLocationsPage: React.FC = () => {
  const [locations, setLocations] = useState<InvWarehouseLocation[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [locRes, whRes] = await Promise.all([
        inventoryService.getWarehouseLocations({ warehouseId: warehouseFilter || undefined }),
        inventoryService.getWarehouses({ status: 'ACTIVE' }),
      ]);
      setLocations(locRes?.data || []);
      setWarehouses(whRes?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load warehouse storage locations');
    } finally {
      setLoading(false);
    }
  }, [warehouseFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save bin location');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (loc: InvWarehouseLocation) => {
    if (!window.confirm(`Delete storage location '${loc.locationCode}'?`)) return;
    try {
      await inventoryService.deleteWarehouseLocation(loc.id);
      setSuccess(`Deleted '${loc.locationCode}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete location');
    }
  };

  return (
    <InventoryLayout
      title="Warehouse Locations (Zone / Rack / Shelf / Bin)"
      subtitle="Granular storage location hierarchy for bin-wise inventory tracking"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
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
          <PlusIcon size={15} /> Add Location
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <div className="hrm-toolbar-card">
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
            ))}
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
            <RefreshCwIcon size={15} /> Refresh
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
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading bin locations...</td></tr>
              ) : locations.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No storage bins configured yet.</td></tr>
              ) : (
                locations.map((loc) => (
                  <tr key={loc.id}>
                    <td><strong><code>{loc.locationCode}</code></strong></td>
                    <td>{loc.warehouse?.name} ({loc.warehouse?.code})</td>
                    <td>{loc.zone}</td>
                    <td>{loc.rack}</td>
                    <td>{loc.shelf}</td>
                    <td>{loc.bin}</td>
                    <td>
                      <span className={`erp-badge ${loc.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {loc.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(loc);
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
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(loc)}>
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

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 560 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Storage Location' : 'Create Storage Location'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-group">
                  <label className="erp-label">Warehouse *</label>
                  <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                    <option value="">Select Warehouse...</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Zone *</label>
                    <input className="erp-input" required value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Rack *</label>
                    <input className="erp-input" required value={form.rack} onChange={(e) => setForm({ ...form, rack: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Shelf *</label>
                    <input className="erp-input" required value={form.shelf} onChange={(e) => setForm({ ...form, shelf: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Bin *</label>
                    <input className="erp-input" required value={form.bin} onChange={(e) => setForm({ ...form, bin: e.target.value })} />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Location Code (Optional auto-build)</label>
                    <input className="erp-input" value={form.locationCode} onChange={(e) => setForm({ ...form, locationCode: e.target.value })} placeholder="Auto: WH-ZONE-R1-S1-B01" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Status</label>
                    <select className="erp-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Notes / Aisle Info</label>
                  <input className="erp-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Location'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
