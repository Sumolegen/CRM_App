import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmPoshCommitteeMember, HrmPoshComplaint, HrmBranch, HrmEmployee } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  ShieldIcon,
  LockIcon,
  FileTextIcon,
  XIcon,
  TrashIcon,
} from '../../../components/common/Icons';

type PoshTab = 'committee' | 'complaints' | 'annual_report';

export const PoshCompliancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PoshTab>('committee');
  const [members, setMembers] = useState<HrmPoshCommitteeMember[]>([]);
  const [icCompliance, setIcCompliance] = useState<any>({});
  const [complaints, setComplaints] = useState<HrmPoshComplaint[]>([]);
  const [accessLevel, setAccessLevel] = useState('');
  const [report, setReport] = useState<any>(null);
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);

  const [loading, setLoading] = useState(true);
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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [icRes, compRes, brRes, empRes] = await Promise.all([
        hrmService.getPoshCommittee().catch(() => ({ data: [], icStatutoryCompliance: {} })),
        hrmService.getPoshComplaints().catch((err) => ({ accessLevel: 'RESTRICTED', data: [], errorMsg: err?.message })),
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
      setError(err?.message || 'Failed to load POSH compliance data');
    } finally {
      setLoading(false);
    }
  }, [reportYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.addPoshCommitteeMember({
        name: memberForm.name,
        email: memberForm.email || undefined,
        role: memberForm.role,
        designation: memberForm.designation || undefined,
        branchId: memberForm.branchId || undefined,
        employeeId: memberForm.employeeId || undefined,
        termEndDate: memberForm.termEndDate || undefined,
      });
      setSuccess('Internal Committee (IC) member appointed');
      setShowMemberModal(false);
      setMemberForm({ name: '', email: '', role: 'PRESIDING_OFFICER', designation: '', branchId: '', employeeId: '', termEndDate: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Only Compliance Officer or Super Admin can appoint IC members');
    }
  };

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await hrmService.registerPoshComplaint({
        branchId: fileForm.branchId || undefined,
        complainantAlias: fileForm.complainantAlias || undefined,
        respondentDetails: fileForm.respondentDetails,
        incidentDate: fileForm.incidentDate,
        description: fileForm.description,
        conciliationRequested: fileForm.conciliationRequested,
      });
      setSuccess(`Confidential POSH Complaint ${created.caseNumber} registered with AES-256-GCM encryption. Statutory 90-day inquiry due ${created.inquiryDeadline ? formatIndianDate(created.inquiryDeadline) : 'in 90 days'}.`);
      setShowFileModal(false);
      setFileForm({ branchId: '', complainantAlias: '', respondentDetails: '', incidentDate: new Date().toISOString().split('T')[0], description: '', conciliationRequested: false });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to register complaint');
    }
  };

  const handleUpdateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryModal) return;
    try {
      await hrmService.updatePoshComplaint(inquiryModal.id, {
        status: inqForm.status,
        interimReliefGranted: inqForm.interimReliefGranted || undefined,
        findingSummary: inqForm.findingSummary || undefined,
        actionRecommended: inqForm.actionRecommended || undefined,
        actionTaken: inqForm.actionTaken || undefined,
      });
      setSuccess(`Updated POSH case ${inquiryModal.caseNumber}`);
      setInquiryModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Confidentiality Barrier: Only IC members can update inquiries');
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryModal || !logForm.notes.trim()) return;
    try {
      await hrmService.addPoshInvestigationLog(inquiryModal.id, {
        eventType: logForm.eventType,
        notes: logForm.notes,
      });
      setSuccess('Encrypted hearing / inquiry minute appended');
      setLogForm({ eventType: 'HEARING', notes: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to record inquiry minute');
    }
  };

  return (
    <HrmLayout
      title="POSH Act 2013 Compliance & Internal Committee"
      subtitle="Workplace notice Internal Committee directory, AES-256-GCM encrypted complaint docket, 90-day inquiry timeline & Section 21 Annual Report"
      activeTab="posh"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowFileModal(true)} className="erp-btn erp-btn-primary">
            <LockIcon size={15} /><span>File Confidential Complaint</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          borderRadius: 10,
          background: '#eff6ff',
          border: '1px solid #93c5fd',
          fontSize: 13,
          marginBottom: 14,
          color: '#1e3a8a',
        }}
      >
        <ShieldIcon size={16} />
        <span>
          <strong>Section 16 Non-Disclosure Barrier (Access Level: {accessLevel || 'RESTRICTED'}):</strong> Incident narratives, findings, and hearing logs are AES-256-GCM encrypted at rest and decrypted only for active Internal Committee (IC) members or Compliance Officers.
        </span>
      </div>

      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Active IC Members</div><div className="erp-stat-value">{members.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">IC Quorum Compliant</div><div className="erp-stat-value" style={{ color: icCompliance.isQuorumCompliant ? '#059669' : '#d97706' }}>{icCompliance.isQuorumCompliant ? 'Compliant' : 'Check Quorum'}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Visible Complaints</div><div className="erp-stat-value">{complaints.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">POSH Workshops ({reportYear})</div><div className="erp-stat-value">{report?.workshopsConducted ?? 'Restricted'}</div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'committee' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('committee')}>
            <ShieldIcon size={14} /><span>Internal Committee ({members.length})</span>
          </button>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'complaints' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('complaints')}>
            <LockIcon size={14} /><span>Confidential Complaints ({complaints.length})</span>
          </button>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'annual_report' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('annual_report')}>
            <FileTextIcon size={14} /><span>Sec 21 Annual Report</span>
          </button>
        </div>
        <div className="hrm-toolbar-controls">
          {activeTab === 'committee' && (
            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={() => setShowMemberModal(true)}>
              <PlusIcon size={14} /><span>Appoint IC Member</span>
            </button>
          )}
          {activeTab === 'annual_report' && (
            <>
              <input type="number" className="erp-form-input" style={{ width: 90 }} value={reportYear} onChange={(e) => setReportYear(Number(e.target.value))} />
              <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print Report</button>
            </>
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
                  <th>Statutory Role (Sec 4 POSH Act)</th>
                  <th>Designation / Organisation</th>
                  <th>Branch Jurisdiction</th>
                  <th>Term End (Max 3 Years)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {members.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No Internal Committee members appointed yet. Indian law requires 1 Senior Woman Presiding Officer, &ge; 2 Internal Members, and 1 External NGO/Legal Member.</td></tr>
                ) : members.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{m.email || '—'}</div></td>
                    <td>
                      <span className={`erp-badge ${m.role === 'PRESIDING_OFFICER' ? 'erp-badge-success' : m.role === 'EXTERNAL_NGO_MEMBER' ? 'erp-badge-warning' : 'erp-badge-secondary'}`}>
                        {m.role.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td>{m.designation || '—'}</td>
                    <td>{m.branch?.name ? `${m.branch.name} (${m.branch.state})` : 'All Establishments'}</td>
                    <td>{m.termEndDate ? formatIndianDate(m.termEndDate) : 'Standard 3-Year Term'}</td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={async () => {
                          try {
                            await hrmService.removePoshCommitteeMember(m.id);
                            loadData();
                          } catch (err: any) {
                            setError(err?.message || 'Restricted to Compliance Officer');
                          }
                        }}
                      ><TrashIcon size={13} /></button>
                    </td>
                  </tr>
                ))}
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
                  <th>Respondent &amp; Summary (Encrypted)</th>
                  <th>Status</th>
                  <th>IC Action</th>
                </tr>
              </thead>
              <tbody>
                {complaints.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No complaints visible under your POSH access scope ({accessLevel}).</td></tr>
                ) : complaints.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.caseNumber}</strong>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{c.complainantAlias}</div>
                    </td>
                    <td>{c.branch?.name || 'Establishment'}<div style={{ fontSize: 11, color: '#64748b' }}>Incident: {formatIndianDate(c.incidentDate)}</div></td>
                    <td>
                      {c.inquiryDeadline ? formatIndianDate(c.inquiryDeadline) : '—'}
                      {c.daysRemaining !== null && c.daysRemaining !== undefined && (
                        <div style={{ fontSize: 11, color: c.daysRemaining < 15 ? '#dc2626' : '#059669' }}>
                          {c.daysRemaining >= 0 ? `${c.daysRemaining} days left` : `${Math.abs(c.daysRemaining)}d overdue`}
                        </div>
                      )}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div style={{ fontSize: 12 }}><strong>Respondent:</strong> {c.respondentDetails || 'Encrypted'}</div>
                      <div style={{ fontSize: 11, color: '#475569' }}>{c.description?.slice(0, 120) || 'Encrypted'}</div>
                    </td>
                    <td><span className={`erp-badge ${c.status === 'CLOSED' || c.status === 'ACTION_TAKEN' ? 'erp-badge-success' : 'erp-badge-warning'}`}>{c.status}</span></td>
                    <td>
                      {accessLevel === 'IC_COMMITTEE' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-primary"
                          onClick={() => {
                            setInqForm({
                              status: c.status,
                              interimReliefGranted: c.interimReliefGranted || '',
                              findingSummary: c.findingSummary || '',
                              actionRecommended: c.actionRecommended || '',
                              actionTaken: c.actionTaken || '',
                            });
                            setInquiryModal(c);
                          }}
                        >Inquiry Docket</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ANNUAL REPORT */}
      {activeTab === 'annual_report' && (
        <div className="hrm-table-card" style={{ padding: 20 }}>
          {!report ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>POSH Section 21 Annual Report metrics are strictly restricted to Internal Committee members and Compliance Officers.</p>
          ) : (
            <>
              <h3 style={{ marginBottom: 14, fontSize: 16 }}>POSH Act, 2013 — Section 21 Annual Return ({report.year})</h3>
              <table className="hrm-data-table">
                <tbody>
                  <tr><td>Number of complaints of sexual harassment received in the year</td><td className="is-right"><strong>{report.complaintsReceived}</strong></td></tr>
                  <tr><td>Number of complaints disposed off during the year</td><td className="is-right"><strong>{report.complaintsDisposed}</strong></td></tr>
                  <tr><td>Number of cases pending for more than ninety (90) days</td><td className="is-right" style={{ color: report.casesPendingOver90Days > 0 ? '#dc2626' : '#059669' }}><strong>{report.casesPendingOver90Days}</strong></td></tr>
                  <tr><td>Cases resolved via Conciliation (Section 10)</td><td className="is-right"><strong>{report.conciliatedCases}</strong></td></tr>
                  <tr><td>Number of workshops or awareness programmes conducted against sexual harassment</td><td className="is-right"><strong>{report.workshopsConducted}</strong></td></tr>
                  <tr><td>Active Internal Committee Members configured</td><td className="is-right"><strong>{report.activeCommitteeMembers}</strong></td></tr>
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      {/* ADD IC MEMBER MODAL */}
      {showMemberModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowMemberModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Appoint Internal Committee Member</h2><button type="button" className="erp-modal-close" onClick={() => setShowMemberModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleAddMember} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Full Name *</label><input className="erp-form-input" required value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">IC Role *</label><select className="erp-form-input" value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}><option value="PRESIDING_OFFICER">Presiding Officer (Senior Woman)</option><option value="INTERNAL_MEMBER">Internal Member</option><option value="EXTERNAL_NGO_MEMBER">External NGO / Legal Member</option></select></div>
                <div className="erp-form-group"><label className="erp-form-label">Email</label><input type="email" className="erp-form-input" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Linked Employee (grants IC User access)</label><select className="erp-form-input" value={memberForm.employeeId} onChange={(e) => setMemberForm({ ...memberForm, employeeId: e.target.value })}><option value="">External / Unlinked</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Branch</label><select className="erp-form-input" value={memberForm.branchId} onChange={(e) => setMemberForm({ ...memberForm, branchId: e.target.value })}><option value="">All Branches</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Designation / NGO Name</label><input className="erp-form-input" value={memberForm.designation} onChange={(e) => setMemberForm({ ...memberForm, designation: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowMemberModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Appoint Member</button></div>
            </form>
          </div>
        </div>
      )}

      {/* FILE COMPLAINT MODAL */}
      {showFileModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowFileModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">File Confidential POSH Complaint</h2><button type="button" className="erp-modal-close" onClick={() => setShowFileModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleRegisterComplaint} className="erp-modal-body">
              <p style={{ fontSize: 12, color: '#475569', marginBottom: 10 }}>Your complaint narrative and respondent details are encrypted with AES-256-GCM before storage and assigned a protected alias.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Protected Alias (Optional)</label><input className="erp-form-input" placeholder="Auto-generated if blank" value={fileForm.complainantAlias} onChange={(e) => setFileForm({ ...fileForm, complainantAlias: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Incident Date *</label><input type="date" className="erp-form-input" required value={fileForm.incidentDate} onChange={(e) => setFileForm({ ...fileForm, incidentDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Establishment / Branch</label><select className="erp-form-input" value={fileForm.branchId} onChange={(e) => setFileForm({ ...fileForm, branchId: e.target.value })}><option value="">Select Branch</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Respondent Details *</label><input className="erp-form-input" required value={fileForm.respondentDetails} onChange={(e) => setFileForm({ ...fileForm, respondentDetails: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Confidential Incident Description *</label><textarea className="erp-form-input" rows={4} required value={fileForm.description} onChange={(e) => setFileForm({ ...fileForm, description: e.target.value })} /></div>
              <div style={{ marginBottom: 12, fontSize: 13 }}><label><input type="checkbox" checked={fileForm.conciliationRequested} onChange={(e) => setFileForm({ ...fileForm, conciliationRequested: e.target.checked })} /> Request Conciliation (Sec 10 — non-monetary settlement before formal inquiry)</label></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowFileModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Submit Encrypted Report</button></div>
            </form>
          </div>
        </div>
      )}

      {/* IC INQUIRY DOCKET MODAL */}
      {inquiryModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setInquiryModal(null); }}>
          <div className="erp-modal" style={{ maxWidth: 760, width: '96vw' }}>
            <div className="erp-modal-header"><h2 className="erp-modal-title">IC Confidential Inquiry Docket — {inquiryModal.caseNumber}</h2><button type="button" className="erp-modal-close" onClick={() => setInquiryModal(null)}><XIcon size={18} /></button></div>
            <div className="erp-modal-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
              <form onSubmit={handleUpdateInquiry} style={{ marginBottom: 18 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <div className="erp-form-group"><label className="erp-form-label">Inquiry Stage</label><select className="erp-form-input" value={inqForm.status} onChange={(e) => setInqForm({ ...inqForm, status: e.target.value })}><option value="REGISTERED">Registered</option><option value="CONCILIATION">Conciliation</option><option value="INQUIRY_IN_PROGRESS">Inquiry in Progress</option><option value="REPORT_SUBMITTED">Report Submitted</option><option value="ACTION_TAKEN">Action Taken</option><option value="CLOSED">Closed</option></select></div>
                  <div className="erp-form-group"><label className="erp-form-label">Interim Relief Granted (Sec 12)</label><input className="erp-form-input" placeholder="e.g., Paid leave / team transfer" value={inqForm.interimReliefGranted} onChange={(e) => setInqForm({ ...inqForm, interimReliefGranted: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">Action Recommended</label><input className="erp-form-input" value={inqForm.actionRecommended} onChange={(e) => setInqForm({ ...inqForm, actionRecommended: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">Employer Action Taken</label><input className="erp-form-input" value={inqForm.actionTaken} onChange={(e) => setInqForm({ ...inqForm, actionTaken: e.target.value })} /></div>
                </div>
                <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Confidential Findings Summary</label><textarea className="erp-form-input" rows={3} value={inqForm.findingSummary} onChange={(e) => setInqForm({ ...inqForm, findingSummary: e.target.value })} /></div>
                <button type="submit" className="erp-btn erp-btn-primary">Save IC Findings &amp; Status</button>
              </form>

              <hr style={{ borderColor: '#e2e8f0', margin: '14px 0' }} />
              <h4 style={{ marginBottom: 8, fontSize: 14 }}>Encrypted Investigation &amp; Hearing Minutes ({inquiryModal.logs?.length || 0})</h4>
              <form onSubmit={handleAddLog} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <select className="hrm-filter-select" value={logForm.eventType} onChange={(e) => setLogForm({ ...logForm, eventType: e.target.value })}><option value="HEARING">Hearing</option><option value="STATEMENT">Statement</option><option value="INTERIM_ORDER">Interim Order</option><option value="EVIDENCE">Evidence</option><option value="FINAL_REPORT">Final Report</option></select>
                <input className="erp-form-input" style={{ flex: 1 }} placeholder="Confidential hearing notes..." value={logForm.notes} onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })} />
                <button type="submit" className="erp-btn erp-btn-secondary">Add Log</button>
              </form>
              {(inquiryModal.logs || []).map((l) => (
                <div key={l.id} style={{ padding: 8, background: '#f8fafc', borderRadius: 8, marginBottom: 6, fontSize: 12 }}>
                  <strong>{l.eventType}</strong> ({formatIndianDate(l.eventDate)}): {l.notes}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
