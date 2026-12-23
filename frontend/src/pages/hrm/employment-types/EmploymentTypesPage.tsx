import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmploymentType } from '../../../types/hrm.types';
import { PlusIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const EmploymentTypesPage: React.FC = () => {
  const [types, setTypes] = useState<HrmEmploymentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HrmEmploymentType | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    category: 'PERMANENT',
    isPermanent: true,
    defaultNoticePeriodDays: '60',
    defaultProbationMonths: '6',
    gratuityEligibleRule: '5_YEARS',
    description: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmService.getEmploymentTypes();
      setTypes(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employment types');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      category: 'PERMANENT',
      isPermanent: true,
      defaultNoticePeriodDays: '60',
      defaultProbationMonths: '6',
      gratuityEligibleRule: '5_YEARS',
      description: '',
    });
    setShowModal(true);
  };

  const openEdit = (t: HrmEmploymentType) => {
    setEditing(t);
    setForm({
      name: t.name || '',
      code: t.code || '',
      category: t.category || 'PERMANENT',
      isPermanent: t.isPermanent !== false,
      defaultNoticePeriodDays: String(t.defaultNoticePeriodDays ?? 30),
      defaultProbationMonths: String(t.defaultProbationMonths ?? 6),
      gratuityEligibleRule: t.gratuityEligibleRule || '5_YEARS',
      description: t.description || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        category: form.category,
        isPermanent: form.isPermanent,
        defaultNoticePeriodDays: Number(form.defaultNoticePeriodDays || 30),
        defaultProbationMonths: Number(form.defaultProbationMonths || 0),
        gratuityEligibleRule: form.gratuityEligibleRule,
        description: form.description.trim() || undefined,
      };
      if (editing) {
        await hrmService.updateEmploymentType(editing.id, payload);
        setSuccess('Employment category updated');
      } else {
        await hrmService.createEmploymentType(payload);
        setSuccess('Employment category created');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save employment type');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrmLayout
      title="Employment Categories & Gratuity Rules"
      subtitle="Configure Indian engagement types (Permanent, Fixed-Term 1-Year Gratuity per Code on Social Security 2020, Contract, Intern)"
      activeTab="employment-types"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={openCreate} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Category</span>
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
                <th>Code</th>
                <th>Category Name</th>
                <th>Classification</th>
                <th>Notice Period</th>
                <th>Probation</th>
                <th>Gratuity Rule (CSS 2020)</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="hrm-table-empty">Loading employment categories...</td></tr>
              ) : types.length === 0 ? (
                <tr><td colSpan={7} className="hrm-table-empty">No employment categories found.</td></tr>
              ) : (
                types.map((t) => (
                  <tr key={t.id}>
                    <td><span className="hrm-id-badge">{t.code || 'CAT'}</span></td>
                    <td className="hrm-emp-name">{t.name}</td>
                    <td>{t.category || (t.isPermanent ? 'PERMANENT' : 'CONTRACT')}</td>
                    <td>{t.defaultNoticePeriodDays ?? 30} days</td>
                    <td>{t.defaultProbationMonths ?? 6} months</td>
                    <td><span className="hrm-status-pill is-active">{(t.gratuityEligibleRule || '5_YEARS').replace(/_/g, ' ')}</span></td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button type="button" className="erp-btn-icon erp-btn-icon-edit" onClick={() => openEdit(t)}><EditIcon size={14} /></button>
                        <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                          if (!window.confirm(`Archive category "${t.name}"?`)) return;
                          await hrmService.deleteEmploymentType(t.id);
                          setSuccess('Employment category archived');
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
              <h2 className="erp-modal-title">{editing ? 'Edit Employment Category' : 'Add Employment Category'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Name *</label>
                  <input className="erp-form-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Fixed-Term Employee (FTE)" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Code</label>
                  <input className="erp-form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="FIXED_TERM" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Statutory Category</label>
                  <select className="erp-form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="PERMANENT">Permanent Payroll</option>
                    <option value="FIXED_TERM">Fixed-Term Employee</option>
                    <option value="CONTRACT">Contract / Agency</option>
                    <option value="PROBATIONER">Probationer</option>
                    <option value="CONSULTANT">Retainer Consultant</option>
                    <option value="INTERN">Intern / Apprentice</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Gratuity Eligibility Rule</label>
                  <select className="erp-form-select" value={form.gratuityEligibleRule} onChange={(e) => setForm({ ...form, gratuityEligibleRule: e.target.value })}>
                    <option value="5_YEARS">5 Years Continuous Service</option>
                    <option value="1_YEAR_FTE">1 Year Fixed-Term Pro-Rata (CSS 2020)</option>
                    <option value="NOT_APPLICABLE">Not Applicable</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Default Notice Period (Days)</label>
                  <input type="number" className="erp-form-input" value={form.defaultNoticePeriodDays} onChange={(e) => setForm({ ...form, defaultNoticePeriodDays: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Default Probation (Months)</label>
                  <input type="number" className="erp-form-input" value={form.defaultProbationMonths} onChange={(e) => setForm({ ...form, defaultProbationMonths: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Category</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
