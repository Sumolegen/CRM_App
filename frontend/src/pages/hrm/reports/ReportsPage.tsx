import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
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
  XIcon,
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

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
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
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    hrmService
      .getBranches()
      .then((r) => setBranches(r.data || []))
      .catch(() => {});
  }, []);

  const buildParams = useCallback(
    () => ({
      type: reportType,
      month,
      year: year >= 2000 && year <= 2100 ? year : now.getFullYear(),
      financialYear,
      ...(stateFilter !== 'ALL' ? { state: stateFilter } : {}),
      ...(branchId ? { branchId } : {}),
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
    }),
    [reportType, month, year, financialYear, stateFilter, branchId, fromDate, toDate],
  );

  const loadReport = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const data = await hrmService.generateReport(buildParams());
        setReport(data);
        setPage(1);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to generate HR report'));
      } finally {
        setLoading(false);
      }
    },
    [buildParams],
  );

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async (format: 'csv' | 'excel' | 'html') => {
    try {
      setExporting(format);
      setError(null);
      await hrmService.downloadReportExport(buildParams(), format);
      setSuccess(`Exported ${report?.title || reportType} (${format.toUpperCase()})`);
    } catch (err: any) {
      setError(getErrorMessage(err, `Failed to export ${format.toUpperCase()}`));
    } finally {
      setExporting(null);
    }
  };

  const processedRows = useMemo(() => {
    const raw: any[] = report?.rows || [];
    const q = search.trim().toLowerCase();
    const filtered = q
      ? raw.filter((row) =>
          Object.values(row).some((v) =>
            String(v ?? '')
              .toLowerCase()
              .includes(q),
          ),
        )
      : raw;
    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortCol] ?? '';
      const bv = b[sortCol] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [report, search, sortCol, sortAsc]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return processedRows.slice(start, start + pageSize);
  }, [processedRows, page]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const columns: Array<{
    key: string;
    label: string;
    isCurrency?: boolean;
    isNumeric?: boolean;
  }> = report?.columns || [];

  return (
    <HrmLayout
      title="HRMS Reports & Statutory Registers"
      activeTab="reports"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="erp-btn erp-btn-secondary"
            disabled={Boolean(exporting)}
          >
            <DownloadIcon size={15} />
            <span>{exporting === 'csv' ? 'Exporting...' : 'CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="erp-btn erp-btn-secondary"
            disabled={Boolean(exporting)}
          >
            <FileTextIcon size={15} />
            <span>{exporting === 'excel' ? 'Exporting...' : 'Excel'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('html')}
            className="erp-btn erp-btn-primary"
            disabled={Boolean(exporting)}
          >
            <FileTextIcon size={15} />
            <span>{exporting === 'html' ? 'Opening...' : 'Print PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => loadReport()}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Unified Category, Sub-Report & Period Filters Card */}
      <div className="hrm-toolbar-card hrm-toolbar-stacked">
        {/* Category Segmented Tabs */}
        <div className="hrm-segmented-tabs-scroll">
          <div className="hrm-segmented-tabs" role="tablist" aria-label="Report categories">
            {(
              [
                ['EMPLOYEE', 'Employee Reports', <UsersIcon key="e" size={14} />],
                ['ATTENDANCE', 'Attendance & Leave', <CalendarIcon key="a" size={14} />],
                ['PAYROLL', 'Payroll Reports', <DollarSignIcon key="p" size={14} />],
                ['STATUTORY', 'Statutory Registers', <ShieldIcon key="s" size={14} />],
              ] as [ReportCategory, string, React.ReactNode][]
            ).map(([cat, lbl, icon]) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`hrm-segmented-tab ${category === cat ? 'is-active' : ''}`}
                onClick={() => {
                  setCategory(cat);
                  setReportType(REPORT_CATALOG[cat][0].type);
                }}
              >
                {icon}
                <span>{lbl}</span>
                <span className="hrm-segmented-count">{REPORT_CATALOG[cat].length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Report Type Sub-Tabs */}
        <div
          className="hrm-segmented-tabs-scroll"
          style={{
            paddingTop: 10,
            borderTop: '1px solid rgba(16, 185, 129, 0.14)',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
            {REPORT_CATALOG[category].map((item) => (
              <button
                key={item.type}
                type="button"
                className={`erp-btn erp-btn-sm ${
                  reportType === item.type ? 'erp-btn-primary' : 'erp-btn-secondary'
                }`}
                onClick={() => setReportType(item.type)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Labeled Period, Location & Date Range Filters */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid rgba(16, 185, 129, 0.14)',
            width: '100%',
          }}
        >
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Month
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              aria-label="Month"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2026, m - 1, 1).toLocaleString('en-IN', { month: 'short' })}
                </option>
              ))}
            </select>
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Year
            </label>
            <input
              type="number"
              className="hrm-form-control"
              style={{ height: 38 }}
              min={2000}
              max={2100}
              value={year}
              onChange={(e) => {
                const next = Number(e.target.value);
                setYear(Number.isFinite(next) ? next : now.getFullYear());
              }}
              aria-label="Year"
            />
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Financial Year
            </label>
            <input
              className="hrm-form-control"
              style={{ height: 38 }}
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
              placeholder="2026-27"
              aria-label="Financial Year"
            />
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              State
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="State Filter"
            >
              <option value="ALL">All States</option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Branch
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              aria-label="Branch Filter"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              From Date
            </label>
            <input
              type="date"
              className="hrm-form-control"
              style={{ height: 38 }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From Date"
            />
          </div>

          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              To Date
            </label>
            <input
              type="date"
              className="hrm-form-control"
              style={{ height: 38 }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To Date"
            />
          </div>
        </div>
      </div>

      {/* Statutory Preparation Notice (CRM Emerald Theme) */}
      {report?.disclaimer && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            background: '#f0fdf4',
            border: '1px solid rgba(16, 185, 129, 0.28)',
            fontSize: 12.5,
            color: '#065f46',
            lineHeight: 1.5,
          }}
        >
          <ShieldIcon size={16} style={{ flexShrink: 0, color: '#059669' }} />
          <span>
            <strong>Statutory Preparation Notice:</strong> {report.disclaimer}
          </span>
        </div>
      )}

      {/* Report Data Table Card with Unified Header & Search */}
      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <div style={{ minWidth: 220, flex: '1 1 280px' }}>
            <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.3 }}>
              {report?.title || 'Loading Report...'}
            </div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: '#64748b',
                marginTop: 2,
              }}
            >
              Period: {report?.periodLabel || '—'} · Matching Rows:{' '}
              <strong>{processedRows.length}</strong>
              {report?.totals && (
                <>
                  {' · '}
                  {Object.entries(report.totals)
                    .map(([k, v]) => `${k}: ${formatInr(Number(v))}`)
                    .join(' · ')}
                </>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            <div
              className="hrm-search-field"
              style={{ width: 260, maxWidth: '100%', minWidth: 200 }}
            >
              <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Filter report rows..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter report rows"
              />
              {search && (
                <button
                  type="button"
                  className="hrm-search-clear-btn"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear filter"
                >
                  <XIcon size={14} />
                </button>
              )}
            </div>
            <span className="hrm-count-pill">
              {processedRows.length} {processedRows.length === 1 ? 'row' : 'rows'}
            </span>
          </div>
        </div>

        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    className={c.isCurrency || c.isNumeric ? 'is-right' : ''}
                    style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                    onClick={() => {
                      if (sortCol === c.key) setSortAsc(!sortAsc);
                      else {
                        setSortCol(c.key);
                        setSortAsc(true);
                      }
                    }}
                  >
                    {c.label} {sortCol === c.key ? (sortAsc ? '↑' : '↓') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="hrm-table-empty">
                    Generating report...
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="hrm-table-empty">
                    No live database records found for the selected report criteria.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => {
                      const val = row[col.key];
                      const isMoney = col.isCurrency && typeof val === 'number';
                      return (
                        <td
                          key={col.key}
                          className={col.isCurrency || col.isNumeric ? 'is-right' : ''}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          {isMoney ? (
                            <span className="hrm-salary-val" style={{ color: '#059669' }}>
                              {formatInr(val)}
                            </span>
                          ) : (
                            String(val ?? '—')
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 18px',
              fontSize: 12.5,
              borderTop: '1px solid rgba(16, 185, 129, 0.14)',
              color: '#475569',
            }}
          >
            <span>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="erp-btn erp-btn-sm erp-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Prev
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-sm erp-btn-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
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
    </HrmLayout>
  );
};
