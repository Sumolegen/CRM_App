import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmBranch } from '../../../types/hrm.types';
import { INDIAN_STATES, formatInr } from '../../../types/indian-hrms.constants';
import {
  RefreshCwIcon,
  DownloadIcon,
  UsersIcon,
  CalendarIcon,
  DollarSignIcon,
  ShieldIcon,
  SearchIcon,
  FileTextIcon,
} from '../../../components/common/Icons';

type ReportCategory = 'EMPLOYEE' | 'ATTENDANCE' | 'PAYROLL' | 'STATUTORY';

const REPORT_CATALOG: Record<ReportCategory, Array<{ type: string; label: string }>> = {
  EMPLOYEE: [
    { type: 'employee_master', label: 'Employee Master' },
    { type: 'department_wise', label: 'Department-Wise Staff' },
    { type: 'joining_report', label: 'Joining Report' },
    { type: 'exit_report', label: 'Exit & F&F Report' },
    { type: 'probation_report', label: 'Probation Due' },
    { type: 'contract_expiry', label: 'Contract Expiry' },
  ],
  ATTENDANCE: [
    { type: 'daily_attendance', label: 'Daily Attendance' },
    { type: 'monthly_attendance', label: 'Monthly Attendance' },
    { type: 'late_arrivals', label: 'Late Arrivals' },
    { type: 'absenteeism', label: 'Absenteeism' },
    { type: 'overtime_report', label: 'Overtime Register (2x)' },
    { type: 'leave_summary', label: 'Leave Balances & Usage' },
  ],
  PAYROLL: [
    { type: 'monthly_payroll', label: 'Monthly Payroll' },
    { type: 'salary_register', label: 'Salary Register' },
    { type: 'bank_transfer_advice', label: 'NEFT Bank Advice' },
    { type: 'deduction_report', label: 'Salary Deductions' },
    { type: 'employer_contribution_report', label: 'Employer Contributions' },
    { type: 'ctc_report', label: 'Employee CTC Report' },
    { type: 'payroll_reconciliation', label: 'Payroll Reconciliation (MoM)' },
  ],
  STATUTORY: [
    { type: 'pf_contribution', label: 'PF / EPS Contribution' },
    { type: 'esi_contribution', label: 'ESI Contribution' },
    { type: 'pt_report', label: 'Professional Tax (PT)' },
    { type: 'lwf_report', label: 'Labour Welfare Fund (LWF)' },
    { type: 'tds_report', label: 'Income Tax & TDS' },
    { type: 'gratuity_report', label: 'Gratuity Valuation' },
    { type: 'bonus_report', label: 'Statutory Bonus' },
    { type: 'minimum_wages_report', label: 'Minimum Wages Audit' },
    { type: 'compliance_register', label: 'Compliance Calendar Register' },
  ],
};

export const ReportsPage: React.FC = () => {
  const now = new Date();
  const [category, setCategory] = useState<ReportCategory>('EMPLOYEE');
  const [reportType, setReportType] = useState('employee_master');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [financialYear, setFinancialYear] = useState('2026-27');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [branchId, setBranchId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [report, setReport] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    hrmService.getBranches().then((r) => setBranches(r.data || [])).catch(() => {});
  }, []);

  const buildParams = useCallback(() => ({
    type: reportType,
    month,
    year,
    financialYear,
    ...(stateFilter !== 'ALL' ? { state: stateFilter } : {}),
    ...(branchId ? { branchId } : {}),
    ...(fromDate ? { fromDate } : {}),
    ...(toDate ? { toDate } : {}),
  }), [reportType, month, year, financialYear, stateFilter, branchId, fromDate, toDate]);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await hrmService.generateReport(buildParams());
      setReport(data);
      setPage(1);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate HR report');
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async (format: 'csv' | 'excel' | 'html') => {
    try {
      await hrmService.downloadReportExport(buildParams(), format);
      setSuccess(`Exported ${report?.title || reportType} (${format.toUpperCase()})`);
    } catch (err: any) {
      setError(err?.message || `Failed to export ${format.toUpperCase()}`);
    }
  };

  const processedRows = useMemo(() => {
    const raw: any[] = report?.rows || [];
    const q = search.trim().toLowerCase();
    const filtered = q
      ? raw.filter((row) => Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q)))
      : raw;
    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortCol] ?? '';
      const bv = b[sortCol] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [report, search, sortCol, sortAsc]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return processedRows.slice(start, start + pageSize);
  }, [processedRows, page]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const columns: Array<{ key: string; label: string; isCurrency?: boolean; isNumeric?: boolean }> =
    report?.columns || [];

  return (
    <HrmLayout
      title="Indian HRMS Reports, Statutory Registers & Exports"
      subtitle="Live PostgreSQL analytics and downloadable CSV, Excel (.xls) & Print-PDF registers across Employee, Attendance, Payroll & Compliance"
      activeTab="reports"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => handleExport('csv')} className="erp-btn erp-btn-secondary">
            <DownloadIcon size={15} /><span>Export CSV</span>
          </button>
          <button type="button" onClick={() => handleExport('excel')} className="erp-btn erp-btn-secondary">
            <FileTextIcon size={15} /><span>Export Excel (.xls)</span>
          </button>
          <button type="button" onClick={() => handleExport('html')} className="erp-btn erp-btn-primary">
            <FileTextIcon size={15} /><span>Printable PDF View</span>
          </button>
          <button type="button" onClick={loadReport} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Category Switcher */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([
            ['EMPLOYEE', 'Employee Reports', <UsersIcon key="e" size={14} />],
            ['ATTENDANCE', 'Attendance & Leave', <CalendarIcon key="a" size={14} />],
            ['PAYROLL', 'Payroll Reports', <DollarSignIcon key="p" size={14} />],
            ['STATUTORY', 'Statutory Registers', <ShieldIcon key="s" size={14} />],
          ] as [ReportCategory, string, React.ReactNode][]).map(([cat, lbl, icon]) => (
            <button
              key={cat}
              type="button"
              className={`erp-btn erp-btn-sm ${category === cat ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              onClick={() => {
                setCategory(cat);
                setReportType(REPORT_CATALOG[cat][0].type);
              }}
            >{icon}<span>{lbl}</span></button>
          ))}
        </div>

        <div className="hrm-toolbar-controls" style={{ flexWrap: 'wrap' }}>
          <select className="hrm-filter-select" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>{new Date(2026, m - 1, 1).toLocaleString('en-IN', { month: 'short' })}</option>
            ))}
          </select>
          <input type="number" className="erp-form-input" style={{ width: 80 }} value={year} onChange={(e) => setYear(Number(e.target.value))} />
          <input className="erp-form-input" style={{ width: 92 }} value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} title="Financial Year" />
          <select className="hrm-filter-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
            <option value="ALL">All States</option>
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="hrm-filter-select" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">All Branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {/* Report Type Selector Pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {REPORT_CATALOG[category].map((item) => (
          <button
            key={item.type}
            type="button"
            className={`erp-btn erp-btn-sm ${reportType === item.type ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setReportType(item.type)}
          >{item.label}</button>
        ))}
      </div>

      {/* Non-Filing Statutory Notice */}
      {report?.disclaimer && (
        <div style={{ padding: '9px 14px', borderRadius: 8, background: '#fef3c7', border: '1px solid #f59e0b', fontSize: 12, color: '#78350f', marginBottom: 14 }}>
          <strong>Statutory Preparation Notice:</strong> {report.disclaimer}
        </div>
      )}

      {/* Report Meta + Search */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 14 }}>
        <div>
          <strong style={{ fontSize: 15 }}>{report?.title || 'Loading Report...'}</strong>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            Period: {report?.periodLabel || '—'} · Matching Rows: <strong>{processedRows.length}</strong>
            {report?.totals && (
              <>
                {' · '}
                {Object.entries(report.totals).map(([k, v]) => `${k}: ${formatInr(Number(v))}`).join(' · ')}
              </>
            )}
          </div>
        </div>
        <div className="hrm-toolbar-controls">
          <input type="date" className="erp-form-input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="From Date" />
          <input type="date" className="erp-form-input" value={toDate} onChange={(e) => setToDate(e.target.value)} title="To Date" />
          <div className="erp-search-box" style={{ minWidth: 200 }}>
            <SearchIcon size={14} />
            <input placeholder="Filter report rows..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    className={c.isCurrency || c.isNumeric ? 'is-right' : ''}
                    style={{ cursor: 'pointer', userSelect: 'none' }}
                    onClick={() => {
                      if (sortCol === c.key) setSortAsc(!sortAsc);
                      else { setSortCol(c.key); setSortAsc(true); }
                    }}
                  >
                    {c.label} {sortCol === c.key ? (sortAsc ? '↑' : '↓') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagedRows.length === 0 ? (
                <tr><td colSpan={Math.max(1, columns.length)} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No live database records found for the selected report criteria.</td></tr>
              ) : pagedRows.map((row, idx) => (
                <tr key={idx}>
                  {columns.map((col) => {
                    const val = row[col.key];
                    return (
                      <td key={col.key} className={col.isCurrency || col.isNumeric ? 'is-right' : ''}>
                        {col.isCurrency && typeof val === 'number'
                          ? formatInr(val)
                          : String(val ?? '—')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', fontSize: 12, borderTop: '1px solid #e2e8f0' }}>
            <span>Page {page} of {totalPages}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
              <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </HrmLayout>
  );
};
