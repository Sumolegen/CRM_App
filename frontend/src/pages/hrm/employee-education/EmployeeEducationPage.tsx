import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeEducation } from '../../../types/hrm.types';
import { PlusIcon, SearchIcon, RefreshCwIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const EmployeeEducationPage: React.FC = () => {
  const [records, setRecords] = useState<HrmEmployeeEducation[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', institutionName: '', degree: '', fieldOfStudy: '', graduationYear: '2022', grade: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [edRes, empRes] = await Promise.all([
        hrmService.getEducation(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setRecords(edRes?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load education records');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createEducation({
        employeeId: form.employeeId,
        institutionName: form.institutionName.trim(),
        degree: form.degree.trim(),
        fieldOfStudy: form.fieldOfStudy.trim() || undefined,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : undefined,
        grade: form.grade.trim() || undefined,
      });
      setSuccess('Education record added');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to add education');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(
      (r) => !q || r.institutionName.toLowerCase().includes(q) || r.degree.toLowerCase().includes(q) || (r.employeeName || '').toLowerCase().includes(q),
    );
  }, [records, search]);

  return (
    <HrmLayout
      title="Employee Education & Qualifications"
      subtitle="Verify university degrees, academic specializations, and passing years"
      activeTab="employee-education"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Qualification</span>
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
          <input className="hrm-search-field-input" placeholder="Search degree, college/university, or employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Qualifications</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Employee</th><th>Institution / University</th><th>Degree</th><th>Specialization</th><th>Year / Grade</th><th className="is-right">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="hrm-table-empty">Loading education records...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="hrm-table-empty">No academic records found.</td></tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="hrm-emp-name">{r.employeeName || r.employeeId}</td>
                    <td>{r.institutionName}</td>
                    <td><span className="hrm-id-badge">{r.degree}</span></td>
                    <td>{r.fieldOfStudy || '—'}</td>
                    <td>{[r.graduationYear, r.grade].filter(Boolean).join(' • ') || '—'}</td>
                    <td className="is-right">
                      <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                        await hrmService.deleteEducation(r.id);
                        setSuccess('Education deleted');
                        loadData();
                      }}><TrashIcon size={14} /></button>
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
              <h2 className="erp-modal-title">Add Academic Qualification</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Institution / University *</label>
                <input className="erp-form-input" required value={form.institutionName} onChange={(e) => setForm({ ...form, institutionName: e.target.value })} placeholder="Anna University / IIT Madras" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Degree *</label>
                  <input className="erp-form-input" required value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} placeholder="B.E. / MBA / M.Tech" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Field of Study</label>
                  <input className="erp-form-input" value={form.fieldOfStudy} onChange={(e) => setForm({ ...form, fieldOfStudy: e.target.value })} placeholder="Computer Science" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Passing Year</label>
                  <input type="number" className="erp-form-input" value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Grade / CGPA</label>
                  <input className="erp-form-input" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="8.6 CGPA" />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save Education</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
