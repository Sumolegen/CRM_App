import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmTrainingProgram,
  HrmTrainingEnrollment,
  HrmEmployee,
} from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  ShieldIcon,
  UsersIcon,
  AwardIcon,
  DollarSignIcon,
  XIcon,
  CheckIcon,
} from '../../../components/common/Icons';

type TrainTab = 'programs' | 'enrollments';

const getInitials = (name?: string | null) => {
  const parts = (name || 'Employee').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const INITIAL_PROG_FORM = () => ({
  title: '',
  category: 'TECHNICAL',
  isMandatoryCompliance: false,
  complianceType: '',
  trainer: '',
  startDate: new Date().toISOString().split('T')[0],
  endDate: '',
  capacity: '30',
  costPerSeat: '0',
  description: '',
});

const INITIAL_ENROLL_FORM = {
  programId: '',
  employeeId: '',
  trainingExpenseAmt: '0',
};

export const TrainingPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TrainTab>('programs');
  const [programs, setPrograms] = useState<HrmTrainingProgram[]>([]);
  const [enrollments, setEnrollments] = useState<HrmTrainingEnrollment[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showProgModal, setShowProgModal] = useState(false);
  const [progForm, setProgForm] = useState(INITIAL_PROG_FORM);

  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollForm, setEnrollForm] = useState(INITIAL_ENROLL_FORM);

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
        const [pRes, eRes, empRes] = await Promise.all([
          hrmService
            .getTrainingPrograms(
              categoryFilter !== 'ALL' ? { category: categoryFilter } : undefined,
            )
            .catch(() => ({ data: [] })),
          hrmService.getTrainingEnrollments().catch(() => ({ data: [] })),
          hrmService.getEmployees().catch(() => ({ data: [] })),
        ]);
        setPrograms(pRes.data || []);
        setEnrollments(eRes.data || []);
        setEmployees(empRes.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load training & compliance workshops'));
      } finally {
        setLoading(false);
      }
    },
    [categoryFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.createTrainingProgram({
        title: progForm.title,
        category: progForm.category,
        isMandatoryCompliance: progForm.isMandatoryCompliance,
        complianceType: progForm.isMandatoryCompliance
          ? progForm.complianceType || progForm.category
          : undefined,
        trainer: progForm.trainer || undefined,
        startDate: progForm.startDate,
        endDate: progForm.endDate || undefined,
        capacity: Number(progForm.capacity || 30),
        costPerSeat: Number(progForm.costPerSeat || 0),
        description: progForm.description || undefined,
      });
      setSuccess('Training / Compliance workshop created');
      setShowProgModal(false);
      setProgForm(INITIAL_PROG_FORM());
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create program'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.enrollTraining({
        programId: enrollForm.programId,
        employeeId: enrollForm.employeeId,
        trainingExpenseAmt: Number(enrollForm.trainingExpenseAmt || 0),
      });
      setSuccess('Employee enrolled in workshop');
      setShowEnrollModal(false);
      setEnrollForm(INITIAL_ENROLL_FORM);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to enroll employee'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleMarkComplete = async (id: string) => {
    try {
      setCompletingId(id);
      setError(null);
      await hrmService.updateTrainingEnrollment(id, {
        attendanceStatus: 'COMPLETED',
        feedbackRating: 5,
      });
      setSuccess('Training enrollment marked as completed');
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update enrollment status'));
    } finally {
      setCompletingId(null);
    }
  };

  const totalSpend = programs.reduce((s, p) => s + Number(p.totalSpend || 0), 0);
  const mandatoryCount = programs.filter((p) => p.isMandatoryCompliance).length;

  return (
    <HrmLayout
      title="Training, Skill Development & Mandatory Compliance"
      activeTab="training"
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
              setEnrollForm(INITIAL_ENROLL_FORM);
              setShowEnrollModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <UsersIcon size={15} />
            <span>Enroll Employee</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setProgForm(INITIAL_PROG_FORM());
              setShowProgModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Launch Program</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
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
            <span className="hrm-kpi-label">Workshops / Programs</span>
            <span className="hrm-kpi-icon-box">
              <AwardIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{programs.length}</div>
          <div className="hrm-kpi-sub">Active &amp; scheduled workshops</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Mandatory Compliance</span>
            <span className="hrm-kpi-icon-box">
              <ShieldIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{mandatoryCount}</div>
          <div className="hrm-kpi-sub">POSH / Safety / Statutory</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Enrollments</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{enrollments.length}</div>
          <div className="hrm-kpi-sub">Registered participants</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total L&amp;D Spend</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(totalSpend)}</div>
          <div className="hrm-kpi-sub">Cumulative training spend</div>
        </div>
      </div>

      {/* Unified Segmented Tabs & Category Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="Training views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'programs'}
            className={`hrm-segmented-tab ${activeTab === 'programs' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('programs')}
          >
            <ShieldIcon size={14} />
            <span>Training Programs</span>
            <span className="hrm-segmented-count">{programs.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'enrollments'}
            className={`hrm-segmented-tab ${activeTab === 'enrollments' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('enrollments')}
          >
            <UsersIcon size={14} />
            <span>Enrollments &amp; Certificates</span>
            <span className="hrm-segmented-count">{enrollments.length}</span>
          </button>
        </div>

        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            <option value="POSH">POSH Awareness</option>
            <option value="COMPLIANCE">Statutory Compliance</option>
            <option value="SAFETY">Workplace Safety</option>
            <option value="TECHNICAL">Technical</option>
            <option value="LEADERSHIP">Leadership</option>
          </select>
          <span className="hrm-count-pill">
            {activeTab === 'programs'
              ? `${programs.length} ${programs.length === 1 ? 'program' : 'programs'}`
              : `${enrollments.length} ${enrollments.length === 1 ? 'record' : 'records'}`}
          </span>
        </div>
      </div>

      {/* Training Programs Table */}
      {activeTab === 'programs' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Program Title</th>
                  <th>Category / Compliance</th>
                  <th>Trainer / Body</th>
                  <th>Schedule</th>
                  <th className="is-right">Enrolled / Cap</th>
                  <th className="is-right">Completion</th>
                  <th className="is-right">Spend (₹)</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="hrm-table-empty">
                      Loading training programs...
                    </td>
                  </tr>
                ) : programs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="hrm-table-empty">
                      No training programs created yet.
                    </td>
                  </tr>
                ) : (
                  programs.map((p) => {
                    const rate = Math.min(100, Math.max(0, Number(p.completionRate ?? 0)));
                    return (
                      <tr key={p.id}>
                        <td>
                          <span className="hrm-emp-name">{p.title}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className="hrm-type-badge">{p.category || 'TECHNICAL'}</span>
                            {p.isMandatoryCompliance && (
                              <span className="hrm-status-pill is-leave">Mandatory</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="hrm-cell-text">
                            {p.trainer || p.instructor || 'Internal L&D'}
                          </span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {formatIndianDate(p.startDate)}
                          {p.endDate ? ` — ${formatIndianDate(p.endDate)}` : ''}
                        </td>
                        <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                          <span className="hrm-cell-text">
                            {p.enrolledCount ?? 0} / {p.capacity ?? 30}
                          </span>
                        </td>
                        <td className="is-right">
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'flex-end',
                              gap: 8,
                            }}
                          >
                            <div
                              style={{
                                width: 64,
                                height: 6,
                                borderRadius: 9999,
                                background: 'rgba(16, 185, 129, 0.14)',
                                overflow: 'hidden',
                              }}
                              aria-hidden="true"
                            >
                              <div
                                style={{
                                  width: `${rate}%`,
                                  height: '100%',
                                  borderRadius: 9999,
                                  background: '#10b981',
                                }}
                              />
                            </div>
                            <span
                              className="hrm-cell-text"
                              style={{ minWidth: 34, textAlign: 'right', fontWeight: 600 }}
                            >
                              {rate}%
                            </span>
                          </div>
                        </td>
                        <td className="is-right">
                          <span className="hrm-salary-val" style={{ color: '#059669' }}>
                            {formatInr(p.totalSpend || 0)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Enrollments & Certificates Table */}
      {activeTab === 'enrollments' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Workshop / Program</th>
                  <th>Attendance</th>
                  <th className="is-right">Expense (₹)</th>
                  <th>Rating</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      Loading training enrollments...
                    </td>
                  </tr>
                ) : enrollments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      No training enrollments recorded yet.
                    </td>
                  </tr>
                ) : (
                  enrollments.map((en) => (
                    <tr key={en.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(en.employeeName)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{en.employeeName}</span>
                            {en.employeeNumber && (
                              <span className="hrm-contact-phone">{en.employeeNumber}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="hrm-emp-name">{en.programTitle}</span>
                          {en.isMandatoryCompliance && (
                            <span className="hrm-status-pill is-leave">Mandatory</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            en.attendanceStatus === 'COMPLETED' ? 'is-active' : 'is-leave'
                          }`}
                        >
                          {en.attendanceStatus}
                        </span>
                      </td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(en.trainingExpenseAmt || 0)}
                        </span>
                      </td>
                      <td>{en.feedbackRating ? `${en.feedbackRating} / 5` : '—'}</td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {en.attendanceStatus !== 'COMPLETED' ? (
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title={
                                completingId === en.id ? 'Updating...' : 'Mark Completed'
                              }
                              aria-label="Mark training completed"
                              disabled={completingId === en.id}
                              onClick={() => handleMarkComplete(en.id)}
                            >
                              <CheckIcon size={14} />
                            </button>
                          ) : (
                            <span className="hrm-status-pill is-active">Done</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Feedback Toasts */}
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

      {/* Launch Training / Compliance Workshop Modal */}
      {showProgModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowProgModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <AwardIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Launch Training / POSH Workshop</h2>
                    <div className="hrm-profile-meta">
                      <span>Schedule upskilling or statutory compliance sessions</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowProgModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateProgram} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Program Title *</label>
                      <input
                        className="hrm-form-control"
                        required
                        placeholder="e.g. Annual POSH Awareness Workshop"
                        value={progForm.title}
                        onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select
                          className="hrm-form-control"
                          value={progForm.category}
                          onChange={(e) => setProgForm({ ...progForm, category: e.target.value })}
                        >
                          <option value="TECHNICAL">Technical</option>
                          <option value="POSH">POSH Awareness</option>
                          <option value="COMPLIANCE">Statutory Compliance</option>
                          <option value="SAFETY">Safety</option>
                          <option value="LEADERSHIP">Leadership</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Trainer / External NGO</label>
                        <input
                          className="hrm-form-control"
                          placeholder="Internal L&D or External Trainer"
                          value={progForm.trainer}
                          onChange={(e) => setProgForm({ ...progForm, trainer: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Start Date *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={progForm.startDate}
                          onChange={(e) => setProgForm({ ...progForm, startDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">End Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={progForm.endDate}
                          onChange={(e) => setProgForm({ ...progForm, endDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Seat Capacity</label>
                        <input
                          type="number"
                          min="1"
                          className="hrm-form-control"
                          value={progForm.capacity}
                          onChange={(e) => setProgForm({ ...progForm, capacity: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cost per Seat (₹)</label>
                        <input
                          type="number"
                          min="0"
                          className="hrm-form-control"
                          value={progForm.costPerSeat}
                          onChange={(e) =>
                            setProgForm({ ...progForm, costPerSeat: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={progForm.isMandatoryCompliance}
                        onChange={(e) =>
                          setProgForm({ ...progForm, isMandatoryCompliance: e.target.checked })
                        }
                      />
                      <span>
                        Mandatory Statutory Compliance Training (counts toward POSH / Labour
                        Registers)
                      </span>
                    </label>
                  </div>
                </div>

                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setShowProgModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Creating...' : 'Create Workshop'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Enroll Employee Modal */}
      {showEnrollModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowEnrollModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <UsersIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Enroll Employee in Training</h2>
                    <div className="hrm-profile-meta">
                      <span>Register a staff member and allocate training spend</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowEnrollModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <form onSubmit={handleEnroll} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Workshop *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={enrollForm.programId}
                        onChange={(e) =>
                          setEnrollForm({ ...enrollForm, programId: e.target.value })
                        }
                      >
                        <option value="">Select Program</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Employee *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={enrollForm.employeeId}
                        onChange={(e) =>
                          setEnrollForm({ ...enrollForm, employeeId: e.target.value })
                        }
                      >
                        <option value="">Select Employee</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.employeeNumber} — {emp.firstName} {emp.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Training Expense (₹)</label>
                      <input
                        type="number"
                        min="0"
                        className="hrm-form-control"
                        value={enrollForm.trainingExpenseAmt}
                        onChange={(e) =>
                          setEnrollForm({ ...enrollForm, trainingExpenseAmt: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setShowEnrollModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Enrolling...' : 'Enroll Employee'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </HrmLayout>
  );
};
