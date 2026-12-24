import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmJobPosting,
  HrmCandidate,
  HrmInterview,
  HrmOfferLetter,
  HrmDepartment,
  HrmBranch,
} from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  BriefcaseIcon,
  UsersIcon,
  CalendarIcon,
  FileTextIcon,
  UploadIcon,
  CheckIcon,
  XIcon,
  SearchIcon,
} from '../../../components/common/Icons';

type RecTab = 'jobs' | 'candidates' | 'interviews' | 'offers';

const STAGES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'SELECTED', 'OFFER', 'HIRED', 'REJECTED'] as const;

export const RecruitmentPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<RecTab>('jobs');
  const [jobs, setJobs] = useState<HrmJobPosting[]>([]);
  const [candidates, setCandidates] = useState<HrmCandidate[]>([]);
  const [interviews, setInterviews] = useState<HrmInterview[]>([]);
  const [offers, setOffers] = useState<HrmOfferLetter[]>([]);
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');

  // Modals
  const [showJobModal, setShowJobModal] = useState(false);
  const [jobForm, setJobForm] = useState({
    jobTitle: '',
    departmentId: '',
    jobGrade: 'L3',
    openingsCount: '1',
    employmentType: 'PERMANENT',
    location: 'Chennai / Hybrid',
    description: '',
    hiringManager: '',
  });

  const [showCandModal, setShowCandModal] = useState(false);
  const [candForm, setCandForm] = useState({
    jobId: '',
    fullName: '',
    email: '',
    phone: '',
    currentCompany: '',
    experienceYears: '2',
    expectedCtc: '',
    noticePeriodDays: '30',
  });

  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [ivForm, setIvForm] = useState({
    candidateId: '',
    roundName: 'Technical Round 1',
    interviewerName: '',
    scheduledAt: '',
    meetingLink: '',
  });

  const [feedbackModal, setFeedbackModal] = useState<HrmInterview | null>(null);
  const [fbForm, setFbForm] = useState({
    score: '4',
    recommendation: 'HIRE' as 'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE',
    feedback: '',
  });

  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerForm, setOfferForm] = useState({
    candidateId: '',
    jobId: '',
    offeredCtc: '850000',
    designation: 'Software Engineer',
    joiningDate: '',
    letterType: 'OFFER_LETTER' as 'OFFER_LETTER' | 'APPOINTMENT_LETTER',
    letterContent: '',
  });

  const [convertModal, setConvertModal] = useState<HrmCandidate | null>(null);
  const [convForm, setConvForm] = useState({
    joiningDate: new Date().toISOString().split('T')[0],
    branchId: '',
    departmentId: '',
    employmentCategory: 'PERMANENT',
  });

  const [letterPreview, setLetterPreview] = useState<HrmOfferLetter | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [jobsRes, candRes, ivRes, offRes, deptRes, brRes] = await Promise.all([
        hrmService.getJobPostings().catch(() => ({ data: [] })),
        hrmService.getCandidates().catch(() => ({ data: [] })),
        hrmService.getInterviews().catch(() => ({ data: [] })),
        hrmService.getOffers().catch(() => ({ data: [] })),
        hrmService.getDepartments().catch(() => ({ data: [] })),
        hrmService.getBranches().catch(() => ({ data: [] })),
      ]);
      setJobs(jobsRes.data || []);
      setCandidates(candRes.data || []);
      setInterviews(ivRes.data || []);
      setOffers(offRes.data || []);
      setDepartments(deptRes.data || []);
      setBranches(brRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load recruitment & ATS data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await hrmService.createJobPosting({
        jobTitle: jobForm.jobTitle,
        departmentId: jobForm.departmentId || undefined,
        jobGrade: jobForm.jobGrade || undefined,
        openingsCount: Number(jobForm.openingsCount || 1),
        employmentType: jobForm.employmentType,
        location: jobForm.location,
        description: jobForm.description,
        hiringManager: jobForm.hiringManager || undefined,
      });
      setSuccess('Job requisition published');
      setShowJobModal(false);
      setJobForm({ jobTitle: '', departmentId: '', jobGrade: 'L3', openingsCount: '1', employmentType: 'PERMANENT', location: 'Chennai / Hybrid', description: '', hiringManager: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to publish job');
    }
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await hrmService.createCandidate({
        jobId: candForm.jobId || undefined,
        fullName: candForm.fullName,
        email: candForm.email,
        phone: candForm.phone || undefined,
        currentCompany: candForm.currentCompany || undefined,
        experienceYears: Number(candForm.experienceYears || 0),
        expectedCtc: candForm.expectedCtc ? Number(candForm.expectedCtc) : undefined,
        noticePeriodDays: Number(candForm.noticePeriodDays || 30),
      });
      setSuccess('Candidate added to ATS pipeline');
      setShowCandModal(false);
      setCandForm({ jobId: '', fullName: '', email: '', phone: '', currentCompany: '', experienceYears: '2', expectedCtc: '', noticePeriodDays: '30' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create candidate');
    }
  };

  const handleResumeUpload = async (candidateId: string, file?: File | null) => {
    if (!file) return;
    try {
      await hrmService.uploadCandidateResume(candidateId, file);
      setSuccess('Candidate resume uploaded & attached');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to upload resume');
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.scheduleInterview({
        candidateId: ivForm.candidateId,
        roundName: ivForm.roundName,
        interviewerName: ivForm.interviewerName || undefined,
        scheduledAt: new Date(ivForm.scheduledAt).toISOString(),
        meetingLink: ivForm.meetingLink || undefined,
      });
      setSuccess('Interview scheduled & candidate moved to INTERVIEW stage');
      setShowInterviewModal(false);
      setIvForm({ candidateId: '', roundName: 'Technical Round 1', interviewerName: '', scheduledAt: '', meetingLink: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to schedule interview');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackModal) return;
    try {
      await hrmService.submitInterviewFeedback(feedbackModal.id, {
        score: Number(fbForm.score),
        recommendation: fbForm.recommendation,
        feedback: fbForm.feedback,
        status: 'COMPLETED',
      });
      setSuccess('Interview scorecard saved');
      setFeedbackModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save scorecard');
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createOffer({
        candidateId: offerForm.candidateId,
        jobId: offerForm.jobId || undefined,
        offeredCtc: Number(offerForm.offeredCtc),
        designation: offerForm.designation,
        joiningDate: offerForm.joiningDate || undefined,
        letterType: offerForm.letterType,
        letterContent: offerForm.letterContent || undefined,
      });
      setSuccess(`${offerForm.letterType === 'APPOINTMENT_LETTER' ? 'Appointment' : 'Offer'} Letter generated`);
      setShowOfferModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate offer');
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertModal) return;
    try {
      const res = await hrmService.convertCandidateToEmployee(convertModal.id, {
        joiningDate: convForm.joiningDate || undefined,
        branchId: convForm.branchId || undefined,
        departmentId: convForm.departmentId || undefined,
        employmentCategory: convForm.employmentCategory,
      });
      setSuccess(`Converted ${convertModal.name} to Employee (${res?.employeeNumber || res?.employee?.employeeNumber || 'Active'}) with 7 Indian KYC onboarding tasks seeded!`);
      setConvertModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to convert candidate');
    }
  };

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (stageFilter !== 'ALL' && c.currentStage !== stageFilter) return false;
      if (search && !`${c.name} ${c.email} ${c.jobTitle || ''}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [candidates, stageFilter, search]);

  return (
    <HrmLayout
      title="Recruitment, Interviews & Offer Management"
      subtitle="Indian ATS pipeline with resume attachments, multi-round scorecards, Offer/Appointment letters & 1-click KYC Onboarding conversion"
      activeTab="recruitment"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowJobModal(true)} className="erp-btn erp-btn-secondary">
            <PlusIcon size={15} /><span>New Job Opening</span>
          </button>
          <button type="button" onClick={() => setShowCandModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Candidate</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Open Requisitions</div><div className="erp-stat-value">{jobs.filter((j) => j.status === 'OPEN').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Active Candidates</div><div className="erp-stat-value">{candidates.filter((c) => c.currentStage !== 'REJECTED').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Scheduled Interviews</div><div className="erp-stat-value">{interviews.filter((i) => i.status === 'SCHEDULED').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Offers Accepted / Hired</div><div className="erp-stat-value" style={{ color: '#059669' }}>{offers.filter((o) => o.status === 'ACCEPTED').length} / {candidates.filter((c) => c.convertedEmployeeId).length}</div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([
            ['jobs', `Job Openings (${jobs.length})`, <BriefcaseIcon key="j" size={14} />],
            ['candidates', `Candidates Pipeline (${candidates.length})`, <UsersIcon key="c" size={14} />],
            ['interviews', `Interviews (${interviews.length})`, <CalendarIcon key="i" size={14} />],
            ['offers', `Offer & Appointment Letters (${offers.length})`, <FileTextIcon key="o" size={14} />],
          ] as [RecTab, string, React.ReactNode][]).map(([k, lbl, icon]) => (
            <button
              key={k}
              type="button"
              className={`erp-btn erp-btn-sm ${activeTab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              onClick={() => setActiveTab(k)}
            >
              {icon}<span>{lbl}</span>
            </button>
          ))}
        </div>
        <div className="hrm-toolbar-controls">
          {activeTab === 'candidates' && (
            <>
              <div className="hrm-search-field" style={{ minWidth: 220 }}>
                <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="hrm-search-field-input"
                  placeholder="Search candidate..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search candidates"
                />
              </div>
              <select className="hrm-filter-select" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
                <option value="ALL">All Stages</option>
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </>
          )}
          {activeTab === 'interviews' && (
            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={() => setShowInterviewModal(true)}>
              <PlusIcon size={14} /><span>Schedule Interview</span>
            </button>
          )}
          {activeTab === 'offers' && (
            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={() => setShowOfferModal(true)}>
              <PlusIcon size={14} /><span>Issue Offer / Appointment</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. JOBS */}
      {activeTab === 'jobs' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Job Requisition</th>
                  <th>Department</th>
                  <th>Grade &amp; Type</th>
                  <th>Location</th>
                  <th className="is-right">Openings</th>
                  <th className="is-right">Applicants</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No job openings published yet. Click &ldquo;New Job Opening&rdquo; to post one.</td></tr>
                ) : jobs.map((j) => (
                  <tr key={j.id}>
                    <td><strong>{j.jobTitle}</strong><div style={{ fontSize: 11, color: '#64748b' }}>Mgr: {j.hiringManager || 'HR Team'}</div></td>
                    <td>{j.department || 'General'}</td>
                    <td>{j.jobGrade || '—'} · {j.employmentType || 'PERMANENT'}</td>
                    <td>{j.location || 'India'}</td>
                    <td className="is-right">{j.openingsCount}</td>
                    <td className="is-right">{j.applicantsCount ?? 0}</td>
                    <td><span className={`erp-badge ${j.status === 'OPEN' ? 'erp-badge-success' : 'erp-badge-secondary'}`}>{j.status}</span></td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={async () => {
                          await hrmService.updateJobPosting(j.id, { status: j.status === 'OPEN' ? 'CLOSED' : 'OPEN' });
                          loadData();
                        }}
                      >
                        {j.status === 'OPEN' ? 'Close' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. CANDIDATES */}
      {activeTab === 'candidates' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Applied Role</th>
                  <th>Exp / Notice</th>
                  <th className="is-right">Expected CTC</th>
                  <th>Resume</th>
                  <th>Pipeline Stage</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCandidates.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No candidates match the filter.</td></tr>
                ) : filteredCandidates.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{c.email} {c.phone ? `· ${c.phone}` : ''}</div>
                    </td>
                    <td>{c.jobTitle || 'General Talent Pool'}<div style={{ fontSize: 11, color: '#64748b' }}>{c.currentCompany || ''}</div></td>
                    <td>{c.experienceYears ?? 0} yrs · {c.noticePeriodDays ?? 30}d notice</td>
                    <td className="is-right">{c.expectedCtc ? formatInr(c.expectedCtc) : '—'}</td>
                    <td>
                      {c.resumeUrl ? (
                        <span className="erp-badge erp-badge-success">Attached</span>
                      ) : (
                        <label style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#2563eb' }}>
                          <UploadIcon size={13} /><span>Upload PDF</span>
                          <input type="file" accept=".pdf,.doc,.docx" style={{ display: 'none' }} onChange={(e) => handleResumeUpload(c.id, e.target.files?.[0])} />
                        </label>
                      )}
                    </td>
                    <td>
                      <select
                        className="hrm-filter-select"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        value={c.currentStage}
                        onChange={async (e) => {
                          await hrmService.updateCandidateStage(c.id, e.target.value);
                          loadData();
                        }}
                      >
                        {STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={() => {
                          setIvForm({ ...ivForm, candidateId: c.id });
                          setShowInterviewModal(true);
                        }}
                      >Interview</button>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={() => {
                          setOfferForm({ ...offerForm, candidateId: c.id, jobId: c.jobId || '', offeredCtc: String(c.expectedCtc || 850000), designation: c.jobTitle || 'Software Engineer' });
                          setShowOfferModal(true);
                        }}
                      >Offer</button>
                      {!c.convertedEmployeeId ? (
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-primary"
                          onClick={() => setConvertModal(c)}
                        >Hire &amp; Onboard</button>
                      ) : (
                        <span className="erp-badge erp-badge-success">Converted</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. INTERVIEWS */}
      {activeTab === 'interviews' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Round</th>
                  <th>Interviewer</th>
                  <th>Scheduled At</th>
                  <th>Score / Rec</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {interviews.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No interviews scheduled.</td></tr>
                ) : interviews.map((iv) => (
                  <tr key={iv.id}>
                    <td><strong>{iv.candidateName}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{iv.jobTitle}</div></td>
                    <td>{iv.roundName}</td>
                    <td>{iv.interviewerName || 'Hiring Panel'}</td>
                    <td>{formatIndianDate(iv.scheduledAt)}</td>
                    <td>{iv.score ? `${iv.score}/5 (${iv.recommendation})` : 'Pending'}</td>
                    <td><span className={`erp-badge ${iv.status === 'COMPLETED' ? 'erp-badge-success' : 'erp-badge-warning'}`}>{iv.status}</span></td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={() => {
                          setFbForm({ score: String(iv.score || 4), recommendation: iv.recommendation || 'HIRE', feedback: iv.feedback || '' });
                          setFeedbackModal(iv);
                        }}
                      >Submit Scorecard</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. OFFERS */}
      {activeTab === 'offers' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Letter Type &amp; Designation</th>
                  <th className="is-right">Annual CTC</th>
                  <th>Joining Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {offers.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No Offer or Appointment Letters issued yet.</td></tr>
                ) : offers.map((o) => (
                  <tr key={o.id}>
                    <td><strong>{o.candidate?.fullName}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{o.candidate?.email}</div></td>
                    <td>{o.letterType.replace('_', ' ')} — {o.designation}</td>
                    <td className="is-right"><strong>{formatInr(o.offeredCtc)}</strong></td>
                    <td>{o.joiningDate ? formatIndianDate(o.joiningDate) : 'TBD'}</td>
                    <td><span className={`erp-badge ${o.status === 'ACCEPTED' ? 'erp-badge-success' : o.status === 'DECLINED' ? 'erp-badge-danger' : 'erp-badge-warning'}`}>{o.status}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => setLetterPreview(o)}>Preview</button>
                      {o.status === 'ISSUED' && (
                        <>
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={async () => { await hrmService.acceptOffer(o.id); loadData(); }}>
                            <CheckIcon size={13} />
                          </button>
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => { await hrmService.declineOffer(o.id); loadData(); }}>
                            <XIcon size={13} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* JOB MODAL */}
      {showJobModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowJobModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Publish Indian Job Requisition</h2><button type="button" className="erp-modal-close" onClick={() => setShowJobModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateJob} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Job Title *</label><input className="erp-form-input" required value={jobForm.jobTitle} onChange={(e) => setJobForm({ ...jobForm, jobTitle: e.target.value })} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Department</label><select className="erp-form-input" value={jobForm.departmentId} onChange={(e) => setJobForm({ ...jobForm, departmentId: e.target.value })}><option value="">Select Dept</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Openings Count</label><input type="number" min="1" className="erp-form-input" value={jobForm.openingsCount} onChange={(e) => setJobForm({ ...jobForm, openingsCount: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Employment Type</label><select className="erp-form-input" value={jobForm.employmentType} onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value })}><option value="PERMANENT">Permanent</option><option value="FIXED_TERM">Fixed-Term (FTE)</option><option value="CONTRACT">Contract</option><option value="INTERN">Intern</option></select></div>
                <div className="erp-form-group"><label className="erp-form-label">Work Location</label><input className="erp-form-input" value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Job Description</label><textarea className="erp-form-input" rows={3} value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowJobModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Publish Opening</button></div>
            </form>
          </div>
        </div>
      )}

      {/* CANDIDATE MODAL */}
      {showCandModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCandModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Add Applicant to Pipeline</h2><button type="button" className="erp-modal-close" onClick={() => setShowCandModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateCandidate} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Full Name *</label><input className="erp-form-input" required value={candForm.fullName} onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Email *</label><input type="email" className="erp-form-input" required value={candForm.email} onChange={(e) => setCandForm({ ...candForm, email: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Job Opening</label><select className="erp-form-input" value={candForm.jobId} onChange={(e) => setCandForm({ ...candForm, jobId: e.target.value })}><option value="">Talent Pool</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.jobTitle}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Mobile Number</label><input className="erp-form-input" value={candForm.phone} onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Experience (Years)</label><input type="number" step="0.5" className="erp-form-input" value={candForm.experienceYears} onChange={(e) => setCandForm({ ...candForm, experienceYears: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Expected Annual CTC (₹)</label><input type="number" className="erp-form-input" value={candForm.expectedCtc} onChange={(e) => setCandForm({ ...candForm, expectedCtc: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCandModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Register Candidate</button></div>
            </form>
          </div>
        </div>
      )}

      {/* INTERVIEW MODAL */}
      {showInterviewModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowInterviewModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Schedule Interview</h2><button type="button" className="erp-modal-close" onClick={() => setShowInterviewModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleScheduleInterview} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Candidate *</label><select className="erp-form-input" required value={ivForm.candidateId} onChange={(e) => setIvForm({ ...ivForm, candidateId: e.target.value })}><option value="">Select Candidate</option>{candidates.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.currentStage})</option>)}</select></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Round Name</label><input className="erp-form-input" value={ivForm.roundName} onChange={(e) => setIvForm({ ...ivForm, roundName: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Interviewer</label><input className="erp-form-input" value={ivForm.interviewerName} onChange={(e) => setIvForm({ ...ivForm, interviewerName: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Date &amp; Time *</label><input type="datetime-local" className="erp-form-input" required value={ivForm.scheduledAt} onChange={(e) => setIvForm({ ...ivForm, scheduledAt: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Meeting URL</label><input className="erp-form-input" value={ivForm.meetingLink} onChange={(e) => setIvForm({ ...ivForm, meetingLink: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowInterviewModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Schedule Round</button></div>
            </form>
          </div>
        </div>
      )}

      {/* FEEDBACK SCORECARD MODAL */}
      {feedbackModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setFeedbackModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Interview Scorecard — {feedbackModal.candidateName}</h2><button type="button" className="erp-modal-close" onClick={() => setFeedbackModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleSubmitFeedback} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Score (1 to 5)</label><input type="number" min="1" max="5" step="0.5" className="erp-form-input" value={fbForm.score} onChange={(e) => setFbForm({ ...fbForm, score: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Recommendation</label><select className="erp-form-input" value={fbForm.recommendation} onChange={(e) => setFbForm({ ...fbForm, recommendation: e.target.value as any })}><option value="STRONG_HIRE">Strong Hire</option><option value="HIRE">Hire</option><option value="HOLD">Hold</option><option value="NO_HIRE">No Hire</option></select></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Interviewer Feedback *</label><textarea className="erp-form-input" rows={3} required value={fbForm.feedback} onChange={(e) => setFbForm({ ...fbForm, feedback: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setFeedbackModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Save Scorecard</button></div>
            </form>
          </div>
        </div>
      )}

      {/* OFFER MODAL */}
      {showOfferModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowOfferModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Issue Offer / Appointment Letter</h2><button type="button" className="erp-modal-close" onClick={() => setShowOfferModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateOffer} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Candidate *</label><select className="erp-form-input" required value={offerForm.candidateId} onChange={(e) => setOfferForm({ ...offerForm, candidateId: e.target.value })}><option value="">Select Candidate</option>{candidates.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}</select></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Letter Type</label><select className="erp-form-input" value={offerForm.letterType} onChange={(e) => setOfferForm({ ...offerForm, letterType: e.target.value as any })}><option value="OFFER_LETTER">Offer Letter</option><option value="APPOINTMENT_LETTER">Appointment Letter</option></select></div>
                <div className="erp-form-group"><label className="erp-form-label">Designation *</label><input className="erp-form-input" required value={offerForm.designation} onChange={(e) => setOfferForm({ ...offerForm, designation: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Annual CTC Offered (₹) *</label><input type="number" className="erp-form-input" required value={offerForm.offeredCtc} onChange={(e) => setOfferForm({ ...offerForm, offeredCtc: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Expected Joining Date</label><input type="date" className="erp-form-input" value={offerForm.joiningDate} onChange={(e) => setOfferForm({ ...offerForm, joiningDate: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowOfferModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Generate Letter</button></div>
            </form>
          </div>
        </div>
      )}

      {/* CONVERT TO EMPLOYEE MODAL */}
      {convertModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setConvertModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Hire &amp; Onboard — {convertModal.name}</h2><button type="button" className="erp-modal-close" onClick={() => setConvertModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleConvert} className="erp-modal-body">
              <p style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>Creates an active Indian HRMS employee profile, records Appointment history, and seeds the 7-item Indian KYC Checklist (PAN, Aadhaar, UAN, Bank IFSC, Tax Regime, Appointment Sign-off, POSH Orientation).</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div className="erp-form-group"><label className="erp-form-label">Joining Date *</label><input type="date" className="erp-form-input" required value={convForm.joiningDate} onChange={(e) => setConvForm({ ...convForm, joiningDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Branch</label><select className="erp-form-input" value={convForm.branchId} onChange={(e) => setConvForm({ ...convForm, branchId: e.target.value })}><option value="">Auto-assign HQ</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Department</label><select className="erp-form-input" value={convForm.departmentId} onChange={(e) => setConvForm({ ...convForm, departmentId: e.target.value })}><option value="">From Job Requisition</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Category</label><select className="erp-form-input" value={convForm.employmentCategory} onChange={(e) => setConvForm({ ...convForm, employmentCategory: e.target.value })}><option value="PERMANENT">Permanent</option><option value="FIXED_TERM">Fixed-Term (FTE)</option><option value="CONTRACT">Contract</option></select></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setConvertModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Confirm Hire &amp; Seed KYC</button></div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE LETTER PREVIEW */}
      {letterPreview && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setLetterPreview(null); }}>
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{letterPreview.letterType.replace('_', ' ')}</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print</button>
                <button type="button" className="erp-modal-close" onClick={() => setLetterPreview(null)}><XIcon size={18} /></button>
              </div>
            </div>
            <div className="erp-modal-body" style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.6 }}>
              {letterPreview.letterContent || `Dear ${letterPreview.candidate?.fullName},\n\nWe are pleased to offer you the position of ${letterPreview.designation} with an Annual CTC of ${formatInr(letterPreview.offeredCtc)}.\nExpected Date of Joining: ${letterPreview.joiningDate ? formatIndianDate(letterPreview.joiningDate) : 'TBD'}.`}
            </div>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
