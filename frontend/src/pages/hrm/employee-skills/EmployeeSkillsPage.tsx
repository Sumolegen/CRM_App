import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeSkill } from '../../../types/hrm.types';
import { PlusIcon, SearchIcon, RefreshCwIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const EmployeeSkillsPage: React.FC = () => {
  const [skills, setSkills] = useState<HrmEmployeeSkill[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', skillName: '', proficiencyLevel: 'INTERMEDIATE', yearsOfExperience: '2' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [sRes, eRes] = await Promise.all([
        hrmService.getSkills(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setSkills(sRes?.data || []);
      setEmployees((eRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employee skills');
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
      await hrmService.createSkill({
        employeeId: form.employeeId,
        skillName: form.skillName.trim(),
        proficiencyLevel: form.proficiencyLevel as any,
        yearsOfExperience: Number(form.yearsOfExperience || 0),
      });
      setSuccess('Skill added');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to add skill');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skills.filter(
      (s) => !q || s.skillName.toLowerCase().includes(q) || (s.employeeName || '').toLowerCase().includes(q),
    );
  }, [skills, search]);

  return (
    <HrmLayout
      title="Workforce Skills Matrix"
      subtitle="Track technical & functional competencies across your employees"
      activeTab="employee-skills"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Skill</span>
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
          <input className="hrm-search-field-input" placeholder="Search skills or employee names..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Skill Records</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Employee</th><th>Skill / Competency</th><th>Proficiency</th><th>Experience</th><th className="is-right">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="hrm-table-empty">Loading skills...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="hrm-table-empty">No skills recorded yet.</td></tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id}>
                    <td className="hrm-emp-name">{s.employeeName || s.employeeId}</td>
                    <td>{s.skillName}</td>
                    <td><span className="hrm-status-pill is-active">{s.proficiencyLevel || s.proficiency}</span></td>
                    <td>{s.yearsOfExperience ?? 0} yrs</td>
                    <td className="is-right">
                      <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                        await hrmService.deleteSkill(s.id);
                        setSuccess('Skill deleted');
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
              <h2 className="erp-modal-title">Add Employee Skill</h2>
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
                <label className="erp-form-label">Skill Name *</label>
                <input className="erp-form-input" required value={form.skillName} onChange={(e) => setForm({ ...form, skillName: e.target.value })} placeholder="SAP HR Payroll / TypeScript" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Proficiency</label>
                  <select className="erp-form-select" value={form.proficiencyLevel} onChange={(e) => setForm({ ...form, proficiencyLevel: e.target.value })}>
                    <option value="BEGINNER">Beginner</option>
                    <option value="INTERMEDIATE">Intermediate</option>
                    <option value="ADVANCED">Advanced</option>
                    <option value="EXPERT">Expert</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Years Experience</label>
                  <input type="number" step="0.5" className="erp-form-input" value={form.yearsOfExperience} onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save Skill</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
