import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvCategory } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, EditIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const CategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<InvCategory[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvCategory | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    parentId: '',
    description: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getCategories({ search: search || undefined, status: statusFilter });
      setCategories(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', parentId: '', description: '', status: 'ACTIVE' });
    setShowModal(true);
  };

  const openEdit = (cat: InvCategory) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      code: cat.code,
      parentId: cat.parentId || '',
      description: cat.description || '',
      status: cat.status,
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim() ? form.code.trim().toUpperCase() : undefined,
        parentId: form.parentId || null,
        description: form.description.trim() || undefined,
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateCategory(editing.id, payload);
        setSuccess(`Updated category '${payload.name}'`);
      } else {
        await inventoryService.createCategory(payload);
        setSuccess(`Created category '${payload.name}'`);
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: InvCategory) => {
    if (!window.confirm(`Delete category '${cat.name}' (${cat.code})?`)) return;
    try {
      await inventoryService.deleteCategory(cat.id);
      setSuccess(`Removed category '${cat.name}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete category');
    }
  };

  return (
    <InventoryLayout
      title="Product Categories & Subcategories"
      subtitle="Hierarchical classification for products, HSN grouping & inventory analytics"
      actions={
        <button type="button" className="erp-btn erp-btn-primary" onClick={openCreate}>
          <PlusIcon size={15} /> Add Category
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
            placeholder="Search categories by name or code..."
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
                <th>Category Name</th>
                <th>Code</th>
                <th>Parent Category</th>
                <th className="is-right">Subcategories</th>
                <th className="is-right">Products</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading categories...</td></tr>
              ) : categories.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No categories found. Create one to organize products.</td></tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <strong>{cat.name}</strong>
                      {cat.description && <div style={{ fontSize: 12, color: '#64748b' }}>{cat.description}</div>}
                    </td>
                    <td><code>{cat.code}</code></td>
                    <td>{cat.parent ? `${cat.parent.name} (${cat.parent.code})` : <span style={{ color: '#94a3b8' }}>Top-Level</span>}</td>
                    <td className="is-right">{cat._count?.children ?? 0}</td>
                    <td className="is-right">{cat._count?.products ?? 0}</td>
                    <td>
                      <span className={`erp-badge ${cat.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {cat.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => openEdit(cat)}>
                          <EditIcon size={14} />
                        </button>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(cat)}>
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
          <div className="erp-modal" style={{ maxWidth: 540 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Category' : 'New Product Category'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-group">
                  <label className="erp-label">Category Name *</label>
                  <input className="erp-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Category Code</label>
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
                  <label className="erp-label">Parent Category (for Subcategories)</label>
                  <select className="erp-select" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                    <option value="">None (Top-Level Category)</option>
                    {categories.filter((c) => c.id !== editing?.id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                    ))}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Description</label>
                  <textarea rows={2} className="erp-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Category'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
