import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { useAuth } from '../../../context/AuthContext';
import { hrmService } from '../../../services/hrm.service';
import type { HrmMaternityCase, HrmEmployee } from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  LockIcon,
  CheckIcon,
  XIcon,
  FileTextIcon,
  CheckCircleIcon,
  ClockIcon,
  UsersIcon,
  CalendarIcon,
} from '../../../components/common/Icons';

const CATEGORY_LABELS: Record<string, string> = {
  FIRST_TWO_CHILDREN: 'First 2 Surviving Children (26 Weeks)',
  THIRD_OR_SUBSEQUENT: '3rd or Subsequent Child (12 Weeks)',
  ADOPTING_MOTHER: 'Adopting Mother (Child < 3m · 12 Weeks)',
  COMMISSIONING_MOTHER: 'Commissioning Mother (12 Weeks)',
  MISCARRIAGE: 'Miscarriage / Medical Termination (6 Weeks)',
};

const getInitials = (first?: string | null, last?: string | null) => {
  const f = (first || '').trim();
  const l = (last || '').trim();
  if (!f && !l) return 'EM';
  return `${f[0] || ''}${l[0] || f[1] || ''}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const MaternityPage: React.FC = () => {
  const { user } = useAuth();
  const roleName = String(
    typeof user?.role === 'string' ? user.role : user?.role?.name || '',
  ).toUpperCase();
  const isAdminLogin =
    roleName === 'ADMIN' || roleName === 'SUPER_ADMIN' || roleName === 'HR_ADMIN';

  const [cases, setCases] = useState<HrmMaternityCase[]>([]);
  const [scope, setScope] = useState<string>('');
  const [summary, setSummary] = useState<any>({});
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    claimCategory: 'FIRST_TWO_CHILDREN',
    expectedDeliveryDate: '',
    leaveStartDate: new Date().toISOString().split('T')[0],
    daysWorkedLast12M: '220',
    medicalBonusAmount: '3500',
    notes: '',
  });

  const [statusModal, setStatusModal] = useState<HrmMaternityCase | null>(null);
  const [statusForm, setStatusForm] = useState({
    status: 'APPROVED',
    actualDeliveryDate: '',
    actualReturnDate: '',
    notes: '',
  });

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
        const [matRes, empRes] = await Promise.all([
          hrmService.getMaternityCases(statusFilter !== 'ALL' ? { status: statusFilter } : undefined),
          hrmService.getEmployees().catch(() => ({ data: [] })),
        ]);
        setCases(matRes.data || []);
        setScope(matRes.restrictedScope || 'SELF_ONLY');
        setSummary(matRes.summary || {});
        setEmployees((empRes as any).data || []);
      } catch (err: any) {
        setError(
          getErrorMessage(
            err,
            'Restricted Access: Maternity Benefit cases are viewable only by authorised HR Officers or the employee.',
          ),
        );
      } finally {
        setLoading(false);
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.applyMaternityCase({
        employeeId: form.employeeId || undefined,
        claimCategory: form.claimCategory,
        expectedDeliveryDate: form.expectedDeliveryDate || undefined,
        leaveStartDate: form.leaveStartDate,
        daysWorkedLast12M: form.daysWorkedLast12M ? Number(form.daysWorkedLast12M) : undefined,
        medicalBonusAmount: Number(form.medicalBonusAmount || 3500),
        notes: form.notes || undefined,
      });
      setSuccess('Maternity Benefit application logged with statutory eligibility & wage check');
      setShowApplyModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to apply for Maternity Benefit'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModal) return;
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.updateMaternityStatus(statusModal.id, {
        status: statusForm.status,
        actualDeliveryDate: statusForm.actualDeliveryDate || undefined,
        actualReturnDate: statusForm.actualReturnDate || undefined,
        notes: statusForm.notes || undefined,
      });
      setSuccess(`Updated Maternity Case status to ${statusForm.status}`);
      setStatusModal(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to update Maternity Case'));
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <HrmLayout
      title="Maternity Benefits (Act 1961 / Amendment 2017)"
      activeTab="maternity"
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
              setShowApplyModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Apply Maternity Benefit</span>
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
      {/* Privacy banner visible only for non-admin logins */}
      {!isAdminLogin && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '11px 16px',
            borderRadius: 12,
            background: '#fef3c7',
            border: '1px solid #f59e0b',
            fontSize: 13,
            color: '#78350f',
          }}
        >
          <LockIcon size={16} />
          <span>
            <strong>Privacy &amp; Restricted Access ({scope || 'ENFORCED'}):</strong> Maternity Benefit records are shielded from general managers, peers, and unauthorised roles under Indian statutory privacy norms.
          </span>
        </div>
      )}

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
            <span className="hrm-kpi-label">Total Cases</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{summary.total ?? cases.length}</div>
          <div className="hrm-kpi-sub">All maternity benefit claims</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Statutorily Eligible (≥ 80d)</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{summary.eligibleCount ?? 0}</div>
          <div className="hrm-kpi-sub">Verified service threshold</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Active / On Leave</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{summary.activeOnLeave ?? 0}</div>
          <div className="hrm-kpi-sub">Currently on maternity leave</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Returned to Work</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{summary.returnedToWork ?? 0}</div>
          <div className="hrm-kpi-sub">Completed leave window</div>
        </div>
      </div>

      {/* Unified Entitlements & Status Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="hrm-count-pill">26 wks · 1st 2 Children</span>
          <span className="hrm-count-pill">12 wks · 3rd+ / Adoptive / Commissioning</span>
          <span className="hrm-count-pill">₹3,500 Medical Bonus</span>
        </div>

        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="APPLIED">Applied</option>
            <option value="APPROVED">Approved</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="RETURNED">Returned to Work</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <span className="hrm-count-pill">{cases.length} cases</span>
        </div>
      </div>

      {/* Maternity Cases Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Statutory Category</th>
                <th>Days Worked / Eligible</th>
                <th>Leave Window</th>
                <th className="is-right">Benefit Est. (+Bonus)</th>
                <th>Return Date</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading Maternity Benefit cases...
                  </td>
                </tr>
              ) : cases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No Maternity Benefit cases accessible for your account.
                  </td>
                </tr>
              ) : (
                cases.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="hrm-emp-cell">
                        <span className="hrm-emp-avatar" aria-hidden="true">
                          {getInitials(c.employee?.firstName, c.employee?.lastName)}
                        </span>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">
                            {c.employee?.firstName} {c.employee?.lastName}
                          </span>
                          <span className="hrm-contact-phone">
                            {c.employee?.employeeNumber} · {c.employee?.branch?.state || 'India'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">
                          {CATEGORY_LABELS[c.claimCategory] || c.claimCategory}
                        </span>
                        <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                          {c.entitlementWeeks} weeks paid leave
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="hrm-cell-text">{c.daysWorkedLast12M} days</span>
                        <span
                          className={`hrm-status-pill ${c.isEligible ? 'is-active' : 'is-terminated'}`}
                        >
                          {c.isEligible ? 'ELIGIBLE' : '< 80 DAYS'}
                        </span>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatIndianDate(c.leaveStartDate)} → {formatIndianDate(c.leaveEndDate)}
                    </td>
                    <td className="is-right">
                      <div className="hrm-contact-cell" style={{ alignItems: 'flex-end' }}>
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(c.benefitAmountEstimate)}
                        </span>
                        <span className="hrm-contact-phone">
                          Incl. {formatInr(c.medicalBonusAmount)} bonus
                        </span>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {c.actualReturnDate
                        ? formatIndianDate(c.actualReturnDate)
                        : c.expectedDeliveryDate
                          ? `EDD: ${formatIndianDate(c.expectedDeliveryDate)}`
                          : '—'}
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          c.status === 'RETURNED' || c.status === 'APPROVED'
                            ? 'is-active'
                            : c.status === 'REJECTED'
                              ? 'is-terminated'
                              : 'is-leave'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={() => {
                          setModalError(null);
                          setStatusForm({
                            status:
                              c.status === 'APPLIED'
                                ? 'APPROVED'
                                : c.status === 'APPROVED'
                                  ? 'ON_LEAVE'
                                  : 'RETURNED',
                            actualDeliveryDate: c.actualDeliveryDate
                              ? c.actualDeliveryDate.split('T')[0]
                              : '',
                            actualReturnDate: c.actualReturnDate
                              ? c.actualReturnDate.split('T')[0]
                              : '',
                            notes: c.notes || '',
                          });
                          setStatusModal(c);
                        }}
                      >
                        <CheckIcon size={13} />
                        <span>Update</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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

      {/* Apply Maternity Benefit Modal */}
      {showApplyModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowApplyModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <CalendarIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Apply for Maternity Benefit Claim</h2>
                    <div className="hrm-profile-meta">
                      <span>Maternity Benefit Act, 1961 (Amended 2017)</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowApplyModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleApply} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Employee (if Officer)</label>
                        <select
                          className="hrm-form-control"
                          value={form.employeeId}
                          onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                        >
                          <option value="">Self (Logged-in Employee)</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.employeeNumber} — {emp.firstName} {emp.lastName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Statutory Category *</label>
                        <select
                          className="hrm-form-control"
                          value={form.claimCategory}
                          onChange={(e) => setForm({ ...form, claimCategory: e.target.value })}
                        >
                          {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Expected Delivery Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.expectedDeliveryDate}
                          onChange={(e) =>
                            setForm({ ...form, expectedDeliveryDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Maternity Leave Start *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={form.leaveStartDate}
                          onChange={(e) => setForm({ ...form, leaveStartDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Days Worked in Last 12M</label>
                        <input
                          type="number"
                          min="0"
                          max="365"
                          className="hrm-form-control"
                          value={form.daysWorkedLast12M}
                          onChange={(e) => setForm({ ...form, daysWorkedLast12M: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Medical Bonus Sec 8 (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={form.medicalBonusAmount}
                          onChange={(e) => setForm({ ...form, medicalBonusAmount: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Doctor Certificate / Confidential Notes</label>
                      <textarea
                        className="hrm-form-textarea"
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                        placeholder="Optional medical certificate reference or officer notes..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setShowApplyModal(false)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Submitting...' : 'Submit Confidential Claim'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Update Status Modal */}
      {statusModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setStatusModal(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(statusModal.employee?.firstName, statusModal.employee?.lastName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Update Maternity Case</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {statusModal.employee?.firstName} {statusModal.employee?.lastName}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setStatusModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleUpdateStatus} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Workflow Status *</label>
                      <select
                        className="hrm-form-control"
                        value={statusForm.status}
                        onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                      >
                        <option value="APPROVED">Approved (Paid Maternity)</option>
                        <option value="ON_LEAVE">On Maternity Leave</option>
                        <option value="RETURNED">Returned to Work</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Actual Delivery Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={statusForm.actualDeliveryDate}
                          onChange={(e) =>
                            setStatusForm({ ...statusForm, actualDeliveryDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Actual Return Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={statusForm.actualReturnDate}
                          onChange={(e) =>
                            setStatusForm({ ...statusForm, actualReturnDate: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Officer Remarks</label>
                      <textarea
                        className="hrm-form-textarea"
                        value={statusForm.notes}
                        onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })}
                        placeholder="Optional approval or return-to-work remarks..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setStatusModal(null)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Saving...' : 'Save Update'}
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
