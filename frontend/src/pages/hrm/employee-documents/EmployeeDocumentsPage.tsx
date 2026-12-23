import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeDocument } from '../../../types/hrm.types';
import { INDIAN_DOC_TYPES, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  UploadIcon,
  DownloadIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckIcon,
  XIcon,
  TrashIcon,
} from '../../../components/common/Icons';

export const EmployeeDocumentsPage: React.FC = () => {
  const [docs, setDocs] = useState<HrmEmployeeDocument[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    employeeId: '',
    documentType: 'PAN_CARD',
    title: '',
    documentNumber: '',
    issueDate: '',
    expiryDate: '',
    isConfidential: false,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [docRes, empRes] = await Promise.all([
        hrmService.getDocuments(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setDocs(docRes?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !selectedFile) {
      setError('Select an employee and choose a PDF/JPG/PNG/DOCX file (max 5 MB)');
      return;
    }
    try {
      setUploading(true);
      setError(null);
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('employeeId', form.employeeId);
      fd.append('documentType', form.documentType);
      if (form.title) fd.append('title', form.title);
      if (form.documentNumber) fd.append('documentNumber', form.documentNumber);
      if (form.issueDate) fd.append('issueDate', form.issueDate);
      if (form.expiryDate) fd.append('expiryDate', form.expiryDate);
      if (form.isConfidential) fd.append('isConfidential', 'true');

      await hrmService.uploadDocument(fd);
      setSuccess('Document uploaded securely to storage');
      setShowModal(false);
      setSelectedFile(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Document upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (doc: HrmEmployeeDocument, status: 'VERIFIED' | 'REJECTED') => {
    const reason =
      status === 'REJECTED'
        ? window.prompt('Reason for rejecting document:', 'Unclear scan / mismatch') || 'Mismatch'
        : undefined;
    try {
      await hrmService.verifyDocument(doc.id, status, reason);
      setSuccess(`Document marked as ${status}`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Verification action failed');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      const mQ =
        !q ||
        (d.employeeName || '').toLowerCase().includes(q) ||
        (d.title || '').toLowerCase().includes(q) ||
        d.documentType.toLowerCase().includes(q);
      const mS = statusFilter === 'ALL' || (d.verificationStatus || 'PENDING') === statusFilter;
      return mQ && mS;
    });
  }, [docs, search, statusFilter]);

  return (
    <HrmLayout
      title="Indian KYC & Employee Document Vault"
      subtitle="Upload, verify, and download Aadhaar, PAN, Offer/Appointment letters, Bank proofs & Academic records"
      activeTab="employee-documents"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setForm({ ...form, employeeId: employees[0]?.id || '' });
              setShowModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <UploadIcon size={15} /><span>Upload KYC Document</span>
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
          <input className="hrm-search-field-input" placeholder="Search by employee, document title, or KYC type..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Verification States</option>
            <option value="PENDING">Pending HR Review</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <span className="hrm-count-pill">{filtered.length} Documents</span>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Document Type</th>
                <th>Title &amp; Reference</th>
                <th>Issue / Expiry</th>
                <th>Verification</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="hrm-table-empty">Loading document vault...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="hrm-table-empty">No documents uploaded yet.</td></tr>
              ) : (
                filtered.map((d) => {
                  const vStatus = d.verificationStatus || 'PENDING';
                  return (
                    <tr key={d.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{d.employeeName || d.employeeId}</span>
                          <span className="hrm-contact-phone">{d.employeeNumber || ''}</span>
                        </div>
                      </td>
                      <td><span className="hrm-id-badge">{d.documentType}</span></td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-cell-text">{d.title || d.documentType}</span>
                          {d.documentNumber && <span className="hrm-contact-phone">Ref: {d.documentNumber}</span>}
                        </div>
                      </td>
                      <td>
                        <span className="hrm-cell-muted">
                          {formatIndianDate(d.issueDate)} → {formatIndianDate(d.expiryDate)}
                        </span>
                      </td>
                      <td>
                        <span className={`hrm-status-pill ${vStatus === 'VERIFIED' ? 'is-active' : vStatus === 'REJECTED' ? 'is-terminated' : 'is-leave'}`}>
                          {vStatus}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          <button type="button" className="erp-btn-icon" title="Download" onClick={() => hrmService.downloadDocument(d.id, d.title || `${d.documentType}.pdf`).catch((e) => setError(e.message))}>
                            <DownloadIcon size={14} />
                          </button>
                          {vStatus !== 'VERIFIED' && (
                            <button type="button" className="erp-btn-icon erp-btn-icon-edit" title="Verify KYC" onClick={() => handleVerify(d, 'VERIFIED')}>
                              <CheckIcon size={14} />
                            </button>
                          )}
                          {vStatus !== 'REJECTED' && (
                            <button type="button" className="erp-btn-icon erp-btn-icon-danger" title="Reject" onClick={() => handleVerify(d, 'REJECTED')}>
                              <XIcon size={14} />
                            </button>
                          )}
                          <button type="button" className="erp-btn-icon erp-btn-icon-danger" title="Archive" onClick={async () => {
                            if (!window.confirm('Archive this document?')) return;
                            await hrmService.deleteDocument(d.id);
                            setSuccess('Document archived');
                            loadData();
                          }}><TrashIcon size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="erp-modal" style={{ maxWidth: 600 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Upload Employee KYC / HR Document</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleUpload} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Employee *</label>
                  <select className="erp-form-select" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
                    <option value="">Select Employee</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Document Category *</label>
                  <select className="erp-form-select" value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
                    {INDIAN_DOC_TYPES.map((dt) => <option key={dt.value} value={dt.value}>{dt.label}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Document Title</label>
                  <input className="erp-form-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Signed Appointment Letter" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Reference / ID Number</label>
                  <input className="erp-form-input" value={form.documentNumber} onChange={(e) => setForm({ ...form, documentNumber: e.target.value })} />
                </div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Choose File (PDF, JPG, PNG, DOC/DOCX — Max 5 MB) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="erp-form-input"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Issue Date</label>
                  <input type="date" className="erp-form-input" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Expiry Date (optional)</label>
                  <input type="date" className="erp-form-input" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
                </div>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, fontSize: 13 }}>
                <input type="checkbox" checked={form.isConfidential} onChange={(e) => setForm({ ...form, isConfidential: e.target.checked })} />
                <span>Restricted Confidential Document (DPDP Sensitive)</span>
              </label>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload Document'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
