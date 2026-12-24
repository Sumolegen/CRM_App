import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmPoshCommitteeMember,
  HrmPoshComplaint,
  HrmBranch,
  HrmEmployee,
} from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  ShieldIcon,
  LockIcon,
  FileTextIcon,
  XIcon,
  TrashIcon,
  CheckCircleIcon,
  UsersIcon,
} from '../../../components/common/Icons';

type PoshTab = 'committee' | 'complaints' | 'annual_report';

const getInitials = (name?: string | null) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const PoshCompliancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PoshTab>('committee');
  const [members, setMembers] = useState<HrmPoshCommitteeMember[]>([]);
  const [icCompliance, setIcCompliance] = useState<any>({});
  const [complaints, setComplaints] = useState<HrmPoshComplaint[]>([]);
  const [accessLevel, setAccessLevel] = useState('');
  const [report, setReport] = useState<any>(null);
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportYearInput, setReportYearInput] = useState(String(new Date().getFullYear()));
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    role: 'PRESIDING_OFFICER',
    designation: '',
    branchId: '',
    employeeId: '',
    termEndDate: '',
  });

  const [showFileModal, setShowFileModal] = useState(false);
  const [fileForm, setFileForm] = useState({
    branchId: '',
    complainantAlias: '',
    respondentDetails: '',
    incidentDate: new Date().toISOString().split('T')[0],
    description: '',
    conciliationRequested: false,
  });

  const [inquiryModal, setInquiryModal] = useState<HrmPoshComplaint | null>(null);
  const [inqForm, setInqForm] = useState({
    status: 'INQUIRY_IN_PROGRESS',
    interimReliefGranted: '',
    findingSummary: '',
    actionRecommended: '',
    actionTaken: '',
  });
  const [logForm, setLogForm] = useState({ eventType: 'HEARING', notes: '' });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const [icRes, compRes, brRes, empRes] = await Promise.all([
          hrmService.getPoshCommittee().catch(() => ({ data: [], icStatutoryCompliance: {} })),
          hrmService
            .getPoshComplaints()
            .catch((err) => ({ accessLevel: 'RESTRICTED', data: [], errorMsg: err?.message })),
          hrmService.getBranches().catch(() => ({ data: [] })),
          hrmService.getEmployees().catch(() => ({ data: [] })),
        ]);
        setMembers((icRes as any).data || []);
        setIcCompliance((icRes as any).icStatutoryCompliance || {});
        setComplaints((compRes as any).data || []);
        setAccessLevel((compRes as any).accessLevel || 'RESTRICTED');
        setBranches((brRes as any).data || []);
        setEmployees((empRes as any).data || []);

        const rep = await hrmService.getPoshAnnualReport(reportYear).catch(() => null);
        setReport(rep);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load POSH compliance data'));
      } finally {
        setLoading(false);
      }
    },
    [reportYear],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleYearChange = (raw: string) => {
    setReportYearInput(raw);
    if (/^\d{4}$/.test(raw)) {
      const parsed = Number(raw);
      if (parsed >= 2000 && parsed <= 2100) setReportYear(parsed);
    }
  };

  const handleYearBlur = () => {
    const parsed = Number(reportYearInput);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
      setReportYear(parsed);
      setReportYearInput(String(parsed));
    } else {
      setReportYearInput(String(reportYear));
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.addPoshCommitteeMember({
        name: memberForm.name.trim(),
        email: memberForm.email.trim() || undefined,
        role: memberForm.role,
        designation: memberForm.designation.trim() || undefined,
        branchId: memberForm.branchId || undefined,
        employeeId: memberForm.employeeId || undefined,
        termEndDate: memberForm.termEndDate || undefined,
      });
      setSuccess('Internal Committee (IC) member appointed');
      setShowMemberModal(false);
      setMemberForm({
        name: '',
        email: '',
        role: 'PRESIDING_OFFICER',
        designation: '',
        branchId: '',
        employeeId: '',
        termEndDate: '',
      });
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(
        getErrorMessage(err, 'Only Compliance Officer or Super Admin can appoint IC members'),
      );
    } finally {
      setModalLoading(false);
    }
  };

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      const created = await hrmService.registerPoshComplaint({
        branchId: fileForm.branchId || undefined,
        complainantAlias: fileForm.complainantAlias.trim() || undefined,
        respondentDetails: fileForm.respondentDetails.trim(),
        incidentDate: fileForm.incidentDate,
        description: fileForm.description.trim(),
        conciliationRequested: fileForm.conciliationRequested,
      });
      setSuccess(
        `Confidential POSH Complaint ${created.caseNumber} registered with AES-256-GCM encryption. Statutory 90-day inquiry due ${created.inquiryDeadline ? formatIndianDate(created.inquiryDeadline) : 'in 90 days'}.`,
      );
      setShowFileModal(false);
      setFileForm({
        branchId: '',
        complainantAlias: '',
        respondentDetails: '',
        incidentDate: new Date().toISOString().split('T')[0],
        description: '',
        conciliationRequested: false,
      });
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to register complaint'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleUpdateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryModal) return;
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.updatePoshComplaint(inquiryModal.id, {
        status: inqForm.status,
        interimReliefGranted: inqForm.interimReliefGranted.trim() || undefined,
        findingSummary: inqForm.findingSummary.trim() || undefined,
        actionRecommended: inqForm.actionRecommended.trim() || undefined,
        actionTaken: inqForm.actionTaken.trim() || undefined,
      });
      setSuccess(`Updated POSH case ${inquiryModal.caseNumber}`);
      setInquiryModal(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(
        getErrorMessage(err, 'Confidentiality Barrier: Only IC members can update inquiries'),
      );
    } finally {
      setModalLoading(false);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryModal || !logForm.notes.trim()) return;
    try {
      setActionLoading('add-log');
      setModalError(null);
      await hrmService.addPoshInvestigationLog(inquiryModal.id, {
        eventType: logForm.eventType,
        notes: logForm.notes.trim(),
      });
      setSuccess('Encrypted hearing / inquiry minute appended');
      setLogForm({ eventType: 'HEARING', notes: '' });
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to record inquiry minute'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveMember = async (id: string) => {
    if (actionLoading) return;
    try {
      setActionLoading(`del-${id}`);
      setError(null);
      await hrmService.removePoshCommitteeMember(id);
      setSuccess('Internal Committee member removed');
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Restricted to Compliance Officer'));
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <HrmLayout
      title="POSH Act 2013 Compliance & Internal Committee"
      activeTab="posh"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowFileModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <LockIcon size={15} />
            <span>File Confidential Complaint</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading || actionLoading !== null}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Section 16 Encryption Notice (CRM Emerald Theme) */}
      <div
        className="hrm-lifecycle-note"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: 13,
          padding: '12px 16px',
        }}
      >
        <ShieldIcon size={16} style={{ color: '#059669', flexShrink: 0 }} />
        <span>
          <strong>Section 16 Non-Disclosure Barrier ({accessLevel || 'RESTRICTED'}):</strong> Incident narratives, findings, and hearing logs are AES-256-GCM encrypted at rest and decrypted only for active Internal Committee (IC) members or Compliance Officers.
        </span>
      </div>

      {/* Green KPI Summary Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Active IC Members</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{members.length}</div>
          <div className="hrm-kpi-sub">Appointed committee members</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">IC Quorum Compliant</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value" style={{ fontSize: 22, color: '#059669' }}>
            {icCompliance.isQuorumCompliant ? 'Compliant' : 'Check Quorum'}
          </div>
          <div className="hrm-kpi-sub">Sec 4 statutory quorum status</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Visible Complaints</span>
            <span className="hrm-kpi-icon-box">
              <LockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{complaints.length}</div>
          <div className="hrm-kpi-sub">Within your access scope</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">POSH Workshops ({reportYear})</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value" style={{ fontSize: 22 }}>
            {report?.workshopsConducted ?? 'Restricted'}
          </div>
          <div className="hrm-kpi-sub">Annual awareness sessions</div>
        </div>
      </div>

      {/* Unified Segmented Tabs Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="POSH compliance views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'committee'}
            className={`hrm-segmented-tab ${activeTab === 'committee' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('committee')}
          >
            <ShieldIcon size={14} />
            <span>Internal Committee</span>
            <span className="hrm-segmented-count">{members.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'complaints'}
            className={`hrm-segmented-tab ${activeTab === 'complaints' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('complaints')}
          >
            <LockIcon size={14} />
            <span>Confidential Complaints</span>
            <span className="hrm-segmented-count">{complaints.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'annual_report'}
            className={`hrm-segmented-tab ${activeTab === 'annual_report' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('annual_report')}
          >
            <FileTextIcon size={14} />
            <span>Sec 21 Annual Report</span>
          </button>
        </div>

        <div className="hrm-toolbar-controls">
          {activeTab === 'committee' && (
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowMemberModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Appoint IC Member</span>
            </button>
          )}
          {activeTab === 'annual_report' && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <input
                type="number"
                min={2000}
                max={2100}
                className="hrm-year-input"
                value={reportYearInput}
                onChange={(e) => handleYearChange(e.target.value)}
                onBlur={handleYearBlur}
                aria-label="Annual report year"
              />
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                style={{ height: 40 }}
                onClick={() => window.print()}
              >
                <FileTextIcon size={14} />
                <span>Print Report</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 1. INTERNAL COMMITTEE */}
      {activeTab === 'committee' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Committee Member</th>
                  <th>Statutory Role (Sec 4)</th>
                  <th>Designation / Organisation</th>
                  <th>Branch Jurisdiction</th>
                  <th>Term End (Max 3 Yrs)</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      Loading Internal Committee directory...
                    </td>
                  </tr>
                ) : members.length === 0 ? null : (
                  members.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(m.name)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{m.name}</span>
                            <span className="hrm-contact-phone">{m.email || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="hrm-type-badge">{m.role.replace(/_/g, ' ')}</span>
                      </td>
                      <td>{m.designation || '—'}</td>
                      <td>
                        {m.branch?.name ? `${m.branch.name} (${m.branch.state})` : 'All Establishments'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {m.termEndDate ? formatIndianDate(m.termEndDate) : 'Standard 3-Year Term'}
                      </td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          title="Remove Committee Member"
                          disabled={actionLoading !== null}
                          onClick={() => handleRemoveMember(m.id)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. CONFIDENTIAL COMPLAINTS */}
      {activeTab === 'complaints' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Case # &amp; Alias</th>
                  <th>Branch &amp; Incident Date</th>
                  <th>90-Day Deadline</th>
                  <th>Respondent &amp; Summary</th>
                  <th>Status</th>
                  <th className="is-right">IC Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      Loading encrypted complaint docket...
                    </td>
                  </tr>
                ) : complaints.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      No complaints visible under your POSH access scope ({accessLevel}).
                    </td>
                  </tr>
                ) : (
                  complaints.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-id-badge" style={{ width: 'fit-content' }}>
                            {c.caseNumber}
                          </span>
                          <span className="hrm-contact-phone">{c.complainantAlias}</span>
                        </div>
                      </td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{c.branch?.name || 'Establishment'}</span>
                          <span className="hrm-contact-phone">
                            Incident: {formatIndianDate(c.incidentDate)}
                          </span>
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div>{c.inquiryDeadline ? formatIndianDate(c.inquiryDeadline) : '—'}</div>
                        {c.daysRemaining !== null && c.daysRemaining !== undefined && (
                          <div
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              color: c.daysRemaining < 15 ? '#dc2626' : '#059669',
                            }}
                          >
                            {c.daysRemaining >= 0
                              ? `${c.daysRemaining} days left`
                              : `${Math.abs(c.daysRemaining)}d overdue`}
                          </div>
                        )}
                      </td>
                      <td style={{ maxWidth: 320 }}>
                        <div style={{ fontSize: 12.5 }}>
                          <strong>Respondent:</strong> {c.respondentDetails || 'Encrypted'}
                        </div>
                        <div className="hrm-contact-phone">
                          {c.description?.slice(0, 120) || 'Encrypted'}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            c.status === 'CLOSED' || c.status === 'ACTION_TAKEN'
                              ? 'is-active'
                              : 'is-leave'
                          }`}
                        >
                          {c.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="is-right">
                        {accessLevel === 'IC_COMMITTEE' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-primary"
                            onClick={() => {
                              setModalError(null);
                              setInqForm({
                                status: c.status,
                                interimReliefGranted: c.interimReliefGranted || '',
                                findingSummary: c.findingSummary || '',
                                actionRecommended: c.actionRecommended || '',
                                actionTaken: c.actionTaken || '',
                              });
                              setInquiryModal(c);
                            }}
                          >
                            Inquiry Docket
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ANNUAL REPORT */}
      {activeTab === 'annual_report' && (
        <div className="hrm-table-card">
          <div className="hrm-panel-header">
            <span>POSH Act, 2013 — Section 21 Annual Return ({report?.year || reportYear})</span>
            <span className="hrm-count-pill">{report ? 'Authorized Access' : 'Restricted'}</span>
          </div>
          {!report ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: 10,
                padding: '44px 24px',
              }}
            >
              <span
                className="hrm-kpi-icon-box"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  ['--kpi-accent' as any]: '#059669',
                  ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
                }}
                aria-hidden="true"
              >
                <LockIcon size={20} />
              </span>
              <div className="hrm-emp-name" style={{ fontSize: 15 }}>
                Restricted Statutory Report
              </div>
              <div
                style={{
                  fontSize: 13.5,
                  color: '#64748b',
                  maxWidth: 520,
                  lineHeight: 1.5,
                }}
              >
                POSH Section 21 Annual Report metrics are strictly restricted to Internal Committee members and Compliance Officers.
              </div>
            </div>
          ) : (
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <tbody>
                  <tr>
                    <td>Number of complaints of sexual harassment received in the year</td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{report.complaintsReceived}</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Number of complaints disposed off during the year</td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{report.complaintsDisposed}</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Number of cases pending for more than ninety (90) days</td>
                    <td className="is-right">
                      <span
                        className="hrm-salary-val"
                        style={{ color: report.casesPendingOver90Days > 0 ? '#dc2626' : '#059669' }}
                      >
                        {report.casesPendingOver90Days}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td>Cases resolved via Conciliation (Section 10)</td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{report.conciliatedCases}</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Workshops or awareness programmes conducted</td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{report.workshopsConducted}</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Active Internal Committee Members configured</td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{report.activeCommitteeMembers}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Floating Feedback Toast */}
      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss notification"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}

      {/* ADD IC MEMBER MODAL */}
      {showMemberModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowMemberModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ShieldIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Appoint Internal Committee Member</h2>
                    <div className="hrm-profile-meta">
                      <span>Section 4 — POSH Act, 2013</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowMemberModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleAddMember} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Full Name *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={memberForm.name}
                        onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">IC Role *</label>
                      <select
                        className="hrm-form-control"
                        value={memberForm.role}
                        onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                      >
                        <option value="PRESIDING_OFFICER">Presiding Officer (Senior Woman)</option>
                        <option value="INTERNAL_MEMBER">Internal Member</option>
                        <option value="EXTERNAL_NGO_MEMBER">External NGO / Legal Member</option>
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Email</label>
                      <input
                        type="email"
                        className="hrm-form-control"
                        value={memberForm.email}
                        onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Linked Employee (grants IC access)</label>
                      <select
                        className="hrm-form-control"
                        value={memberForm.employeeId}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, employeeId: e.target.value })
                        }
                      >
                        <option value="">External / Unlinked</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.employeeNumber} — {emp.firstName} {emp.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Branch</label>
                      <select
                        className="hrm-form-control"
                        value={memberForm.branchId}
                        onChange={(e) => setMemberForm({ ...memberForm, branchId: e.target.value })}
                      >
                        <option value="">All Branches</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.state})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Designation / NGO Name</label>
                      <input
                        className="hrm-form-control"
                        value={memberForm.designation}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, designation: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setShowMemberModal(false)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Appointing...' : 'Appoint Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* FILE COMPLAINT MODAL */}
      {showFileModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowFileModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <LockIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">File Confidential POSH Complaint</h2>
                    <div className="hrm-profile-meta">
                      <span>Encrypted with AES-256-GCM before storage</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowFileModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleRegisterComplaint} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Protected Alias (Optional)</label>
                        <input
                          className="hrm-form-control"
                          placeholder="Auto-generated if blank"
                          value={fileForm.complainantAlias}
                          onChange={(e) =>
                            setFileForm({ ...fileForm, complainantAlias: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Incident Date *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={fileForm.incidentDate}
                          onChange={(e) =>
                            setFileForm({ ...fileForm, incidentDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Establishment / Branch</label>
                        <select
                          className="hrm-form-control"
                          value={fileForm.branchId}
                          onChange={(e) => setFileForm({ ...fileForm, branchId: e.target.value })}
                        >
                          <option value="">Select Branch</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.state})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Respondent Details *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={fileForm.respondentDetails}
                          onChange={(e) =>
                            setFileForm({ ...fileForm, respondentDetails: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Confidential Incident Description *</label>
                      <textarea
                        className="hrm-form-textarea"
                        required
                        value={fileForm.description}
                        onChange={(e) => setFileForm({ ...fileForm, description: e.target.value })}
                      />
                    </div>
                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={fileForm.conciliationRequested}
                        onChange={(e) =>
                          setFileForm({ ...fileForm, conciliationRequested: e.target.checked })
                        }
                      />
                      <span>
                        Request Conciliation (Sec 10 — non-monetary settlement before formal inquiry)
                      </span>
                    </label>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setShowFileModal(false)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Submitting...' : 'Submit Encrypted Report'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* IC INQUIRY DOCKET MODAL */}
      {inquiryModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setInquiryModal(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ShieldIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      IC Confidential Inquiry Docket — {inquiryModal.caseNumber}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setInquiryModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                {modalError && (
                  <div className="hrm-modal-error" role="alert">
                    <span>{modalError}</span>
                  </div>
                )}
                <form onSubmit={handleUpdateInquiry} className="hrm-form-stack" style={{ marginBottom: 20 }}>
                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Inquiry Stage</label>
                      <select
                        className="hrm-form-control"
                        value={inqForm.status}
                        onChange={(e) => setInqForm({ ...inqForm, status: e.target.value })}
                      >
                        <option value="REGISTERED">Registered</option>
                        <option value="CONCILIATION">Conciliation</option>
                        <option value="INQUIRY_IN_PROGRESS">Inquiry in Progress</option>
                        <option value="REPORT_SUBMITTED">Report Submitted</option>
                        <option value="ACTION_TAKEN">Action Taken</option>
                        <option value="CLOSED">Closed</option>
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Interim Relief Granted (Sec 12)</label>
                      <input
                        className="hrm-form-control"
                        placeholder="e.g., Paid leave / team transfer"
                        value={inqForm.interimReliefGranted}
                        onChange={(e) =>
                          setInqForm({ ...inqForm, interimReliefGranted: e.target.value })
                        }
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Action Recommended</label>
                      <input
                        className="hrm-form-control"
                        value={inqForm.actionRecommended}
                        onChange={(e) =>
                          setInqForm({ ...inqForm, actionRecommended: e.target.value })
                        }
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Employer Action Taken</label>
                      <input
                        className="hrm-form-control"
                        value={inqForm.actionTaken}
                        onChange={(e) => setInqForm({ ...inqForm, actionTaken: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Confidential Findings Summary</label>
                    <textarea
                      className="hrm-form-textarea"
                      value={inqForm.findingSummary}
                      onChange={(e) => setInqForm({ ...inqForm, findingSummary: e.target.value })}
                    />
                  </div>
                  <div>
                    <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                      {modalLoading ? 'Saving...' : 'Save IC Findings & Status'}
                    </button>
                  </div>
                </form>

                <div className="hrm-panel-header" style={{ borderRadius: 10, marginBottom: 12 }}>
                  <span>Encrypted Investigation &amp; Hearing Minutes</span>
                  <span className="hrm-count-pill">{inquiryModal.logs?.length || 0}</span>
                </div>
                <form
                  onSubmit={handleAddLog}
                  style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}
                >
                  <select
                    className="hrm-filter-select"
                    value={logForm.eventType}
                    onChange={(e) => setLogForm({ ...logForm, eventType: e.target.value })}
                  >
                    <option value="HEARING">Hearing</option>
                    <option value="STATEMENT">Statement</option>
                    <option value="INTERIM_ORDER">Interim Order</option>
                    <option value="EVIDENCE">Evidence</option>
                    <option value="FINAL_REPORT">Final Report</option>
                  </select>
                  <input
                    className="hrm-form-control"
                    style={{ flex: 1, minWidth: 180 }}
                    placeholder="Confidential hearing notes..."
                    value={logForm.notes}
                    onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                  />
                  <button
                    type="submit"
                    disabled={actionLoading === 'add-log'}
                    className="erp-btn erp-btn-secondary"
                  >
                    {actionLoading === 'add-log' ? 'Adding...' : 'Add Log'}
                  </button>
                </form>
                <div className="hrm-form-stack" style={{ gap: 8 }}>
                  {(inquiryModal.logs || []).map((l) => (
                    <div key={l.id} className="hrm-lifecycle-note">
                      <strong>{l.eventType}</strong> ({formatIndianDate(l.eventDate)}): {l.notes}
                    </div>
                  ))}
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  onClick={() => setInquiryModal(null)}
                  className="erp-btn erp-btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </HrmLayout>
  );
};
