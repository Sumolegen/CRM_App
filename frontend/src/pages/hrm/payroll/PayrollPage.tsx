import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
} from '../../../components/common/Icons';

type PayrollTab = 'runs' | 'structures' | 'payslips' | 'loans';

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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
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
      setError(err?.message || 'Failed to load payroll data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const latestRun = runs[0];

  const handlePreviewStructure = async () => {
    try {
      setError(null);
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
      setError(err?.message || 'Failed to preview CTC breakup');
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setProcessing(true);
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save salary structure');
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessRun = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setProcessing(true);
      setError(null);
      const res = await hrmService.processPayrollRun({
        month: runForm.month,
        ...(runForm.branchId ? { branchId: runForm.branchId } : {}),
      });
      setSuccess(`Payroll computed for ${res.month}: ${res.employeeCount} payslips generated (Net ${formatInr(res.totalNet)})`);
      setShowRunModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Payroll execution failed');
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to sanction loan');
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
              setStructForm({ ...structForm, employeeId: employees[0]?.id || '' });
              setPreviewData(null);
              setShowStructModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <PlusIcon size={15} /><span>New Salary Structure</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRunModal(true)}
            className="erp-btn erp-btn-primary"
          >
            <ZapIcon size={15} /><span>Run Monthly Payroll</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Latest Run Summary KPI Strip */}
      <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Latest Net Payout ({latestRun?.month || '—'})</div>
          <div className="erp-stat-value" style={{ color: '#059669' }}>{formatInr(latestRun?.totalNet)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">EPF + EPS + EDLI</div>
          <div className="erp-stat-value">
            {formatInr((latestRun?.totalEmployeePf || 0) + (latestRun?.totalEmployerPf || 0) + (latestRun?.totalEps || 0) + (latestRun?.totalEdli || 0))}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">ESIC (0.75% + 3.25%)</div>
          <div className="erp-stat-value">
            {formatInr((latestRun?.totalEmployeeEsi || 0) + (latestRun?.totalEmployerEsi || 0))}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">PT + LWF + Income Tax TDS</div>
          <div className="erp-stat-value">
            {formatInr((latestRun?.totalPt || 0) + (latestRun?.totalLwf || 0) + (latestRun?.totalTds || 0))}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {([
            ['runs', `Payroll Runs (${runs.length})`],
            ['structures', `Salary Structures (${structures.length})`],
            ['payslips', `Payslips (${payslips.length})`],
            ['loans', `Loans & Advances (${loans.length})`],
          ] as [PayrollTab, string][]).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`erp-btn erp-btn-sm ${activeTab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              onClick={() => setActiveTab(k)}
            >
              {lbl}
            </button>
          ))}
        </div>

        {activeTab === 'payslips' && (
          <div className="hrm-search-field" style={{ maxWidth: 300 }}>
            <SearchIcon size={15} className="hrm-search-field-icon" />
            <input className="hrm-search-field-input" placeholder="Filter by employee or month..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        )}

        {activeTab === 'loans' && (
          <button
            type="button"
            className="erp-btn erp-btn-sm erp-btn-primary"
            onClick={() => {
              setLoanForm({ ...loanForm, employeeId: employees[0]?.id || '' });
              setShowLoanModal(true);
            }}
          >
            <PlusIcon size={14} /><span>Sanction Advance / Loan</span>
          </button>
        )}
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
                  <th className="is-right">Total Gross (₹)</th>
                  <th className="is-right">EE Deductions (₹)</th>
                  <th className="is-right">ER Contributions (₹)</th>
                  <th className="is-right">Net Payable (₹)</th>
                  <th>Status</th>
                  <th className="is-right">Workflow &amp; Bank Advice</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="hrm-table-empty">Loading payroll batches...</td></tr>
                ) : runs.length === 0 ? (
                  <tr><td colSpan={9} className="hrm-table-empty">No payroll runs generated yet. Click "Run Monthly Payroll".</td></tr>
                ) : (
                  runs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{r.month}</span>
                          <span className="hrm-contact-phone">{r.periodCode || ''} {r.financialYear ? `• FY ${r.financialYear}` : ''}</span>
                        </div>
                      </td>
                      <td>{r.branch ? `${r.branch.name} (${r.branch.state})` : 'All Branches'}</td>
                      <td className="is-right">{r.employeeCount}</td>
                      <td className="is-right">{formatInr(r.totalGross)}</td>
                      <td className="is-right" style={{ color: '#dc2626' }}>{formatInr(r.totalDeductions)}</td>
                      <td className="is-right">{formatInr(r.totalEmployerContributions)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(r.totalNet)}</td>
                      <td>
                        <span className={`hrm-status-pill ${r.status === 'PAID' || r.status === 'LOCKED' ? 'is-active' : r.status === 'APPROVED' ? 'is-active' : 'is-leave'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {(r.status === 'GENERATED' || r.status === 'DRAFT') && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                              await hrmService.submitPayrollRun(r.id);
                              setSuccess(`Submitted ${r.month} for approval`);
                              loadData();
                            }}>Submit</button>
                          )}
                          {(r.status === 'GENERATED' || r.status === 'PENDING_APPROVAL') && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={async () => {
                              await hrmService.approvePayrollRun(r.id);
                              setSuccess(`Approved ${r.month}`);
                              loadData();
                            }}><CheckIcon size={13} /><span>Approve</span></button>
                          )}
                          {r.status === 'APPROVED' && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={async () => {
                              await hrmService.lockPayrollRun(r.id);
                              setSuccess(`Locked ${r.month} and settled loan EMIs`);
                              loadData();
                            }}><LockIcon size={13} /><span>Lock</span></button>
                          )}
                          {(r.status === 'LOCKED' || r.status === 'APPROVED') && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                              const ref = window.prompt('NEFT / Bank Batch UTR Reference:', `NEFT-${r.periodCode || 'BATCH'}-${Date.now().toString().slice(-4)}`);
                              if (ref === null) return;
                              await hrmService.markPayrollPaid(r.id, ref);
                              setSuccess(`Marked ${r.month} as PAID (${ref})`);
                              loadData();
                            }}>Mark Paid</button>
                          )}
                          <button type="button" className="erp-btn-icon" title="View Bank Transfer Advice" onClick={async () => {
                            const ba = await hrmService.getBankAdvice(r.id);
                            setBankAdvice(ba);
                          }}><FileTextIcon size={14} /></button>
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
                  <th>Min Wage Check</th>
                </tr>
              </thead>
              <tbody>
                {structures.length === 0 ? (
                  <tr><td colSpan={9} className="hrm-table-empty">No custom Indian CTC structures assigned yet.</td></tr>
                ) : (
                  structures.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{s.employeeName || s.employeeId}</span>
                          <span className="hrm-contact-phone">{s.employeeNumber} • {s.branchState || 'India'} {!s.isActive ? '(Historical)' : ''}</span>
                        </div>
                      </td>
                      <td>{formatIndianDate(s.effectiveFrom)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(s.annualCtc)}</td>
                      <td className="is-right">{formatInr(s.basicPay + s.daPay)}</td>
                      <td className="is-right">{formatInr(s.hraPay + s.conveyancePay + s.medicalPay + s.specialAllowance)}</td>
                      <td className="is-right"><strong>{formatInr(s.grossSalary)}</strong></td>
                      <td className="is-right">{formatInr(s.statutoryWageBase)}</td>
                      <td className="is-right" style={{ color: '#059669', fontWeight: 700 }}>{formatInr(s.netTakeHomeEstimate)}</td>
                      <td>
                        <span className={`hrm-status-pill ${s.minimumWageCompliant ? 'is-active' : 'is-terminated'}`} title={s.minimumWageAlert || ''}>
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
                  <th className="is-right">Paid / LOP Days</th>
                  <th className="is-right">Gross (₹)</th>
                  <th className="is-right">PF + ESI + PT</th>
                  <th className="is-right">TDS (₹)</th>
                  <th className="is-right">Net Pay (₹)</th>
                  <th>Payment</th>
                  <th className="is-right">Payslip</th>
                </tr>
              </thead>
              <tbody>
                {filteredSlips.length === 0 ? (
                  <tr><td colSpan={9} className="hrm-table-empty">No payslips found.</td></tr>
                ) : (
                  filteredSlips.map((s) => (
                    <tr key={s.id}>
                      <td><span className="hrm-id-badge">{s.payPeriod || s.month}</span></td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{s.employeeName || s.employeeId}</span>
                          <span className="hrm-contact-phone">{s.employeeNumber || ''} • {s.branchState || ''}</span>
                        </div>
                      </td>
                      <td className="is-right">{s.paidDays ?? 30} / {s.lopDays ?? 0} LOP</td>
                      <td className="is-right">{formatInr(s.grossEarnings)}</td>
                      <td className="is-right">{formatInr((s.employeePf || 0) + (s.vpfAmount || 0) + (s.employeeEsi || 0) + (s.professionalTax || 0) + (s.lwfEmployee || 0))}</td>
                      <td className="is-right">{formatInr(s.taxDeductions)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(s.netSalary ?? s.netPay)}</td>
                      <td>
                        <span className={`hrm-status-pill ${s.paymentStatus === 'PAID' ? 'is-active' : 'is-leave'}`}>
                          {s.paymentStatus || s.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                          const full = await hrmService.getPayslipDetails(s.id);
                          setViewingSlip(full);
                        }}><EyeIcon size={13} /><span>View</span></button>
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
                  <tr><td colSpan={8} className="hrm-table-empty">No salary advances or loans active.</td></tr>
                ) : (
                  loans.map((l) => (
                    <tr key={l.id}>
                      <td className="hrm-emp-name">{l.employeeName || l.employeeNumber || l.employeeId}</td>
                      <td><span className="hrm-id-badge">{l.type}</span></td>
                      <td className="is-right">{formatInr(l.principalAmount)}</td>
                      <td className="is-right">{formatInr(l.emiAmount)} ({l.tenureMonths}m)</td>
                      <td className="is-right">{formatInr(l.totalRepaid)} / <strong>{formatInr(l.remainingBalance)}</strong></td>
                      <td>{l.startMonth}</td>
                      <td><span className={`hrm-status-pill ${l.status === 'COMPLETED' || l.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{l.status}</span></td>
                      <td className="is-right">
                        {l.status === 'ACTIVE' && (
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                            await hrmService.cancelLoanAdvance(l.id);
                            setSuccess('Loan / Advance cancelled');
                            loadData();
                          }}>Cancel</button>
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

      {/* RUN MONTHLY PAYROLL MODAL */}
      {showRunModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowRunModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Execute Indian Monthly Payroll Batch</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowRunModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleProcessRun} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Payroll Month (YYYY-MM) *</label>
                <input type="month" className="erp-form-input" required value={runForm.month} onChange={(e) => setRunForm({ ...runForm, month: e.target.value })} />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}>
                <label className="erp-form-label">Branch / State Scope</label>
                <select className="erp-form-select" value={runForm.branchId} onChange={(e) => setRunForm({ ...runForm, branchId: e.target.value })}>
                  <option value="">All Branches (Multi-State Resolution)</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}
                </select>
              </div>
              <p className="hrm-cell-muted" style={{ fontSize: 12.5, marginBottom: 16 }}>
                Automatically applies approved LWP, mid-month join/exit proration, approved 2x Overtime, Loan EMIs, and freezes statutory rules (EPF cap ₹15k/₹25k by date, ESI, State PT/LWF &amp; IT Act 2025 TDS).
              </p>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowRunModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={processing}>
                  {processing ? 'Processing...' : 'Run Payroll Computation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SALARY STRUCTURE BUILDER MODAL */}
      {showStructModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowStructModal(false); }}>
          <div className="erp-modal" style={{ maxWidth: 760, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Configure Indian Salary Structure &amp; CTC Breakup</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowStructModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSaveStructure} className="erp-modal-body" style={{ maxHeight: '76vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Employee *</label>
                  <select className="erp-form-select" required value={structForm.employeeId} onChange={(e) => setStructForm({ ...structForm, employeeId: e.target.value })}>
                    <option value="">Select Employee</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Effective Date *</label>
                  <input type="date" className="erp-form-input" required value={structForm.effectiveFrom} onChange={(e) => setStructForm({ ...structForm, effectiveFrom: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Breakup Mode</label>
                  <select className="erp-form-select" value={structMode} onChange={(e) => setStructMode(e.target.value as 'auto' | 'manual')}>
                    <option value="auto">Auto-Compute 50% Wage Code from Annual CTC</option>
                    <option value="manual">Custom Monthly Earnings</option>
                  </select>
                </div>
              </div>

              {structMode === 'auto' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12, marginBottom: 12 }}>
                  <div className="erp-form-group">
                    <label className="erp-form-label">Annual CTC (₹ INR) *</label>
                    <input type="number" required className="erp-form-input" value={structForm.annualCtc} onChange={(e) => setStructForm({ ...structForm, annualCtc: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-form-label">Revision Reason</label>
                    <input className="erp-form-input" value={structForm.revisionReason} onChange={(e) => setStructForm({ ...structForm, revisionReason: e.target.value })} />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
                  <div className="erp-form-group"><label className="erp-form-label">Basic / Mo (₹)</label><input type="number" className="erp-form-input" value={structForm.basicPay} onChange={(e) => setStructForm({ ...structForm, basicPay: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">DA / Mo (₹)</label><input type="number" className="erp-form-input" value={structForm.daPay} onChange={(e) => setStructForm({ ...structForm, daPay: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">HRA / Mo (₹)</label><input type="number" className="erp-form-input" value={structForm.hraPay} onChange={(e) => setStructForm({ ...structForm, hraPay: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">Conveyance (₹)</label><input type="number" className="erp-form-input" value={structForm.conveyancePay} onChange={(e) => setStructForm({ ...structForm, conveyancePay: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">Medical (₹)</label><input type="number" className="erp-form-input" value={structForm.medicalPay} onChange={(e) => setStructForm({ ...structForm, medicalPay: e.target.value })} /></div>
                  <div className="erp-form-group"><label className="erp-form-label">Special Allow. (₹)</label><input type="number" className="erp-form-input" value={structForm.specialAllowance} onChange={(e) => setStructForm({ ...structForm, specialAllowance: e.target.value })} /></div>
                </div>
              )}

              <div style={{ marginBottom: 14 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={handlePreviewStructure}>
                  Preview 50% Wage Code, EPF/ESI &amp; Minimum Wage Compliance
                </button>
              </div>

              {previewData && (
                <div style={{ padding: 14, borderRadius: 12, background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.28)', marginBottom: 16, fontSize: 13 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <div>Basic + DA: <strong>{formatInr(previewData.basicPay + previewData.daPay)}</strong></div>
                    <div>HRA / Special: <strong>{formatInr(previewData.hraPay)} / {formatInr(previewData.specialAllowance)}</strong></div>
                    <div>Monthly Gross: <strong>{formatInr(previewData.grossSalary)}</strong></div>
                    <div>50% Statutory Wage: <strong>{formatInr(previewData.statutoryWageBase)}</strong></div>
                    <div>EE PF / ER PF: <strong>{formatInr(previewData.employeePf)} / {formatInr(previewData.employerPf)}</strong></div>
                    <div>EE ESI / ER ESI: <strong>{formatInr(previewData.employeeEsi)} / {formatInr(previewData.employerEsi)}</strong></div>
                    <div>Gratuity Provision/Mo: <strong>{formatInr(previewData.employerGratuityProvision)}</strong></div>
                    <div>Est. Take-Home: <strong style={{ color: '#059669' }}>{formatInr(previewData.netTakeHomeEstimate)}</strong></div>
                    <div>Annual CTC: <strong>{formatInr(previewData.annualCtc)}</strong></div>
                  </div>
                  {!previewData.minimumWageCompliant && (
                    <div style={{ marginTop: 8, color: '#b91c1c', fontWeight: 700 }}>{previewData.minimumWageAlert}</div>
                  )}
                </div>
              )}

              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowStructModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={processing}>Save &amp; Activate Structure</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOAN / ADVANCE MODAL */}
      {showLoanModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowLoanModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Sanction Salary Advance / Employee Loan</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowLoanModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSaveLoan} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={loanForm.employeeId} onChange={(e) => setLoanForm({ ...loanForm, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Facility Type</label>
                  <select className="erp-form-select" value={loanForm.type} onChange={(e) => setLoanForm({ ...loanForm, type: e.target.value as any })}>
                    <option value="SALARY_ADVANCE">Salary Advance (0% Interest)</option>
                    <option value="LOAN">Employee Loan</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Principal (₹ INR) *</label>
                  <input type="number" required className="erp-form-input" value={loanForm.principalAmount} onChange={(e) => setLoanForm({ ...loanForm, principalAmount: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group"><label className="erp-form-label">Tenure (Months)</label><input type="number" min="1" className="erp-form-input" value={loanForm.tenureMonths} onChange={(e) => setLoanForm({ ...loanForm, tenureMonths: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Interest % p.a.</label><input type="number" step="0.1" className="erp-form-input" value={loanForm.interestRate} onChange={(e) => setLoanForm({ ...loanForm, interestRate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Recovery Start</label><input type="month" className="erp-form-input" value={loanForm.startMonth} onChange={(e) => setLoanForm({ ...loanForm, startMonth: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowLoanModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Approve &amp; Schedule EMI</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ITEMIZED INDIAN PAYSLIP MODAL */}
      {viewingSlip && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setViewingSlip(null); }}>
          <div className="erp-modal" style={{ maxWidth: 820, width: '96vw' }}>
            <div className="erp-modal-header">
              <div>
                <h2 className="erp-modal-title">Salary Slip — {viewingSlip.payPeriod}</h2>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {viewingSlip.employeeName} ({viewingSlip.employeeNumber}) • {viewingSlip.designationName || 'Staff'} • {viewingSlip.branchName || ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print Payslip</button>
                <button type="button" className="erp-modal-close" onClick={() => setViewingSlip(null)}><XIcon size={18} /></button>
              </div>
            </div>
            <div className="erp-modal-body" style={{ maxHeight: '76vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, padding: 12, borderRadius: 10, background: '#f8fcfa', border: '1px solid rgba(16,185,129,0.2)', fontSize: 12, marginBottom: 16 }}>
                <div>PAN: <strong>{viewingSlip.panMasked || '—'}</strong></div>
                <div>UAN: <strong>{viewingSlip.uanNumber || '—'}</strong></div>
                <div>ESIC IP: <strong>{viewingSlip.esiIpNumber || '—'}</strong></div>
                <div>Paid / LOP Days: <strong>{viewingSlip.paidDays ?? 30} / {viewingSlip.lopDays ?? 0}</strong></div>
                <div>Bank: <strong>{viewingSlip.bankName || '—'}</strong></div>
                <div>Bank A/c: <strong>{viewingSlip.bankAccountMasked || '—'}</strong></div>
                <div>IFSC: <strong>{viewingSlip.ifscCode || '—'}</strong></div>
                <div>OT Hours: <strong>{viewingSlip.overtimeHours ?? 0}h</strong></div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                <table className="hrm-data-table">
                  <thead><tr><th>Earnings</th><th className="is-right">Amount (₹)</th></tr></thead>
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

                <table className="hrm-data-table">
                  <thead><tr><th>Statutory &amp; Other Deductions</th><th className="is-right">Amount (₹)</th></tr></thead>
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

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, background: '#f0fdf4', border: '1px solid rgba(16,185,129,0.3)' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#475569' }}>
                    Employer Statutory Contributions (Cost to Company Extra): EPF {formatInr(viewingSlip.employerPf)} + EPS {formatInr(viewingSlip.employerEps)} + EDLI/Admin {formatInr((viewingSlip.employerEdli || 0) + (viewingSlip.pfAdminCharges || 0))} + ER ESI {formatInr(viewingSlip.employerEsi)}
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                    Monthly CTC: <strong>{formatInr(viewingSlip.monthlyCtc)}</strong> • Annual CTC: <strong>{formatInr(viewingSlip.annualCtc)}</strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#047857', fontWeight: 700 }}>Net Take-Home Pay</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#062e03' }}>{formatInr(viewingSlip.netSalary)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BANK TRANSFER ADVICE MODAL */}
      {bankAdvice && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setBankAdvice(null); }}>
          <div className="erp-modal" style={{ maxWidth: 820, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">NEFT / IMPS Bank Transfer Statement — {bankAdvice.month}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setBankAdvice(null)}><XIcon size={18} /></button>
            </div>
            <div className="erp-modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
              <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>Total Beneficiaries: <strong>{bankAdvice.totalEmployees}</strong></span>
                <span>Total NEFT Transfer: <strong style={{ color: '#059669' }}>{formatInr(bankAdvice.totalNetDisbursement)}</strong></span>
              </div>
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
                      <td><span className="hrm-id-badge">{row.employeeNumber}</span></td>
                      <td className="hrm-emp-name">{row.beneficiaryName}</td>
                      <td>{row.bankName} • {row.ifscCode}</td>
                      <td>{row.bankAccountMasked}</td>
                      <td className="is-right hrm-salary-val">{formatInr(row.netPayable)}</td>
                      <td>{row.paymentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
