import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvBrand } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, EditIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const BrandsPage: React.FC = () => {
  const [brands, setBrands] = useState<InvBrand[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvBrand | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getBrands({ search: search || undefined, status: statusFilter });
      setBrands(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load brands');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim() ? form.code.trim().toUpperCase() : undefined,
        description: form.description.trim() || undefined,
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateBrand(editing.id, payload);
        setSuccess(`Updated brand '${payload.name}'`);
      } else {
        await inventoryService.createBrand(payload);
        setSuccess(`Created brand '${payload.name}'`);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save brand');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: InvBrand) => {
    if (!window.confirm(`Delete brand '${b.name}'?`)) return;
    try {
      await inventoryService.deleteBrand(b.id);
      setSuccess(`Removed brand '${b.name}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete brand');
    }
  };

  return (
    <InventoryLayout
      title="Product Brands"
      subtitle="Manage OEM brands and manufacturers across your catalog"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setForm({ name: '', code: '', description: '', status: 'ACTIVE' });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Add Brand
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
            placeholder="Search brands by name or code..."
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
                <th>Brand Name</th>
                <th>Code</th>
                <th>Description</th>
                <th className="is-right">Products</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Loading brands...</td></tr>
              ) : brands.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No brands added yet.</td></tr>
              ) : (
                brands.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.name}</strong></td>
                    <td><code>{b.code}</code></td>
                    <td style={{ color: '#475569' }}>{b.description || '—'}</td>
                    <td className="is-right">{b._count?.products ?? 0}</td>
                    <td>
                      <span className={`erp-badge ${b.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(b);
                            setForm({
                              name: b.name,
                              code: b.code,
                              description: b.description || '',
                              status: b.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(b)}>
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
          <div className="erp-modal" style={{ maxWidth: 500 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Brand' : 'New Product Brand'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-group">
                  <label className="erp-label">Brand Name *</label>
                  <input className="erp-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Brand Code</label>
                    <input className="erp-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Auto-generated if empty" />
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
                  <label className="erp-label">Description</label>
                  <textarea rows={2} className="erp-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Brand'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
