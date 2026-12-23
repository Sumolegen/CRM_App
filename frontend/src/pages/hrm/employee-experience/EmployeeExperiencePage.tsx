import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeExperience } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import { PlusIcon, SearchIcon, RefreshCwIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const EmployeeExperiencePage: React.FC = () => {
  const [records, setRecords] = useState<HrmEmployeeExperience[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', companyName: '', jobTitle: '', startDate: '', endDate: '', description: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [expRes, empRes] = await Promise.all([
        hrmService.getExperience(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setRecords(expRes?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employment experience');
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
      await hrmService.createExperience(form);
      setSuccess('Prior work experience added');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to add experience');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(
      (r) => !q || r.companyName.toLowerCase().includes(q) || r.jobTitle.toLowerCase().includes(q) || (r.employeeName || '').toLowerCase().includes(q),
    );
  }, [records, search]);

  return (
    <HrmLayout
      title="Prior Work Experience"
      subtitle="Verify past employers, designations, and service tenures for background checks & gratuity continuity"
      activeTab="employee-experience"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Experience</span>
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
          <input className="hrm-search-field-input" placeholder="Search company, role, or employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Records</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Employee</th><th>Previous Organization</th><th>Role / Designation</th><th>Tenure</th><th className="is-right">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="hrm-table-empty">Loading work history...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="hrm-table-empty">No prior experience records added.</td></tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="hrm-emp-name">{r.employeeName || r.employeeId}</td>
                    <td>{r.companyName}</td>
                    <td><span className="hrm-id-badge">{r.jobTitle || r.designation}</span></td>
                    <td>{formatIndianDate(r.startDate)} → {r.endDate ? formatIndianDate(r.endDate) : 'Present'}</td>
                    <td className="is-right">
                      <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                        await hrmService.deleteExperience(r.id);
                        setSuccess('Experience record removed');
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
              <h2 className="erp-modal-title">Add Prior Work Experience</h2>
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
                <label className="erp-form-label">Company Name *</label>
                <input className="erp-form-input" required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="TCS / Zoho / Infosys" />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Role / Designation *</label>
                <input className="erp-form-input" required value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} placeholder="Systems Engineer" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Start Date</label>
                  <input type="date" className="erp-form-input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">End Date</label>
                  <input type="date" className="erp-form-input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save Experience</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
