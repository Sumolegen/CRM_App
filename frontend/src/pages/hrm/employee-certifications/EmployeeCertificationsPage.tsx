import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeCertification } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import { PlusIcon, SearchIcon, RefreshCwIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const EmployeeCertificationsPage: React.FC = () => {
  const [certs, setCerts] = useState<HrmEmployeeCertification[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', certificationName: '', issuingOrganization: '', credentialId: '', issueDate: '', expiryDate: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [cRes, eRes] = await Promise.all([
        hrmService.getCertifications(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setCerts(cRes?.data || []);
      setEmployees((eRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load certifications');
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
      await hrmService.createCertification(form);
      setSuccess('Certification saved');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save certification');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certs.filter(
      (c) => !q || c.certificationName.toLowerCase().includes(q) || c.issuingOrganization.toLowerCase().includes(q) || (c.employeeName || '').toLowerCase().includes(q),
    );
  }, [certs, search]);

  return (
    <HrmLayout
      title="Professional Certifications"
      subtitle="Track industry licenses, technical credentials, and renewal deadlines"
      activeTab="employee-certifications"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Certification</span>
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
          <input className="hrm-search-field-input" placeholder="Search credential name, issuer, or employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Certifications</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Employee</th><th>Certification</th><th>Issuing Body</th><th>Credential ID</th><th>Validity</th><th className="is-right">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="hrm-table-empty">Loading certifications...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="hrm-table-empty">No certifications recorded.</td></tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id}>
                    <td className="hrm-emp-name">{c.employeeName || c.employeeId}</td>
                    <td>{c.certificationName}</td>
                    <td>{c.issuingOrganization}</td>
                    <td><span className="hrm-id-badge">{c.credentialId || 'CERT'}</span></td>
                    <td>{formatIndianDate(c.issueDate)} → {formatIndianDate(c.expiryDate)}</td>
                    <td className="is-right">
                      <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                        await hrmService.deleteCertification(c.id);
                        setSuccess('Certification removed');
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
              <h2 className="erp-modal-title">Add Certification</h2>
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
                <label className="erp-form-label">Certification Title *</label>
                <input className="erp-form-input" required value={form.certificationName} onChange={(e) => setForm({ ...form, certificationName: e.target.value })} placeholder="AWS Solutions Architect / POSH Certified" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Issuing Organization *</label>
                  <input className="erp-form-input" required value={form.issuingOrganization} onChange={(e) => setForm({ ...form, issuingOrganization: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Credential ID</label>
                  <input className="erp-form-input" value={form.credentialId} onChange={(e) => setForm({ ...form, credentialId: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Issue Date</label>
                  <input type="date" className="erp-form-input" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Expiry Date</label>
                  <input type="date" className="erp-form-input" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save Certification</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
