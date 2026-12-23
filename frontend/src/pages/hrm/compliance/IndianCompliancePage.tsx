import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmBranch } from '../../../types/hrm.types';
import { INDIAN_STATES, formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  RefreshCwIcon,
  DownloadIcon,
  ShieldIcon,
  CheckIcon,
  XIcon,
  ZapIcon,
  PlusIcon,
  FileTextIcon,
} from '../../../components/common/Icons';

type CompTab = 'register' | 'epf' | 'esi' | 'pt_lwf' | 'challans' | 'tds' | 'gratuity' | 'bonus' | 'min_wages' | 'rules';

export const IndianCompliancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CompTab>('register');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [financialYear, setFinancialYear] = useState('2026-27');
  const [stateFilter, setStateFilter] = useState('ALL');

  const [registerData, setRegisterData] = useState<{ data: any[]; summary: any }>({ data: [], summary: {} });
  const [registerCatFilter, setRegisterCatFilter] = useState('ALL');
  const [editRegModal, setEditRegModal] = useState<any>(null);
  const [regForm, setRegForm] = useState({
    paymentStatus: 'PAID',
    filingStatus: 'FILED',
    challanNumber: '',
    acknowledgementNumber: '',
    amountPayable: '',
    remarks: '',
  });

  const [pfData, setPfData] = useState<any>({ data: [], summary: {} });
  const [ecrPreview, setEcrPreview] = useState<any>(null);
  const [esiData, setEsiData] = useState<any>({ data: [], summary: {} });
  const [ptData, setPtData] = useState<any>({ data: [], stateBreakdown: [], configuredStateSlabs: [], totalPtPayable: 0 });
  const [lwfData, setLwfData] = useState<any>({ data: [], configuredStateRules: [], summary: {} });
  const [challans, setChallans] = useState<any[]>([]);
  const [declarations, setDeclarations] = useState<any[]>([]);
  const [taxCalcs, setTaxCalcs] = useState<any[]>([]);
  const [form16View, setForm16View] = useState<any>(null);
  const [gratuityData, setGratuityData] = useState<any>({ data: [], summary: {} });
  const [bonusList, setBonusList] = useState<any[]>([]);
  const [minWageData, setMinWageData] = useState<any>({ data: [], summary: {} });
  const [rules, setRules] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showChallanModal, setShowChallanModal] = useState(false);
  const [challanForm, setChallanForm] = useState({ statutoryCategory: 'EPF', state: 'ALL', interestOrPenaltyAmount: '0' });

  const [paymentModal, setPaymentModal] = useState<any>(null);
  const [payForm, setPayForm] = useState({ trrnOrChallanNumber: '', bsrCode: '', acknowledgementNumber: '', totalAmountPaid: '' });

  const [showTaxModal, setShowTaxModal] = useState(false);
  const [taxForm, setTaxForm] = useState({
    employeeId: '',
    regime: 'NEW' as 'NEW' | 'OLD',
    hraRentPaidAnnual: '0',
    isMetroCity: false,
    sec80CAmount: '0',
    sec80DAmount: '0',
    sec80CCD1BAmount: '0',
    homeLoanInterestSec24: '0',
  });
  const [taxCompResult, setTaxCompResult] = useState<any>(null);

  const [showBonusModal, setShowBonusModal] = useState(false);
  const [bonusForm, setBonusForm] = useState({ bonusPercentage: '8.33', allocableSurplus: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [
        empRes, brRes, regRes, pfRes, esiRes, ptRes, lwfRes, chRes, declRes, tcRes, grRes, bnRes, mwRes, rlRes,
      ] = await Promise.all([
        hrmService.getEmployees().catch(() => ({ data: [] })),
        hrmService.getBranches().catch(() => ({ data: [] })),
        hrmService.getComplianceRegister({
          ...(stateFilter !== 'ALL' ? { state: stateFilter } : {}),
          ...(registerCatFilter !== 'ALL' ? { statutoryCategory: registerCatFilter } : {}),
        }).catch(() => ({ data: [], summary: {} })),
        hrmService.getPfLedger().catch(() => ({ data: [], summary: {} })),
        hrmService.getEsiLedger().catch(() => ({ data: [], summary: {} })),
        hrmService.getPtLedger(stateFilter !== 'ALL' ? { state: stateFilter } : undefined).catch(() => ({ data: [], stateBreakdown: [], configuredStateSlabs: [], totalPtPayable: 0 })),
        hrmService.getLwfLedger(stateFilter !== 'ALL' ? { state: stateFilter } : undefined).catch(() => ({ data: [], configuredStateRules: [], summary: {} })),
        hrmService.getStatutoryChallans().catch(() => ({ data: [] })),
        hrmService.getTaxDeclarations({ financialYear }).catch(() => ({ data: [] })),
        hrmService.getTaxCalculations({ financialYear }).catch(() => ({ data: [] })),
        hrmService.getGratuityRecords().catch(() => ({ data: [], summary: {} })),
        hrmService.getBonusRecords({ financialYear }).catch(() => ({ data: [] })),
        hrmService.getMinimumWageChecks().catch(() => ({ data: [], summary: {} })),
        hrmService.getStatutoryRules().catch(() => ({ data: [] })),
      ]);

      setEmployees((empRes as any)?.data || []);
      setBranches((brRes as any)?.data || []);
      setRegisterData(regRes);
      setPfData(pfRes);
      setEsiData(esiRes);
      setPtData(ptRes);
      setLwfData(lwfRes);
      setChallans((chRes as any)?.data || []);
      setDeclarations((declRes as any)?.data || []);
      setTaxCalcs((tcRes as any)?.data || []);
      setGratuityData(grRes);
      setBonusList((bnRes as any)?.data || []);
      setMinWageData(mwRes);
      setRules((rlRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load statutory compliance ledgers');
    } finally {
      setLoading(false);
    }
  }, [financialYear, stateFilter, registerCatFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const ch = await hrmService.generateStatutoryChallan({
        statutoryCategory: challanForm.statutoryCategory,
        state: challanForm.state,
        periodMonth: month,
        periodYear: year,
        interestOrPenaltyAmount: Number(challanForm.interestOrPenaltyAmount || 0),
      });
      setSuccess(`Generated ${ch.statutoryCategory} challan (${formatInr(ch.totalAmountPayable)}) due ${formatIndianDate(ch.dueDate)}`);
      setShowChallanModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate challan');
    }
  };

  const handleSaveTaxDecl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await hrmService.upsertTaxDeclaration({
        employeeId: taxForm.employeeId,
        financialYear,
        regime: taxForm.regime,
        hraRentPaidAnnual: Number(taxForm.hraRentPaidAnnual || 0),
        isMetroCity: taxForm.isMetroCity,
        sec80CAmount: Number(taxForm.sec80CAmount || 0),
        sec80DAmount: Number(taxForm.sec80DAmount || 0),
        sec80CCD1BAmount: Number(taxForm.sec80CCD1BAmount || 0),
        homeLoanInterestSec24: Number(taxForm.homeLoanInterestSec24 || 0),
      });
      setTaxCompResult(res.comparison);
      setSuccess(`Saved tax declaration (${taxForm.regime} Regime). Best option: ${res.comparison?.recommendedRegime}`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit tax declaration');
    }
  };

  return (
    <HrmLayout
      title="Indian Statutory Compliance & Tax Engines"
      subtitle="EPF ECR, ESIC Contributions, State PT & LWF, Income-tax Act 2025 TDS/Form 16, Gratuity CSS 2020, Statutory Bonus, Minimum Wages & Central Rules"
      activeTab="compliance"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowChallanModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Generate Challan</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Navigation & Period Controls */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([
            ['register', `Compliance Calendar (${registerData.summary?.total || 0})`],
            ['epf', 'EPF / EPS / ECR'],
            ['esi', 'ESIC'],
            ['pt_lwf', 'PT & LWF (State)'],
            ['challans', `Challans (${challans.length})`],
            ['tds', 'TDS & Form 16'],
            ['gratuity', 'Gratuity (CSS 2020)'],
            ['bonus', 'Statutory Bonus'],
            ['min_wages', 'Minimum Wages'],
            ['rules', `Rule Engine (${rules.length})`],
          ] as [CompTab, string][]).map(([k, lbl]) => (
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

        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>{new Date(2026, m - 1, 1).toLocaleString('en-IN', { month: 'short' })}</option>
            ))}
          </select>
          <input type="number" className="erp-form-input" style={{ width: 80 }} value={year} onChange={(e) => setYear(Number(e.target.value))} />
          <select className="hrm-filter-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
            <option value="ALL">All States ({branches.length || 1})</option>
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* 0. UNIFIED STATUTORY COMPLIANCE CALENDAR & REGISTER */}
      {activeTab === 'register' && (
        <>
          <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Applicable Obligations</div><div className="erp-stat-value">{registerData.summary?.total ?? 0}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Due Within 7 Days</div><div className="erp-stat-value" style={{ color: '#d97706' }}>{registerData.summary?.upcoming7DaysCount ?? 0}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Overdue Compliance</div><div className="erp-stat-value" style={{ color: '#dc2626' }}>{registerData.summary?.overdueCount ?? 0}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Pending Payable (₹)</div><div className="erp-stat-value" style={{ color: '#059669' }}>{formatInr(registerData.summary?.totalAmountPayable ?? 0)}</div></div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={async () => {
                  try {
                    const res = await hrmService.syncComplianceRegister({ month, year });
                    setSuccess(res.message || 'Synchronized applicable Indian statutory compliance obligations');
                    loadData();
                  } catch (err: any) {
                    setError(err?.message || 'Failed to sync compliance obligations');
                  }
                }}
              >
                <ZapIcon size={14} /><span>Sync Applicable Statutory Obligations ({month}/{year})</span>
              </button>
              <select className="hrm-filter-select" value={registerCatFilter} onChange={(e) => setRegisterCatFilter(e.target.value)}>
                <option value="ALL">All Categories</option>
                <option value="EPF">EPF / EPS / EDLI</option>
                <option value="ESI">ESIC</option>
                <option value="PT">Professional Tax</option>
                <option value="LWF">Labour Welfare Fund</option>
                <option value="TDS">TDS / Form 24Q</option>
                <option value="WAGE_REGISTER">Wage Register</option>
                <option value="SHOPS_ESTABLISHMENT">Shops &amp; Establishments</option>
                <option value="FACTORY">Factories Act</option>
                <option value="CONTRACT_LABOUR">Contract Labour (CLRA)</option>
                <option value="POSH">POSH Annual Return</option>
              </select>
            </div>
            <span style={{ fontSize: 12, color: '#64748b' }}>Auto-evaluates branch state, establishment type &amp; active headcount rules</span>
          </div>

          <div className="hrm-table-card" style={{ marginBottom: 16 }}>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Compliance &amp; Applicability</th>
                    <th>Category · State</th>
                    <th>Freq / Period</th>
                    <th>Due Date</th>
                    <th className="is-right">Payable (₹)</th>
                    <th>Payment / Filing</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {registerData.data.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>Click &ldquo;Sync Applicable Statutory Obligations&rdquo; to build the compliance register from your active branches &amp; staff.</td></tr>
                  ) : registerData.data.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.complianceName}</strong>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{r.applicabilityReason || r.complianceCode}</div>
                      </td>
                      <td>
                        <span className="hrm-id-badge">{r.statutoryCategory}</span>
                        <div style={{ fontSize: 11, color: '#475569' }}>{r.state}</div>
                      </td>
                      <td>{r.frequency} · {r.periodLabel}</td>
                      <td>{formatIndianDate(r.dueDate)}</td>
                      <td className="is-right"><strong>{formatInr(r.amountPayable || 0)}</strong></td>
                      <td>
                        <span className={`erp-badge ${r.paymentStatus === 'PAID' ? 'erp-badge-success' : r.paymentStatus === 'OVERDUE' ? 'erp-badge-danger' : 'erp-badge-warning'}`}>
                          {r.paymentStatus}
                        </span>{' '}
                        <span className="erp-badge erp-badge-secondary">{r.filingStatus}</span>
                        {r.acknowledgementNumber && <div style={{ fontSize: 11, color: '#059669' }}>Ack: {r.acknowledgementNumber}</div>}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() => {
                            setRegForm({
                              paymentStatus: r.paymentStatus === 'OVERDUE' ? 'PAID' : r.paymentStatus,
                              filingStatus: r.filingStatus === 'PENDING' ? 'FILED' : r.filingStatus,
                              challanNumber: r.challanNumber || '',
                              acknowledgementNumber: r.acknowledgementNumber || '',
                              amountPayable: String(r.amountPayable || 0),
                              remarks: '',
                            });
                            setEditRegModal(r);
                          }}
                        >Record Filing</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {editRegModal && (
            <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setEditRegModal(null); }}>
              <div className="erp-modal">
                <div className="erp-modal-header"><h2 className="erp-modal-title">Update Compliance Record — {editRegModal.complianceCode}</h2><button type="button" className="erp-modal-close" onClick={() => setEditRegModal(null)}><XIcon size={18} /></button></div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await hrmService.updateComplianceRegisterItem(editRegModal.id, {
                      paymentStatus: regForm.paymentStatus,
                      filingStatus: regForm.filingStatus,
                      challanNumber: regForm.challanNumber || undefined,
                      acknowledgementNumber: regForm.acknowledgementNumber || undefined,
                      amountPayable: Number(regForm.amountPayable || 0),
                      remarks: regForm.remarks || undefined,
                    });
                    setSuccess(`Updated compliance record ${editRegModal.complianceCode}`);
                    setEditRegModal(null);
                    loadData();
                  }}
                  className="erp-modal-body"
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                    <div className="erp-form-group"><label className="erp-form-label">Payment Status</label><select className="erp-form-select" value={regForm.paymentStatus} onChange={(e) => setRegForm({ ...regForm, paymentStatus: e.target.value })}><option value="PENDING">Pending</option><option value="PAID">Paid</option><option value="OVERDUE">Overdue</option><option value="NOT_APPLICABLE">Not Applicable</option></select></div>
                    <div className="erp-form-group"><label className="erp-form-label">Filing Status</label><select className="erp-form-select" value={regForm.filingStatus} onChange={(e) => setRegForm({ ...regForm, filingStatus: e.target.value })}><option value="PENDING">Pending</option><option value="PREPARED">Prepared</option><option value="FILED">Filed</option><option value="ACKNOWLEDGED">Acknowledged</option></select></div>
                    <div className="erp-form-group"><label className="erp-form-label">Challan / TRRN #</label><input className="erp-form-input" value={regForm.challanNumber} onChange={(e) => setRegForm({ ...regForm, challanNumber: e.target.value })} /></div>
                    <div className="erp-form-group"><label className="erp-form-label">Acknowledgement #</label><input className="erp-form-input" value={regForm.acknowledgementNumber} onChange={(e) => setRegForm({ ...regForm, acknowledgementNumber: e.target.value })} /></div>
                  </div>
                  <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Amount Payable (₹)</label><input type="number" className="erp-form-input" value={regForm.amountPayable} onChange={(e) => setRegForm({ ...regForm, amountPayable: e.target.value })} /></div>
                  <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Filing Audit Remark</label><input className="erp-form-input" value={regForm.remarks} onChange={(e) => setRegForm({ ...regForm, remarks: e.target.value })} /></div>
                  <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setEditRegModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Save Compliance Filing</button></div>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {/* 1. EPF & ECR */}
      {activeTab === 'epf' && (
        <>
          <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">EE EPF + VPF</div><div className="erp-stat-value">{formatInr((pfData.summary?.totalEeEpf || 0) + (pfData.summary?.totalVpf || 0))}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">ER EPF A/c 1</div><div className="erp-stat-value">{formatInr(pfData.summary?.totalErEpf)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">EPS Pension A/c 10</div><div className="erp-stat-value">{formatInr(pfData.summary?.totalErEps)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Total Remittance</div><div className="erp-stat-value" style={{ color: '#059669' }}>{formatInr(pfData.summary?.grandTotalPayable)}</div></div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={async () => {
              const res = await hrmService.previewEpfoEcr(month, year);
              setEcrPreview(res);
            }}>Preview Official EPFO ECR (#~#)</button>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => hrmService.downloadEpfoEcr(month, year).catch((e) => setError(e.message))}>
              <DownloadIcon size={14} /><span>Download ECR .txt ({month}/{year})</span>
            </button>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Period</th><th>Employee</th><th>UAN</th><th className="is-right">EPF Wages</th><th className="is-right">EE 12%</th><th className="is-right">EPS 8.33%</th><th className="is-right">ER EPF Diff</th><th className="is-right">EDLI + Admin</th><th>Challan</th>
                  </tr>
                </thead>
                <tbody>
                  {(pfData.data || []).length === 0 ? (
                    <tr><td colSpan={9} className="hrm-table-empty">No EPF ledger entries yet. Process monthly payroll first.</td></tr>
                  ) : (
                    pfData.data.map((r: any) => (
                      <tr key={r.id}>
                        <td>{r.month}/{r.year}</td>
                        <td className="hrm-emp-name">{r.employeeName} ({r.employeeNumber})</td>
                        <td><span className="hrm-id-badge">{r.uanNumber || 'MISSING'}</span></td>
                        <td className="is-right">{formatInr(r.pfWages)}</td>
                        <td className="is-right">{formatInr(r.eeEpf12 + r.vpfAmount)}</td>
                        <td className="is-right">{formatInr(r.erEpsShare)}</td>
                        <td className="is-right">{formatInr(r.erEpfShare)}</td>
                        <td className="is-right">{formatInr(r.erEdli05 + r.erAdminCharges)}</td>
                        <td>{r.challan?.trrnOrChallanNumber || r.challan?.paymentStatus || 'Unbilled'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 2. ESIC */}
      {activeTab === 'esi' && (
        <>
          <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Covered IPs</div><div className="erp-stat-value">{esiData.summary?.coveredCount || 0}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">EE ESI (0.75%)</div><div className="erp-stat-value">{formatInr(esiData.summary?.totalEeEsi)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">ER ESI (3.25%)</div><div className="erp-stat-value">{formatInr(esiData.summary?.totalErEsi)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Continuation / PwD</div><div className="erp-stat-value">{esiData.summary?.continuationBenefitCount || 0} / {esiData.summary?.pwdCeilingCount || 0}</div></div>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Period</th><th>Employee</th><th>IP Number</th><th>Block</th><th className="is-right">ESI Wages</th><th className="is-right">EE 0.75%</th><th className="is-right">ER 3.25%</th><th>Dependents</th></tr></thead>
                <tbody>
                  {(esiData.data || []).length === 0 ? (
                    <tr><td colSpan={8} className="hrm-table-empty">No ESIC contributions recorded.</td></tr>
                  ) : esiData.data.map((r: any) => (
                    <tr key={r.id}>
                      <td>{r.month}/{r.year}</td>
                      <td className="hrm-emp-name">{r.employeeName} ({r.employeeNumber})</td>
                      <td><span className="hrm-id-badge">{r.esiIpNumber || 'Pending IP'}</span></td>
                      <td>{r.contributionPeriod}{r.isContinuationBenefit ? ' (Cont.)' : ''}</td>
                      <td className="is-right">{formatInr(r.esiWages)}</td>
                      <td className="is-right">{formatInr(r.eeEsi)}</td>
                      <td className="is-right">{formatInr(r.erEsi)}</td>
                      <td>{r.dependentsCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 3. STATE PT & LWF */}
      {activeTab === 'pt_lwf' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="hrm-table-card">
            <div style={{ padding: '12px 16px', fontWeight: 700, borderBottom: '1px solid #e2e8f0' }}>
              State-wise Professional Tax Deductions — Total Payable: {formatInr(ptData.totalPtPayable)}
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>State</th><th>Period</th><th>Employee</th><th>Basis Wages</th><th className="is-right">PT Amount</th><th>Frequency</th><th>Remarks</th></tr></thead>
                <tbody>
                  {(ptData.data || []).length === 0 ? (
                    <tr><td colSpan={7} className="hrm-table-empty">No Professional Tax records yet.</td></tr>
                  ) : ptData.data.map((p: any) => (
                    <tr key={p.id}>
                      <td><strong>{p.state}</strong></td>
                      <td>{p.month}/{p.year}</td>
                      <td>{p.employeeName} ({p.employeeNumber})</td>
                      <td>{formatInr(p.ptWages)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(p.ptAmount)}</td>
                      <td><span className="hrm-id-badge">{p.periodType}</span></td>
                      <td className="hrm-cell-muted">{p.exemptionReason || (p.isExempt ? 'Exempt' : 'Deducted')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="hrm-table-card">
            <div style={{ padding: '12px 16px', fontWeight: 700, borderBottom: '1px solid #e2e8f0' }}>
              Labour Welfare Fund (LWF) Deductions — Total: {formatInr(lwfData.summary?.totalLwfPayable)}
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>State</th><th>Period</th><th>Employee</th><th className="is-right">EE Share</th><th className="is-right">ER Share</th><th className="is-right">Total LWF</th><th>Frequency</th></tr></thead>
                <tbody>
                  {(lwfData.data || []).length === 0 ? (
                    <tr><td colSpan={7} className="hrm-table-empty">No LWF deductions applicable in processed periods.</td></tr>
                  ) : lwfData.data.map((l: any) => (
                    <tr key={l.id}>
                      <td><strong>{l.state}</strong></td>
                      <td>{l.month}/{l.year}</td>
                      <td>{l.employeeName} ({l.employeeNumber})</td>
                      <td className="is-right">{formatInr(l.eeLwf)}</td>
                      <td className="is-right">{formatInr(l.erLwf)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(l.totalLwf)}</td>
                      <td>{l.frequency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. CHALLANS */}
      {activeTab === 'challans' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead><tr><th>Category / Form</th><th>Period / State</th><th>Due Date</th><th className="is-right">Payable (₹)</th><th className="is-right">Paid (₹)</th><th>TRRN / Ack</th><th>Payment Status</th><th className="is-right">Action</th></tr></thead>
              <tbody>
                {challans.length === 0 ? (
                  <tr><td colSpan={8} className="hrm-table-empty">No challans generated yet. Click "Generate Challan" to aggregate monthly dues.</td></tr>
                ) : challans.map((c) => (
                  <tr key={c.id}>
                    <td><span className="hrm-id-badge">{c.statutoryCategory}</span> • {c.returnFormType}</td>
                    <td>{c.periodMonth}/{c.periodYear} ({c.state})</td>
                    <td style={{ color: c.isOverdue ? '#dc2626' : undefined }}>
                      {formatIndianDate(c.dueDate)} {c.isOverdue ? ' (OVERDUE)' : ''}
                    </td>
                    <td className="is-right hrm-salary-val">{formatInr(c.totalAmountPayable)}</td>
                    <td className="is-right">{formatInr(c.totalAmountPaid)}</td>
                    <td>{c.trrnOrChallanNumber || c.acknowledgementNumber || '—'}</td>
                    <td><span className={`hrm-status-pill ${c.paymentStatus === 'PAID' ? 'is-active' : c.isOverdue ? 'is-terminated' : 'is-leave'}`}>{c.paymentStatus} / {c.filingStatus}</span></td>
                    <td className="is-right">
                      {c.paymentStatus !== 'PAID' && (
                        <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={() => {
                          setPaymentModal(c);
                          setPayForm({ trrnOrChallanNumber: '', bsrCode: '', acknowledgementNumber: '', totalAmountPaid: String(c.totalAmountPayable) });
                        }}>Record Payment</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. INCOME TAX & FORM 16 */}
      {activeTab === 'tds' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            <input className="erp-form-input" style={{ width: 110 }} value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} placeholder="2026-27" />
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => {
              setTaxForm({ ...taxForm, employeeId: employees[0]?.id || '' });
              setTaxCompResult(null);
              setShowTaxModal(true);
            }}>
              <PlusIcon size={14} /><span>Submit Declaration &amp; Compare Regimes</span>
            </button>
          </div>

          <div className="hrm-table-card" style={{ marginBottom: 16 }}>
            <div style={{ padding: '12px 16px', fontWeight: 700, borderBottom: '1px solid #e2e8f0' }}>
              Employee Tax Declarations (Income-tax Act, 2025 — FY {financialYear})
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Employee</th><th>Regime</th><th className="is-right">HRA Rent</th><th className="is-right">80C</th><th className="is-right">80D / NPS</th><th>Proof Status</th><th className="is-right">Actions</th></tr></thead>
                <tbody>
                  {declarations.length === 0 ? (
                    <tr><td colSpan={7} className="hrm-table-empty">No declarations submitted for FY {financialYear}.</td></tr>
                  ) : declarations.map((d) => (
                    <tr key={d.id}>
                      <td className="hrm-emp-name">{d.employeeName} ({d.employeeNumber})</td>
                      <td><span className="hrm-id-badge">{d.regime}</span></td>
                      <td className="is-right">{formatInr(d.hraRentPaidAnnual)}</td>
                      <td className="is-right">{formatInr(d.sec80CAmount)}</td>
                      <td className="is-right">{formatInr((d.sec80DAmount || 0) + (d.sec80CCD1BAmount || 0))}</td>
                      <td><span className={`hrm-status-pill ${d.proofStatus === 'VERIFIED' ? 'is-active' : d.proofStatus === 'REJECTED' ? 'is-terminated' : 'is-leave'}`}>{d.proofStatus}</span></td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          <button type="button" className="erp-btn-icon erp-btn-icon-edit" title="Verify Proofs" onClick={async () => {
                            await hrmService.verifyTaxDeclaration(d.id, 'VERIFIED');
                            setSuccess('Tax proofs verified');
                            loadData();
                          }}><CheckIcon size={14} /></button>
                          <button type="button" className="erp-btn-icon erp-btn-icon-danger" title="Reject Proofs" onClick={async () => {
                            await hrmService.verifyTaxDeclaration(d.id, 'REJECTED');
                            setSuccess('Tax proofs rejected');
                            loadData();
                          }}><XIcon size={14} /></button>
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                            const f16 = await hrmService.getForm16Statement(d.employeeId, financialYear);
                            setForm16View(f16);
                          }}><FileTextIcon size={13} /><span>Form 16</span></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="hrm-table-card">
            <div style={{ padding: '12px 16px', fontWeight: 700, borderBottom: '1px solid #e2e8f0' }}>
              Monthly TDS Computations (Sec 192 / 202)
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Period</th><th>Employee</th><th>Regime</th><th className="is-right">Taxable Income</th><th className="is-right">Annual Tax Liability</th><th className="is-right">Monthly TDS (₹)</th></tr></thead>
                <tbody>
                  {taxCalcs.length === 0 ? (
                    <tr><td colSpan={6} className="hrm-table-empty">No monthly TDS ledger rows for FY {financialYear}.</td></tr>
                  ) : taxCalcs.map((t) => (
                    <tr key={t.id}>
                      <td>{t.month}/{t.year} ({t.quarter})</td>
                      <td className="hrm-emp-name">{t.employeeName} ({t.employeeNumber})</td>
                      <td>{t.regime}</td>
                      <td className="is-right">{formatInr(t.taxableIncome)}</td>
                      <td className="is-right">{formatInr(t.annualTaxLiability)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(t.monthlyTds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 6. GRATUITY */}
      {activeTab === 'gratuity' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 16 }}>
              <span className="hrm-count-pill">Eligible Staff: {gratuityData.summary?.eligibleCount || 0}</span>
              <span className="hrm-count-pill">Accrued Liability: {formatInr(gratuityData.summary?.totalLiability)}</span>
            </div>
            <button type="button" className="erp-btn erp-btn-primary" onClick={async () => {
              const res = await hrmService.valuateAllGratuity();
              setSuccess(res.message);
              loadData();
            }}><ZapIcon size={14} /><span>Valuate All Active Gratuity</span></button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Employee</th><th>Category / Rule</th><th className="is-right">Service (Yrs)</th><th className="is-right">Last Drawn Wages</th><th className="is-right">Gratuity (₹)</th><th>Status</th><th className="is-right">Action</th></tr></thead>
                <tbody>
                  {(gratuityData.data || []).length === 0 ? (
                    <tr><td colSpan={7} className="hrm-table-empty">Click "Valuate All Active Gratuity" to calculate liability under Code on Social Security 2020.</td></tr>
                  ) : gratuityData.data.map((g: any) => (
                    <tr key={g.id}>
                      <td className="hrm-emp-name">{g.employeeName} ({g.employeeNumber})</td>
                      <td>{g.employmentCategory} • <span className="hrm-id-badge">{g.eligibilityRuleUsed}</span></td>
                      <td className="is-right">{g.serviceYearsExact?.toFixed(2)} ({g.completedYearsCount} counted)</td>
                      <td className="is-right">{formatInr(g.lastDrawnWages)}</td>
                      <td className="is-right hrm-salary-val">{formatInr(g.gratuityAmount)}</td>
                      <td><span className={`hrm-status-pill ${g.status === 'PAID' || g.isEligible ? 'is-active' : 'is-inactive'}`}>{g.status}</span></td>
                      <td className="is-right">
                        {g.isEligible && g.status !== 'PAID' && (
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                            const ref = window.prompt('Gratuity NEFT Settlement Ref:', `GRAT-${Date.now().toString().slice(-5)}`);
                            if (!ref) return;
                            await hrmService.payGratuity(g.id, ref);
                            setSuccess('Gratuity marked PAID');
                            loadData();
                          }}>Mark Paid</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 7. STATUTORY BONUS */}
      {activeTab === 'bonus' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
            <span className="hrm-count-pill">FY {financialYear} Statutory Bonus Ledger ({bonusList.length})</span>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => setShowBonusModal(true)}>
              <PlusIcon size={14} /><span>Compute FY {financialYear} Bonus Batch</span>
            </button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Employee</th><th>Type</th><th className="is-right">Days Worked</th><th className="is-right">Wage Ceiling</th><th className="is-right">Bonus %</th><th className="is-right">Amount (₹)</th><th>Status</th><th className="is-right">Actions</th></tr></thead>
                <tbody>
                  {bonusList.length === 0 ? (
                    <tr><td colSpan={8} className="hrm-table-empty">No bonus batch computed for FY {financialYear}.</td></tr>
                  ) : bonusList.map((b) => (
                    <tr key={b.id}>
                      <td className="hrm-emp-name">{b.employeeName} ({b.employeeNumber})</td>
                      <td><span className="hrm-id-badge">{b.bonusType}</span></td>
                      <td className="is-right">{b.daysWorked}</td>
                      <td className="is-right">{formatInr(b.wageCeilingApplied)}</td>
                      <td className="is-right">{b.bonusPercentage}%</td>
                      <td className="is-right hrm-salary-val">{formatInr(b.calculatedAmount)}</td>
                      <td><span className={`hrm-status-pill ${b.status === 'PAID' || b.status === 'APPROVED' ? 'is-active' : 'is-leave'}`}>{b.status}</span></td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {b.status === 'COMPUTED' && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                              await hrmService.approveBonus(b.id);
                              loadData();
                            }}>Approve</button>
                          )}
                          {b.status === 'APPROVED' && (
                            <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={async () => {
                              await hrmService.payBonus(b.id);
                              loadData();
                            }}>Mark Paid</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 8. MINIMUM WAGES */}
      {activeTab === 'min_wages' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <span className="hrm-count-pill">Audited: {minWageData.summary?.totalAudited || 0}</span>
              <span className="hrm-count-pill" style={{ background: (minWageData.summary?.openAlertsCount || 0) > 0 ? '#fee2e2' : undefined, color: (minWageData.summary?.openAlertsCount || 0) > 0 ? '#991b1b' : undefined }}>
                Open Non-Compliance Alerts: {minWageData.summary?.openAlertsCount || 0}
              </span>
            </div>
            <button type="button" className="erp-btn erp-btn-primary" onClick={async () => {
              const res = await hrmService.runMinimumWageAudit({ month, year });
              setSuccess(`Audited ${res.auditedCount} staff — Non-compliant alerts: ${res.nonCompliantCount}`);
              loadData();
            }}><ShieldIcon size={14} /><span>Run State Minimum Wage Audit</span></button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead><tr><th>Employee</th><th>State / Skill</th><th className="is-right">Employee Wage</th><th className="is-right">Notified Min Wage (Basic+VDA)</th><th className="is-right">Variance (₹)</th><th>Status</th><th className="is-right">Action</th></tr></thead>
                <tbody>
                  {(minWageData.data || []).length === 0 ? (
                    <tr><td colSpan={7} className="hrm-table-empty">Run State Minimum Wage Audit to compare staff pay against notified rates.</td></tr>
                  ) : minWageData.data.map((m: any) => (
                    <tr key={m.id}>
                      <td className="hrm-emp-name">{m.employeeName} ({m.employeeNumber})</td>
                      <td>{m.state} • <span className="hrm-id-badge">{m.skillCategory}</span></td>
                      <td className="is-right">{formatInr(m.employeeApplicableWage)}</td>
                      <td className="is-right">{formatInr(m.notifiedTotalMinWage)} ({formatInr(m.notifiedBasic)} + {formatInr(m.notifiedVda)})</td>
                      <td className="is-right" style={{ color: m.variance < 0 ? '#dc2626' : '#059669', fontWeight: 700 }}>{formatInr(m.variance)}</td>
                      <td><span className={`hrm-status-pill ${m.isCompliant ? 'is-active' : 'is-terminated'}`}>{m.isCompliant ? 'COMPLIANT' : m.alertStatus}</span></td>
                      <td className="is-right">
                        {!m.isCompliant && m.alertStatus === 'OPEN' && (
                          <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={async () => {
                            await hrmService.updateMinWageAlert(m.id, 'ACKNOWLEDGED');
                            loadData();
                          }}>Acknowledge</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 9. RULE ENGINE */}
      {activeTab === 'rules' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead><tr><th>Rule Code</th><th>Name</th><th>Category</th><th>State</th><th>Ceiling / Limit</th><th>EE / ER %</th><th>Effective Period</th><th>Status</th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td><span className="hrm-id-badge">{r.ruleCode} v{r.version}</span></td>
                    <td className="hrm-emp-name">{r.ruleName}</td>
                    <td>{r.statutoryCategory}</td>
                    <td>{r.state}</td>
                    <td>{r.wageCeiling ? formatInr(r.wageCeiling) : r.minimumLimit ? `Min ${formatInr(r.minimumLimit)}` : 'Slab Based'}</td>
                    <td>{r.contributionRateEmployee ?? '—'} / {r.contributionRateEmployer ?? '—'}</td>
                    <td>{formatIndianDate(r.effectiveFrom)} → {r.effectiveUntil ? formatIndianDate(r.effectiveUntil) : 'Present'}</td>
                    <td><span className={`hrm-status-pill ${r.isActive ? 'is-active' : 'is-inactive'}`}>{r.approvalStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ECR PREVIEW MODAL */}
      {ecrPreview && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setEcrPreview(null); }}>
          <div className="erp-modal" style={{ maxWidth: 820, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">EPFO Unified Portal ECR Preview ({ecrPreview.month}/{ecrPreview.year})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setEcrPreview(null)}><XIcon size={18} /></button>
            </div>
            <div className="erp-modal-body">
              <p style={{ fontSize: 12, color: '#b45309', marginBottom: 10 }}>{ecrPreview.disclaimer}</p>
              {ecrPreview.validationWarnings?.length > 0 && (
                <div style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 12, marginBottom: 10 }}>
                  <strong>Warnings:</strong> {ecrPreview.validationWarnings.join('; ')}
                </div>
              )}
              <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 14, borderRadius: 10, fontSize: 12, maxHeight: 300, overflow: 'auto' }}>
                {ecrPreview.ecrContent || 'No EPF rows found for selected period.'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* GENERATE CHALLAN MODAL */}
      {showChallanModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowChallanModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Generate Monthly Statutory Challan ({month}/{year})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowChallanModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleGenerateChallan} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Statutory Category *</label>
                <select className="erp-form-select" value={challanForm.statutoryCategory} onChange={(e) => setChallanForm({ ...challanForm, statutoryCategory: e.target.value })}>
                  <option value="EPF">EPF / EPS / EDLI Challan (ECR)</option>
                  <option value="ESI">ESIC Monthly Challan</option>
                  <option value="PT">Professional Tax Return &amp; Challan</option>
                  <option value="LWF">Labour Welfare Fund Return</option>
                  <option value="TDS">Income Tax / TDS Challan 281</option>
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">State (for PT / LWF)</label>
                <select className="erp-form-select" value={challanForm.state} onChange={(e) => setChallanForm({ ...challanForm, state: e.target.value })}>
                  <option value="ALL">ALL</option>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Interest / Late Fee (₹)</label>
                <input type="number" className="erp-form-input" value={challanForm.interestOrPenaltyAmount} onChange={(e) => setChallanForm({ ...challanForm, interestOrPenaltyAmount: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowChallanModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Aggregate &amp; Create Challan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD CHALLAN PAYMENT MODAL */}
      {paymentModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setPaymentModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Record Challan Payment ({paymentModal.statutoryCategory})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setPaymentModal(null)}><XIcon size={18} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await hrmService.recordChallanPayment(paymentModal.id, {
                  ...payForm,
                  totalAmountPaid: Number(payForm.totalAmountPaid),
                });
                setSuccess('Challan payment & acknowledgement recorded');
                setPaymentModal(null);
                loadData();
              }}
              className="erp-modal-body"
            >
              <div className="erp-form-group" style={{ marginBottom: 12 }}><label className="erp-form-label">TRRN / Challan No *</label><input className="erp-form-input" required value={payForm.trrnOrChallanNumber} onChange={(e) => setPayForm({ ...payForm, trrnOrChallanNumber: e.target.value })} /></div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}><label className="erp-form-label">BSR Code (for TDS)</label><input className="erp-form-input" value={payForm.bsrCode} onChange={(e) => setPayForm({ ...payForm, bsrCode: e.target.value })} /></div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}><label className="erp-form-label">Acknowledgement No</label><input className="erp-form-input" value={payForm.acknowledgementNumber} onChange={(e) => setPayForm({ ...payForm, acknowledgementNumber: e.target.value })} /></div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}><label className="erp-form-label">Total Amount Paid (₹) *</label><input type="number" className="erp-form-input" required value={payForm.totalAmountPaid} onChange={(e) => setPayForm({ ...payForm, totalAmountPaid: e.target.value })} /></div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setPaymentModal(null)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Confirm Filing &amp; Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAX DECLARATION & COMPARISON MODAL */}
      {showTaxModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowTaxModal(false); }}>
          <div className="erp-modal" style={{ maxWidth: 740, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Income Tax Declaration &amp; Regime Optimizer (FY {financialYear})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowTaxModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSaveTaxDecl} className="erp-modal-body" style={{ maxHeight: '76vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Employee *</label>
                  <select className="erp-form-select" required value={taxForm.employeeId} onChange={(e) => setTaxForm({ ...taxForm, employeeId: e.target.value })}>
                    <option value="">Select Employee</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Opted Regime</label>
                  <select className="erp-form-select" value={taxForm.regime} onChange={(e) => setTaxForm({ ...taxForm, regime: e.target.value as 'NEW' | 'OLD' })}>
                    <option value="NEW">New Regime (Sec 202 Default)</option>
                    <option value="OLD">Old Regime (80C + HRA)</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Annual HRA Rent (₹)</label><input type="number" className="erp-form-input" value={taxForm.hraRentPaidAnnual} onChange={(e) => setTaxForm({ ...taxForm, hraRentPaidAnnual: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Sec 80C Investments (₹)</label><input type="number" className="erp-form-input" value={taxForm.sec80CAmount} onChange={(e) => setTaxForm({ ...taxForm, sec80CAmount: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Sec 80D Medical Ins. (₹)</label><input type="number" className="erp-form-input" value={taxForm.sec80DAmount} onChange={(e) => setTaxForm({ ...taxForm, sec80DAmount: e.target.value })} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div className="erp-form-group"><label className="erp-form-label">Sec 80CCD(1B) NPS (₹)</label><input type="number" className="erp-form-input" value={taxForm.sec80CCD1BAmount} onChange={(e) => setTaxForm({ ...taxForm, sec80CCD1BAmount: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Home Loan Interest Sec 24(b)</label><input type="number" className="erp-form-input" value={taxForm.homeLoanInterestSec24} onChange={(e) => setTaxForm({ ...taxForm, homeLoanInterestSec24: e.target.value })} /></div>
              </div>

              {taxCompResult && (
                <div style={{ padding: 12, borderRadius: 10, background: '#f0fdf4', border: '1px solid rgba(16,185,129,0.3)', marginBottom: 14, fontSize: 13 }}>
                  <strong>IT Act 2025 Comparison:</strong> New Regime Annual Tax = <strong>{formatInr(taxCompResult.newRegime?.annualTaxLiability)}</strong> vs Old Regime = <strong>{formatInr(taxCompResult.oldRegime?.annualTaxLiability)}</strong> → Recommended: <strong>{taxCompResult.recommendedRegime} Regime</strong> (Saves {formatInr(taxCompResult.taxSavings)}/yr)
                </div>
              )}

              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowTaxModal(false)}>Close</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save &amp; Compare Regimes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BONUS BATCH MODAL */}
      {showBonusModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowBonusModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Compute Statutory Bonus (FY {financialYear})</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowBonusModal(false)}><XIcon size={18} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await hrmService.computeBonusBatch({
                  financialYear,
                  bonusPercentage: Number(bonusForm.bonusPercentage),
                  allocableSurplus: bonusForm.allocableSurplus ? Number(bonusForm.allocableSurplus) : undefined,
                });
                setSuccess(`Computed FY ${financialYear} statutory bonus for ${res.eligibleCount} eligible staff (${formatInr(res.totalBonusPayable)})`);
                setShowBonusModal(false);
                loadData();
              }}
              className="erp-modal-body"
            >
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Statutory Bonus % (Min 8.33% — Max 20%) *</label>
                <input type="number" step="0.01" min="8.33" max="20" className="erp-form-input" required value={bonusForm.bonusPercentage} onChange={(e) => setBonusForm({ ...bonusForm, bonusPercentage: e.target.value })} />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Allocable Surplus (₹ optional)</label>
                <input type="number" className="erp-form-input" value={bonusForm.allocableSurplus} onChange={(e) => setBonusForm({ ...bonusForm, allocableSurplus: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowBonusModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Compute Statutory Bonus</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FORM 16 VIEW MODAL */}
      {form16View && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setForm16View(null); }}>
          <div className="erp-modal" style={{ maxWidth: 800, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Form 16 Statement (Part A &amp; B Draft) — FY {form16View.financialYear}</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print</button>
                <button type="button" className="erp-modal-close" onClick={() => setForm16View(null)}><XIcon size={18} /></button>
              </div>
            </div>
            <div className="erp-modal-body" style={{ maxHeight: '76vh', overflowY: 'auto' }}>
              <p style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>{form16View.disclaimer}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: '#f8fcfa', borderRadius: 10, marginBottom: 14, fontSize: 13 }}>
                <div>Employer: <strong>{form16View.partA?.employerName}</strong> (TAN: {form16View.partA?.employerTan})</div>
                <div>Employee: <strong>{form16View.partA?.employeeName}</strong> (PAN: {form16View.partA?.employeePanMasked})</div>
              </div>
              <table className="hrm-data-table" style={{ marginBottom: 14 }}>
                <thead><tr><th>Part B Computation ({form16View.partB?.regime} Regime)</th><th className="is-right">Amount (₹)</th></tr></thead>
                <tbody>
                  <tr><td>Gross Salary (Sec 17(1))</td><td className="is-right">{formatInr(form16View.partB?.grossSalarySec17_1)}</td></tr>
                  <tr><td>Exempt Allowances &amp; HRA (Sec 10)</td><td className="is-right">{formatInr(form16View.partB?.exemptAllowancesSec10)}</td></tr>
                  <tr><td>Standard Deduction</td><td className="is-right">{formatInr(form16View.partB?.standardDeduction)}</td></tr>
                  <tr><td>Chapter VI-A Deductions</td><td className="is-right">{formatInr(form16View.partB?.chapter6ADeductions)}</td></tr>
                  <tr><td><strong>Net Taxable Income</strong></td><td className="is-right"><strong>{formatInr(form16View.partB?.taxableIncome)}</strong></td></tr>
                  <tr><td>Tax + Cess + Surcharge (After Rebate)</td><td className="is-right">{formatInr(form16View.partB?.netTaxLiability)}</td></tr>
                  <tr><td><strong>Total TDS Deducted YTD</strong></td><td className="is-right" style={{ color: '#059669' }}><strong>{formatInr(form16View.partB?.totalTdsDeducted)}</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
