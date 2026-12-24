import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmExitRecord, HrmEmployee, HrmFnfSettlement } from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  UserMinusIcon,
  ClockIcon,
  FileTextIcon,
  DollarSignIcon,
  CheckIcon,
  XIcon,
  ShieldIcon,
} from '../../../components/common/Icons';

const getInitials = (first?: string | null, last?: string | null) => {
  const f = (first || '').trim();
  const l = (last || '').trim();
  if (!f && !l) return 'EM';
  return `${f[0] || ''}${l[0] || f[1] || ''}`.toUpperCase();
};

const getDesignationLabel = (employee?: HrmExitRecord['employee']) => {
  if (!employee?.designation) return '';
  return (employee.designation as any)?.title || employee.designation?.name || '';
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const getExitStatusClass = (status: string) => {
  if (status === 'COMPLETED') return 'is-active';
  if (status === 'CANCELLED' || status === 'REJECTED') return 'is-terminated';
  return 'is-leave';
};

const INITIAL_RES_FORM = () => ({
  employeeId: '',
  resignationDate: new Date().toISOString().split('T')[0],
  requestedLastDay: '',
  exitType: 'RESIGNATION',
  reason: '',
});

const INITIAL_FNF_INPUTS = {
  workedDaysInFinalMonth: '',
  reimbursementsPayable: '0',
  otherEarnings: '0',
  otherDeductions: '0',
};

export const ExitsFnfPage: React.FC = () => {
  const [exits, setExits] = useState<HrmExitRecord[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showResignModal, setShowResignModal] = useState(false);
  const [resForm, setResForm] = useState(INITIAL_RES_FORM);

  const [approveModal, setApproveModal] = useState<HrmExitRecord | null>(null);
  const [appForm, setAppForm] = useState({
    approvedLastDay: '',
    noticeWaiverDays: '0',
    exitInterviewNotes: '',
  });

  const [clearanceModal, setClearanceModal] = useState<HrmExitRecord | null>(null);
  const [clrForm, setClrForm] = useState({
    assetClearanceStatus: 'CLEARED',
    itAccessRevoked: true,
    exitInterviewNotes: '',
    relievingLetterUrl: '',
    experienceCertUrl: '',
  });

  const [fnfModal, setFnfModal] = useState<HrmExitRecord | null>(null);
  const [fnfInputs, setFnfInputs] = useState(INITIAL_FNF_INPUTS);
  const [viewSettlement, setViewSettlement] = useState<{
    exit: HrmExitRecord;
    fnf: HrmFnfSettlement;
  } | null>(null);
  const [payRef, setPayRef] = useState('');
  const [letterModal, setLetterModal] = useState<HrmExitRecord | null>(null);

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
        const [exRes, empRes] = await Promise.all([
          hrmService.getExitRecords(statusFilter !== 'ALL' ? { status: statusFilter } : undefined),
          hrmService.getEmployees().catch(() => ({ data: [] })),
        ]);
        setExits(exRes.data || []);
        setEmployees((empRes as any).data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load exit & F&F records'));
      } finally {
        setLoading(false);
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitResignation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.submitResignation({
        employeeId: resForm.employeeId || undefined,
        resignationDate: resForm.resignationDate,
        requestedLastDay: resForm.requestedLastDay,
        exitType: resForm.exitType,
        reason: resForm.reason || undefined,
      });
      setSuccess(
        'Resignation submitted; employee placed in Notice Period with Code on Wages F&F due date',
      );
      setShowResignModal(false);
      setResForm(INITIAL_RES_FORM());
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit resignation'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleApproveExit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModal) return;
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.approveExit(approveModal.id, {
        approvedLastDay: appForm.approvedLastDay,
        noticeWaiverDays: Number(appForm.noticeWaiverDays || 0),
        exitInterviewNotes: appForm.exitInterviewNotes || undefined,
      });
      setSuccess('Resignation approved & notice period shortfall computed');
      setApproveModal(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to approve exit'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleSaveClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clearanceModal) return;
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.updateExitClearance(clearanceModal.id, clrForm);
      setSuccess('Asset clearance & IT access revocation updated');
      setClearanceModal(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to update clearance'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleComputeFnf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fnfModal) return;
    try {
      setModalLoading(true);
      setModalError(null);
      const fnf = await hrmService.computeFnfSettlement(fnfModal.id, {
        workedDaysInFinalMonth: fnfInputs.workedDaysInFinalMonth
          ? Number(fnfInputs.workedDaysInFinalMonth)
          : undefined,
        reimbursementsPayable: Number(fnfInputs.reimbursementsPayable || 0),
        otherEarnings: Number(fnfInputs.otherEarnings || 0),
        otherDeductions: Number(fnfInputs.otherDeductions || 0),
      });
      setSuccess(
        `Computed F&F Settlement ${fnf.settlementNumber}: Net Payable ${formatInr(fnf.netSettlementAmount)}`,
      );
      setViewSettlement({ exit: fnfModal, fnf });
      setFnfModal(null);
      setFnfInputs(INITIAL_FNF_INPUTS);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to compute F&F settlement'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleRecomputeFnf = async () => {
    if (!viewSettlement) return;
    try {
      setActionLoading('recompute');
      setModalError(null);
      const updated = await hrmService.computeFnfSettlement(viewSettlement.exit.id, {});
      setViewSettlement({ exit: viewSettlement.exit, fnf: updated });
      setSuccess(`Recomputed F&F Settlement ${updated.settlementNumber}`);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to recompute F&F settlement'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkFnfPaid = async () => {
    if (!viewSettlement) return;
    try {
      setActionLoading('pay');
      setModalError(null);
      await hrmService.finalizeFnfSettlement(viewSettlement.fnf.id, {
        status: 'PAID',
        paymentReference: payRef.trim() || `UTR-${Date.now()}`,
      });
      setSuccess('F&F Settlement marked PAID, active loans settled, and employee relieved!');
      setViewSettlement(null);
      setPayRef('');
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to finalize F&F settlement'));
    } finally {
      setActionLoading(null);
    }
  };

  const activeFnfList = exits
    .map((ex) => ex.fnfSettlement || ex.settlement)
    .filter(Boolean) as HrmFnfSettlement[];
  const totalSettled = activeFnfList
    .filter((f) => f.status === 'PAID')
    .reduce((s, f) => s + Number(f.netSettlementAmount || 0), 0);
  const noticeClearanceCount = exits.filter(
    (e) => e.status === 'SUBMITTED' || e.status === 'APPROVED',
  ).length;
  const fnfPendingCount = exits.filter((e) => e.status === 'FNF_PENDING').length;

  return (
    <HrmLayout
      title="Resignations, Exit Clearance & Full & Final (F&F) Settlement"
      activeTab="exits"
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
              setResForm(INITIAL_RES_FORM());
              setShowResignModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Initiate Resignation / Exit</span>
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
            <span className="hrm-kpi-label">Exit Cases</span>
            <span className="hrm-kpi-icon-box">
              <UserMinusIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{exits.length}</div>
          <div className="hrm-kpi-sub">All separation records</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Notice / Clearance</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{noticeClearanceCount}</div>
          <div className="hrm-kpi-sub">Active handover &amp; revocation</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">F&amp;F Pending Payout</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{fnfPendingCount}</div>
          <div className="hrm-kpi-sub">Awaiting final disbursement</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total F&amp;F Paid</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(totalSettled)}</div>
          <div className="hrm-kpi-sub">Settled disbursements</div>
        </div>
      </div>

      {/* Unified Register & Stage Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 13.5,
              fontWeight: 700,
              color: '#062e03',
            }}
          >
            <UserMinusIcon size={16} />
            <span>Full &amp; Final Settlement Register</span>
          </span>
          <span className="hrm-count-pill">EL + Gratuity &minus; Shortfall &minus; Loans</span>
        </div>

        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by exit stage"
          >
            <option value="ALL">All Exit Stages</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved / Notice</option>
            <option value="FNF_PENDING">F&amp;F Pending</option>
            <option value="COMPLETED">Completed / Relieved</option>
          </select>
          <span className="hrm-count-pill">
            {exits.length} {exits.length === 1 ? 'case' : 'cases'}
          </span>
        </div>
      </div>

      {/* Exit & F&F Register Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Exit &amp; LWD (Due)</th>
                <th>Notice / Shortfall</th>
                <th>Asset &amp; IT Clearance</th>
                <th className="is-right">F&amp;F Settlement</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading resignation &amp; F&amp;F records...
                  </td>
                </tr>
              ) : exits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No resignation or separation cases recorded yet.
                  </td>
                </tr>
              ) : (
                exits.map((ex) => {
                  const fnf = ex.fnfSettlement || ex.settlement;
                  const roleTitle = getDesignationLabel(ex.employee) || ex.exitType;
                  return (
                    <tr key={ex.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(ex.employee?.firstName, ex.employee?.lastName)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">
                              {ex.employee?.firstName} {ex.employee?.lastName}
                            </span>
                            <span className="hrm-contact-phone">
                              {ex.employee?.employeeNumber || 'EMP'} · {roleTitle}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">
                            LWD: {formatIndianDate(ex.approvedLastDay || ex.requestedLastDay)}
                          </span>
                          <span className="hrm-contact-phone">
                            Resigned: {formatIndianDate(ex.resignationDate)}
                            {ex.statutoryDueDate
                              ? ` · Due ${formatIndianDate(ex.statutoryDueDate)}`
                              : ''}
                          </span>
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="hrm-contact-cell">
                          <span className="hrm-cell-text">
                            {ex.noticePeriodDays}d policy · {ex.noticeWaiverDays}d waived
                          </span>
                          <span
                            className="hrm-contact-phone"
                            style={{ color: ex.noticeShortfallDays > 0 ? '#dc2626' : '#059669' }}
                          >
                            {ex.noticeShortfallDays > 0
                              ? `${ex.noticeShortfallDays}d shortfall recovery`
                              : 'Notice served / waived'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="hrm-contact-cell" style={{ gap: 4 }}>
                          <span
                            className={`hrm-status-pill ${
                              ex.assetClearanceStatus === 'CLEARED' ? 'is-active' : 'is-leave'
                            }`}
                          >
                            Assets: {ex.assetClearanceStatus}
                          </span>
                          <span className="hrm-contact-phone">
                            IT Revoked: {ex.itAccessRevoked ? 'Yes' : 'No'}
                          </span>
                        </div>
                      </td>
                      <td className="is-right">
                        {fnf ? (
                          <div className="hrm-contact-cell" style={{ alignItems: 'flex-end' }}>
                            <span className="hrm-salary-val" style={{ color: '#059669' }}>
                              {formatInr(fnf.netSettlementAmount)}
                            </span>
                            <span className="hrm-contact-phone">
                              {fnf.settlementNumber} · {fnf.status}
                            </span>
                          </div>
                        ) : (
                          <span className="hrm-contact-phone">Not computed</span>
                        )}
                      </td>
                      <td>
                        <span className={`hrm-status-pill ${getExitStatusClass(ex.status)}`}>
                          {ex.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group" style={{ justifyContent: 'flex-end' }}>
                          {ex.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              onClick={() => {
                                setModalError(null);
                                setAppForm({
                                  approvedLastDay: (
                                    ex.approvedLastDay || ex.requestedLastDay
                                  ).split('T')[0],
                                  noticeWaiverDays: String(ex.noticeWaiverDays || 0),
                                  exitInterviewNotes: ex.exitInterviewNotes || '',
                                });
                                setApproveModal(ex);
                              }}
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-secondary"
                            onClick={() => {
                              setModalError(null);
                              setClrForm({
                                assetClearanceStatus: ex.assetClearanceStatus,
                                itAccessRevoked: ex.itAccessRevoked,
                                exitInterviewNotes: ex.exitInterviewNotes || '',
                                relievingLetterUrl: ex.relievingLetterUrl || '',
                                experienceCertUrl: ex.experienceCertUrl || '',
                              });
                              setClearanceModal(ex);
                            }}
                          >
                            Clearance
                          </button>
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-primary"
                            onClick={() => {
                              setModalError(null);
                              if (fnf) {
                                setPayRef(fnf.paymentReference || '');
                                setViewSettlement({ exit: ex, fnf });
                              } else {
                                setFnfInputs(INITIAL_FNF_INPUTS);
                                setFnfModal(ex);
                              }
                            }}
                          >
                            {fnf ? 'View F&F' : 'Compute F&F'}
                          </button>
                          <button
                            type="button"
                            className="erp-btn-icon"
                            title="Relieving & Experience Certificate"
                            aria-label="Relieving and experience certificate"
                            onClick={() => setLetterModal(ex)}
                          >
                            <FileTextIcon size={14} />
                          </button>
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

      {/* Initiate Resignation / Separation Modal */}
      {showResignModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowResignModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <UserMinusIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Initiate Resignation / Separation</h2>
                    <div className="hrm-profile-meta">
                      <span>Code on Wages F&amp;F due date &amp; notice period tracking</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowResignModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmitResignation} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Employee *</label>
                        <select
                          className="hrm-form-control"
                          value={resForm.employeeId}
                          onChange={(e) => setResForm({ ...resForm, employeeId: e.target.value })}
                        >
                          <option value="">Self / Select Employee</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.employeeNumber} — {emp.firstName} {emp.lastName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Separation Type</label>
                        <select
                          className="hrm-form-control"
                          value={resForm.exitType}
                          onChange={(e) => setResForm({ ...resForm, exitType: e.target.value })}
                        >
                          <option value="RESIGNATION">Voluntary Resignation</option>
                          <option value="RETIREMENT">Retirement / Superannuation</option>
                          <option value="END_OF_CONTRACT">Fixed-Term Contract End</option>
                          <option value="TERMINATION">Termination</option>
                          <option value="MUTUAL_SEPARATION">Mutual Separation</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Resignation Date *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={resForm.resignationDate}
                          onChange={(e) =>
                            setResForm({ ...resForm, resignationDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Requested Last Working Day *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={resForm.requestedLastDay}
                          onChange={(e) =>
                            setResForm({ ...resForm, requestedLastDay: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Reason / Handover Plan</label>
                      <textarea
                        className="hrm-form-textarea"
                        rows={3}
                        value={resForm.reason}
                        onChange={(e) => setResForm({ ...resForm, reason: e.target.value })}
                        placeholder="Optional separation reason or handover notes..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setShowResignModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Submitting...' : 'Submit Resignation'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Approve Exit & Notice Waiver Modal */}
      {approveModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setApproveModal(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(approveModal.employee?.firstName, approveModal.employee?.lastName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Approve Exit &amp; Notice Waiver</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {approveModal.employee?.firstName} {approveModal.employee?.lastName} ·{' '}
                        {approveModal.employee?.employeeNumber}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setApproveModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleApproveExit} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Approved Last Working Day *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={appForm.approvedLastDay}
                          onChange={(e) =>
                            setAppForm({ ...appForm, approvedLastDay: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Notice Period Waiver Days</label>
                        <input
                          type="number"
                          min="0"
                          className="hrm-form-control"
                          value={appForm.noticeWaiverDays}
                          onChange={(e) =>
                            setAppForm({ ...appForm, noticeWaiverDays: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Exit Interview / Approval Notes</label>
                      <textarea
                        className="hrm-form-textarea"
                        rows={3}
                        value={appForm.exitInterviewNotes}
                        onChange={(e) =>
                          setAppForm({ ...appForm, exitInterviewNotes: e.target.value })
                        }
                        placeholder="Optional approval or notice waiver remarks..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setApproveModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Approving...' : 'Approve Resignation'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Exit Clearance & IT Revocation Modal */}
      {clearanceModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setClearanceModal(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ShieldIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Exit Clearance &amp; IT Revocation</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {clearanceModal.employee?.firstName} {clearanceModal.employee?.lastName} ·{' '}
                        {clearanceModal.employee?.employeeNumber}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setClearanceModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveClearance} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Asset Return Status</label>
                      <select
                        className="hrm-form-control"
                        value={clrForm.assetClearanceStatus}
                        onChange={(e) =>
                          setClrForm({ ...clrForm, assetClearanceStatus: e.target.value })
                        }
                      >
                        <option value="PENDING">Pending</option>
                        <option value="CLEARED">Cleared (Laptop / ID / Badge Returned)</option>
                      </select>
                    </div>
                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={clrForm.itAccessRevoked}
                        onChange={(e) =>
                          setClrForm({ ...clrForm, itAccessRevoked: e.target.checked })
                        }
                      />
                      <span>IT / Email / VPN / CRM Access Revoked</span>
                    </label>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Exit Interview Notes</label>
                      <textarea
                        className="hrm-form-textarea"
                        rows={3}
                        value={clrForm.exitInterviewNotes}
                        onChange={(e) =>
                          setClrForm({ ...clrForm, exitInterviewNotes: e.target.value })
                        }
                        placeholder="Optional handover, asset return, or exit interview notes..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setClearanceModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Saving...' : 'Save Clearance'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Compute Full & Final Settlement Modal */}
      {fnfModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setFnfModal(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Compute Full &amp; Final Settlement</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {fnfModal.employee?.firstName} {fnfModal.employee?.lastName} ·{' '}
                        {fnfModal.employee?.employeeNumber}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setFnfModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleComputeFnf} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-lifecycle-note">
                      Automatically pulls active salary structure, EL/PL encashable leave balance,
                      Code on Social Security 2020 Gratuity, active loans/advances, unpaid
                      statutory bonus &amp; notice shortfall recovery.
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">
                          Worked Days Final Month (Optional)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="31"
                          placeholder="Auto from LWD"
                          className="hrm-form-control"
                          value={fnfInputs.workedDaysInFinalMonth}
                          onChange={(e) =>
                            setFnfInputs({ ...fnfInputs, workedDaysInFinalMonth: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reimbursements Payable (₹)</label>
                        <input
                          type="number"
                          min="0"
                          className="hrm-form-control"
                          value={fnfInputs.reimbursementsPayable}
                          onChange={(e) =>
                            setFnfInputs({ ...fnfInputs, reimbursementsPayable: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Other Earnings / Ex-Gratia (₹)</label>
                        <input
                          type="number"
                          min="0"
                          className="hrm-form-control"
                          value={fnfInputs.otherEarnings}
                          onChange={(e) =>
                            setFnfInputs({ ...fnfInputs, otherEarnings: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Other Asset Recovery / Ded. (₹)</label>
                        <input
                          type="number"
                          min="0"
                          className="hrm-form-control"
                          value={fnfInputs.otherDeductions}
                          onChange={(e) =>
                            setFnfInputs({ ...fnfInputs, otherDeductions: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setFnfModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Computing...' : 'Compute F&F Settlement'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Full & Final Settlement Statement Modal */}
      {viewSettlement &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !actionLoading) setViewSettlement(null);
            }}
          >
            <div
              className="erp-modal hrm-edit-modal"
              style={{ maxWidth: 760, width: '96vw' }}
              role="dialog"
              aria-modal="true"
            >
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(
                      viewSettlement.exit.employee?.firstName,
                      viewSettlement.exit.employee?.lastName,
                    )}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Full &amp; Final Settlement Statement</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewSettlement.fnf.settlementNumber}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="erp-btn erp-btn-sm erp-btn-secondary"
                    onClick={() => window.print()}
                  >
                    Print
                  </button>
                  <button
                    type="button"
                    className="erp-modal-close"
                    disabled={Boolean(actionLoading)}
                    onClick={() => setViewSettlement(null)}
                    aria-label="Close modal"
                  >
                    <XIcon size={18} />
                  </button>
                </div>
              </div>

              <div className="hrm-edit-body">
                {modalError && (
                  <div className="hrm-modal-error" role="alert">
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="hrm-payroll-meta-grid">
                  <div>
                    <div className="hrm-contact-phone">Employee</div>
                    <strong>
                      {viewSettlement.exit.employee?.firstName}{' '}
                      {viewSettlement.exit.employee?.lastName}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Employee Code</div>
                    <strong>{viewSettlement.exit.employee?.employeeNumber || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Last Working Day</div>
                    <strong>
                      {formatIndianDate(
                        viewSettlement.exit.approvedLastDay || viewSettlement.exit.requestedLastDay,
                      )}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Final Month Worked</div>
                    <strong>{viewSettlement.fnf.workedDaysInFinalMonth} days</strong>
                  </div>
                </div>

                <div className="hrm-payroll-panel" style={{ marginBottom: 14 }}>
                  <table className="hrm-data-table">
                    <thead>
                      <tr>
                        <th>Earnings Component</th>
                        <th className="is-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          Pending Salary ({viewSettlement.fnf.workedDaysInFinalMonth} final month
                          days)
                        </td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.pendingSalary)}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          Leave Encashment ({viewSettlement.fnf.leaveEncashmentDays} EL/PL days)
                        </td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.leaveEncashmentAmount)}
                        </td>
                      </tr>
                      <tr>
                        <td>Gratuity Payable (Code on Social Security, 2020)</td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.gratuityPayable)}
                        </td>
                      </tr>
                      <tr>
                        <td>Unpaid Statutory Bonus / Incentives</td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.bonusPayable)}
                        </td>
                      </tr>
                      <tr>
                        <td>Reimbursements &amp; Other Earnings</td>
                        <td className="is-right">
                          {formatInr(
                            viewSettlement.fnf.reimbursementsPayable +
                              viewSettlement.fnf.otherEarnings,
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Gross Payable Dues</strong>
                        </td>
                        <td className="is-right">
                          <strong>{formatInr(viewSettlement.fnf.grossPayable)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="hrm-payroll-panel" style={{ marginBottom: 14 }}>
                  <table className="hrm-data-table">
                    <thead>
                      <tr>
                        <th>Recoveries &amp; Deductions</th>
                        <th className="is-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          Notice Period Shortfall Recovery (
                          {viewSettlement.exit.noticeShortfallDays} days)
                        </td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.noticeShortfallRecovery)}
                        </td>
                      </tr>
                      <tr>
                        <td>Loan &amp; Salary Advance Recovery</td>
                        <td className="is-right">
                          {formatInr(viewSettlement.fnf.loanAdvanceRecovery)}
                        </td>
                      </tr>
                      <tr>
                        <td>Statutory Deductions (EPF / PT / Other)</td>
                        <td className="is-right">
                          {formatInr(
                            viewSettlement.fnf.statutoryDeductions +
                              viewSettlement.fnf.otherDeductions,
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="hrm-payroll-summary-box">
                  <div className="hrm-payroll-summary-meta">
                    <div>
                      Status: <strong>{viewSettlement.fnf.status}</strong>
                    </div>
                    {viewSettlement.fnf.status === 'PAID' && (
                      <div>
                        Settled on{' '}
                        {viewSettlement.fnf.paymentDate
                          ? formatIndianDate(viewSettlement.fnf.paymentDate)
                          : 'Recorded'}{' '}
                        · Ref: <strong>{viewSettlement.fnf.paymentReference}</strong>
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="hrm-payroll-summary-net-label">Net Full &amp; Final Payable</div>
                    <div className="hrm-payroll-summary-net-val">
                      {formatInr(viewSettlement.fnf.netSettlementAmount)}
                    </div>
                  </div>
                </div>
              </div>

              {viewSettlement.fnf.status !== 'PAID' ? (
                <div className="hrm-edit-footer" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <input
                    className="hrm-form-control"
                    style={{ width: 240, maxWidth: '100%' }}
                    placeholder="NEFT / UTR Payment Reference"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      disabled={Boolean(actionLoading)}
                      onClick={handleRecomputeFnf}
                    >
                      {actionLoading === 'recompute' ? 'Recomputing...' : 'Recompute'}
                    </button>
                    <button
                      type="button"
                      className="erp-btn erp-btn-primary"
                      disabled={Boolean(actionLoading)}
                      onClick={handleMarkFnfPaid}
                    >
                      <CheckIcon size={14} />
                      <span>
                        {actionLoading === 'pay' ? 'Processing...' : 'Mark F&F Paid & Close Exit'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    onClick={() => setViewSettlement(null)}
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}

      {/* Relieving & Experience Certificate Draft Modal */}
      {letterModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLetterModal(null);
            }}
          >
            <div
              className="erp-modal hrm-edit-modal"
              style={{ maxWidth: 660, width: '96vw' }}
              role="dialog"
              aria-modal="true"
            >
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Relieving &amp; Experience Certificate</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {letterModal.employee?.firstName} {letterModal.employee?.lastName} ·{' '}
                        {letterModal.employee?.employeeNumber}
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="erp-btn erp-btn-sm erp-btn-secondary"
                    onClick={() => window.print()}
                  >
                    Print
                  </button>
                  <button
                    type="button"
                    className="erp-modal-close"
                    onClick={() => setLetterModal(null)}
                    aria-label="Close modal"
                  >
                    <XIcon size={18} />
                  </button>
                </div>
              </div>
              <div className="hrm-edit-body" style={{ fontSize: 13.5, lineHeight: 1.75 }}>
                <div className="hrm-lifecycle-note" style={{ marginBottom: 16 }}>
                  <strong>TO WHOMSOEVER IT MAY CONCERN</strong>
                </div>
                <p style={{ marginTop: 0 }}>
                  This is to certify that{' '}
                  <strong>
                    {letterModal.employee?.firstName} {letterModal.employee?.lastName}
                  </strong>{' '}
                  (Employee Code: <strong>{letterModal.employee?.employeeNumber}</strong>) was
                  employed with our organization
                  {getDesignationLabel(letterModal.employee)
                    ? ` as ${getDesignationLabel(letterModal.employee)}`
                    : ''}
                  {letterModal.employee?.department?.name
                    ? ` in the ${letterModal.employee.department.name} department`
                    : ''}
                  .
                </p>
                <div className="hrm-payroll-meta-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <div className="hrm-contact-phone">Date of Joining</div>
                    <strong>
                      {letterModal.employee?.joiningDate
                        ? formatIndianDate(letterModal.employee.joiningDate)
                        : 'On Record'}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Relieving / Last Working Date</div>
                    <strong>
                      {formatIndianDate(letterModal.approvedLastDay || letterModal.requestedLastDay)}
                    </strong>
                  </div>
                </div>
                <p style={{ marginBottom: 0 }}>
                  During their tenure, they discharged their responsibilities diligently and have
                  been formally relieved of all duties effective close of business hours on their
                  last working day, with all company assets and Full &amp; Final clearance recorded.
                </p>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setLetterModal(null)}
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
