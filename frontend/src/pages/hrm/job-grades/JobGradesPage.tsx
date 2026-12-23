import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmJobGrade } from '../../../types/hrm.types';
import { formatInr } from '../../../types/indian-hrms.constants';
import { PlusIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const JobGradesPage: React.FC = () => {
  const [grades, setGrades] = useState<HrmJobGrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HrmJobGrade | null>(null);
  const [form, setForm] = useState({ gradeName: '', gradeLevel: '', minSalary: '', maxSalary: '', description: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmService.getJobGrades();
      setGrades(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load job grades');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ gradeName: '', gradeLevel: '', minSalary: '', maxSalary: '', description: '' });
    setShowModal(true);
  };

  const openEdit = (g: HrmJobGrade) => {
    setEditing(g);
    setForm({
      gradeName: g.gradeName || '',
      gradeLevel: g.gradeLevel || '',
      minSalary: g.minSalary ? String(g.minSalary) : '',
      maxSalary: g.maxSalary ? String(g.maxSalary) : '',
      description: g.description || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        gradeName: form.gradeName.trim(),
        gradeLevel: form.gradeLevel.trim() || undefined,
        minSalary: form.minSalary ? Number(form.minSalary) : undefined,
        maxSalary: form.maxSalary ? Number(form.maxSalary) : undefined,
        currency: 'INR',
        description: form.description.trim() || undefined,
      };
      if (editing) {
        await hrmService.updateJobGrade(editing.id, payload);
        setSuccess('Job grade updated');
      } else {
        await hrmService.createJobGrade(payload);
        setSuccess('Job grade created');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save job grade');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrmLayout
      title="Job Grades & INR CTC Bands"
      subtitle="Configure corporate compensation pay bands in INR (₹) for equitable salary benchmarking"
      activeTab="job-grades"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={openCreate} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Grade Band</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Level Code</th>
                <th>Grade Name</th>
                <th className="is-right">Min Annual CTC (₹)</th>
                <th className="is-right">Max Annual CTC (₹)</th>
                <th>Description</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="hrm-table-empty">Loading job grades...</td></tr>
              ) : grades.length === 0 ? (
                <tr><td colSpan={6} className="hrm-table-empty">No job grades configured yet.</td></tr>
              ) : (
                grades.map((g) => (
                  <tr key={g.id}>
                    <td><span className="hrm-id-badge">{g.gradeLevel || 'G1'}</span></td>
                    <td className="hrm-emp-name">{g.gradeName}</td>
                    <td className="is-right hrm-salary-val">{formatInr(g.minSalary)}</td>
                    <td className="is-right hrm-salary-val">{formatInr(g.maxSalary)}</td>
                    <td className="hrm-cell-muted">{g.description || '—'}</td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button type="button" className="erp-btn-icon erp-btn-icon-edit" onClick={() => openEdit(g)}><EditIcon size={14} /></button>
                        <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                          if (!window.confirm(`Archive grade "${g.gradeName}"?`)) return;
                          await hrmService.deleteJobGrade(g.id);
                          setSuccess('Job grade archived');
                          loadData();
                        }}><TrashIcon size={14} /></button>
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
              <h2 className="erp-modal-title">{editing ? 'Edit Job Grade' : 'Add Job Grade'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Grade Name *</label>
                  <input className="erp-form-input" required value={form.gradeName} onChange={(e) => setForm({ ...form, gradeName: e.target.value })} placeholder="Principal / Senior Band" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Level Code</label>
                  <input className="erp-form-input" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value.toUpperCase() })} placeholder="L5" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Min Annual CTC (₹)</label>
                  <input type="number" className="erp-form-input" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })} placeholder="1200000" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Max Annual CTC (₹)</label>
                  <input type="number" className="erp-form-input" value={form.maxSalary} onChange={(e) => setForm({ ...form, maxSalary: e.target.value })} placeholder="2400000" />
                </div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Description</label>
                <textarea className="erp-form-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Grade</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
