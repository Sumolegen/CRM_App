import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmDashboardStats } from '../../../types/hrm.types';
import {
  UsersIcon,
  CheckCircleIcon,
  ClockIcon,
  BriefcaseIcon,
  RefreshCwIcon,
  CalendarIcon,
  DollarSignIcon,
  BuildingIcon,
  TargetIcon,
  FileTextIcon,
  BarChart2Icon,
  ArrowRightIcon,
} from '../../../components/common/Icons';

const DEFAULT_STATS: HrmDashboardStats = {
  totalEmployees: 0,
  activeEmployees: 0,
  totalDepartments: 0,
  totalDesignations: 0,
  todayPresentCount: 0,
  pendingLeavesCount: 0,
  openJobPostingsCount: 0,
  pendingExpensesCount: 0,
};

export const HrmDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<HrmDashboardStats>(DEFAULT_STATS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await hrmService.getDashboardStats();
      if (res) {
        setStats({
          totalEmployees: Number(res.totalEmployees ?? 0),
          activeEmployees: Number(res.activeEmployees ?? 0),
          totalDepartments: Number(res.totalDepartments ?? 0),
          totalDesignations: Number(res.totalDesignations ?? 0),
          todayPresentCount: Number(res.todayPresentCount ?? 0),
          pendingLeavesCount: Number(res.pendingLeavesCount ?? 0),
          openJobPostingsCount: Number(res.openJobPostingsCount ?? 0),
          pendingExpensesCount: Number(res.pendingExpensesCount ?? 0),
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickCheckIn = async () => {
    try {
      await hrmService.checkIn({ employeeId: 'emp-101', method: 'WEB_PORTAL' });
      setSuccess('Successfully clocked in for today!');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to clock in');
    }
  };

  const quickOperations = [
    {
      to: '/hrm/employees',
      title: 'Employee Directory',
      subtitle: 'Profiles, roles, and workforce records',
      icon: <UsersIcon size={17} />,
      count: stats.totalEmployees,
    },
    {
      to: '/hrm/leave-management',
      title: 'Leave Requests',
      subtitle: 'Review time-off and manager approvals',
      icon: <CalendarIcon size={17} />,
      count: stats.pendingLeavesCount,
    },
    {
      to: '/hrm/attendance',
      title: 'Attendance Roster',
      subtitle: 'Real-time clock-ins and daily logs',
      icon: <CheckCircleIcon size={17} />,
      count: stats.todayPresentCount,
    },
    {
      to: '/hrm/payroll',
      title: 'Monthly Payroll',
      subtitle: 'Payroll runs, payslips, and payouts',
      icon: <DollarSignIcon size={17} />,
    },
  ];

  const talentOrganization = [
    {
      to: '/hrm/departments',
      title: 'Departments & Cost Centers',
      subtitle: 'Business divisions and team structure',
      icon: <BuildingIcon size={17} />,
      count: stats.totalDepartments,
    },
    {
      to: '/hrm/recruitment',
      title: 'Open Recruitment Postings',
      subtitle: 'Active job openings and hiring pipeline',
      icon: <TargetIcon size={17} />,
      count: stats.openJobPostingsCount,
    },
    {
      to: '/hrm/expenses',
      title: 'Expense Claims',
      subtitle: 'Pending employee reimbursements',
      icon: <FileTextIcon size={17} />,
      count: stats.pendingExpensesCount,
    },
    {
      to: '/hrm/reports',
      title: 'HR Analytics & Reports',
      subtitle: 'Headcount trends and executive insights',
      icon: <BarChart2Icon size={17} />,
    },
  ];

  return (
    <HrmLayout
      title="HRM Overview & Workforce Analytics"
      subtitle="Comprehensive view of employee headcount, attendance, operations, and talent"
      activeTab="dashboard"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={handleQuickCheckIn}
            className="erp-btn erp-btn-primary"
          >
            <ClockIcon size={15} />
            <span>Quick Check-In</span>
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
      {/* KPI Summary Cards */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)' }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Employees</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : stats.totalEmployees}</div>
          <div className="hrm-kpi-sub is-positive">
            {loading ? 'Loading...' : `${stats.activeEmployees} currently active`}
          </div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{ ['--kpi-accent' as any]: '#059669', ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)' }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Today's Attendance</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : stats.todayPresentCount}</div>
          <div className="hrm-kpi-sub">Clocked-in team members</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)' }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Pending Leaves</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : stats.pendingLeavesCount}</div>
          <div className="hrm-kpi-sub">Awaiting manager approval</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{ ['--kpi-accent' as any]: '#0d9488', ['--kpi-accent-soft' as any]: 'rgba(13, 148, 136, 0.12)' }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Departments</span>
            <span className="hrm-kpi-icon-box">
              <BriefcaseIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{loading ? '—' : stats.totalDepartments}</div>
          <div className="hrm-kpi-sub">Active business divisions</div>
        </div>
      </div>

      {/* Organized Quick Actions Grid */}
      <div className="hrm-section-grid">
        <section className="hrm-section-card" aria-label="Quick Operations">
          <div className="hrm-section-header">
            <div>
              <h2 className="hrm-section-title">Quick Operations</h2>
              <p className="hrm-section-desc">Daily workforce tasks and approvals</p>
            </div>
            <span className="hrm-section-badge">{quickOperations.length} modules</span>
          </div>

          <div className="hrm-quick-list">
            {quickOperations.map((item) => (
              <Link key={item.to} to={item.to} className="hrm-quick-item">
                <div className="hrm-quick-left">
                  <span className="hrm-quick-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="hrm-quick-meta">
                    <span className="hrm-quick-title">{item.title}</span>
                    <span className="hrm-quick-subtitle">{item.subtitle}</span>
                  </div>
                </div>
                <div className="hrm-quick-right">
                  {item.count !== undefined && (
                    <span className="hrm-quick-count">{item.count}</span>
                  )}
                  <span className="hrm-quick-arrow" aria-hidden="true">
                    <ArrowRightIcon size={15} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="hrm-section-card" aria-label="Talent & Organization">
          <div className="hrm-section-header">
            <div>
              <h2 className="hrm-section-title">Talent & Organization</h2>
              <p className="hrm-section-desc">Structure, hiring, claims, and reporting</p>
            </div>
            <span className="hrm-section-badge">{talentOrganization.length} modules</span>
          </div>

          <div className="hrm-quick-list">
            {talentOrganization.map((item) => (
              <Link key={item.to} to={item.to} className="hrm-quick-item">
                <div className="hrm-quick-left">
                  <span className="hrm-quick-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="hrm-quick-meta">
                    <span className="hrm-quick-title">{item.title}</span>
                    <span className="hrm-quick-subtitle">{item.subtitle}</span>
                  </div>
                </div>
                <div className="hrm-quick-right">
                  {item.count !== undefined && (
                    <span className="hrm-quick-count">{item.count}</span>
                  )}
                  <span className="hrm-quick-arrow" aria-hidden="true">
                    <ArrowRightIcon size={15} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </HrmLayout>
  );
};
