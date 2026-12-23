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
  TrashIcon,
  SlidersIcon,
} from '../../../components/common/Icons';

type LeaveTab = 'requests' | 'balances' | 'types' | 'holidays';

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
      setSuccess(`Encashed ${res.encashedDays} day(s) — Estimated payout: ${formatInr(res.encashmentAmount)}`);
      setShowEncashModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Encashment failed');
    }
  };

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
            <PlusIcon size={15} /><span>Apply Leave</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Tabs & Action Bar */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {([
            ['requests', `Requests (${requests.length})`],
            ['balances', `Leave Balances (${balances.length})`],
            ['types', `Leave Policies (${leaveTypes.length})`],
            ['holidays', `Holiday Calendar (${holidays.length})`],
          ] as [LeaveTab, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`erp-btn erp-btn-sm ${activeTab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              onClick={() => setActiveTab(k)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hrm-toolbar-controls">
          {activeTab === 'requests' && (
            <>
              <div className="hrm-search-field" style={{ minWidth: 200 }}>
                <SearchIcon size={15} className="hrm-search-field-icon" />
                <input className="hrm-search-field-input" placeholder="Search requests..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All States</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </>
          )}
          <input type="number" className="erp-form-input" style={{ width: 90 }} value={year} onChange={(e) => setYear(Number(e.target.value))} />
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
                  <tr><td colSpan={7} className="hrm-table-empty">Loading leave requests...</td></tr>
                ) : filteredRequests.length === 0 ? (
                  <tr><td colSpan={7} className="hrm-table-empty">No leave requests found.</td></tr>
                ) : (
                  filteredRequests.map((r) => (
                    <tr key={r.id}>
                      <td className="hrm-emp-name">{r.employeeName || r.employeeId}</td>
                      <td>
                        <span className="hrm-id-badge">{r.leaveType}</span>
                        {r.isHalfDay && <span style={{ fontSize: 11, marginLeft: 4 }}>Half</span>}
                      </td>
                      <td>{formatIndianDate(r.startDate)} → {formatIndianDate(r.endDate)}</td>
                      <td><strong>{r.totalDays}</strong> day(s)</td>
                      <td>{r.reason || '—'}</td>
                      <td>
                        <span className={`hrm-status-pill ${r.status === 'APPROVED' ? 'is-active' : r.status === 'REJECTED' || r.status === 'CANCELLED' ? 'is-terminated' : 'is-leave'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {r.status === 'PENDING' && (
                            <>
                              <button type="button" className="erp-btn-icon erp-btn-icon-edit" title="Approve" onClick={async () => {
                                await hrmService.approveLeave(r.id);
                                setSuccess('Leave approved & balance deducted');
                                loadData();
                              }}><CheckIcon size={14} /></button>
                              <button type="button" className="erp-btn-icon erp-btn-icon-danger" title="Reject" onClick={async () => {
                                const reason = window.prompt('Rejection reason:') || 'Project coverage required';
                                await hrmService.rejectLeave(r.id, reason);
                                setSuccess('Leave rejected');
                                loadData();
                              }}><XIcon size={14} /></button>
                            </>
                          )}
                          {(r.status === 'PENDING' || r.status === 'APPROVED') && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                              await hrmService.cancelLeave(r.id);
                              setSuccess('Leave cancelled & balance restored');
                              loadData();
                            }}>Cancel</button>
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
          <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            <button type="button" className="erp-btn erp-btn-primary" onClick={async () => {
              const res = await hrmService.allocateLeaveBalances({ year });
              setSuccess(res.message || `Allocated quotas for ${year}`);
              loadData();
            }}>
              Allocate {year} Quotas
            </button>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={async () => {
              const res = await hrmService.runLeaveAccrual({ year, month: new Date().getMonth() + 1 });
              setSuccess(res.message || 'Monthly EL accrual done');
              loadData();
            }}>
              <SlidersIcon size={14} /><span>Run Monthly Accrual</span>
            </button>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={async () => {
              const res = await hrmService.runLeaveCarryForward({ fromYear: year - 1, toYear: year });
              setSuccess(res.message || 'Carry forward completed');
              loadData();
            }}>
              Carry Forward {year - 1} → {year}
            </button>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={() => {
              setEncashForm({ employeeId: employees[0]?.id || '', leaveTypeId: leaveTypes.find((t) => t.encashmentAllowed)?.id || leaveTypes[0]?.id || '', days: '5' });
              setShowEncashModal(true);
            }}>
              Encash Earned Leave
            </button>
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
                    <tr><td colSpan={8} className="hrm-table-empty">Click "Allocate {year} Quotas" to initialize annual leave balances for active staff.</td></tr>
                  ) : (
                    balances.map((b) => (
                      <tr key={b.id}>
                        <td className="hrm-emp-name">{b.employeeName || b.employeeNumber || b.employeeId}</td>
                        <td><span className="hrm-id-badge">{b.leaveTypeCode}</span> {b.leaveTypeName}</td>
                        <td className="is-right">{b.allocated}</td>
                        <td className="is-right">{b.accrued}</td>
                        <td className="is-right">{b.carriedForward}</td>
                        <td className="is-right">{b.used}</td>
                        <td className="is-right">{b.pending}</td>
                        <td className="is-right"><strong style={{ color: '#059669' }}>{b.available ?? b.balance}</strong></td>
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
                    <td><span className="hrm-id-badge">{lt.code}</span></td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{lt.name}</span>
                        <span className="hrm-contact-phone">{lt.description || ''}</span>
                      </div>
                    </td>
                    <td>{lt.annualQuota} days</td>
                    <td>{lt.accrualFrequency}</td>
                    <td>{lt.carryForwardAllowed ? `Up to ${lt.maxCarryForwardDays}d` : 'Lapses'}</td>
                    <td>{lt.encashmentAllowed ? `Up to ${lt.maxEncashmentDays}d` : 'No'}</td>
                    <td>{lt.applicableGender} • {lt.isPaid ? 'Paid' : 'Unpaid (LWP)'}</td>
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
          <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => setShowHolidayModal(true)}>
              <CalendarIcon size={15} /><span>Add Holiday</span>
            </button>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={async () => {
              const res = await hrmService.seedIndianHolidays({ year });
              setSuccess(res.message);
              loadData();
            }}>
              Seed {year} National &amp; State Holidays
            </button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Date</th><th>Occasion</th><th>State</th><th>Type</th><th className="is-right">Action</th></tr></thead>
                <tbody>
                  {holidays.length === 0 ? (
                    <tr><td colSpan={5} className="hrm-table-empty">No holidays scheduled for {year}.</td></tr>
                  ) : (
                    holidays.map((h) => (
                      <tr key={h.id}>
                        <td>{formatIndianDate(h.date)}</td>
                        <td className="hrm-emp-name">{h.name}</td>
                        <td>{h.state}</td>
                        <td><span className="hrm-id-badge">{h.holidayType}</span></td>
                        <td className="is-right">
                          <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                            await hrmService.deleteHoliday(h.id);
                            setSuccess('Holiday removed');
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
        </>
      )}

      {/* APPLY LEAVE MODAL */}
      {showLeaveModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowLeaveModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Apply for Indian Statutory / Policy Leave</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowLeaveModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleApplyLeave} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={leaveForm.employeeId} onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Leave Type *</label>
                <select className="erp-form-select" value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}>
                  {leaveTypes.map((lt) => (
                    <option key={lt.id} value={lt.code}>{lt.code} — {lt.name}</option>
                  ))}
                </select>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: 13 }}>
                <input type="checkbox" checked={leaveForm.isHalfDay} onChange={(e) => setLeaveForm({ ...leaveForm, isHalfDay: e.target.checked })} />
                <span>Apply for Half-Day Leave (0.5 day)</span>
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: leaveForm.isHalfDay ? '1fr 1fr' : '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">{leaveForm.isHalfDay ? 'Leave Date *' : 'From Date *'}</label>
                  <input type="date" className="erp-form-input" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
                </div>
                {leaveForm.isHalfDay ? (
                  <div className="erp-form-group">
                    <label className="erp-form-label">Session</label>
                    <select className="erp-form-select" value={leaveForm.halfDaySession} onChange={(e) => setLeaveForm({ ...leaveForm, halfDaySession: e.target.value })}>
                      <option value="FIRST_HALF">First Half (Forenoon)</option>
                      <option value="SECOND_HALF">Second Half (Afternoon)</option>
                    </select>
                  </div>
                ) : (
                  <div className="erp-form-group">
                    <label className="erp-form-label">To Date *</label>
                    <input type="date" className="erp-form-input" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Reason</label>
                <textarea className="erp-form-textarea" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowLeaveModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Submit Application</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD HOLIDAY MODAL */}
      {showHolidayModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowHolidayModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Add National / State Holiday</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowHolidayModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleCreateHoliday} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Holiday Name *</label>
                <input className="erp-form-input" required value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} placeholder="Pongal / Karnataka Rajyotsava" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Date *</label>
                  <input type="date" className="erp-form-input" required value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Applicable State</label>
                  <select className="erp-form-select" value={holidayForm.state} onChange={(e) => setHolidayForm({ ...holidayForm, state: e.target.value })}>
                    <option value="ALL">ALL (Pan-India)</option>
                    {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Holiday Type</label>
                <select className="erp-form-select" value={holidayForm.holidayType} onChange={(e) => setHolidayForm({ ...holidayForm, holidayType: e.target.value as any })}>
                  <option value="NATIONAL">National Holiday</option>
                  <option value="STATE">State Public Holiday</option>
                  <option value="FESTIVAL">Festival Holiday</option>
                  <option value="RESTRICTED">Restricted / Optional</option>
                </select>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowHolidayModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Add Holiday</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ENCASH LEAVE MODAL */}
      {showEncashModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowEncashModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Encash Earned / Privilege Leave</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowEncashModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleEncash} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={encashForm.employeeId} onChange={(e) => setEncashForm({ ...encashForm, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Encashable Leave Type *</label>
                <select className="erp-form-select" required value={encashForm.leaveTypeId} onChange={(e) => setEncashForm({ ...encashForm, leaveTypeId: e.target.value })}>
                  {leaveTypes.filter((lt) => lt.encashmentAllowed).map((lt) => (
                    <option key={lt.id} value={lt.id}>{lt.code} — {lt.name} (max {lt.maxEncashmentDays}d)</option>
                  ))}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Days to Encash *</label>
                <input type="number" step="0.5" min="0.5" className="erp-form-input" required value={encashForm.days} onChange={(e) => setEncashForm({ ...encashForm, days: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowEncashModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Compute &amp; Encash</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
