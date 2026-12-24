import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  UsersIcon,
  CheckCircleIcon,
  ClockIcon,
  BriefcaseIcon,
  RefreshCwIcon,
  CalendarIcon,
  DollarSignIcon,
  BuildingIcon,
  ShieldIcon,
  BellIcon,
  AlertCircleIcon,
  AwardIcon,
  BarChart2Icon,
  ArrowRightIcon,
  ZapIcon,
} from '../../../components/common/Icons';

export const HrmDashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<any>(null);
  const [notifFeed, setNotifFeed] = useState<{ liveAlerts: any[]; unreadCount: number }>({
    liveAlerts: [],
    unreadCount: 0,
  });
  const [activity, setActivity] = useState<any[]>([]);
  const [sendEmailOnScan, setSendEmailOnScan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ovRes, feedRes, actRes] = await Promise.all([
        hrmService.getDashboardOverview(),
        hrmService.getHrmNotificationFeed().catch(() => ({ liveAlerts: [], unreadCount: 0 })),
        hrmService.getDashboardRecentActivity().catch(() => []),
      ]);
      setOverview(ovRes);
      setNotifFeed(feedRes || { liveAlerts: [], unreadCount: 0 });
      setActivity(Array.isArray(actRes) ? actRes : []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load HR dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleScanAlerts = async () => {
    try {
      setScanning(true);
      const res = await hrmService.scanHrmAlerts(sendEmailOnScan);
      setSuccess(
        `Scanned ${res.evaluated} active triggers — dispatched ${res.dispatchedInApp} in-app notification(s)${sendEmailOnScan ? ` and ${res.dispatchedEmails} email(s)` : ''}.`,
      );
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to scan HR & statutory alerts');
    } finally {
      setScanning(false);
    }
  };

  const m = overview?.metrics || {};
  const pay = overview?.payrollSummary;
  const depts: any[] = overview?.headcountByDepartment || [];
  const branches: any[] = overview?.headcountByBranch || [];
  const pending = overview?.pendingApprovals || {};
  const birthdays: any[] = overview?.upcomingBirthdays || [];
  const anniversaries: any[] = overview?.workAnniversaries || [];
  const holidays: any[] = overview?.upcomingHolidays || [];
  const alerts: any[] = notifFeed.liveAlerts?.length ? notifFeed.liveAlerts : overview?.complianceAlerts || [];

  const maxDeptCount = Math.max(1, ...depts.map((d) => d.count || 0));
  const maxBranchCount = Math.max(1, ...branches.map((b) => b.count || 0));

  const payrollBarMax = pay
    ? Math.max(
        1,
        pay.totalSalaryExpenditure || 0,
        (pay.employeePfContribution || 0) + (pay.employerPfContribution || 0),
        (pay.employeeEsiContribution || 0) + (pay.employerEsiContribution || 0),
      )
    : 1;

  return (
    <HrmLayout
      title="Indian HRMS Executive Dashboard"
      subtitle="Real-time workforce analytics, attendance health, monthly payroll & PF/ESI summary, pending approvals, and statutory alerts"
      activeTab="dashboard"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569' }}>
            <input type="checkbox" checked={sendEmailOnScan} onChange={(e) => setSendEmailOnScan(e.target.checked)} />
            <span>Email Critical Alerts</span>
          </label>
          <button type="button" onClick={handleScanAlerts} className="erp-btn erp-btn-primary" disabled={scanning}>
            <ZapIcon size={15} />
            <span>{scanning ? 'Scanning...' : 'Scan & Dispatch Alerts'}</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* ROW 1: WORKFORCE LIFECYCLE KPI CARDS */}
      <div className="hrm-kpi-grid" style={{ marginBottom: 14 }}>
        <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
          <div className="hrm-kpi-top"><span className="hrm-kpi-label">Total / Active Workforce</span><span className="hrm-kpi-icon-box"><UsersIcon size={18} /></span></div>
          <div className="hrm-kpi-value">{m.totalEmployees ?? 0} <span style={{ fontSize: 15, color: '#059669' }}>/ {m.activeEmployees ?? 0} Active</span></div>
          <div className="hrm-kpi-sub">{m.inactiveEmployees ?? 0} Inactive · {m.newJoiners ?? 0} New Joiners (MTD)</div>
        </div>

        <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#059669', ['--kpi-accent-soft' as any]: 'rgba(5,150,105,0.12)' }}>
          <div className="hrm-kpi-top"><span className="hrm-kpi-label">Probation / Leave / Exit</span><span className="hrm-kpi-icon-box"><BriefcaseIcon size={18} /></span></div>
          <div className="hrm-kpi-value">{m.employeesOnProbation ?? 0} <span style={{ fontSize: 14, color: '#64748b' }}>Prob.</span> · {m.employeesOnLeave ?? 0} <span style={{ fontSize: 14, color: '#059669' }}>Leave</span></div>
          <div className="hrm-kpi-sub">{m.employeesResigned ?? 0} Resigned · {m.expiringContracts ?? 0} Expiring Contracts (45d)</div>
        </div>

        <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
          <div className="hrm-kpi-top"><span className="hrm-kpi-label">Today&apos;s Attendance Overview</span><span className="hrm-kpi-icon-box"><CheckCircleIcon size={18} /></span></div>
          <div className="hrm-kpi-value">{m.attendanceRateToday ?? 0}% <span style={{ fontSize: 14, color: '#64748b' }}>({m.todayPresentCount ?? 0} In)</span></div>
          <div className="hrm-kpi-sub">{m.lateArrivals ?? 0} Late Arrivals · {m.absenteeism ?? 0} Absent Today</div>
        </div>

        <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#059669', ['--kpi-accent-soft' as any]: 'rgba(5,150,105,0.12)' }}>
          <div className="hrm-kpi-top"><span className="hrm-kpi-label">Pending HR Approvals</span><span className="hrm-kpi-icon-box"><ClockIcon size={18} /></span></div>
          <div className="hrm-kpi-value">{m.totalPendingApprovals ?? 0}</div>
          <div className="hrm-kpi-sub">{pending.leaves ?? 0} Leaves · {pending.regularizations ?? 0} Reg. · {pending.exits ?? 0} Exits</div>
        </div>
      </div>

      {/* ROW 2: PAYROLL & STATUTORY SUMMARY CARD + CHART */}
      {pay && (
        <div className="hrm-table-card" style={{ padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <DollarSignIcon size={17} />
                <span>Monthly Payroll &amp; Indian Statutory Summary — {pay.latestPeriod}</span>
                <span className="erp-badge erp-badge-secondary">{pay.latestStatus}</span>
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
                Pending Payroll Runs: <strong>{pay.pendingPayrollRuns}</strong> · Pending Statutory Challans: <strong>{pay.pendingStatutoryPaymentsCount}</strong> ({formatInr(pay.pendingStatutoryPaymentsAmount)})
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to="/hrm/payroll" className="erp-btn erp-btn-sm erp-btn-secondary">Open Payroll</Link>
              <Link to="/hrm/compliance" className="erp-btn erp-btn-sm erp-btn-primary">Statutory &amp; Tax</Link>
            </div>
          </div>

          <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Gross Salary Expenditure</div><div className="erp-stat-value">{formatInr(pay.totalSalaryExpenditure)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">EE / ER EPF + EPS</div><div className="erp-stat-value" style={{ fontSize: 16 }}>{formatInr(pay.employeePfContribution)} / {formatInr(pay.employerPfContribution)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">EE / ER ESIC</div><div className="erp-stat-value" style={{ fontSize: 16 }}>{formatInr(pay.employeeEsiContribution)} / {formatInr(pay.employerEsiContribution)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Pending Statutory Due</div><div className="erp-stat-value" style={{ color: pay.pendingStatutoryPaymentsAmount > 0 ? '#dc2626' : '#059669' }}>{formatInr(pay.pendingStatutoryPaymentsAmount)}</div></div>
          </div>

          {/* Interactive SVG Comparison Chart */}
          <svg viewBox="0 0 720 96" style={{ width: '100%', height: 96, background: '#f8fafc', borderRadius: 10, padding: 8 }}>
            {[
              { label: 'Gross Payroll', val: pay.totalSalaryExpenditure || 0, color: '#0f766e', y: 10 },
              { label: 'EPF + EPS', val: (pay.employeePfContribution || 0) + (pay.employerPfContribution || 0), color: '#2563eb', y: 38 },
              { label: 'ESIC + PT + TDS', val: (pay.employeeEsiContribution || 0) + (pay.employerEsiContribution || 0) + (pay.professionalTax || 0) + (pay.tdsDeducted || 0), color: '#d97706', y: 66 },
            ].map((bar) => {
              const width = Math.max(4, Math.round((bar.val / payrollBarMax) * 440));
              return (
                <g key={bar.label}>
                  <text x="8" y={bar.y + 15} fontSize="12" fill="#334155" fontWeight="600">{bar.label}</text>
                  <rect x="145" y={bar.y + 3} width={width} height="16" rx="4" fill={bar.color}>
                    <title>{`${bar.label}: ${formatInr(bar.val)}`}</title>
                  </rect>
                  <text x={155 + width} y={bar.y + 15} fontSize="12" fill="#0f172a" fontWeight="700">{formatInr(bar.val)}</text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* ROW 3: DEPARTMENT & BRANCH CHARTS */}
      <div className="hrm-section-grid" style={{ marginBottom: 16 }}>
        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <div><h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><BarChart2Icon size={16} /><span>Department Headcount Analytics</span></h2><p className="hrm-section-desc">Live active &amp; inactive distribution by department</p></div>
            <Link to="/hrm/departments" className="erp-btn erp-btn-sm erp-btn-secondary">Manage</Link>
          </div>
          {depts.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No departments or employees recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {depts.slice(0, 7).map((d) => (
                <div key={d.departmentId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{d.department}</span>
                    <span style={{ color: '#475569' }}><strong>{d.count}</strong> ({d.percentage}%)</span>
                  </div>
                  <div style={{ height: 9, borderRadius: 5, background: '#e2e8f0', overflow: 'hidden' }}>
                    <div
                      title={`${d.department}: ${d.count} employees (${d.percentage}%)`}
                      style={{ height: '100%', width: `${Math.max(4, Math.round((d.count / maxDeptCount) * 100))}%`, background: '#10b981', transition: 'width 0.3s ease' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <div><h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><BuildingIcon size={16} /><span>Branch &amp; State Workforce Distribution</span></h2><p className="hrm-section-desc">Multi-state Indian establishments overview</p></div>
            <Link to="/hrm/branches" className="erp-btn erp-btn-sm erp-btn-secondary">Branches</Link>
          </div>
          {branches.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No branches configured yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {branches.slice(0, 7).map((b) => (
                <div key={b.branchId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{b.branch} <span style={{ color: '#64748b', fontWeight: 400 }}>({b.state})</span></span>
                    <span style={{ color: '#475569' }}><strong>{b.count}</strong> ({b.percentage}%)</span>
                  </div>
                  <div style={{ height: 9, borderRadius: 5, background: '#e2e8f0', overflow: 'hidden' }}>
                    <div
                      title={`${b.branch} (${b.state}): ${b.count}`}
                      style={{ height: '100%', width: `${Math.max(4, Math.round((b.count / maxBranchCount) * 100))}%`, background: '#10b981', transition: 'width 0.3s ease' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ROW 4: COMPLIANCE ALERTS + PENDING APPROVALS QUEUE */}
      <div className="hrm-section-grid" style={{ marginBottom: 16 }}>
        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <div><h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><BellIcon size={16} /><span>Compliance &amp; Statutory Alert Feed</span></h2><p className="hrm-section-desc">Live EPF/ESI/PT/LWF/TDS deadlines, contracts, probations &amp; min-wage alerts ({notifFeed.unreadCount} unread in bell)</p></div>
            <Link to="/hrm/compliance" className="erp-btn erp-btn-sm erp-btn-primary">Register</Link>
          </div>
          {alerts.length === 0 ? (
            <div style={{ padding: 14, borderRadius: 8, background: '#f0fdf4', color: '#166534', fontSize: 13 }}>All monitored statutory compliance deadlines &amp; alerts are clear.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
              {alerts.slice(0, 10).map((al: any, idx: number) => {
                const isHigh = al.severity === 'HIGH' || al.severity === 'ALERT';
                const isWarn = al.severity === 'MEDIUM' || al.severity === 'WARNING';
                return (
                  <Link
                    key={al.id || idx}
                    to={al.link || '/hrm/compliance'}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: 10,
                      borderRadius: 8,
                      textDecoration: 'none',
                      color: '#0f172a',
                      background: isHigh ? '#fef2f2' : isWarn ? '#fffbeb' : '#f8fafc',
                      border: `1px solid ${isHigh ? '#fca5a5' : isWarn ? '#fcd34d' : '#e2e8f0'}`,
                    }}
                  >
                    <AlertCircleIcon size={16} style={{ color: isHigh ? '#dc2626' : isWarn ? '#d97706' : '#0284c7', flexShrink: 0, marginTop: 2 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{al.title}</div>
                      {al.message && <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{al.message}</div>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <div><h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><ShieldIcon size={16} /><span>Pending HR Approvals &amp; Lifecycle</span></h2><p className="hrm-section-desc">Action items across Leaves, Attendance, Exits, Expenses &amp; KYC</p></div>
            <Link to="/hrm/reports" className="erp-btn erp-btn-sm erp-btn-secondary">Reports</Link>
          </div>
          <div className="hrm-quick-list">
            {[
              { to: '/hrm/leave-management', title: 'Leave Applications Pending', count: pending.leaves ?? 0 },
              { to: '/hrm/attendance', title: 'Attendance Regularisations & OT', count: (pending.regularizations ?? 0) + (pending.overtime ?? 0) },
              { to: '/hrm/employee-documents', title: 'Employee KYC Docs Pending Verification', count: pending.documents ?? 0 },
              { to: '/hrm/exits', title: 'Resignations & Pending F&F Settlements', count: pending.exits ?? 0 },
              { to: '/hrm/expenses', title: 'Employee Reimbursement Claims Pending', count: pending.expenses ?? 0 },
            ].map((item) => (
              <Link key={item.to} to={item.to} className="hrm-quick-item">
                <div className="hrm-quick-meta"><span className="hrm-quick-title">{item.title}</span></div>
                <div className="hrm-quick-right">
                  <span className="hrm-quick-count">{item.count}</span>
                  <ArrowRightIcon size={15} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* ROW 5: BIRTHDAYS, WORK ANNIVERSARIES & UPCOMING HOLIDAYS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><AwardIcon size={16} /><span>Upcoming Birthdays &amp; Anniversaries</span></h2>
          </div>
          {birthdays.length === 0 && anniversaries.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No birthdays or work anniversaries within next 30 days.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {birthdays.map((b) => (
                <div key={`b-${b.employeeId}`} style={{ fontSize: 12, padding: 8, borderRadius: 8, background: '#f8fafc', display: 'flex', justifyContent: 'space-between' }}>
                  <span><strong>{b.name}</strong> ({b.department}) · Birthday</span>
                  <span className="erp-badge erp-badge-success">{b.inDays === 0 ? 'Today!' : `In ${b.inDays}d`}</span>
                </div>
              ))}
              {anniversaries.map((a) => (
                <div key={`a-${a.employeeId}`} style={{ fontSize: 12, padding: 8, borderRadius: 8, background: '#f0fdf4', display: 'flex', justifyContent: 'space-between' }}>
                  <span><strong>{a.name}</strong> · {a.yearsCompleted}yr Anniversary</span>
                  <span className="erp-badge erp-badge-secondary">{a.inDays === 0 ? 'Today!' : `In ${a.inDays}d`}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <h2 className="hrm-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CalendarIcon size={16} /><span>Upcoming Indian Holiday Calendar</span></h2>
            <Link to="/hrm/leave-management" className="erp-btn erp-btn-sm erp-btn-secondary">Manage</Link>
          </div>
          {holidays.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No upcoming holidays configured.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {holidays.map((h) => (
                <div key={h.id} style={{ fontSize: 12, padding: 8, borderRadius: 8, background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div><strong>{h.name}</strong> <span style={{ color: '#64748b' }}>({h.state})</span></div>
                  <span>{formatIndianDate(h.date)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="hrm-section-card">
          <div className="hrm-section-header">
            <h2 className="hrm-section-title">Recent Employee Lifecycle Events</h2>
          </div>
          {activity.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No lifecycle history events recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {activity.slice(0, 6).map((act) => (
                <div key={act.id} style={{ fontSize: 12, padding: 8, borderRadius: 8, background: '#f8fafc' }}>
                  <div style={{ fontWeight: 600 }}>{act.title}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{formatIndianDate(act.timestamp)}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </HrmLayout>
  );
};
