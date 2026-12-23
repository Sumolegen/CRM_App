import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmEmployee,
  HrmLeaveRequest,
  HrmLeaveBalance,
  HrmLeaveType,
  HrmHoliday,
} from '../../../types/hrm.types';
import { INDIAN_STATES, formatIndianDate, formatInr } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckIcon,
  XIcon,
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  TrashIcon,
  SlidersIcon,
  DollarSignIcon,
} from '../../../components/common/Icons';

type LeaveTab = 'requests' | 'balances' | 'types' | 'holidays';

const getInitials = (name?: string) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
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

export const LeaveManagementPage: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const [activeTab, setActiveTab] = useState<LeaveTab>('requests');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [requests, setRequests] = useState<HrmLeaveRequest[]>([]);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrmLeaveType[]>([]);
  const [holidays, setHolidays] = useState<HrmHoliday[]>([]);
  const [year, setYear] = useState(currentYear);
  const [yearInput, setYearInput] = useState(String(currentYear));
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Apply leave modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    employeeId: '',
    leaveType: 'CL',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    isHalfDay: false,
    halfDaySession: 'FIRST_HALF',
    reason: '',
  });

  // Holiday modal
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: `${currentYear}-01-26`,
    state: 'ALL',
    holidayType: 'STATE' as HrmHoliday['holidayType'],
    isOptional: false,
  });

  // Encashment modal
  const [showEncashModal, setShowEncashModal] = useState(false);
  const [encashForm, setEncashForm] = useState({ employeeId: '', leaveTypeId: '', days: '5' });

  // Auto-dismiss success toast after 5s
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) {
        setError(null);
      }
      const [reqRes, balRes, typeRes, holRes, empRes] = await Promise.all([
        hrmService.getLeaveRequests(),
        hrmService.getLeaveBalances({ year }).catch(() => ({ data: [] })),
        hrmService.getLeaveTypes().catch(() => ({ data: [] })),
        hrmService.getHolidays({ year }).catch(() => ({ data: [] })),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setRequests(reqRes?.data || []);
      setBalances((balRes as any)?.data || []);
      setLeaveTypes((typeRes as any)?.data || []);
      setHolidays((holRes as any)?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load leave management data'));
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const runAction = useCallback(
    async (key: string, fn: () => Promise<string>, fallbackErr: string) => {
      if (actionLoading) return;
      try {
        setActionLoading(key);
        setError(null);
        const msg = await fn();
        setSuccess(msg);
        await loadData({ preserveMessages: true });
      } catch (err: any) {
        setSuccess(null);
        setError(getErrorMessage(err, fallbackErr));
      } finally {
        setActionLoading(null);
      }
    },
    [actionLoading, loadData],
  );

  const handleYearChange = (raw: string) => {
    setYearInput(raw);
    if (/^\d{4}$/.test(raw)) {
      const parsed = Number(raw);
      if (parsed >= 2000 && parsed <= 2100) {
        setYear(parsed);
      }
    }
  };

  const handleYearBlur = () => {
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
      setYear(parsed);
      setYearInput(String(parsed));
    } else {
      setYearInput(String(year));
    }
  };

  const openLeaveModal = () => {
    setModalError(null);
    setLeaveForm({
      ...leaveForm,
      employeeId: leaveForm.employeeId || employees[0]?.id || '',
      leaveType: leaveTypes.find((lt) => lt.code === leaveForm.leaveType)?.code || leaveTypes[0]?.code || 'CL',
    });
    setShowLeaveModal(true);
  };

  const openHolidayModal = () => {
    setModalError(null);
    setHolidayForm({
      name: '',
      date: `${year}-01-26`,
      state: 'ALL',
      holidayType: 'STATE',
      isOptional: false,
    });
    setShowHolidayModal(true);
  };

  const openEncashModal = () => {
    setModalError(null);
    setEncashForm({
      employeeId: employees[0]?.id || '',
      leaveTypeId: leaveTypes.find((t) => t.encashmentAllowed)?.id || leaveTypes[0]?.id || '',
      days: '5',
    });
    setShowEncashModal(true);
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.submitLeaveRequest({
        employeeId: leaveForm.employeeId,
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.isHalfDay ? leaveForm.startDate : leaveForm.endDate,
        isHalfDay: leaveForm.isHalfDay,
        halfDaySession: leaveForm.isHalfDay ? leaveForm.halfDaySession : undefined,
        reason: leaveForm.reason,
      });
      setSuccess('Leave application submitted (working days calculated automatically)');
      setShowLeaveModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit leave request'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.createHoliday(holidayForm);
      setSuccess(`Holiday "${holidayForm.name}" added`);
      setShowHolidayModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to add holiday'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleEncash = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      const res = await hrmService.encashLeave({
        employeeId: encashForm.employeeId,
        leaveTypeId: encashForm.leaveTypeId,
        year,
        days: Number(encashForm.days),
      });
      setSuccess(
        `Encashed ${res.encashedDays} day(s) — Estimated payout: ${formatInr(res.encashmentAmount)}`,
      );
      setShowEncashModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Encashment failed'));
    } finally {
      setModalLoading(false);
    }
  };

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'PENDING').length,
    [requests],
  );

  const encashableLeaveTypes = useMemo(
    () => leaveTypes.filter((lt) => lt.encashmentAllowed),
    [leaveTypes],
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const mQ =
        !q ||
        (r.employeeName || '').toLowerCase().includes(q) ||
        r.leaveType.toLowerCase().includes(q) ||
        (r.reason || '').toLowerCase().includes(q);
      const mS = statusFilter === 'ALL' || r.status === statusFilter;
      return mQ && mS;
    });
  }, [requests, search, statusFilter]);

  const busy = actionLoading !== null;

  return (
    <HrmLayout
      title="Indian Leave Policies, Balances & Holiday Calendar"
      subtitle="Manage CL/SL/EL/PL/ML (26 weeks)/PTL/CO/LWP, automatic holiday exclusion, monthly accrual, carry-forward & encashment"
      activeTab="leave-management"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={openLeaveModal}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Apply Leave</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading || busy}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* KPI Summary Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Leave Requests</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{requests.length}</div>
          <div className="hrm-kpi-sub">Total applications</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Pending Approval</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{pendingCount}</div>
          <div className="hrm-kpi-sub">Awaiting manager review</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#0d9488',
            ['--kpi-accent-soft' as any]: 'rgba(13, 148, 136, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Leave Policies</span>
            <span className="hrm-kpi-icon-box">
              <SlidersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{leaveTypes.length}</div>
          <div className="hrm-kpi-sub">Active statutory &amp; policy types</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Holidays ({year})</span>
            <span className="hrm-kpi-icon-box">
              <CalendarIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{holidays.length}</div>
          <div className="hrm-kpi-sub">National &amp; state calendar</div>
        </div>
      </div>

      {/* Unified Segmented Tabs & Filters Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="Leave management views">
          {([
            ['requests', 'Requests', requests.length],
            ['balances', 'Leave Balances', balances.length],
            ['types', 'Leave Policies', leaveTypes.length],
            ['holidays', 'Holiday Calendar', holidays.length],
          ] as [LeaveTab, string, number][]).map(([k, label, count]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={activeTab === k}
              className={`hrm-segmented-tab ${activeTab === k ? 'is-active' : ''}`}
              onClick={() => setActiveTab(k)}
            >
              <span>{label}</span>
              <span className="hrm-segmented-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="hrm-toolbar-controls">
          {activeTab === 'requests' && (
            <>
              <div className="hrm-search-field" style={{ minWidth: 210 }}>
                <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="hrm-search-field-input"
                  placeholder="Search requests..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search leave requests"
                />
                {search && (
                  <button
                    type="button"
                    className="hrm-search-clear-btn"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
              <select
                className="hrm-filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </>
          )}

          {(activeTab === 'balances' || activeTab === 'holidays') && (
            <input
              type="number"
              min={2000}
              max={2100}
              className="hrm-form-control"
              style={{ width: 96 }}
              value={yearInput}
              onChange={(e) => handleYearChange(e.target.value)}
              onBlur={handleYearBlur}
              aria-label="Calendar year"
            />
          )}
        </div>
      </div>

      {/* LEAVE REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Leave Code</th>
                  <th>Period</th>
                  <th>Working Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="hrm-table-empty">
                      Loading leave requests...
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="hrm-table-empty">
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(r.employeeName || r.employeeId)}
                          </span>
                          <span className="hrm-emp-name">{r.employeeName || r.employeeId}</span>
                        </div>
                      </td>
                      <td>
                        <span className="hrm-id-badge">{r.leaveType}</span>
                        {r.isHalfDay && (
                          <span style={{ fontSize: 11, marginLeft: 6, color: '#64748b', fontWeight: 600 }}>
                            Half Day
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="hrm-cell-text" style={{ whiteSpace: 'nowrap' }}>
                          {formatIndianDate(r.startDate)} → {formatIndianDate(r.endDate)}
                        </span>
                      </td>
                      <td>
                        <span className="hrm-salary-val">{r.totalDays} day(s)</span>
                      </td>
                      <td>{r.reason || '—'}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            r.status === 'APPROVED'
                              ? 'is-active'
                              : r.status === 'REJECTED' || r.status === 'CANCELLED'
                                ? 'is-terminated'
                                : 'is-leave'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {r.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-edit"
                                title="Approve"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    `approve-${r.id}`,
                                    async () => {
                                      await hrmService.approveLeave(r.id);
                                      return 'Leave approved & balance deducted';
                                    },
                                    'Failed to approve leave request',
                                  )
                                }
                              >
                                <CheckIcon size={14} />
                              </button>
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-danger"
                                title="Reject"
                                disabled={busy}
                                onClick={() => {
                                  const reason = window.prompt('Rejection reason:');
                                  if (reason === null) return;
                                  runAction(
                                    `reject-${r.id}`,
                                    async () => {
                                      await hrmService.rejectLeave(
                                        r.id,
                                        reason.trim() || 'Project coverage required',
                                      );
                                      return 'Leave rejected';
                                    },
                                    'Failed to reject leave request',
                                  );
                                }}
                              >
                                <XIcon size={14} />
                              </button>
                            </>
                          )}
                          {(r.status === 'PENDING' || r.status === 'APPROVED') && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `cancel-${r.id}`,
                                  async () => {
                                    await hrmService.cancelLeave(r.id);
                                    return 'Leave cancelled & balance restored';
                                  },
                                  'Failed to cancel leave request',
                                )
                              }
                            >
                              {actionLoading === `cancel-${r.id}` ? 'Cancelling...' : 'Cancel'}
                            </button>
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

      {/* BALANCES TAB */}
      {activeTab === 'balances' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'allocate',
                    async () => {
                      const res = await hrmService.allocateLeaveBalances({ year });
                      return res?.message || `Allocated quotas for ${year}`;
                    },
                    `Failed to allocate quotas for ${year}`,
                  )
                }
              >
                {actionLoading === 'allocate' && <RefreshCwIcon size={14} className="icon-spin" />}
                <span>
                  {actionLoading === 'allocate'
                    ? `Allocating ${year}...`
                    : `Allocate ${year} Quotas`}
                </span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'accrue',
                    async () => {
                      const res = await hrmService.runLeaveAccrual({
                        year,
                        month: new Date().getMonth() + 1,
                      });
                      return res?.message || 'Monthly EL accrual done';
                    },
                    'Failed to run monthly accrual',
                  )
                }
              >
                {actionLoading === 'accrue' ? (
                  <RefreshCwIcon size={14} className="icon-spin" />
                ) : (
                  <SlidersIcon size={14} />
                )}
                <span>
                  {actionLoading === 'accrue' ? 'Running Accrual...' : 'Run Monthly Accrual'}
                </span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'carry-forward',
                    async () => {
                      const res = await hrmService.runLeaveCarryForward({
                        fromYear: year - 1,
                        toYear: year,
                      });
                      return res?.message || 'Carry forward completed';
                    },
                    `Failed to carry forward balances (${year - 1} → ${year})`,
                  )
                }
              >
                {actionLoading === 'carry-forward' && (
                  <RefreshCwIcon size={14} className="icon-spin" />
                )}
                <span>
                  {actionLoading === 'carry-forward'
                    ? 'Carrying Forward...'
                    : `Carry Forward ${year - 1} → ${year}`}
                </span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                disabled={busy}
                onClick={openEncashModal}
              >
                <DollarSignIcon size={14} />
                <span>Encash Earned Leave</span>
              </button>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th className="is-right">Allocated</th>
                    <th className="is-right">Accrued</th>
                    <th className="is-right">Carried Fwd</th>
                    <th className="is-right">Used</th>
                    <th className="is-right">Pending</th>
                    <th className="is-right">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="hrm-table-empty">
                        Click &quot;Allocate {year} Quotas&quot; to initialize annual leave balances for active staff.
                      </td>
                    </tr>
                  ) : (
                    balances.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <div className="hrm-emp-cell">
                            <span className="hrm-emp-avatar" aria-hidden="true">
                              {getInitials(b.employeeName || b.employeeNumber || b.employeeId)}
                            </span>
                            <span className="hrm-emp-name">
                              {b.employeeName || b.employeeNumber || b.employeeId}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="hrm-id-badge">{b.leaveTypeCode}</span>{' '}
                          <span className="hrm-cell-text">{b.leaveTypeName}</span>
                        </td>
                        <td className="is-right">{b.allocated}</td>
                        <td className="is-right">{b.accrued}</td>
                        <td className="is-right">{b.carriedForward}</td>
                        <td className="is-right">{b.used}</td>
                        <td className="is-right">{b.pending}</td>
                        <td className="is-right">
                          <span className="hrm-salary-val" style={{ color: '#059669' }}>
                            {b.available ?? b.balance}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* LEAVE POLICIES TAB */}
      {activeTab === 'types' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Leave Policy Name</th>
                  <th>Annual Quota</th>
                  <th>Accrual</th>
                  <th>Carry Forward</th>
                  <th>Encashable</th>
                  <th>Applicability</th>
                </tr>
              </thead>
              <tbody>
                {leaveTypes.map((lt) => (
                  <tr key={lt.id}>
                    <td>
                      <span className="hrm-id-badge">{lt.code}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{lt.name}</span>
                        <span className="hrm-contact-phone">{lt.description || ''}</span>
                      </div>
                    </td>
                    <td>
                      <span className="hrm-salary-val">{lt.annualQuota} days</span>
                    </td>
                    <td>{lt.accrualFrequency}</td>
                    <td>{lt.carryForwardAllowed ? `Up to ${lt.maxCarryForwardDays}d` : 'Lapses'}</td>
                    <td>{lt.encashmentAllowed ? `Up to ${lt.maxEncashmentDays}d` : 'No'}</td>
                    <td>
                      <span className={`hrm-status-pill ${lt.isPaid ? 'is-active' : 'is-inactive'}`}>
                        {lt.isPaid ? 'Paid' : 'Unpaid (LWP)'}
                      </span>
                      <span className="hrm-contact-phone" style={{ marginLeft: 8 }}>
                        {lt.applicableGender}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HOLIDAY CALENDAR TAB */}
      {activeTab === 'holidays' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                disabled={busy}
                onClick={openHolidayModal}
              >
                <CalendarIcon size={15} />
                <span>Add Holiday</span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'seed-holidays',
                    async () => {
                      const res = await hrmService.seedIndianHolidays({ year });
                      return res?.message || `Seeded holidays for ${year}`;
                    },
                    `Failed to seed holidays for ${year}`,
                  )
                }
              >
                {actionLoading === 'seed-holidays' && (
                  <RefreshCwIcon size={14} className="icon-spin" />
                )}
                <span>
                  {actionLoading === 'seed-holidays'
                    ? 'Seeding Holidays...'
                    : `Seed ${year} National & State Holidays`}
                </span>
              </button>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Occasion</th>
                    <th>State</th>
                    <th>Type</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {holidays.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="hrm-table-empty">
                        No holidays scheduled for {year}.
                      </td>
                    </tr>
                  ) : (
                    holidays.map((h) => (
                      <tr key={h.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatIndianDate(h.date)}</td>
                        <td className="hrm-emp-name">{h.name}</td>
                        <td>{h.state}</td>
                        <td>
                          <span className="hrm-type-badge">{h.holidayType}</span>
                        </td>
                        <td className="is-right">
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-danger"
                            title="Remove holiday"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                `del-hol-${h.id}`,
                                async () => {
                                  await hrmService.deleteHoliday(h.id);
                                  return 'Holiday removed';
                                },
                                'Failed to remove holiday',
                              )
                            }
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
        </>
      )}

      {/* Floating Feedback Toast (always visible regardless of scroll position) */}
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

      {/* APPLY LEAVE MODAL */}
      {showLeaveModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowLeaveModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <CalendarIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Apply for Leave</h2>
                    <div className="hrm-profile-meta">
                      <span>Working days are calculated excluding holidays</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowLeaveModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleApplyLeave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Employee *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={leaveForm.employeeId}
                        onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                      >
                        <option value="">Select Employee</option>
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.firstName} {e.lastName} ({e.employeeNumber})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Leave Type *</label>
                      <select
                        className="hrm-form-control"
                        value={leaveForm.leaveType}
                        onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                      >
                        {leaveTypes.map((lt) => (
                          <option key={lt.id} value={lt.code}>
                            {lt.code} — {lt.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={leaveForm.isHalfDay}
                        onChange={(e) => setLeaveForm({ ...leaveForm, isHalfDay: e.target.checked })}
                      />
                      <span>Apply for Half-Day Leave (0.5 day)</span>
                    </label>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">
                          {leaveForm.isHalfDay ? 'Leave Date *' : 'From Date *'}
                        </label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={leaveForm.startDate}
                          onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                        />
                      </div>
                      {leaveForm.isHalfDay ? (
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Session</label>
                          <select
                            className="hrm-form-control"
                            value={leaveForm.halfDaySession}
                            onChange={(e) =>
                              setLeaveForm({ ...leaveForm, halfDaySession: e.target.value })
                            }
                          >
                            <option value="FIRST_HALF">First Half (Forenoon)</option>
                            <option value="SECOND_HALF">Second Half (Afternoon)</option>
                          </select>
                        </div>
                      ) : (
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">To Date *</label>
                          <input
                            type="date"
                            className="hrm-form-control"
                            required
                            value={leaveForm.endDate}
                            onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                          />
                        </div>
                      )}
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Reason</label>
                      <textarea
                        className="hrm-form-textarea"
                        value={leaveForm.reason}
                        onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                        placeholder="Brief reason for leave request..."
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setShowLeaveModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{modalLoading ? 'Submitting...' : 'Submit Application'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ADD HOLIDAY MODAL */}
      {showHolidayModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowHolidayModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <CalendarIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Add National / State Holiday</h2>
                    <div className="hrm-profile-meta">
                      <span>Excluded automatically from leave working days</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowHolidayModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateHoliday} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Holiday Name *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={holidayForm.name}
                        onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
                        placeholder="Pongal / Karnataka Rajyotsava"
                      />
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={holidayForm.date}
                          onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Applicable State</label>
                        <select
                          className="hrm-form-control"
                          value={holidayForm.state}
                          onChange={(e) => setHolidayForm({ ...holidayForm, state: e.target.value })}
                        >
                          <option value="ALL">ALL (Pan-India)</option>
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Holiday Type</label>
                      <select
                        className="hrm-form-control"
                        value={holidayForm.holidayType}
                        onChange={(e) =>
                          setHolidayForm({ ...holidayForm, holidayType: e.target.value as any })
                        }
                      >
                        <option value="NATIONAL">National Holiday</option>
                        <option value="STATE">State Public Holiday</option>
                        <option value="FESTIVAL">Festival Holiday</option>
                        <option value="RESTRICTED">Restricted / Optional</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setShowHolidayModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{modalLoading ? 'Adding...' : 'Add Holiday'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ENCASH LEAVE MODAL */}
      {showEncashModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowEncashModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Encash Earned / Privilege Leave</h2>
                    <div className="hrm-profile-meta">
                      <span>Compute estimated payout for eligible leave balance ({year})</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowEncashModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleEncash} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Employee *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={encashForm.employeeId}
                        onChange={(e) => setEncashForm({ ...encashForm, employeeId: e.target.value })}
                      >
                        <option value="">Select Employee</option>
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.firstName} {e.lastName} ({e.employeeNumber})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Encashable Leave Type *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={encashForm.leaveTypeId}
                        onChange={(e) =>
                          setEncashForm({ ...encashForm, leaveTypeId: e.target.value })
                        }
                      >
                        {encashableLeaveTypes.length === 0 ? (
                          <option value="">No encashable leave policies configured</option>
                        ) : (
                          encashableLeaveTypes.map((lt) => (
                            <option key={lt.id} value={lt.id}>
                              {lt.code} — {lt.name} (max {lt.maxEncashmentDays}d)
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Days to Encash *</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        className="hrm-form-control"
                        required
                        value={encashForm.days}
                        onChange={(e) => setEncashForm({ ...encashForm, days: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setShowEncashModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="erp-btn erp-btn-primary"
                    disabled={modalLoading || encashableLeaveTypes.length === 0}
                  >
                    {modalLoading && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{modalLoading ? 'Processing...' : 'Compute & Encash'}</span>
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
