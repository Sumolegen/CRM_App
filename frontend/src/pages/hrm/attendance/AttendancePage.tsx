import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmEmployee,
  HrmAttendance,
  HrmAttendanceRegularization,
  HrmOvertimeRecord,
} from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  ClockIcon,
  CheckIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  UsersIcon,
  XIcon,
  UploadIcon,
  ZapIcon,
} from '../../../components/common/Icons';

type AttTab = 'daily' | 'monthly' | 'regularizations' | 'overtime' | 'biometric';

const getInitials = (name?: string) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AttTab>('daily');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [attendances, setAttendances] = useState<HrmAttendance[]>([]);
  const [dailySummary, setDailySummary] = useState<any>(null);
  const [monthlyRows, setMonthlyRows] = useState<any[]>([]);
  const [regularizations, setRegularizations] = useState<HrmAttendanceRegularization[]>([]);
  const [overtimes, setOvertimes] = useState<HrmOvertimeRecord[]>([]);

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Check-in modal
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkInData, setCheckInData] = useState({ employeeId: '', method: 'WEB_PORTAL', notes: '' });

  // Regularisation modal
  const [showRegModal, setShowRegModal] = useState(false);
  const [regForm, setRegForm] = useState({
    employeeId: '',
    attendanceDate: now.toISOString().split('T')[0],
    requestType: 'MISSED_PUNCH' as HrmAttendanceRegularization['requestType'],
    reason: '',
  });

  // Overtime modal
  const [showOtModal, setShowOtModal] = useState(false);
  const [otForm, setOtForm] = useState({
    employeeId: '',
    date: now.toISOString().split('T')[0],
    overtimeHours: '2',
    overtimeType: 'WEEKDAY' as HrmOvertimeRecord['overtimeType'],
    notes: '',
  });

  // Biometric punch form
  const [bioForm, setBioForm] = useState({
    employeeNumber: '',
    punchTime: new Date().toISOString().slice(0, 16),
    direction: 'IN' as 'IN' | 'OUT',
    biometricDeviceId: 'BIO-TN-HQ-01',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [attRes, sumRes, mRes, regRes, otRes, empRes] = await Promise.all([
        hrmService.getAttendance(),
        hrmService.getAttendanceDailySummary().catch(() => null),
        hrmService.getMonthlyAttendance(month, year).catch(() => ({ data: [] })),
        hrmService.getRegularizations().catch(() => ({ data: [] })),
        hrmService.getOvertime().catch(() => ({ data: [] })),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setAttendances(attRes?.data || []);
      setDailySummary(sumRes);
      setMonthlyRows((mRes as any)?.data || []);
      setRegularizations((regRes as any)?.data || []);
      setOvertimes((otRes as any)?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.checkIn(checkInData);
      setSuccess('Check-in recorded successfully');
      setShowCheckInModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Check-in failed');
    }
  };

  const handleCheckOut = async (id: string) => {
    try {
      await hrmService.checkOut(id);
      setSuccess('Check-out & working/OT hours calculated');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Check-out failed');
    }
  };

  const handleSubmitReg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.submitRegularization(regForm);
      setSuccess('Attendance regularisation submitted');
      setShowRegModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Regularisation failed');
    }
  };

  const handleSubmitOt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createOvertime({
        employeeId: otForm.employeeId,
        date: otForm.date,
        overtimeHours: Number(otForm.overtimeHours),
        overtimeType: otForm.overtimeType,
        notes: otForm.notes || undefined,
      });
      setSuccess('2x Statutory Overtime claim submitted');
      setShowOtModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Overtime submission failed');
    }
  };

  const handleBioSync = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.biometricSync([
        {
          employeeNumber: bioForm.employeeNumber,
          punchTime: new Date(bioForm.punchTime).toISOString(),
          direction: bioForm.direction,
          biometricDeviceId: bioForm.biometricDeviceId,
        },
      ]);
      setSuccess(`Synced ${bioForm.direction} biometric punch for ${bioForm.employeeNumber}`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Biometric sync failed');
    }
  };

  const filteredDaily = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendances.filter((a) => {
      const mQ =
        !q ||
        (a.employeeName || '').toLowerCase().includes(q) ||
        (a.employeeNumber || '').toLowerCase().includes(q);
      const mS = statusFilter === 'ALL' || a.status === statusFilter;
      return mQ && mS;
    });
  }, [attendances, search, statusFilter]);

  return (
    <HrmLayout
      title="Attendance, Regularisation & 2x Overtime"
      subtitle="Shift check-ins, late grace rules, monthly paid/LOP register, manager-to-HR regularisation, biometric sync & statutory 2x overtime"
      activeTab="attendance"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setCheckInData({ employeeId: employees[0]?.id || '', method: 'WEB_PORTAL', notes: '' });
              setShowCheckInModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <ClockIcon size={15} />
            <span>Record Check-In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRegForm({ ...regForm, employeeId: employees[0]?.id || '' });
              setShowRegModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <PlusIcon size={15} />
            <span>Regularise Punch</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOtForm({ ...otForm, employeeId: employees[0]?.id || '' });
              setShowOtModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <ZapIcon size={15} />
            <span>Log Overtime</span>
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
      {/* Daily KPI Summary Strip */}
      {dailySummary && (
        <div className="hrm-kpi-grid">
          <div
            className="hrm-kpi-card"
            style={{
              ['--kpi-accent' as any]: '#10b981',
              ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
            }}
          >
            <div className="hrm-kpi-top">
              <span className="hrm-kpi-label">Scheduled Active</span>
              <span className="hrm-kpi-icon-box">
                <UsersIcon size={18} />
              </span>
            </div>
            <div className="hrm-kpi-value">{dailySummary.totalScheduled ?? 0}</div>
            <div className="hrm-kpi-sub">Total active employees</div>
          </div>

          <div
            className="hrm-kpi-card"
            style={{
              ['--kpi-accent' as any]: '#059669',
              ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
            }}
          >
            <div className="hrm-kpi-top">
              <span className="hrm-kpi-label">Present Today</span>
              <span className="hrm-kpi-icon-box">
                <CheckCircleIcon size={18} />
              </span>
            </div>
            <div className="hrm-kpi-value">{dailySummary.present ?? 0}</div>
            <div className="hrm-kpi-sub is-positive">Clocked-in members</div>
          </div>

          <div
            className="hrm-kpi-card"
            style={{
              ['--kpi-accent' as any]: '#0d9488',
              ['--kpi-accent-soft' as any]: 'rgba(13, 148, 136, 0.12)',
            }}
          >
            <div className="hrm-kpi-top">
              <span className="hrm-kpi-label">Late Arrivals</span>
              <span className="hrm-kpi-icon-box">
                <ClockIcon size={18} />
              </span>
            </div>
            <div className="hrm-kpi-value">{dailySummary.lateArrivals ?? 0}</div>
            <div className="hrm-kpi-sub">After shift grace window</div>
          </div>

          <div
            className="hrm-kpi-card"
            style={{
              ['--kpi-accent' as any]: '#10b981',
              ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
            }}
          >
            <div className="hrm-kpi-top">
              <span className="hrm-kpi-label">Absent / Unmarked</span>
              <span className="hrm-kpi-icon-box">
                <AlertCircleIcon size={18} />
              </span>
            </div>
            <div className="hrm-kpi-value">{dailySummary.absent ?? 0}</div>
            <div className="hrm-kpi-sub">No punch recorded yet</div>
          </div>
        </div>
      )}

      {/* Unified Segmented Tabs & Filters Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="Attendance views">
          {([
            ['daily', 'Daily Punches', attendances.length],
            ['monthly', 'Monthly Register & LOP', undefined],
            ['regularizations', 'Regularisations', regularizations.length],
            ['overtime', 'Overtime 2x', overtimes.length],
            ['biometric', 'Biometric Sync', undefined],
          ] as [AttTab, string, number | undefined][]).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              className={`hrm-segmented-tab ${activeTab === key ? 'is-active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              <span>{label}</span>
              {count !== undefined && <span className="hrm-segmented-count">{count}</span>}
            </button>
          ))}
        </div>

        {activeTab === 'daily' && (
          <div className="hrm-toolbar-controls">
            <div className="hrm-search-field" style={{ minWidth: 210 }}>
              <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search attendance by employee"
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
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="WEEKLY_OFF">Weekly Off</option>
            </select>
          </div>
        )}

        {activeTab === 'monthly' && (
          <div className="hrm-toolbar-controls">
            <select
              className="hrm-filter-select"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              aria-label="Select month"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2026, m - 1, 1).toLocaleString('en-IN', { month: 'long' })}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="hrm-form-control"
              style={{ width: 92 }}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              aria-label="Year"
            />
          </div>
        )}
      </div>

      {/* DAILY TAB */}
      {activeTab === 'daily' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Shift</th>
                  <th>In / Out</th>
                  <th>Worked / OT</th>
                  <th>Late (m)</th>
                  <th>Status</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="hrm-table-empty">
                      Loading attendance logs...
                    </td>
                  </tr>
                ) : filteredDaily.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="hrm-table-empty">
                      No attendance entries found.
                    </td>
                  </tr>
                ) : (
                  filteredDaily.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <span className="hrm-cell-text" style={{ whiteSpace: 'nowrap' }}>
                          {formatIndianDate(a.date)}
                        </span>
                      </td>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(a.employeeName || a.employeeId)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{a.employeeName || a.employeeId}</span>
                            <span className="hrm-contact-phone">
                              {a.employeeNumber || ''} {a.employeeNumber ? '•' : ''} {a.method || 'WEB'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="hrm-id-badge">{a.shiftName || 'General'}</span>
                      </td>
                      <td>
                        <span className="hrm-cell-text" style={{ whiteSpace: 'nowrap' }}>
                          {a.checkIn || '—'} → <strong>{a.checkOut || 'Active'}</strong>
                        </span>
                      </td>
                      <td>
                        <span className="hrm-salary-val">
                          {a.totalHours ?? 0}h{a.overtimeHours ? ` (+${a.overtimeHours}h OT)` : ''}
                        </span>
                      </td>
                      <td>
                        <span className="hrm-cell-text">{a.lateMinutes ?? 0}m</span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            a.status === 'PRESENT'
                              ? 'is-active'
                              : a.status === 'ABSENT'
                                ? 'is-terminated'
                                : 'is-leave'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="is-right">
                        {!a.clockOut && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-primary"
                            onClick={() => handleCheckOut(a.id)}
                          >
                            Check Out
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

      {/* MONTHLY REGISTER TAB */}
      {activeTab === 'monthly' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>EMP ID</th>
                  <th>Employee</th>
                  <th>Branch / Dept</th>
                  <th className="is-right">Days in Month</th>
                  <th className="is-right">Present</th>
                  <th className="is-right">Half Days</th>
                  <th className="is-right">LWP (Unpaid)</th>
                  <th className="is-right">Paid Days</th>
                  <th className="is-right">OT Hours</th>
                </tr>
              </thead>
              <tbody>
                {monthlyRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="hrm-table-empty">
                      No monthly register data.
                    </td>
                  </tr>
                ) : (
                  monthlyRows.map((r) => (
                    <tr key={r.employeeId}>
                      <td><span className="hrm-id-badge">{r.employeeNumber}</span></td>
                      <td className="hrm-emp-name">{r.employeeName}</td>
                      <td>{r.branch} • {r.department}</td>
                      <td className="is-right">{r.totalDaysInMonth}</td>
                      <td className="is-right">{r.presentDays}</td>
                      <td className="is-right">{r.halfDays}</td>
                      <td className="is-right" style={{ color: r.lwpDays > 0 ? '#dc2626' : undefined }}>
                        {r.lwpDays}
                      </td>
                      <td className="is-right"><strong>{r.paidDays}</strong></td>
                      <td className="is-right">{r.overtimeHours}h</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REGULARISATIONS TAB */}
      {activeTab === 'regularizations' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th>Workflow Status</th>
                  <th className="is-right">Approvals</th>
                </tr>
              </thead>
              <tbody>
                {regularizations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">
                      No regularisation requests yet.
                    </td>
                  </tr>
                ) : (
                  regularizations.map((r) => (
                    <tr key={r.id}>
                      <td>{formatIndianDate(r.attendanceDate)}</td>
                      <td className="hrm-emp-name">{r.employeeName || r.employeeId}</td>
                      <td><span className="hrm-id-badge">{r.requestType}</span></td>
                      <td>{r.reason}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            r.status === 'HR_APPROVED'
                              ? 'is-active'
                              : r.status === 'REJECTED'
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
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              onClick={async () => {
                                await hrmService.managerApproveRegularization(r.id);
                                setSuccess('Manager approval recorded');
                                loadData();
                              }}
                            >
                              Mgr Approve
                            </button>
                          )}
                          {(r.status === 'PENDING' || r.status === 'MANAGER_APPROVED') && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-primary"
                              onClick={async () => {
                                await hrmService.hrApproveRegularization(r.id);
                                setSuccess('Final HR approval applied to attendance');
                                loadData();
                              }}
                            >
                              HR Approve
                            </button>
                          )}
                          {r.status !== 'HR_APPROVED' && r.status !== 'REJECTED' && (
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              title="Reject"
                              onClick={async () => {
                                await hrmService.rejectRegularization(r.id, 'Does not match shift log');
                                setSuccess('Regularisation rejected');
                                loadData();
                              }}
                            >
                              <XIcon size={14} />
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

      {/* OVERTIME TAB */}
      {activeTab === 'overtime' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>OT Category</th>
                  <th className="is-right">Hours × Multiplier</th>
                  <th className="is-right">Rate / Hr</th>
                  <th className="is-right">OT Pay (₹)</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {overtimes.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="hrm-table-empty">
                      No overtime claims recorded yet.
                    </td>
                  </tr>
                ) : (
                  overtimes.map((o) => (
                    <tr key={o.id}>
                      <td>{formatIndianDate(o.date)}</td>
                      <td className="hrm-emp-name">{o.employeeName || o.employeeId}</td>
                      <td><span className="hrm-id-badge">{o.overtimeType}</span></td>
                      <td className="is-right">{o.overtimeHours}h × {o.multiplier}x</td>
                      <td className="is-right">{formatInr(o.hourlyRate)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(o.overtimeAmount)}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            o.status === 'APPROVED' || o.status === 'PAID'
                              ? 'is-active'
                              : o.status === 'REJECTED'
                                ? 'is-terminated'
                                : 'is-leave'
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="is-right">
                        {o.status === 'PENDING' && (
                          <div className="hrm-actions-group">
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-edit"
                              title="Approve"
                              onClick={async () => {
                                await hrmService.approveOvertime(o.id);
                                setSuccess('Overtime approved for payroll');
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
                                await hrmService.rejectOvertime(o.id);
                                setSuccess('Overtime rejected');
                                loadData();
                              }}
                            >
                              <XIcon size={14} />
                            </button>
                          </div>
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

      {/* BIOMETRIC SYNC TAB */}
      {activeTab === 'biometric' && (
        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <div>
              <h2 className="hrm-section-title">Biometric Terminal Punch Ingestion</h2>
              <p className="hrm-section-desc">
                Sync raw employee terminal punches (IN / OUT) directly into daily attendance &amp; overtime calculation pipelines
              </p>
            </div>
            <span className="hrm-section-badge">Live Sync</span>
          </div>

          <form onSubmit={handleBioSync} className="hrm-form-stack">
            <div className="hrm-form-grid-4">
              <div className="hrm-form-field">
                <label className="hrm-form-label">Employee No *</label>
                <select
                  className="hrm-form-control"
                  required
                  value={bioForm.employeeNumber}
                  onChange={(e) => setBioForm({ ...bioForm, employeeNumber: e.target.value })}
                >
                  <option value="">Select EMP #</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.employeeNumber}>
                      {e.employeeNumber} — {e.firstName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Punch Timestamp *</label>
                <input
                  type="datetime-local"
                  className="hrm-form-control"
                  required
                  value={bioForm.punchTime}
                  onChange={(e) => setBioForm({ ...bioForm, punchTime: e.target.value })}
                />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Direction</label>
                <select
                  className="hrm-form-control"
                  value={bioForm.direction}
                  onChange={(e) =>
                    setBioForm({ ...bioForm, direction: e.target.value as 'IN' | 'OUT' })
                  }
                >
                  <option value="IN">IN (Entry)</option>
                  <option value="OUT">OUT (Exit)</option>
                </select>
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Device ID</label>
                <input
                  className="hrm-form-control"
                  value={bioForm.biometricDeviceId}
                  onChange={(e) => setBioForm({ ...bioForm, biometricDeviceId: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="erp-btn erp-btn-primary">
                <UploadIcon size={15} />
                <span>Ingest Punch</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* CHECK-IN MODAL */}
      {showCheckInModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCheckInModal(false);
          }}
        >
          <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <ClockIcon size={18} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 className="hrm-profile-name">Record Attendance Check-In</h2>
                  <div className="hrm-profile-meta">
                    <span>Log a shift entry for an active employee</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowCheckInModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCheckIn} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Employee *</label>
                    <select
                      className="hrm-form-control"
                      required
                      value={checkInData.employeeId}
                      onChange={(e) => setCheckInData({ ...checkInData, employeeId: e.target.value })}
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
                    <label className="hrm-form-label">Punch Method</label>
                    <select
                      className="hrm-form-control"
                      value={checkInData.method}
                      onChange={(e) => setCheckInData({ ...checkInData, method: e.target.value })}
                    >
                      <option value="WEB_PORTAL">Web Portal</option>
                      <option value="MOBILE_APP">Mobile App (GPS)</option>
                      <option value="BIOMETRIC">Biometric Terminal</option>
                      <option value="MANUAL">HR Manual Entry</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowCheckInModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Check In Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REGULARIZATION MODAL */}
      {showRegModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRegModal(false);
          }}
        >
          <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <PlusIcon size={18} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 className="hrm-profile-name">Submit Regularisation</h2>
                  <div className="hrm-profile-meta">
                    <span>Correct missed punches, WFH, or on-duty entries</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowRegModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitReg} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Employee *</label>
                    <select
                      className="hrm-form-control"
                      required
                      value={regForm.employeeId}
                      onChange={(e) => setRegForm({ ...regForm, employeeId: e.target.value })}
                    >
                      <option value="">Select Employee</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.firstName} {e.lastName} ({e.employeeNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Date *</label>
                      <input
                        type="date"
                        className="hrm-form-control"
                        required
                        value={regForm.attendanceDate}
                        onChange={(e) => setRegForm({ ...regForm, attendanceDate: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Request Type</label>
                      <select
                        className="hrm-form-control"
                        value={regForm.requestType}
                        onChange={(e) =>
                          setRegForm({ ...regForm, requestType: e.target.value as any })
                        }
                      >
                        <option value="MISSED_PUNCH">Missed Punch</option>
                        <option value="WFH">Work From Home</option>
                        <option value="ON_DUTY">Client Site / On Duty</option>
                        <option value="TIME_CORRECTION">Shift Time Correction</option>
                      </select>
                    </div>
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Reason *</label>
                    <textarea
                      className="hrm-form-textarea"
                      required
                      value={regForm.reason}
                      onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
                      placeholder="Biometric scanner offline / on-site customer visit"
                    />
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowRegModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OVERTIME MODAL */}
      {showOtModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowOtModal(false);
          }}
        >
          <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <ZapIcon size={18} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 className="hrm-profile-name">Claim 2x Statutory Overtime</h2>
                  <div className="hrm-profile-meta">
                    <span>Calculate extra hours for payroll approval</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowOtModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitOt} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Employee *</label>
                    <select
                      className="hrm-form-control"
                      required
                      value={otForm.employeeId}
                      onChange={(e) => setOtForm({ ...otForm, employeeId: e.target.value })}
                    >
                      <option value="">Select Employee</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.firstName} {e.lastName} ({e.employeeNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="hrm-form-grid-3">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Date *</label>
                      <input
                        type="date"
                        className="hrm-form-control"
                        required
                        value={otForm.date}
                        onChange={(e) => setOtForm({ ...otForm, date: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Extra Hours *</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        className="hrm-form-control"
                        required
                        value={otForm.overtimeHours}
                        onChange={(e) => setOtForm({ ...otForm, overtimeHours: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Day Category</label>
                      <select
                        className="hrm-form-control"
                        value={otForm.overtimeType}
                        onChange={(e) =>
                          setOtForm({ ...otForm, overtimeType: e.target.value as any })
                        }
                      >
                        <option value="WEEKDAY">Weekday (2x)</option>
                        <option value="WEEKLY_OFF">Weekly Off (2x)</option>
                        <option value="HOLIDAY">National Holiday (2x)</option>
                      </select>
                    </div>
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Work Notes</label>
                    <textarea
                      className="hrm-form-textarea"
                      value={otForm.notes}
                      onChange={(e) => setOtForm({ ...otForm, notes: e.target.value })}
                      placeholder="Summary of overtime tasks completed..."
                    />
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowOtModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  Compute &amp; Submit OT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
