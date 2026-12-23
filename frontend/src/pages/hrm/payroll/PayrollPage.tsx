import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmEmployee,
  HrmBranch,
  HrmSalaryStructure,
  HrmEmployeeLoanAdvance,
  HrmPayrollRun,
  HrmPayslip,
} from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  XIcon,
  LockIcon,
  EyeIcon,
  ZapIcon,
  FileTextIcon,
  DollarSignIcon,
  ShieldIcon,
  BuildingIcon,
} from '../../../components/common/Icons';

type PayrollTab = 'runs' | 'structures' | 'payslips' | 'loans';

const getInitials = (name?: string | null) => {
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

export const PayrollPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PayrollTab>('runs');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [runs, setRuns] = useState<HrmPayrollRun[]>([]);
  const [structures, setStructures] = useState<HrmSalaryStructure[]>([]);
  const [payslips, setPayslips] = useState<HrmPayslip[]>([]);
  const [loans, setLoans] = useState<HrmEmployeeLoanAdvance[]>([]);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Run Payroll Modal
  const [showRunModal, setShowRunModal] = useState(false);
  const [runForm, setRunForm] = useState({
    month: new Date().toISOString().slice(0, 7),
    branchId: '',
  });

  // Salary Structure Modal
  const [showStructModal, setShowStructModal] = useState(false);
  const [structMode, setStructMode] = useState<'auto' | 'manual'>('auto');
  const [structForm, setStructForm] = useState({
    employeeId: '',
    structureName: 'Standard Indian CTC Structure',
    effectiveFrom: new Date().toISOString().split('T')[0],
    annualCtc: '900000',
    basicPay: '37500',
    daPay: '0',
    hraPay: '15000',
    conveyancePay: '1600',
    medicalPay: '1250',
    specialAllowance: '15000',
    revisionReason: 'Initial Indian CTC Structure',
  });
  const [previewData, setPreviewData] = useState<any>(null);

  // Loan Modal
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanForm, setLoanForm] = useState({
    employeeId: '',
    type: 'SALARY_ADVANCE' as 'SALARY_ADVANCE' | 'LOAN',
    principalAmount: '25000',
    interestRate: '0',
    tenureMonths: '5',
    startMonth: new Date().toISOString().slice(0, 7),
    reason: '',
  });

  // View Payslip Modal
  const [viewingSlip, setViewingSlip] = useState<HrmPayslip | null>(null);

  // Bank Advice Modal
  const [bankAdvice, setBankAdvice] = useState<any>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) setError(null);
      const [runsRes, slipsRes, strRes, lnRes, empRes, brRes] = await Promise.all([
        hrmService.getPayrollRuns(),
        hrmService.getPayslips(),
        hrmService.getSalaryStructures().catch(() => ({ data: [] })),
        hrmService.getLoansAdvances().catch(() => ({ data: [] })),
        hrmService.getEmployees().catch(() => ({ data: [] })),
        hrmService.getBranches().catch(() => ({ data: [] })),
      ]);
      setRuns(runsRes?.data || []);
      setPayslips(slipsRes?.data || []);
      setStructures((strRes as any)?.data || []);
      setLoans((lnRes as any)?.data || []);
      setEmployees((empRes as any)?.data || []);
      setBranches((brRes as any)?.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load payroll data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const runAction = useCallback(
    async (key: string, fn: () => Promise<string | void>, fallbackErr: string) => {
      if (actionLoading) return;
      try {
        setActionLoading(key);
        setError(null);
        const msg = await fn();
        if (msg) setSuccess(msg);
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

  const latestRun = runs[0];

  const handlePreviewStructure = async () => {
    try {
      setModalError(null);
      const payload =
        structMode === 'auto'
          ? {
              employeeId: structForm.employeeId || undefined,
              annualCtc: Number(structForm.annualCtc || 0),
              effectiveDate: structForm.effectiveFrom,
            }
          : {
              employeeId: structForm.employeeId || undefined,
              basicPay: Number(structForm.basicPay || 0),
              daPay: Number(structForm.daPay || 0),
              hraPay: Number(structForm.hraPay || 0),
              conveyancePay: Number(structForm.conveyancePay || 0),
              medicalPay: Number(structForm.medicalPay || 0),
              specialAllowance: Number(structForm.specialAllowance || 0),
              effectiveDate: structForm.effectiveFrom,
            };
      const res = await hrmService.previewSalaryStructure(payload);
      setPreviewData(res);
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to preview CTC breakup'));
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setProcessing(true);
      setModalError(null);
      const payload =
        structMode === 'auto'
          ? {
              employeeId: structForm.employeeId,
              structureName: structForm.structureName,
              effectiveFrom: structForm.effectiveFrom,
              autoComputeBreakup: true,
              annualCtc: Number(structForm.annualCtc),
              revisionReason: structForm.revisionReason,
            }
          : {
              employeeId: structForm.employeeId,
              structureName: structForm.structureName,
              effectiveFrom: structForm.effectiveFrom,
              autoComputeBreakup: false,
              basicPay: Number(structForm.basicPay),
              daPay: Number(structForm.daPay),
              hraPay: Number(structForm.hraPay),
              conveyancePay: Number(structForm.conveyancePay),
              medicalPay: Number(structForm.medicalPay),
              specialAllowance: Number(structForm.specialAllowance),
              revisionReason: structForm.revisionReason,
            };
      await hrmService.createSalaryStructure(payload);
      setSuccess('Indian Salary Structure saved and synced to Employee CTC');
      setShowStructModal(false);
      setPreviewData(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save salary structure'));
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessRun = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setProcessing(true);
      setModalError(null);
      const res: any = await hrmService.processPayrollRun({
        month: runForm.month,
        ...(runForm.branchId ? { branchId: runForm.branchId } : {}),
      });
      if (Array.isArray(res?.runs) && res.runs.length > 0) {
        setSuccess(
          `Payroll computed for ${res.month}: ${res.count} branch run(s), ${res.employeeCount} payslips (Net ${formatInr(res.totalNet)})`,
        );
      } else {
        setSuccess(
          `Payroll computed for ${res.month}: ${res.employeeCount} payslips generated (Net ${formatInr(res.totalNet)})`,
        );
      }
      setShowRunModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Payroll execution failed'));
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setProcessing(true);
      setModalError(null);
      await hrmService.createLoanAdvance({
        employeeId: loanForm.employeeId,
        type: loanForm.type,
        principalAmount: Number(loanForm.principalAmount),
        interestRate: Number(loanForm.interestRate || 0),
        tenureMonths: Number(loanForm.tenureMonths || 1),
        startMonth: loanForm.startMonth,
        reason: loanForm.reason || undefined,
      });
      setSuccess('Loan / Salary Advance sanctioned with EMI schedule');
      setShowLoanModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to sanction loan'));
    } finally {
      setProcessing(false);
    }
  };

  const filteredSlips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payslips.filter(
      (s) =>
        !q ||
        (s.employeeName || '').toLowerCase().includes(q) ||
        (s.employeeNumber || '').toLowerCase().includes(q) ||
        (s.payPeriod || '').toLowerCase().includes(q),
    );
  }, [payslips, search]);

  const busy = actionLoading !== null;

  const getRunBranches = useCallback(
    (r: HrmPayrollRun): { list: Array<{ id: string; name: string; state: string }>; unassigned: number } => {
      if (r.branch) return { list: [r.branch], unassigned: 0 };
      if (r.branches && r.branches.length > 0) {
        return { list: r.branches, unassigned: r.unassignedBranchCount || 0 };
      }
      // Live fallback: derive branch names from payslips + employees even before backend restart
      const map = new Map<string, { id: string; name: string; state: string }>();
      let unassigned = 0;
      const runSlips = payslips.filter((s) => s.payrollRunId === r.id);
      for (const slip of runSlips) {
        const emp = employees.find((e) => e.id === slip.employeeId);
        const br =
          (emp as any)?.branch || (emp?.branchId ? branches.find((b) => b.id === emp.branchId) : null);
        if (br && br.id && br.name) {
          map.set(br.id, { id: br.id, name: br.name, state: br.state || '' });
        } else if (slip.branchName) {
          map.set(slip.branchName, {
            id: slip.branchName,
            name: slip.branchName,
            state: slip.branchState || '',
          });
        } else {
          unassigned += 1;
        }
      }
      return { list: Array.from(map.values()), unassigned };
    },
    [payslips, employees, branches],
  );
  const epfTotal =
    (latestRun?.totalEmployeePf || 0) +
    (latestRun?.totalEmployerPf || 0) +
    (latestRun?.totalEps || 0) +
    (latestRun?.totalEdli || 0);
  const esiTotal = (latestRun?.totalEmployeeEsi || 0) + (latestRun?.totalEmployerEsi || 0);
  const taxTotal =
    (latestRun?.totalPt || 0) + (latestRun?.totalLwf || 0) + (latestRun?.totalTds || 0);

  return (
    <HrmLayout
      title="Indian Payroll Processing & Salary Structures"
      subtitle="CTC builder (50% Wage Code), LOP & Overtime adjustments, EPF/EPS/EDLI, ESIC, State PT/LWF, IT Act 2025 TDS, EMI recovery & NEFT Bank Advice"
      activeTab="payroll"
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
              setShowRunModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <ZapIcon size={15} />
            <span>Run Monthly Payroll</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setStructForm({ ...structForm, employeeId: employees[0]?.id || '' });
              setPreviewData(null);
              setShowStructModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <PlusIcon size={15} />
            <span>New Salary Structure</span>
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
      {/* Latest Run Summary KPI Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Latest Net Payout</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(latestRun?.totalNet)}</div>
          <div className="hrm-kpi-sub">
            {latestRun?.month ? `Batch period: ${latestRun.month}` : 'No payroll run yet'}
          </div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">EPF + EPS + EDLI</span>
            <span className="hrm-kpi-icon-box">
              <ShieldIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(epfTotal)}</div>
          <div className="hrm-kpi-sub">Provident fund contributions</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#0d9488',
            ['--kpi-accent-soft' as any]: 'rgba(13, 148, 136, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">ESIC (0.75% + 3.25%)</span>
            <span className="hrm-kpi-icon-box">
              <BuildingIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(esiTotal)}</div>
          <div className="hrm-kpi-sub">Employee &amp; employer ESI</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">PT + LWF + TDS</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(taxTotal)}</div>
          <div className="hrm-kpi-sub">Statutory tax withholdings</div>
        </div>
      </div>

      {/* Unified Segmented Tabs & Contextual Controls Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="Payroll views">
          {([
            ['runs', 'Payroll Runs', runs.length],
            ['structures', 'Salary Structures', structures.length],
            ['payslips', 'Payslips', payslips.length],
            ['loans', 'Loans & Advances', loans.length],
          ] as [PayrollTab, string, number][]).map(([k, lbl, count]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={activeTab === k}
              className={`hrm-segmented-tab ${activeTab === k ? 'is-active' : ''}`}
              onClick={() => setActiveTab(k)}
            >
              <span>{lbl}</span>
              <span className="hrm-segmented-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="hrm-toolbar-controls">
          {activeTab === 'payslips' && (
            <div className="hrm-search-field hrm-toolbar-search">
              <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="hrm-search-field-input"
                placeholder="Search employee or month..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search payslips"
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
          )}

          {activeTab === 'loans' && (
            <button
              type="button"
              className="erp-btn erp-btn-sm erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setLoanForm({ ...loanForm, employeeId: employees[0]?.id || '' });
                setShowLoanModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Sanction Advance / Loan</span>
            </button>
          )}
        </div>
      </div>

      {/* PAYROLL RUNS TAB */}
      {activeTab === 'runs' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Period &amp; FY</th>
                  <th>Branch</th>
                  <th className="is-right">Staff</th>
                  <th className="is-right">Gross (₹)</th>
                  <th className="is-right">Deductions (₹)</th>
                  <th className="is-right">ER Contrib. (₹)</th>
                  <th className="is-right">Net Payable (₹)</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="hrm-table-empty">
                      Loading payroll batches...
                    </td>
                  </tr>
                ) : runs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="hrm-table-empty">
                      No payroll runs generated yet. Click &quot;Run Monthly Payroll&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  runs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{r.month}</span>
                          <span className="hrm-contact-phone">
                            {r.periodCode || ''}
                            {r.financialYear ? ` • FY ${r.financialYear}` : ''}
                          </span>
                        </div>
                      </td>
                      <td>
                        {(() => {
                          const resolved = getRunBranches(r);
                          if (resolved.list.length > 0) {
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {resolved.list.map((br) => (
                                  <div key={br.id} className="hrm-contact-cell">
                                    <span className="hrm-emp-name">{br.name}</span>
                                    {br.state && <span className="hrm-contact-phone">{br.state}</span>}
                                  </div>
                                ))}
                                {resolved.unassigned > 0 && (
                                  <span className="hrm-contact-phone">
                                    +{resolved.unassigned} unassigned
                                  </span>
                                )}
                              </div>
                            );
                          }
                          return (
                            <div className="hrm-contact-cell">
                              <span className="hrm-emp-name" style={{ color: '#64748b' }}>
                                Unassigned
                              </span>
                              <span className="hrm-contact-phone">Assign branch in Employees</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="is-right">{r.employeeCount}</td>
                      <td className="is-right">{formatInr(r.totalGross)}</td>
                      <td className="is-right" style={{ color: '#dc2626' }}>
                        {formatInr(r.totalDeductions)}
                      </td>
                      <td className="is-right">{formatInr(r.totalEmployerContributions)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(r.totalNet)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            r.status === 'PAID' || r.status === 'LOCKED' || r.status === 'APPROVED'
                              ? 'is-active'
                              : 'is-leave'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {(r.status === 'GENERATED' || r.status === 'DRAFT') && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `submit-${r.id}`,
                                  async () => {
                                    await hrmService.submitPayrollRun(r.id);
                                    return `Submitted ${r.month} for approval`;
                                  },
                                  `Failed to submit ${r.month}`,
                                )
                              }
                            >
                              {actionLoading === `submit-${r.id}` ? 'Submitting...' : 'Submit'}
                            </button>
                          )}
                          {(r.status === 'GENERATED' || r.status === 'PENDING_APPROVAL') && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-primary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `approve-${r.id}`,
                                  async () => {
                                    await hrmService.approvePayrollRun(r.id);
                                    return `Approved ${r.month}`;
                                  },
                                  `Failed to approve ${r.month}`,
                                )
                              }
                            >
                              <CheckIcon size={13} />
                              <span>{actionLoading === `approve-${r.id}` ? 'Approving...' : 'Approve'}</span>
                            </button>
                          )}
                          {r.status === 'APPROVED' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-primary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `lock-${r.id}`,
                                  async () => {
                                    await hrmService.lockPayrollRun(r.id);
                                    return `Locked ${r.month} and settled loan EMIs`;
                                  },
                                  `Failed to lock ${r.month}`,
                                )
                              }
                            >
                              <LockIcon size={13} />
                              <span>{actionLoading === `lock-${r.id}` ? 'Locking...' : 'Lock'}</span>
                            </button>
                          )}
                          {(r.status === 'LOCKED' || r.status === 'APPROVED') && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() => {
                                const ref = window.prompt(
                                  'NEFT / Bank Batch UTR Reference:',
                                  `NEFT-${r.periodCode || 'BATCH'}-${Date.now().toString().slice(-4)}`,
                                );
                                if (ref === null) return;
                                runAction(
                                  `paid-${r.id}`,
                                  async () => {
                                    await hrmService.markPayrollPaid(r.id, ref);
                                    return `Marked ${r.month} as PAID (${ref})`;
                                  },
                                  `Failed to mark ${r.month} as paid`,
                                );
                              }}
                            >
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-edit"
                            title="View Bank Transfer Advice"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                `advice-${r.id}`,
                                async () => {
                                  const ba = await hrmService.getBankAdvice(r.id);
                                  setBankAdvice(ba);
                                },
                                'Failed to load bank transfer advice',
                              )
                            }
                          >
                            <FileTextIcon size={14} />
                          </button>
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

      {/* SALARY STRUCTURES TAB */}
      {activeTab === 'structures' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Effective From</th>
                  <th className="is-right">Annual CTC (₹)</th>
                  <th className="is-right">Basic + DA</th>
                  <th className="is-right">HRA / Allow.</th>
                  <th className="is-right">Monthly Gross</th>
                  <th className="is-right">50% Wage Base</th>
                  <th className="is-right">Est. Take-Home</th>
                  <th>Min Wage</th>
                </tr>
              </thead>
              <tbody>
                {structures.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="hrm-table-empty">
                      No custom Indian CTC structures assigned yet.
                    </td>
                  </tr>
                ) : (
                  structures.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(s.employeeName || s.employeeId)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{s.employeeName || s.employeeId}</span>
                            <span className="hrm-contact-phone">
                              {s.employeeNumber} • {s.branchState || 'India'}
                              {!s.isActive ? ' (Historical)' : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatIndianDate(s.effectiveFrom)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val">{formatInr(s.annualCtc)}</span>
                      </td>
                      <td className="is-right">{formatInr(s.basicPay + s.daPay)}</td>
                      <td className="is-right">
                        {formatInr(s.hraPay + s.conveyancePay + s.medicalPay + s.specialAllowance)}
                      </td>
                      <td className="is-right">
                        <strong>{formatInr(s.grossSalary)}</strong>
                      </td>
                      <td className="is-right">{formatInr(s.statutoryWageBase)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(s.netTakeHomeEstimate)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${s.minimumWageCompliant ? 'is-active' : 'is-terminated'}`}
                          title={s.minimumWageAlert || ''}
                        >
                          {s.minimumWageCompliant ? 'Compliant' : 'Below Min Wage'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYSLIPS TAB */}
      {activeTab === 'payslips' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Pay Period</th>
                  <th>Employee</th>
                  <th className="is-right">Paid / LOP</th>
                  <th className="is-right">Gross (₹)</th>
                  <th className="is-right">PF + ESI + PT</th>
                  <th className="is-right">TDS (₹)</th>
                  <th className="is-right">Net Pay (₹)</th>
                  <th>Payment</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSlips.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="hrm-table-empty">
                      No payslips found.
                    </td>
                  </tr>
                ) : (
                  filteredSlips.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <span className="hrm-type-badge">{s.payPeriod || s.month}</span>
                      </td>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(s.employeeName || s.employeeId)}
                          </span>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{s.employeeName || s.employeeId}</span>
                            <span className="hrm-contact-phone">
                              {s.employeeNumber || ''}
                              {s.branchState ? ` • ${s.branchState}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                        {s.paidDays ?? 30} / {s.lopDays ?? 0} LOP
                      </td>
                      <td className="is-right">{formatInr(s.grossEarnings)}</td>
                      <td className="is-right">
                        {formatInr(
                          (s.employeePf || 0) +
                            (s.vpfAmount || 0) +
                            (s.employeeEsi || 0) +
                            (s.professionalTax || 0) +
                            (s.lwfEmployee || 0),
                        )}
                      </td>
                      <td className="is-right">{formatInr(s.taxDeductions)}</td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(s.netSalary ?? s.netPay)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${s.paymentStatus === 'PAID' ? 'is-active' : 'is-leave'}`}
                        >
                          {s.paymentStatus || s.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              `slip-${s.id}`,
                              async () => {
                                const full = await hrmService.getPayslipDetails(s.id);
                                setViewingSlip(full);
                              },
                              'Failed to load payslip details',
                            )
                          }
                        >
                          <EyeIcon size={13} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LOANS & ADVANCES TAB */}
      {activeTab === 'loans' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th className="is-right">Principal (₹)</th>
                  <th className="is-right">EMI / Mo (₹)</th>
                  <th className="is-right">Repaid / Balance (₹)</th>
                  <th>Start Month</th>
                  <th>Status</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loans.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="hrm-table-empty">
                      No salary advances or loans active.
                    </td>
                  </tr>
                ) : (
                  loans.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(l.employeeName || l.employeeNumber || l.employeeId)}
                          </span>
                          <span className="hrm-emp-name">
                            {l.employeeName || l.employeeNumber || l.employeeId}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="hrm-type-badge">{l.type}</span>
                      </td>
                      <td className="is-right">{formatInr(l.principalAmount)}</td>
                      <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                        {formatInr(l.emiAmount)} ({l.tenureMonths}m)
                      </td>
                      <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                        {formatInr(l.totalRepaid)} / <strong>{formatInr(l.remainingBalance)}</strong>
                      </td>
                      <td>{l.startMonth}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            l.status === 'COMPLETED' || l.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="is-right">
                        {l.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-secondary"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                `cancel-loan-${l.id}`,
                                async () => {
                                  await hrmService.cancelLoanAdvance(l.id);
                                  return 'Loan / Advance cancelled';
                                },
                                'Failed to cancel loan / advance',
                              )
                            }
                          >
                            {actionLoading === `cancel-loan-${l.id}` ? 'Cancelling...' : 'Cancel'}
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

      {/* RUN MONTHLY PAYROLL MODAL */}
      {showRunModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !processing) setShowRunModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ZapIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Execute Monthly Payroll</h2>
                    <div className="hrm-profile-meta">
                      <span>EPF, ESIC, State PT/LWF, IT Act 2025 TDS &amp; Loan EMIs</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={processing}
                  onClick={() => setShowRunModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleProcessRun} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payroll Month *</label>
                        <input
                          type="month"
                          className="hrm-form-control"
                          required
                          value={runForm.month}
                          onChange={(e) => setRunForm({ ...runForm, month: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch / State Scope</label>
                        <select
                          className="hrm-form-control"
                          value={runForm.branchId}
                          onChange={(e) => setRunForm({ ...runForm, branchId: e.target.value })}
                        >
                          <option value="">Each Branch Separately</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.state})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-lifecycle-note">
                      Automatically applies approved LWP, mid-month join/exit proration, approved 2x
                      Overtime, Loan EMIs, and freezes statutory rules (EPF cap, ESI, State PT/LWF
                      &amp; IT Act 2025 TDS).
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={processing}
                    onClick={() => setShowRunModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={processing}>
                    {processing && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{processing ? 'Processing...' : 'Run Payroll Computation'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* SALARY STRUCTURE BUILDER MODAL */}
      {showStructModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !processing) setShowStructModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Configure Indian Salary Structure</h2>
                    <div className="hrm-profile-meta">
                      <span>50% Wage Code CTC breakup, EPF/ESI &amp; minimum wage check</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={processing}
                  onClick={() => setShowStructModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveStructure} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Employee *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={structForm.employeeId}
                          onChange={(e) =>
                            setStructForm({ ...structForm, employeeId: e.target.value })
                          }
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
                        <label className="hrm-form-label">Effective Date *</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          required
                          value={structForm.effectiveFrom}
                          onChange={(e) =>
                            setStructForm({ ...structForm, effectiveFrom: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Breakup Mode</label>
                        <select
                          className="hrm-form-control"
                          value={structMode}
                          onChange={(e) => setStructMode(e.target.value as 'auto' | 'manual')}
                        >
                          <option value="auto">Auto-Compute 50% Wage Code</option>
                          <option value="manual">Custom Monthly Earnings</option>
                        </select>
                      </div>
                    </div>

                    {structMode === 'auto' ? (
                      <div className="hrm-form-grid-2">
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Annual CTC (₹ INR) *</label>
                          <input
                            type="number"
                            required
                            className="hrm-form-control"
                            value={structForm.annualCtc}
                            onChange={(e) =>
                              setStructForm({ ...structForm, annualCtc: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Revision Reason</label>
                          <input
                            className="hrm-form-control"
                            value={structForm.revisionReason}
                            onChange={(e) =>
                              setStructForm({ ...structForm, revisionReason: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="hrm-form-grid-3">
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Basic / Mo (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.basicPay}
                            onChange={(e) =>
                              setStructForm({ ...structForm, basicPay: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">DA / Mo (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.daPay}
                            onChange={(e) =>
                              setStructForm({ ...structForm, daPay: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">HRA / Mo (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.hraPay}
                            onChange={(e) =>
                              setStructForm({ ...structForm, hraPay: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Conveyance (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.conveyancePay}
                            onChange={(e) =>
                              setStructForm({ ...structForm, conveyancePay: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Medical (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.medicalPay}
                            onChange={(e) =>
                              setStructForm({ ...structForm, medicalPay: e.target.value })
                            }
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Special Allow. (₹)</label>
                          <input
                            type="number"
                            className="hrm-form-control"
                            value={structForm.specialAllowance}
                            onChange={(e) =>
                              setStructForm({ ...structForm, specialAllowance: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <button
                        type="button"
                        className="erp-btn erp-btn-sm erp-btn-secondary"
                        onClick={handlePreviewStructure}
                      >
                        Preview 50% Wage Code, EPF/ESI &amp; Minimum Wage
                      </button>
                    </div>

                    {previewData && (
                      <div className="hrm-payroll-preview-box">
                        <div className="hrm-payroll-preview-grid">
                          <div>
                            Basic + DA: <strong>{formatInr(previewData.basicPay + previewData.daPay)}</strong>
                          </div>
                          <div>
                            HRA / Special:{' '}
                            <strong>
                              {formatInr(previewData.hraPay)} / {formatInr(previewData.specialAllowance)}
                            </strong>
                          </div>
                          <div>
                            Monthly Gross: <strong>{formatInr(previewData.grossSalary)}</strong>
                          </div>
                          <div>
                            50% Statutory Wage: <strong>{formatInr(previewData.statutoryWageBase)}</strong>
                          </div>
                          <div>
                            EE PF / ER PF:{' '}
                            <strong>
                              {formatInr(previewData.employeePf)} / {formatInr(previewData.employerPf)}
                            </strong>
                          </div>
                          <div>
                            EE ESI / ER ESI:{' '}
                            <strong>
                              {formatInr(previewData.employeeEsi)} / {formatInr(previewData.employerEsi)}
                            </strong>
                          </div>
                          <div>
                            Gratuity Provision/Mo:{' '}
                            <strong>{formatInr(previewData.employerGratuityProvision)}</strong>
                          </div>
                          <div>
                            Est. Take-Home:{' '}
                            <strong style={{ color: '#059669' }}>
                              {formatInr(previewData.netTakeHomeEstimate)}
                            </strong>
                          </div>
                          <div>
                            Annual CTC: <strong>{formatInr(previewData.annualCtc)}</strong>
                          </div>
                        </div>
                        {!previewData.minimumWageCompliant && (
                          <div style={{ marginTop: 10, color: '#dc2626', fontWeight: 700 }}>
                            {previewData.minimumWageAlert}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={processing}
                    onClick={() => setShowStructModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={processing}>
                    {processing && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{processing ? 'Saving...' : 'Save & Activate Structure'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* LOAN / ADVANCE MODAL */}
      {showLoanModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !processing) setShowLoanModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Sanction Advance / Loan</h2>
                    <div className="hrm-profile-meta">
                      <span>Auto-scheduled for monthly payroll EMI recovery</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={processing}
                  onClick={() => setShowLoanModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveLoan} className="hrm-edit-form">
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
                        value={loanForm.employeeId}
                        onChange={(e) => setLoanForm({ ...loanForm, employeeId: e.target.value })}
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
                        <label className="hrm-form-label">Facility Type</label>
                        <select
                          className="hrm-form-control"
                          value={loanForm.type}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, type: e.target.value as any })
                          }
                        >
                          <option value="SALARY_ADVANCE">Salary Advance (0% Interest)</option>
                          <option value="LOAN">Employee Loan</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Principal (₹ INR) *</label>
                        <input
                          type="number"
                          required
                          className="hrm-form-control"
                          value={loanForm.principalAmount}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, principalAmount: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Tenure (Months)</label>
                        <input
                          type="number"
                          min="1"
                          className="hrm-form-control"
                          value={loanForm.tenureMonths}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, tenureMonths: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Interest % p.a.</label>
                        <input
                          type="number"
                          step="0.1"
                          className="hrm-form-control"
                          value={loanForm.interestRate}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, interestRate: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Recovery Start</label>
                        <input
                          type="month"
                          className="hrm-form-control"
                          value={loanForm.startMonth}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, startMonth: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={processing}
                    onClick={() => setShowLoanModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={processing}>
                    {processing && <RefreshCwIcon size={14} className="icon-spin" />}
                    <span>{processing ? 'Saving...' : 'Approve & Schedule EMI'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ITEMIZED INDIAN PAYSLIP MODAL */}
      {viewingSlip &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingSlip(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(viewingSlip.employeeName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Salary Slip — {viewingSlip.payPeriod}</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {viewingSlip.employeeName} ({viewingSlip.employeeNumber}) •{' '}
                        {viewingSlip.designationName || 'Staff'}
                        {viewingSlip.branchName ? ` • ${viewingSlip.branchName}` : ''}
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
                    Print Payslip
                  </button>
                  <button
                    type="button"
                    className="erp-modal-close"
                    onClick={() => setViewingSlip(null)}
                    aria-label="Close modal"
                  >
                    <XIcon size={18} />
                  </button>
                </div>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-meta-grid">
                  <div>PAN: <strong>{viewingSlip.panMasked || '—'}</strong></div>
                  <div>UAN: <strong>{viewingSlip.uanNumber || '—'}</strong></div>
                  <div>ESIC IP: <strong>{viewingSlip.esiIpNumber || '—'}</strong></div>
                  <div>Paid / LOP: <strong>{viewingSlip.paidDays ?? 30} / {viewingSlip.lopDays ?? 0}</strong></div>
                  <div>Bank: <strong>{viewingSlip.bankName || '—'}</strong></div>
                  <div>Bank A/c: <strong>{viewingSlip.bankAccountMasked || '—'}</strong></div>
                  <div>IFSC: <strong>{viewingSlip.ifscCode || '—'}</strong></div>
                  <div>OT Hours: <strong>{viewingSlip.overtimeHours ?? 0}h</strong></div>
                </div>

                <div className="hrm-payroll-split-grid">
                  <div className="hrm-payroll-panel">
                    <table className="hrm-data-table">
                      <thead>
                        <tr>
                          <th>Earnings</th>
                          <th className="is-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td>Basic Salary</td><td className="is-right">{formatInr(viewingSlip.baseSalary)}</td></tr>
                        {!!viewingSlip.daAmount && <tr><td>Dearness Allowance</td><td className="is-right">{formatInr(viewingSlip.daAmount)}</td></tr>}
                        <tr><td>House Rent Allowance</td><td className="is-right">{formatInr(viewingSlip.hraAmount)}</td></tr>
                        <tr><td>Conveyance Allowance</td><td className="is-right">{formatInr(viewingSlip.conveyanceAmount)}</td></tr>
                        <tr><td>Medical Allowance</td><td className="is-right">{formatInr(viewingSlip.medicalAmount)}</td></tr>
                        <tr><td>Special Allowance</td><td className="is-right">{formatInr(viewingSlip.specialAllowanceAmount)}</td></tr>
                        {!!viewingSlip.overtimeAmount && <tr><td>Overtime Wages (2x)</td><td className="is-right">{formatInr(viewingSlip.overtimeAmount)}</td></tr>}
                        {!!viewingSlip.bonusAmount && <tr><td>Statutory Bonus</td><td className="is-right">{formatInr(viewingSlip.bonusAmount)}</td></tr>}
                        {!!viewingSlip.arrearsAmount && <tr><td>Arrears</td><td className="is-right">{formatInr(viewingSlip.arrearsAmount)}</td></tr>}
                        <tr><td><strong>Gross Earnings</strong></td><td className="is-right"><strong>{formatInr(viewingSlip.grossEarnings)}</strong></td></tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="hrm-payroll-panel">
                    <table className="hrm-data-table">
                      <thead>
                        <tr>
                          <th>Statutory &amp; Deductions</th>
                          <th className="is-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td>Employee EPF (12%)</td><td className="is-right">{formatInr(viewingSlip.employeePf)}</td></tr>
                        {!!viewingSlip.vpfAmount && <tr><td>Voluntary PF (VPF)</td><td className="is-right">{formatInr(viewingSlip.vpfAmount)}</td></tr>}
                        <tr><td>Employee ESI (0.75%)</td><td className="is-right">{formatInr(viewingSlip.employeeEsi)}</td></tr>
                        <tr><td>Professional Tax (PT)</td><td className="is-right">{formatInr(viewingSlip.professionalTax)}</td></tr>
                        {!!viewingSlip.lwfEmployee && <tr><td>Labour Welfare Fund (EE)</td><td className="is-right">{formatInr(viewingSlip.lwfEmployee)}</td></tr>}
                        <tr><td>Income Tax / TDS</td><td className="is-right">{formatInr(viewingSlip.taxDeductions)}</td></tr>
                        {!!viewingSlip.advanceRecovery && <tr><td>Salary Advance Recovery</td><td className="is-right">{formatInr(viewingSlip.advanceRecovery)}</td></tr>}
                        {!!viewingSlip.loanRecovery && <tr><td>Loan EMI Recovery</td><td className="is-right">{formatInr(viewingSlip.loanRecovery)}</td></tr>}
                        <tr><td><strong>Total Deductions</strong></td><td className="is-right" style={{ color: '#dc2626' }}><strong>{formatInr(viewingSlip.totalDeductions)}</strong></td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="hrm-payroll-summary-box">
                  <div className="hrm-payroll-summary-meta">
                    <div>
                      Employer Statutory Contributions: EPF {formatInr(viewingSlip.employerPf)} + EPS{' '}
                      {formatInr(viewingSlip.employerEps)} + EDLI/Admin{' '}
                      {formatInr((viewingSlip.employerEdli || 0) + (viewingSlip.pfAdminCharges || 0))}{' '}
                      + ER ESI {formatInr(viewingSlip.employerEsi)}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      Monthly CTC: <strong>{formatInr(viewingSlip.monthlyCtc)}</strong> • Annual
                      CTC: <strong>{formatInr(viewingSlip.annualCtc)}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="hrm-payroll-summary-net-label">Net Take-Home Pay</div>
                    <div className="hrm-payroll-summary-net-val">
                      {formatInr(viewingSlip.netSalary)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* BANK TRANSFER ADVICE MODAL */}
      {bankAdvice &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setBankAdvice(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">NEFT / IMPS Bank Transfer Statement</h2>
                    <div className="hrm-profile-meta">
                      <span>Disbursement period: {bankAdvice.month}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setBankAdvice(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-stat-bar">
                  <span>
                    Total Beneficiaries: <strong>{bankAdvice.totalEmployees}</strong>
                  </span>
                  <span>
                    Total NEFT Transfer:{' '}
                    <strong style={{ color: '#059669' }}>
                      {formatInr(bankAdvice.totalNetDisbursement)}
                    </strong>
                  </span>
                </div>
                <div className="hrm-table-card">
                  <div className="hrm-table-scroll">
                    <table className="hrm-data-table">
                      <thead>
                        <tr>
                          <th>EMP ID</th>
                          <th>Beneficiary Name</th>
                          <th>Bank &amp; IFSC</th>
                          <th>Account (Masked)</th>
                          <th className="is-right">Net Transfer (₹)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(bankAdvice.data || []).map((row: any) => (
                          <tr key={row.employeeId}>
                            <td>
                              <span className="hrm-id-badge">{row.employeeNumber}</span>
                            </td>
                            <td className="hrm-emp-name">{row.beneficiaryName}</td>
                            <td>
                              {row.bankName} • {row.ifscCode}
                            </td>
                            <td>{row.bankAccountMasked}</td>
                            <td className="is-right">
                              <span className="hrm-salary-val" style={{ color: '#059669' }}>
                                {formatInr(row.netPayable)}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`hrm-status-pill ${row.paymentStatus === 'PAID' ? 'is-active' : 'is-leave'}`}
                              >
                                {row.paymentStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setBankAdvice(null)}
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
