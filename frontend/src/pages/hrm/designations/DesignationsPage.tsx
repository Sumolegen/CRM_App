import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmDesignation, HrmDepartment } from '../../../types/hrm.types';
import { PlusIcon, SearchIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const DesignationsPage: React.FC = () => {
  const [designations, setDesignations] = useState<HrmDesignation[]>([]);
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HrmDesignation | null>(null);
  const [form, setForm] = useState({ title: '', code: '', departmentId: '', jobGrade: '', rank: '1', description: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [desRes, deptRes] = await Promise.all([
        hrmService.getDesignations(),
        hrmService.getDepartments().catch(() => ({ data: [] })),
      ]);
      setDesignations(desRes?.data || []);
      setDepartments((deptRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load designations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', code: '', departmentId: '', jobGrade: '', rank: '1', description: '' });
    setShowModal(true);
  };

  const openEdit = (d: HrmDesignation) => {
    setEditing(d);
    setForm({
      title: d.title || '',
      code: d.code || '',
      departmentId: d.departmentId || '',
      jobGrade: d.jobGrade || '',
      rank: String(d.rank ?? 1),
      description: d.description || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload: any = {
        title: form.title.trim(),
        code: form.code.trim() || undefined,
        departmentId: form.departmentId || undefined,
        jobGrade: form.jobGrade.trim() || undefined,
        rank: Number(form.rank || 1),
        description: form.description.trim() || undefined,
      };
      if (editing) {
        await hrmService.updateDesignation(editing.id, payload);
        setSuccess('Designation updated');
      } else {
        await hrmService.createDesignation(payload);
        setSuccess('Designation created');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save designation');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Archive designation "${title}"?`)) return;
    try {
      await hrmService.deleteDesignation(id);
      setSuccess('Designation archived');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete designation');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return designations.filter(
      (d) => !q || d.title.toLowerCase().includes(q) || (d.code || '').toLowerCase().includes(q) || (d.department || '').toLowerCase().includes(q),
    );
  }, [designations, search]);

  return (
    <HrmLayout
      title="Designations & Career Levels"
      subtitle="Define organizational titles, grades, and hierarchical ranks across departments"
      activeTab="designations"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={openCreate} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Designation</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input className="hrm-search-field-input" placeholder="Search designations by title, code, or department..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Designations</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Department</th>
                <th>Grade / Level</th>
                <th>Rank</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="hrm-table-empty">Loading designations...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="hrm-table-empty">No designations found.</td></tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td><span className="hrm-id-badge">{d.code || 'DES'}</span></td>
                    <td className="hrm-emp-name">{d.title}</td>
                    <td>{d.department || 'General'}</td>
                    <td>{d.jobGrade || '—'}</td>
                    <td>Level {d.rank ?? 1}</td>
                    <td><span className={`hrm-status-pill ${d.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{d.status}</span></td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button type="button" className="erp-btn-icon erp-btn-icon-edit" onClick={() => openEdit(d)}><EditIcon size={14} /></button>
                        <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={() => handleDelete(d.id, d.title)}><TrashIcon size={14} /></button>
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
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Designation' : 'Add Designation'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Title *</label>
                  <input className="erp-form-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Senior Software Engineer" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Code</label>
                  <input className="erp-form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SSE" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Department</label>
                  <select className="erp-form-select" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                    <option value="">General</option>
                    {departments.map((dept) => <option key={dept.id} value={dept.id}>{dept.name}</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Grade Tag</label>
                  <input className="erp-form-input" value={form.jobGrade} onChange={(e) => setForm({ ...form, jobGrade: e.target.value })} placeholder="L4" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Hierarchy Rank</label>
                  <input type="number" min={1} className="erp-form-input" value={form.rank} onChange={(e) => setForm({ ...form, rank: e.target.value })} />
                </div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Description</label>
                <textarea className="erp-form-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Designation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
