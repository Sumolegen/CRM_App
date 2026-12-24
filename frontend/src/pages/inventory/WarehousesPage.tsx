import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { INDIAN_STATES, type InvWarehouse } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, EditIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const WarehousesPage: React.FC = () => {
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvWarehouse | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    branchId: '',
    address: '',
    city: '',
    state: 'Tamil Nadu',
    pinCode: '',
    gstin: '',
    contactPerson: '',
    contactNumber: '',
    email: '',
    isDefault: false,
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [whRes, brRes] = await Promise.all([
        inventoryService.getWarehouses({ search: search || undefined, status: statusFilter }),
        inventoryService.getCrmBranches().catch(() => ({ data: [] })),
      ]);
      setWarehouses(whRes?.data || []);
      const brList = brRes?.data || (Array.isArray(brRes) ? brRes : []);
      setBranches(brList);
    } catch (err: any) {
      setError(err?.message || 'Failed to load warehouses');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBranchPick = (branchId: string) => {
    const br = branches.find((b) => b.id === branchId);
    setForm((prev) => ({
      ...prev,
      branchId,
      city: br?.city || prev.city,
      state: br?.state || prev.state,
      pinCode: br?.pinCode || prev.pinCode,
      gstin: br?.gstin || prev.gstin,
      address: br?.address || prev.address,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        branchId: form.branchId || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state || undefined,
        pinCode: form.pinCode.trim() || undefined,
        gstin: form.gstin.trim().toUpperCase() || undefined,
        contactPerson: form.contactPerson.trim() || undefined,
        contactNumber: form.contactNumber.trim() || undefined,
        email: form.email.trim() || undefined,
        isDefault: form.isDefault,
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateWarehouse(editing.id, payload);
        setSuccess(`Updated warehouse '${payload.name}'`);
      } else {
        await inventoryService.createWarehouse(payload);
        setSuccess(`Created warehouse '${payload.name}'`);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save warehouse');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (w: InvWarehouse) => {
    if (!window.confirm(`Deactivate warehouse '${w.name}'?`)) return;
    try {
      await inventoryService.deleteWarehouse(w.id);
      setSuccess(`Deactivated warehouse '${w.name}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to deactivate warehouse');
    }
  };

  return (
    <InventoryLayout
      title="Warehouses Management"
      subtitle="Multi-warehouse locations integrated with existing CRM/HRM branches and state GSTINs"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setForm({
              name: '',
              code: '',
              branchId: '',
              address: '',
              city: '',
              state: 'Tamil Nadu',
              pinCode: '',
              gstin: '',
              contactPerson: '',
              contactNumber: '',
              email: '',
              isDefault: false,
              status: 'ACTIVE',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Add Warehouse
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search warehouses by name, code, city, or state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Warehouse</th>
                <th>CRM Branch</th>
                <th>City / State / PIN</th>
                <th>GSTIN</th>
                <th>Contact</th>
                <th className="is-right">Bins / Stock SKUs</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading warehouses...</td></tr>
              ) : warehouses.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No warehouses configured yet.</td></tr>
              ) : (
                warehouses.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {w.name} {w.isDefault && <span className="erp-badge erp-badge-cyan">Default</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{w.code}</div>
                    </td>
                    <td>{w.branch ? `${w.branch.name}` : <span style={{ color: '#94a3b8' }}>Independent</span>}</td>
                    <td>
                      <div>{[w.city, w.state].filter(Boolean).join(', ') || '—'}</div>
                      {w.pinCode && <div style={{ fontSize: 11.5, color: '#64748b' }}>PIN: {w.pinCode}</div>}
                    </td>
                    <td><code>{w.gstin || '—'}</code></td>
                    <td>
                      <div>{w.contactPerson || '—'}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{w.contactNumber || w.email || ''}</div>
                    </td>
                    <td className="is-right">
                      {w._count?.locations ?? 0} bins / {w._count?.stockBalances ?? 0} SKUs
                    </td>
                    <td>
                      <span className={`erp-badge ${w.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {w.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(w);
                            setForm({
                              name: w.name,
                              code: w.code,
                              branchId: w.branchId || '',
                              address: w.address || '',
                              city: w.city || '',
                              state: w.state || 'Tamil Nadu',
                              pinCode: w.pinCode || '',
                              gstin: w.gstin || '',
                              contactPerson: w.contactPerson || '',
                              contactNumber: w.contactNumber || '',
                              email: w.email || '',
                              isDefault: Boolean(w.isDefault),
                              status: w.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(w)}>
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
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Warehouse' : 'Create Warehouse'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse Name *</label>
                    <input className="erp-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse Code *</label>
                    <input className="erp-input" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="WH-CHN-01" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Link Existing CRM Branch</label>
                    <select className="erp-select" value={form.branchId} onChange={(e) => handleBranchPick(e.target.value)}>
                      <option value="">None (Standalone Warehouse)</option>
                      {branches.map((br) => (
                        <option key={br.id} value={br.id}>{br.name} ({br.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">City</label>
                    <input className="erp-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">State (GST Place of Supply)</label>
                    <select className="erp-select" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">PIN Code</label>
                    <input className="erp-input" maxLength={6} value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} placeholder="600001" />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">GSTIN (Optional)</label>
                    <input className="erp-input" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} placeholder="33AABCU9603R1ZM" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Contact Person</label>
                    <input className="erp-input" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Contact Number</label>
                    <input className="erp-input" value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Email</label>
                    <input type="email" className="erp-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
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
                  <label className="erp-label">Street Address</label>
                  <input className="erp-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
                  Set as Default Warehouse for stock & purchasing
                </label>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Warehouse'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
