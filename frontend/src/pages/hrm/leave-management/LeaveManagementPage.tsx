import React, { useEffect, useState, useCallback, useMemo } from 'react';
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

export const LeaveManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LeaveTab>('requests');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [requests, setRequests] = useState<HrmLeaveRequest[]>([]);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrmLeaveType[]>([]);
  const [holidays, setHolidays] = useState<HrmHoliday[]>([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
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
    date: `${new Date().getFullYear()}-01-26`,
    state: 'ALL',
    holidayType: 'STATE' as HrmHoliday['holidayType'],
    isOptional: false,
  });

  // Encashment modal
  const [showEncashModal, setShowEncashModal] = useState(false);
  const [encashForm, setEncashForm] = useState({ employeeId: '', leaveTypeId: '', days: '5' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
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
      setError(err?.message || 'Failed to load leave management data');
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit leave request');
    }
  };

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createHoliday(holidayForm);
      setSuccess(`Holiday "${holidayForm.name}" added`);
      setShowHolidayModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to add holiday');
    }
  };

  const handleEncash = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Encashment failed');
    }
  };

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'PENDING').length,
    [requests],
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
            onClick={() => {
              setLeaveForm({ ...leaveForm, employeeId: employees[0]?.id || '' });
              setShowLeaveModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Apply Leave</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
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
              className="hrm-form-control"
              style={{ width: 96 }}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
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
                                onClick={async () => {
                                  await hrmService.approveLeave(r.id);
                                  setSuccess('Leave approved & balance deducted');
                                  loadData();
                                }}
                              >
                                <CheckIcon size={14} />
                              </button>
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-danger"
                                title="Reject"
                                onClick={async () => {
                                  const reason =
                                    window.prompt('Rejection reason:') || 'Project coverage required';
                                  await hrmService.rejectLeave(r.id, reason);
                                  setSuccess('Leave rejected');
                                  loadData();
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
                              onClick={async () => {
                                await hrmService.cancelLeave(r.id);
                                setSuccess('Leave cancelled & balance restored');
                                loadData();
                              }}
                            >
                              Cancel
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
          <div className="hrm-toolbar-card">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={async () => {
                  const res = await hrmService.allocateLeaveBalances({ year });
                  setSuccess(res.message || `Allocated quotas for ${year}`);
                  loadData();
                }}
              >
                Allocate {year} Quotas
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                onClick={async () => {
                  const res = await hrmService.runLeaveAccrual({
                    year,
                    month: new Date().getMonth() + 1,
                  });
                  setSuccess(res.message || 'Monthly EL accrual done');
                  loadData();
                }}
              >
                <SlidersIcon size={14} />
                <span>Run Monthly Accrual</span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                onClick={async () => {
                  const res = await hrmService.runLeaveCarryForward({
                    fromYear: year - 1,
                    toYear: year,
                  });
                  setSuccess(res.message || 'Carry forward completed');
                  loadData();
                }}
              >
                Carry Forward {year - 1} → {year}
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                onClick={() => {
                  setEncashForm({
                    employeeId: employees[0]?.id || '',
                    leaveTypeId:
                      leaveTypes.find((t) => t.encashmentAllowed)?.id || leaveTypes[0]?.id || '',
                    days: '5',
                  });
                  setShowEncashModal(true);
                }}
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
          <div className="hrm-toolbar-card">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => setShowHolidayModal(true)}
              >
                <CalendarIcon size={15} />
                <span>Add Holiday</span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                onClick={async () => {
                  const res = await hrmService.seedIndianHolidays({ year });
                  setSuccess(res.message);
                  loadData();
                }}
              >
                Seed {year} National &amp; State Holidays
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
                          <span className="hrm-id-badge">{h.holidayType}</span>
                        </td>
                        <td className="is-right">
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-danger"
                            title="Remove holiday"
                            onClick={async () => {
                              await hrmService.deleteHoliday(h.id);
                              setSuccess('Holiday removed');
                              loadData();
                            }}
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

      {/* APPLY LEAVE MODAL */}
      {showLeaveModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLeaveModal(false);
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
                onClick={() => setShowLeaveModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleApplyLeave} className="hrm-edit-form">
              <div className="hrm-edit-body">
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
                  onClick={() => setShowLeaveModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD HOLIDAY MODAL */}
      {showHolidayModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHolidayModal(false);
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
                onClick={() => setShowHolidayModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateHoliday} className="hrm-edit-form">
              <div className="hrm-edit-body">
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
                  onClick={() => setShowHolidayModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Add Holiday
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ENCASH LEAVE MODAL */}
      {showEncashModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEncashModal(false);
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
                    <span>Compute estimated payout for eligible leave balance</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowEncashModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleEncash} className="hrm-edit-form">
              <div className="hrm-edit-body">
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
                      {leaveTypes
                        .filter((lt) => lt.encashmentAllowed)
                        .map((lt) => (
                          <option key={lt.id} value={lt.id}>
                            {lt.code} — {lt.name} (max {lt.maxEncashmentDays}d)
                          </option>
                        ))}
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
                  onClick={() => setShowEncashModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Compute &amp; Encash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
