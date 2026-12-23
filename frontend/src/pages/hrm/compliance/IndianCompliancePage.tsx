import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  ClockIcon,
  DollarSignIcon,
  AlertCircleIcon,
  UsersIcon,
  ChevronDownIcon,
} from '../../../components/common/Icons';

type CompTab =
  | 'register'
  | 'epf'
  | 'esi'
  | 'pt_lwf'
  | 'challans'
  | 'tds'
  | 'gratuity'
  | 'bonus'
  | 'min_wages'
  | 'rules';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const IndianCompliancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CompTab>('register');
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [yearInput, setYearInput] = useState(String(now.getFullYear()));
  const [financialYear, setFinancialYear] = useState('2026-27');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [stateMenuOpen, setStateMenuOpen] = useState(false);
  const [stateMenuPos, setStateMenuPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const stateTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!stateMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.hrm-select-menu, .hrm-select-trigger')) return;
      setStateMenuOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStateMenuOpen(false);
    };
    const handleScrollOrResize = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('.hrm-select-menu')) return;
      setStateMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [stateMenuOpen]);

  const toggleStateMenu = () => {
    if (stateMenuOpen) {
      setStateMenuOpen(false);
      return;
    }
    const el = stateTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    setStateMenuPos({
      top: rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - Math.max(rect.width, 210) - 12),
      width: Math.max(rect.width, 210),
      maxHeight: Math.max(140, Math.min(260, spaceBelow)),
    });
    setStateMenuOpen(true);
  };

  const [registerData, setRegisterData] = useState<{ data: any[]; summary: any }>({
    data: [],
    summary: {},
  });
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
  const [ptData, setPtData] = useState<any>({
    data: [],
    stateBreakdown: [],
    configuredStateSlabs: [],
    totalPtPayable: 0,
  });
  const [lwfData, setLwfData] = useState<any>({
    data: [],
    configuredStateRules: [],
    summary: {},
  });
  const [challans, setChallans] = useState<any[]>([]);
  const [declarations, setDeclarations] = useState<any[]>([]);
  const [taxCalcs, setTaxCalcs] = useState<any[]>([]);
  const [form16View, setForm16View] = useState<any>(null);
  const [gratuityData, setGratuityData] = useState<any>({ data: [], summary: {} });
  const [bonusList, setBonusList] = useState<any[]>([]);
  const [minWageData, setMinWageData] = useState<any>({ data: [], summary: {} });
  const [rules, setRules] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showChallanModal, setShowChallanModal] = useState(false);
  const [challanForm, setChallanForm] = useState({
    statutoryCategory: 'EPF',
    state: 'ALL',
    interestOrPenaltyAmount: '0',
  });

  const [paymentModal, setPaymentModal] = useState<any>(null);
  const [payForm, setPayForm] = useState({
    trrnOrChallanNumber: '',
    bsrCode: '',
    acknowledgementNumber: '',
    totalAmountPaid: '',
  });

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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const [
          empRes,
          brRes,
          regRes,
          pfRes,
          esiRes,
          ptRes,
          lwfRes,
          chRes,
          declRes,
          tcRes,
          grRes,
          bnRes,
          mwRes,
          rlRes,
        ] = await Promise.all([
          hrmService.getEmployees().catch(() => ({ data: [] })),
          hrmService.getBranches().catch(() => ({ data: [] })),
          hrmService
            .getComplianceRegister({
              ...(stateFilter !== 'ALL' ? { state: stateFilter } : {}),
              ...(registerCatFilter !== 'ALL' ? { statutoryCategory: registerCatFilter } : {}),
            })
            .catch(() => ({ data: [], summary: {} })),
          hrmService.getPfLedger().catch(() => ({ data: [], summary: {} })),
          hrmService.getEsiLedger().catch(() => ({ data: [], summary: {} })),
          hrmService
            .getPtLedger(stateFilter !== 'ALL' ? { state: stateFilter } : undefined)
            .catch(() => ({
              data: [],
              stateBreakdown: [],
              configuredStateSlabs: [],
              totalPtPayable: 0,
            })),
          hrmService
            .getLwfLedger(stateFilter !== 'ALL' ? { state: stateFilter } : undefined)
            .catch(() => ({ data: [], configuredStateRules: [], summary: {} })),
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
        setError(getErrorMessage(err, 'Failed to load statutory compliance ledgers'));
      } finally {
        setLoading(false);
      }
    },
    [financialYear, stateFilter, registerCatFilter],
  );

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

  const handleYearChange = (raw: string) => {
    setYearInput(raw);
    if (/^\d{4}$/.test(raw)) {
      const parsed = Number(raw);
      if (parsed >= 2000 && parsed <= 2100) setYear(parsed);
    }
  };

  const handleYearBlur = () => {
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
      setYear(parsed);
      setYearInput(String(parsed));
    } else {
      setYearInput(String(year));
    }
  };

  const handleGenerateChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      const ch = await hrmService.generateStatutoryChallan({
        statutoryCategory: challanForm.statutoryCategory,
        state: challanForm.state,
        periodMonth: month,
        periodYear: year,
        interestOrPenaltyAmount: Number(challanForm.interestOrPenaltyAmount || 0),
      });
      setSuccess(
        `Generated ${ch.statutoryCategory} challan (${formatInr(ch.totalAmountPayable)}) due ${formatIndianDate(ch.dueDate)}`,
      );
      setShowChallanModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to generate challan'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleSaveTaxDecl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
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
      setSuccess(
        `Saved tax declaration (${taxForm.regime} Regime). Best option: ${res.comparison?.recommendedRegime}`,
      );
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit tax declaration'));
    } finally {
      setModalLoading(false);
    }
  };

  const busy = actionLoading !== null;
  const tabItems: Array<[CompTab, string, number?]> = [
    ['register', 'Compliance Calendar', registerData.summary?.total || 0],
    ['epf', 'EPF / ECR'],
    ['esi', 'ESIC'],
    ['pt_lwf', 'PT & LWF'],
    ['challans', 'Challans', challans.length],
    ['tds', 'TDS & Form 16'],
    ['gratuity', 'Gratuity'],
    ['bonus', 'Statutory Bonus'],
    ['min_wages', 'Minimum Wages'],
    ['rules', 'Rule Engine', rules.length],
  ];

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
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowChallanModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Generate Challan</span>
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
      {/* Unified KPI Strip (consistent across Compliance Calendar) */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Applicable Obligations</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{registerData.summary?.total ?? 0}</div>
          <div className="hrm-kpi-sub">Active statutory filings</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Due Within 7 Days</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{registerData.summary?.upcoming7DaysCount ?? 0}</div>
          <div className="hrm-kpi-sub">Upcoming deadlines</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#0d9488',
            ['--kpi-accent-soft' as any]: 'rgba(13, 148, 136, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Overdue Compliance</span>
            <span className="hrm-kpi-icon-box">
              <AlertCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{registerData.summary?.overdueCount ?? 0}</div>
          <div className="hrm-kpi-sub">Immediate action required</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Pending Payable</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">
            {formatInr(registerData.summary?.totalAmountPayable ?? 0)}
          </div>
          <div className="hrm-kpi-sub">Total due remittance</div>
        </div>
      </div>

      {/* Single-Row Scrollable Segmented Tabs + Organized Period/State Filter Row */}
      <div className="hrm-toolbar-card hrm-toolbar-stacked">
        <div className="hrm-segmented-tabs-scroll">
          <div className="hrm-segmented-tabs" role="tablist" aria-label="Statutory compliance views">
            {tabItems.map(([k, lbl, count]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={activeTab === k}
                className={`hrm-segmented-tab ${activeTab === k ? 'is-active' : ''}`}
                onClick={() => setActiveTab(k)}
              >
                <span>{lbl}</span>
                {count !== undefined && <span className="hrm-segmented-count">{count}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="hrm-filter-row">
          <div className="hrm-filter-controls">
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
              min={2000}
              max={2100}
              className="hrm-year-input"
              value={yearInput}
              onChange={(e) => handleYearChange(e.target.value)}
              onBlur={handleYearBlur}
              aria-label="Calendar year"
            />
            <button
              ref={stateTriggerRef}
              type="button"
              className={`hrm-select-trigger ${stateMenuOpen ? 'is-open' : ''}`}
              onClick={toggleStateMenu}
              aria-haspopup="listbox"
              aria-expanded={stateMenuOpen}
              aria-label="Filter by state"
            >
              <span>
                {stateFilter === 'ALL' ? `All States (${branches.length || 1})` : stateFilter}
              </span>
              <ChevronDownIcon size={15} />
            </button>
            {stateMenuOpen &&
              stateMenuPos &&
              createPortal(
                <div
                  className="hrm-select-menu"
                  role="listbox"
                  style={{
                    top: stateMenuPos.top,
                    left: stateMenuPos.left,
                    width: stateMenuPos.width,
                    maxHeight: stateMenuPos.maxHeight,
                  }}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={stateFilter === 'ALL'}
                    className={`hrm-select-option ${stateFilter === 'ALL' ? 'is-selected' : ''}`}
                    onClick={() => {
                      setStateFilter('ALL');
                      setStateMenuOpen(false);
                    }}
                  >
                    <span>All States ({branches.length || 1})</span>
                    {stateFilter === 'ALL' && <CheckIcon size={14} />}
                  </button>
                  {INDIAN_STATES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="option"
                      aria-selected={stateFilter === s}
                      className={`hrm-select-option ${stateFilter === s ? 'is-selected' : ''}`}
                      onClick={() => {
                        setStateFilter(s);
                        setStateMenuOpen(false);
                      }}
                    >
                      <span>{s}</span>
                      {stateFilter === s && <CheckIcon size={14} />}
                    </button>
                  ))}
                </div>,
                document.body,
              )}
          </div>
          <span className="hrm-contact-phone hrm-filter-note">
            Auto-evaluates branch state, establishment type &amp; active headcount rules
          </span>
        </div>
      </div>

      {/* 0. UNIFIED STATUTORY COMPLIANCE CALENDAR & REGISTER */}
      {activeTab === 'register' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'sync-reg',
                    async () => {
                      const res = await hrmService.syncComplianceRegister({ month, year });
                      return res.message || 'Synchronized applicable Indian statutory compliance obligations';
                    },
                    'Failed to sync compliance obligations',
                  )
                }
              >
                {actionLoading === 'sync-reg' ? (
                  <RefreshCwIcon size={14} className="icon-spin" />
                ) : (
                  <ZapIcon size={14} />
                )}
                <span>
                  {actionLoading === 'sync-reg'
                    ? 'Syncing Obligations...'
                    : `Sync Applicable Statutory Obligations (${month}/${year})`}
                </span>
              </button>
              <select
                className="hrm-filter-select"
                value={registerCatFilter}
                onChange={(e) => setRegisterCatFilter(e.target.value)}
                aria-label="Filter by compliance category"
              >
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
            <span className="hrm-count-pill">{registerData.data.length} records</span>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Compliance &amp; Applicability</th>
                    <th>Category &amp; State</th>
                    <th>Freq / Period</th>
                    <th>Due Date</th>
                    <th className="is-right">Payable (₹)</th>
                    <th>Payment / Filing</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {registerData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        Click &ldquo;Sync Applicable Statutory Obligations&rdquo; to build the compliance register from your active branches &amp; staff.
                      </td>
                    </tr>
                  ) : (
                    registerData.data.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div className="hrm-contact-cell">
                            <span className="hrm-emp-name">{r.complianceName}</span>
                            <span className="hrm-contact-phone">
                              {r.applicabilityReason || r.complianceCode}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="hrm-contact-cell" style={{ gap: 4 }}>
                            <span className="hrm-type-badge" style={{ width: 'fit-content' }}>
                              {r.statutoryCategory}
                            </span>
                            <span className="hrm-contact-phone">{r.state}</span>
                          </div>
                        </td>
                        <td>
                          {r.frequency} • {r.periodLabel}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatIndianDate(r.dueDate)}</td>
                        <td className="is-right">
                          <span className="hrm-salary-val">{formatInr(r.amountPayable || 0)}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            <span
                              className={`hrm-status-pill ${
                                r.paymentStatus === 'PAID'
                                  ? 'is-active'
                                  : r.paymentStatus === 'OVERDUE'
                                    ? 'is-terminated'
                                    : 'is-leave'
                              }`}
                            >
                              {r.paymentStatus}
                            </span>
                            <span className="hrm-status-pill is-inactive">{r.filingStatus}</span>
                          </div>
                          {r.acknowledgementNumber && (
                            <div style={{ fontSize: 11, color: '#059669', marginTop: 3 }}>
                              Ack: {r.acknowledgementNumber}
                            </div>
                          )}
                        </td>
                        <td className="is-right">
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-secondary"
                            onClick={() => {
                              setModalError(null);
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
                          >
                            Record Filing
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

      {/* 1. EPF & ECR */}
      {activeTab === 'epf' && (
        <>
          <div className="hrm-kpi-grid">
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">EE EPF + VPF</span><span className="hrm-kpi-icon-box"><UsersIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr((pfData.summary?.totalEeEpf || 0) + (pfData.summary?.totalVpf || 0))}</div>
              <div className="hrm-kpi-sub">Employee contribution</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#059669', ['--kpi-accent-soft' as any]: 'rgba(5,150,105,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">ER EPF A/c 1</span><span className="hrm-kpi-icon-box"><ShieldIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr(pfData.summary?.totalErEpf)}</div>
              <div className="hrm-kpi-sub">Employer differential</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#0d9488', ['--kpi-accent-soft' as any]: 'rgba(13,148,136,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">EPS Pension A/c 10</span><span className="hrm-kpi-icon-box"><FileTextIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr(pfData.summary?.totalErEps)}</div>
              <div className="hrm-kpi-sub">Employer pension share</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">Total Remittance</span><span className="hrm-kpi-icon-box"><DollarSignIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr(pfData.summary?.grandTotalPayable)}</div>
              <div className="hrm-kpi-sub">Combined EPFO challan</div>
            </div>
          </div>

          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="erp-btn erp-btn-secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'preview-ecr',
                    async () => {
                      const res = await hrmService.previewEpfoEcr(month, year);
                      setEcrPreview(res);
                    },
                    'Failed to preview EPFO ECR',
                  )
                }
              >
                {actionLoading === 'preview-ecr' && <RefreshCwIcon size={14} className="icon-spin" />}
                <span>Preview Official EPFO ECR (#~#)</span>
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'dl-ecr',
                    async () => {
                      await hrmService.downloadEpfoEcr(month, year);
                      return `Downloaded EPFO ECR file (${month}/${year})`;
                    },
                    'Failed to download EPFO ECR',
                  )
                }
              >
                <DownloadIcon size={14} />
                <span>Download ECR .txt ({month}/{year})</span>
              </button>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Employee</th>
                    <th>UAN</th>
                    <th className="is-right">EPF Wages</th>
                    <th className="is-right">EE 12%</th>
                    <th className="is-right">EPS 8.33%</th>
                    <th className="is-right">ER EPF Diff</th>
                    <th className="is-right">EDLI + Admin</th>
                    <th>Challan</th>
                  </tr>
                </thead>
                <tbody>
                  {(pfData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="hrm-table-empty">
                        No EPF ledger entries yet. Process monthly payroll first.
                      </td>
                    </tr>
                  ) : (
                    pfData.data.map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          {r.month}/{r.year}
                        </td>
                        <td className="hrm-emp-name">
                          {r.employeeName} ({r.employeeNumber})
                        </td>
                        <td>
                          <span className="hrm-id-badge">{r.uanNumber || 'MISSING'}</span>
                        </td>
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
          <div className="hrm-kpi-grid">
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">Covered IPs</span><span className="hrm-kpi-icon-box"><UsersIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{esiData.summary?.coveredCount || 0}</div>
              <div className="hrm-kpi-sub">Insured employees</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#059669', ['--kpi-accent-soft' as any]: 'rgba(5,150,105,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">EE ESI (0.75%)</span><span className="hrm-kpi-icon-box"><DollarSignIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr(esiData.summary?.totalEeEsi)}</div>
              <div className="hrm-kpi-sub">Employee deduction</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#0d9488', ['--kpi-accent-soft' as any]: 'rgba(13,148,136,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">ER ESI (3.25%)</span><span className="hrm-kpi-icon-box"><ShieldIcon size={18} /></span></div>
              <div className="hrm-kpi-value">{formatInr(esiData.summary?.totalErEsi)}</div>
              <div className="hrm-kpi-sub">Employer contribution</div>
            </div>
            <div className="hrm-kpi-card" style={{ ['--kpi-accent' as any]: '#10b981', ['--kpi-accent-soft' as any]: 'rgba(16,185,129,0.12)' }}>
              <div className="hrm-kpi-top"><span className="hrm-kpi-label">Continuation / PwD</span><span className="hrm-kpi-icon-box"><FileTextIcon size={18} /></span></div>
              <div className="hrm-kpi-value">
                {esiData.summary?.continuationBenefitCount || 0} / {esiData.summary?.pwdCeilingCount || 0}
              </div>
              <div className="hrm-kpi-sub">Special eligibility rules</div>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Employee</th>
                    <th>IP Number</th>
                    <th>Block</th>
                    <th className="is-right">ESI Wages</th>
                    <th className="is-right">EE 0.75%</th>
                    <th className="is-right">ER 3.25%</th>
                    <th>Dependents</th>
                  </tr>
                </thead>
                <tbody>
                  {(esiData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="hrm-table-empty">
                        No ESIC contributions recorded.
                      </td>
                    </tr>
                  ) : (
                    esiData.data.map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          {r.month}/{r.year}
                        </td>
                        <td className="hrm-emp-name">
                          {r.employeeName} ({r.employeeNumber})
                        </td>
                        <td>
                          <span className="hrm-id-badge">{r.esiIpNumber || 'Pending IP'}</span>
                        </td>
                        <td>
                          {r.contributionPeriod}
                          {r.isContinuationBenefit ? ' (Cont.)' : ''}
                        </td>
                        <td className="is-right">{formatInr(r.esiWages)}</td>
                        <td className="is-right">{formatInr(r.eeEsi)}</td>
                        <td className="is-right">{formatInr(r.erEsi)}</td>
                        <td>{r.dependentsCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 3. STATE PT & LWF */}
      {activeTab === 'pt_lwf' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>State-wise Professional Tax Deductions</span>
              <span className="hrm-count-pill">Total Payable: {formatInr(ptData.totalPtPayable)}</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>State</th>
                    <th>Period</th>
                    <th>Employee</th>
                    <th className="is-right">Basis Wages</th>
                    <th className="is-right">PT Amount</th>
                    <th>Frequency</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {(ptData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        No Professional Tax records yet.
                      </td>
                    </tr>
                  ) : (
                    ptData.data.map((p: any) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.state}</strong>
                        </td>
                        <td>
                          {p.month}/{p.year}
                        </td>
                        <td>
                          {p.employeeName} ({p.employeeNumber})
                        </td>
                        <td className="is-right">{formatInr(p.ptWages)}</td>
                        <td className="is-right hrm-salary-val">{formatInr(p.ptAmount)}</td>
                        <td>
                          <span className="hrm-type-badge">{p.periodType}</span>
                        </td>
                        <td className="hrm-contact-phone">
                          {p.exemptionReason || (p.isExempt ? 'Exempt' : 'Deducted')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Labour Welfare Fund (LWF) Deductions</span>
              <span className="hrm-count-pill">Total: {formatInr(lwfData.summary?.totalLwfPayable)}</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>State</th>
                    <th>Period</th>
                    <th>Employee</th>
                    <th className="is-right">EE Share</th>
                    <th className="is-right">ER Share</th>
                    <th className="is-right">Total LWF</th>
                    <th>Frequency</th>
                  </tr>
                </thead>
                <tbody>
                  {(lwfData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        No LWF deductions applicable in processed periods.
                      </td>
                    </tr>
                  ) : (
                    lwfData.data.map((l: any) => (
                      <tr key={l.id}>
                        <td>
                          <strong>{l.state}</strong>
                        </td>
                        <td>
                          {l.month}/{l.year}
                        </td>
                        <td>
                          {l.employeeName} ({l.employeeNumber})
                        </td>
                        <td className="is-right">{formatInr(l.eeLwf)}</td>
                        <td className="is-right">{formatInr(l.erLwf)}</td>
                        <td className="is-right hrm-salary-val">{formatInr(l.totalLwf)}</td>
                        <td>
                          <span className="hrm-type-badge">{l.frequency}</span>
                        </td>
                      </tr>
                    ))
                  )}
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
              <thead>
                <tr>
                  <th>Category / Form</th>
                  <th>Period / State</th>
                  <th>Due Date</th>
                  <th className="is-right">Payable (₹)</th>
                  <th className="is-right">Paid (₹)</th>
                  <th>TRRN / Ack</th>
                  <th>Status</th>
                  <th className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {challans.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="hrm-table-empty">
                      No challans generated yet. Click &quot;Generate Challan&quot; to aggregate monthly dues.
                    </td>
                  </tr>
                ) : (
                  challans.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className="hrm-type-badge">{c.statutoryCategory}</span> • {c.returnFormType}
                      </td>
                      <td>
                        {c.periodMonth}/{c.periodYear} ({c.state})
                      </td>
                      <td style={{ color: c.isOverdue ? '#dc2626' : undefined, whiteSpace: 'nowrap' }}>
                        {formatIndianDate(c.dueDate)} {c.isOverdue ? ' (OVERDUE)' : ''}
                      </td>
                      <td className="is-right hrm-salary-val">{formatInr(c.totalAmountPayable)}</td>
                      <td className="is-right">{formatInr(c.totalAmountPaid)}</td>
                      <td>{c.trrnOrChallanNumber || c.acknowledgementNumber || '—'}</td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            c.paymentStatus === 'PAID'
                              ? 'is-active'
                              : c.isOverdue
                                ? 'is-terminated'
                                : 'is-leave'
                          }`}
                        >
                          {c.paymentStatus} / {c.filingStatus}
                        </span>
                      </td>
                      <td className="is-right">
                        {c.paymentStatus !== 'PAID' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-sm erp-btn-primary"
                            onClick={() => {
                              setModalError(null);
                              setPaymentModal(c);
                              setPayForm({
                                trrnOrChallanNumber: '',
                                bsrCode: '',
                                acknowledgementNumber: '',
                                totalAmountPaid: String(c.totalAmountPayable),
                              });
                            }}
                          >
                            Record Payment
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

      {/* 5. INCOME TAX & FORM 16 */}
      {activeTab === 'tds' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="hrm-form-control"
                style={{ width: 120 }}
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="2026-27"
                aria-label="Financial year"
              />
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => {
                  setModalError(null);
                  setTaxForm({ ...taxForm, employeeId: employees[0]?.id || '' });
                  setTaxCompResult(null);
                  setShowTaxModal(true);
                }}
              >
                <PlusIcon size={14} />
                <span>Submit Declaration &amp; Compare Regimes</span>
              </button>
            </div>
            <span className="hrm-count-pill">FY {financialYear}</span>
          </div>

          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Employee Tax Declarations (Income-tax Act, 2025 — FY {financialYear})</span>
              <span className="hrm-count-pill">{declarations.length}</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Regime</th>
                    <th className="is-right">HRA Rent</th>
                    <th className="is-right">80C</th>
                    <th className="is-right">80D / NPS</th>
                    <th>Proof Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {declarations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        No declarations submitted for FY {financialYear}.
                      </td>
                    </tr>
                  ) : (
                    declarations.map((d) => (
                      <tr key={d.id}>
                        <td className="hrm-emp-name">
                          {d.employeeName} ({d.employeeNumber})
                        </td>
                        <td>
                          <span className="hrm-type-badge">{d.regime}</span>
                        </td>
                        <td className="is-right">{formatInr(d.hraRentPaidAnnual)}</td>
                        <td className="is-right">{formatInr(d.sec80CAmount)}</td>
                        <td className="is-right">
                          {formatInr((d.sec80DAmount || 0) + (d.sec80CCD1BAmount || 0))}
                        </td>
                        <td>
                          <span
                            className={`hrm-status-pill ${
                              d.proofStatus === 'VERIFIED'
                                ? 'is-active'
                                : d.proofStatus === 'REJECTED'
                                  ? 'is-terminated'
                                  : 'is-leave'
                            }`}
                          >
                            {d.proofStatus}
                          </span>
                        </td>
                        <td className="is-right">
                          <div className="hrm-actions-group">
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-edit"
                              title="Verify Proofs"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `verify-${d.id}`,
                                  async () => {
                                    await hrmService.verifyTaxDeclaration(d.id, 'VERIFIED');
                                    return 'Tax proofs verified';
                                  },
                                  'Failed to verify tax proofs',
                                )
                              }
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              title="Reject Proofs"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `reject-${d.id}`,
                                  async () => {
                                    await hrmService.verifyTaxDeclaration(d.id, 'REJECTED');
                                    return 'Tax proofs rejected';
                                  },
                                  'Failed to reject tax proofs',
                                )
                              }
                            >
                              <XIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `f16-${d.id}`,
                                  async () => {
                                    const f16 = await hrmService.getForm16Statement(
                                      d.employeeId,
                                      financialYear,
                                    );
                                    setForm16View(f16);
                                  },
                                  'Failed to load Form 16 statement',
                                )
                              }
                            >
                              <FileTextIcon size={13} />
                              <span>Form 16</span>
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

          <div className="hrm-table-card">
            <div className="hrm-panel-header">
              <span>Monthly TDS Computations (Sec 192 / 202)</span>
              <span className="hrm-count-pill">{taxCalcs.length}</span>
            </div>
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Employee</th>
                    <th>Regime</th>
                    <th className="is-right">Taxable Income</th>
                    <th className="is-right">Annual Tax Liability</th>
                    <th className="is-right">Monthly TDS (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {taxCalcs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="hrm-table-empty">
                        No monthly TDS ledger rows for FY {financialYear}.
                      </td>
                    </tr>
                  ) : (
                    taxCalcs.map((t) => (
                      <tr key={t.id}>
                        <td>
                          {t.month}/{t.year} ({t.quarter})
                        </td>
                        <td className="hrm-emp-name">
                          {t.employeeName} ({t.employeeNumber})
                        </td>
                        <td>
                          <span className="hrm-type-badge">{t.regime}</span>
                        </td>
                        <td className="is-right">{formatInr(t.taxableIncome)}</td>
                        <td className="is-right">{formatInr(t.annualTaxLiability)}</td>
                        <td className="is-right hrm-salary-val">{formatInr(t.monthlyTds)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. GRATUITY */}
      {activeTab === 'gratuity' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="hrm-count-pill">
                Eligible Staff: {gratuityData.summary?.eligibleCount || 0}
              </span>
              <span className="hrm-count-pill">
                Accrued Liability: {formatInr(gratuityData.summary?.totalLiability)}
              </span>
            </div>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  'val-grat',
                  async () => {
                    const res = await hrmService.valuateAllGratuity();
                    return res.message || 'Gratuity valuation completed';
                  },
                  'Failed to valuate gratuity',
                )
              }
            >
              {actionLoading === 'val-grat' ? (
                <RefreshCwIcon size={14} className="icon-spin" />
              ) : (
                <ZapIcon size={14} />
              )}
              <span>
                {actionLoading === 'val-grat' ? 'Valuating...' : 'Valuate All Active Gratuity'}
              </span>
            </button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Category / Rule</th>
                    <th className="is-right">Service (Yrs)</th>
                    <th className="is-right">Last Drawn Wages</th>
                    <th className="is-right">Gratuity (₹)</th>
                    <th>Status</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(gratuityData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        Click &quot;Valuate All Active Gratuity&quot; to calculate liability under Code on Social Security 2020.
                      </td>
                    </tr>
                  ) : (
                    gratuityData.data.map((g: any) => (
                      <tr key={g.id}>
                        <td className="hrm-emp-name">
                          {g.employeeName} ({g.employeeNumber})
                        </td>
                        <td>
                          {g.employmentCategory} •{' '}
                          <span className="hrm-type-badge">{g.eligibilityRuleUsed}</span>
                        </td>
                        <td className="is-right">
                          {g.serviceYearsExact?.toFixed(2)} ({g.completedYearsCount} counted)
                        </td>
                        <td className="is-right">{formatInr(g.lastDrawnWages)}</td>
                        <td className="is-right hrm-salary-val">{formatInr(g.gratuityAmount)}</td>
                        <td>
                          <span
                            className={`hrm-status-pill ${
                              g.status === 'PAID' || g.isEligible ? 'is-active' : 'is-inactive'
                            }`}
                          >
                            {g.status}
                          </span>
                        </td>
                        <td className="is-right">
                          {g.isEligible && g.status !== 'PAID' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() => {
                                const ref = window.prompt(
                                  'Gratuity NEFT Settlement Ref:',
                                  `GRAT-${Date.now().toString().slice(-5)}`,
                                );
                                if (!ref) return;
                                runAction(
                                  `pay-grat-${g.id}`,
                                  async () => {
                                    await hrmService.payGratuity(g.id, ref);
                                    return 'Gratuity marked PAID';
                                  },
                                  'Failed to mark gratuity as paid',
                                );
                              }}
                            >
                              Mark Paid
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
        </>
      )}

      {/* 7. STATUTORY BONUS */}
      {activeTab === 'bonus' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <span className="hrm-count-pill">
              FY {financialYear} Statutory Bonus Ledger ({bonusList.length})
            </span>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowBonusModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Compute FY {financialYear} Bonus Batch</span>
            </button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th className="is-right">Days Worked</th>
                    <th className="is-right">Wage Ceiling</th>
                    <th className="is-right">Bonus %</th>
                    <th className="is-right">Amount (₹)</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bonusList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="hrm-table-empty">
                        No bonus batch computed for FY {financialYear}.
                      </td>
                    </tr>
                  ) : (
                    bonusList.map((b) => (
                      <tr key={b.id}>
                        <td className="hrm-emp-name">
                          {b.employeeName} ({b.employeeNumber})
                        </td>
                        <td>
                          <span className="hrm-type-badge">{b.bonusType}</span>
                        </td>
                        <td className="is-right">{b.daysWorked}</td>
                        <td className="is-right">{formatInr(b.wageCeilingApplied)}</td>
                        <td className="is-right">{b.bonusPercentage}%</td>
                        <td className="is-right hrm-salary-val">{formatInr(b.calculatedAmount)}</td>
                        <td>
                          <span
                            className={`hrm-status-pill ${
                              b.status === 'PAID' || b.status === 'APPROVED'
                                ? 'is-active'
                                : 'is-leave'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="is-right">
                          <div className="hrm-actions-group">
                            {b.status === 'COMPUTED' && (
                              <button
                                type="button"
                                className="erp-btn erp-btn-sm erp-btn-secondary"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    `app-bon-${b.id}`,
                                    async () => {
                                      await hrmService.approveBonus(b.id);
                                      return 'Bonus approved';
                                    },
                                    'Failed to approve bonus',
                                  )
                                }
                              >
                                Approve
                              </button>
                            )}
                            {b.status === 'APPROVED' && (
                              <button
                                type="button"
                                className="erp-btn erp-btn-sm erp-btn-primary"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    `pay-bon-${b.id}`,
                                    async () => {
                                      await hrmService.payBonus(b.id);
                                      return 'Bonus marked paid';
                                    },
                                    'Failed to mark bonus as paid',
                                  )
                                }
                              >
                                Mark Paid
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
        </>
      )}

      {/* 8. MINIMUM WAGES */}
      {activeTab === 'min_wages' && (
        <>
          <div className="hrm-toolbar-card hrm-action-toolbar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="hrm-count-pill">Audited: {minWageData.summary?.totalAudited || 0}</span>
              <span
                className="hrm-count-pill"
                style={{
                  background: (minWageData.summary?.openAlertsCount || 0) > 0 ? '#fee2e2' : undefined,
                  color: (minWageData.summary?.openAlertsCount || 0) > 0 ? '#991b1b' : undefined,
                }}
              >
                Open Alerts: {minWageData.summary?.openAlertsCount || 0}
              </span>
            </div>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  'mw-audit',
                  async () => {
                    const res = await hrmService.runMinimumWageAudit({ month, year });
                    return `Audited ${res.auditedCount} staff — Non-compliant alerts: ${res.nonCompliantCount}`;
                  },
                  'Failed to run minimum wage audit',
                )
              }
            >
              {actionLoading === 'mw-audit' ? (
                <RefreshCwIcon size={14} className="icon-spin" />
              ) : (
                <ShieldIcon size={14} />
              )}
              <span>
                {actionLoading === 'mw-audit' ? 'Auditing...' : 'Run State Minimum Wage Audit'}
              </span>
            </button>
          </div>
          <div className="hrm-table-card">
            <div className="hrm-table-scroll">
              <table className="hrm-data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>State / Skill</th>
                    <th className="is-right">Employee Wage</th>
                    <th className="is-right">Notified Min Wage</th>
                    <th className="is-right">Variance (₹)</th>
                    <th>Status</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(minWageData.data || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="hrm-table-empty">
                        Run State Minimum Wage Audit to compare staff pay against notified rates.
                      </td>
                    </tr>
                  ) : (
                    minWageData.data.map((m: any) => (
                      <tr key={m.id}>
                        <td className="hrm-emp-name">
                          {m.employeeName} ({m.employeeNumber})
                        </td>
                        <td>
                          {m.state} • <span className="hrm-type-badge">{m.skillCategory}</span>
                        </td>
                        <td className="is-right">{formatInr(m.employeeApplicableWage)}</td>
                        <td className="is-right">
                          {formatInr(m.notifiedTotalMinWage)} ({formatInr(m.notifiedBasic)} +{' '}
                          {formatInr(m.notifiedVda)})
                        </td>
                        <td
                          className="is-right"
                          style={{ color: m.variance < 0 ? '#dc2626' : '#059669', fontWeight: 700 }}
                        >
                          {formatInr(m.variance)}
                        </td>
                        <td>
                          <span
                            className={`hrm-status-pill ${m.isCompliant ? 'is-active' : 'is-terminated'}`}
                          >
                            {m.isCompliant ? 'COMPLIANT' : m.alertStatus}
                          </span>
                        </td>
                        <td className="is-right">
                          {!m.isCompliant && m.alertStatus === 'OPEN' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-sm erp-btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  `ack-mw-${m.id}`,
                                  async () => {
                                    await hrmService.updateMinWageAlert(m.id, 'ACKNOWLEDGED');
                                    return 'Minimum wage alert acknowledged';
                                  },
                                  'Failed to acknowledge alert',
                                )
                              }
                            >
                              Acknowledge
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
        </>
      )}

      {/* 9. RULE ENGINE */}
      {activeTab === 'rules' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Rule Code</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>State</th>
                  <th>Ceiling / Limit</th>
                  <th>EE / ER %</th>
                  <th>Effective Period</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="hrm-id-badge">
                        {r.ruleCode} v{r.version}
                      </span>
                    </td>
                    <td className="hrm-emp-name">{r.ruleName}</td>
                    <td>
                      <span className="hrm-type-badge">{r.statutoryCategory}</span>
                    </td>
                    <td>{r.state}</td>
                    <td>
                      {r.wageCeiling
                        ? formatInr(r.wageCeiling)
                        : r.minimumLimit
                          ? `Min ${formatInr(r.minimumLimit)}`
                          : 'Slab Based'}
                    </td>
                    <td>
                      {r.contributionRateEmployee ?? '—'} / {r.contributionRateEmployer ?? '—'}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatIndianDate(r.effectiveFrom)} →{' '}
                      {r.effectiveUntil ? formatIndianDate(r.effectiveUntil) : 'Present'}
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${r.isActive ? 'is-active' : 'is-inactive'}`}>
                        {r.approvalStatus}
                      </span>
                    </td>
                  </tr>
                ))}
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

      {/* RECORD COMPLIANCE FILING MODAL */}
      {editRegModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setEditRegModal(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Update Compliance Record</h2>
                    <div className="hrm-profile-meta">
                      <span>{editRegModal.complianceCode}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setEditRegModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    setModalLoading(true);
                    setModalError(null);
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
                    await loadData({ preserveMessages: true });
                  } catch (err: any) {
                    setModalError(getErrorMessage(err, 'Failed to save compliance filing'));
                  } finally {
                    setModalLoading(false);
                  }
                }}
                className="hrm-edit-form"
              >
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Status</label>
                        <select
                          className="hrm-form-control"
                          value={regForm.paymentStatus}
                          onChange={(e) => setRegForm({ ...regForm, paymentStatus: e.target.value })}
                        >
                          <option value="PENDING">Pending</option>
                          <option value="PAID">Paid</option>
                          <option value="OVERDUE">Overdue</option>
                          <option value="NOT_APPLICABLE">Not Applicable</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Filing Status</label>
                        <select
                          className="hrm-form-control"
                          value={regForm.filingStatus}
                          onChange={(e) => setRegForm({ ...regForm, filingStatus: e.target.value })}
                        >
                          <option value="PENDING">Pending</option>
                          <option value="PREPARED">Prepared</option>
                          <option value="FILED">Filed</option>
                          <option value="ACKNOWLEDGED">Acknowledged</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Challan / TRRN #</label>
                        <input
                          className="hrm-form-control"
                          value={regForm.challanNumber}
                          onChange={(e) => setRegForm({ ...regForm, challanNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Acknowledgement #</label>
                        <input
                          className="hrm-form-control"
                          value={regForm.acknowledgementNumber}
                          onChange={(e) =>
                            setRegForm({ ...regForm, acknowledgementNumber: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Amount Payable (₹)</label>
                      <input
                        type="number"
                        className="hrm-form-control"
                        value={regForm.amountPayable}
                        onChange={(e) => setRegForm({ ...regForm, amountPayable: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Filing Audit Remark</label>
                      <input
                        className="hrm-form-control"
                        value={regForm.remarks}
                        onChange={(e) => setRegForm({ ...regForm, remarks: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setEditRegModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : 'Save Compliance Filing'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ECR PREVIEW MODAL */}
      {ecrPreview &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEcrPreview(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ShieldIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      EPFO Unified Portal ECR Preview ({ecrPreview.month}/{ecrPreview.year})
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>{ecrPreview.disclaimer}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setEcrPreview(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                {ecrPreview.validationWarnings?.length > 0 && (
                  <div className="hrm-modal-error" role="alert">
                    <span>
                      <strong>Warnings:</strong> {ecrPreview.validationWarnings.join('; ')}
                    </span>
                  </div>
                )}
                <pre className="hrm-code-pre">
                  {ecrPreview.ecrContent || 'No EPF rows found for selected period.'}
                </pre>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setEcrPreview(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* GENERATE CHALLAN MODAL */}
      {showChallanModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowChallanModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <PlusIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      Generate Statutory Challan ({month}/{year})
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Aggregate monthly dues for payment &amp; filing</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowChallanModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleGenerateChallan} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Statutory Category *</label>
                      <select
                        className="hrm-form-control"
                        value={challanForm.statutoryCategory}
                        onChange={(e) =>
                          setChallanForm({ ...challanForm, statutoryCategory: e.target.value })
                        }
                      >
                        <option value="EPF">EPF / EPS / EDLI Challan (ECR)</option>
                        <option value="ESI">ESIC Monthly Challan</option>
                        <option value="PT">Professional Tax Return &amp; Challan</option>
                        <option value="LWF">Labour Welfare Fund Return</option>
                        <option value="TDS">Income Tax / TDS Challan 281</option>
                      </select>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">State (for PT / LWF)</label>
                        <select
                          className="hrm-form-control"
                          value={challanForm.state}
                          onChange={(e) => setChallanForm({ ...challanForm, state: e.target.value })}
                        >
                          <option value="ALL">ALL</option>
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Interest / Late Fee (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={challanForm.interestOrPenaltyAmount}
                          onChange={(e) =>
                            setChallanForm({
                              ...challanForm,
                              interestOrPenaltyAmount: e.target.value,
                            })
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
                    disabled={modalLoading}
                    onClick={() => setShowChallanModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Generating...' : 'Aggregate & Create Challan'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* RECORD CHALLAN PAYMENT MODAL */}
      {paymentModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setPaymentModal(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      Record Challan Payment ({paymentModal.statutoryCategory})
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Confirm bank TRRN &amp; filing acknowledgement</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setPaymentModal(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    setModalLoading(true);
                    setModalError(null);
                    await hrmService.recordChallanPayment(paymentModal.id, {
                      ...payForm,
                      totalAmountPaid: Number(payForm.totalAmountPaid),
                    });
                    setSuccess('Challan payment & acknowledgement recorded');
                    setPaymentModal(null);
                    await loadData({ preserveMessages: true });
                  } catch (err: any) {
                    setModalError(getErrorMessage(err, 'Failed to record challan payment'));
                  } finally {
                    setModalLoading(false);
                  }
                }}
                className="hrm-edit-form"
              >
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TRRN / Challan No *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={payForm.trrnOrChallanNumber}
                          onChange={(e) =>
                            setPayForm({ ...payForm, trrnOrChallanNumber: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">BSR Code (for TDS)</label>
                        <input
                          className="hrm-form-control"
                          value={payForm.bsrCode}
                          onChange={(e) => setPayForm({ ...payForm, bsrCode: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Acknowledgement No</label>
                        <input
                          className="hrm-form-control"
                          value={payForm.acknowledgementNumber}
                          onChange={(e) =>
                            setPayForm({ ...payForm, acknowledgementNumber: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Total Amount Paid (₹) *</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          required
                          value={payForm.totalAmountPaid}
                          onChange={(e) =>
                            setPayForm({ ...payForm, totalAmountPaid: e.target.value })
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
                    disabled={modalLoading}
                    onClick={() => setPaymentModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : 'Confirm Filing & Payment'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* TAX DECLARATION & COMPARISON MODAL */}
      {showTaxModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowTaxModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      Income Tax Declaration &amp; Regime Optimizer
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Financial Year {financialYear} • Income-tax Act, 2025</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowTaxModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveTaxDecl} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Employee *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={taxForm.employeeId}
                          onChange={(e) => setTaxForm({ ...taxForm, employeeId: e.target.value })}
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
                        <label className="hrm-form-label">Opted Regime</label>
                        <select
                          className="hrm-form-control"
                          value={taxForm.regime}
                          onChange={(e) =>
                            setTaxForm({ ...taxForm, regime: e.target.value as 'NEW' | 'OLD' })
                          }
                        >
                          <option value="NEW">New Regime (Sec 202 Default)</option>
                          <option value="OLD">Old Regime (80C + HRA)</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Annual HRA Rent (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={taxForm.hraRentPaidAnnual}
                          onChange={(e) =>
                            setTaxForm({ ...taxForm, hraRentPaidAnnual: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Sec 80C Investments (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={taxForm.sec80CAmount}
                          onChange={(e) => setTaxForm({ ...taxForm, sec80CAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Sec 80D Medical Ins. (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={taxForm.sec80DAmount}
                          onChange={(e) => setTaxForm({ ...taxForm, sec80DAmount: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Sec 80CCD(1B) NPS (₹)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={taxForm.sec80CCD1BAmount}
                          onChange={(e) =>
                            setTaxForm({ ...taxForm, sec80CCD1BAmount: e.target.value })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Home Loan Interest Sec 24(b)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={taxForm.homeLoanInterestSec24}
                          onChange={(e) =>
                            setTaxForm({ ...taxForm, homeLoanInterestSec24: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    {taxCompResult && (
                      <div className="hrm-payroll-preview-box">
                        <strong>IT Act 2025 Comparison:</strong> New Regime Annual Tax ={' '}
                        <strong>{formatInr(taxCompResult.newRegime?.annualTaxLiability)}</strong> vs
                        Old Regime ={' '}
                        <strong>{formatInr(taxCompResult.oldRegime?.annualTaxLiability)}</strong> →
                        Recommended: <strong>{taxCompResult.recommendedRegime} Regime</strong>{' '}
                        (Saves {formatInr(taxCompResult.taxSavings)}/yr)
                      </div>
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setShowTaxModal(false)}
                  >
                    Close
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : 'Save & Compare Regimes'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* BONUS BATCH MODAL */}
      {showBonusModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowBonusModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      Compute Statutory Bonus (FY {financialYear})
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Payment of Bonus / Code on Wages (8.33% – 20%)</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowBonusModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    setModalLoading(true);
                    setModalError(null);
                    const res = await hrmService.computeBonusBatch({
                      financialYear,
                      bonusPercentage: Number(bonusForm.bonusPercentage),
                      allocableSurplus: bonusForm.allocableSurplus
                        ? Number(bonusForm.allocableSurplus)
                        : undefined,
                    });
                    setSuccess(
                      `Computed FY ${financialYear} statutory bonus for ${res.eligibleCount} eligible staff (${formatInr(res.totalBonusPayable)})`,
                    );
                    setShowBonusModal(false);
                    await loadData({ preserveMessages: true });
                  } catch (err: any) {
                    setModalError(getErrorMessage(err, 'Failed to compute bonus batch'));
                  } finally {
                    setModalLoading(false);
                  }
                }}
                className="hrm-edit-form"
              >
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">
                        Statutory Bonus % (Min 8.33% — Max 20%) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="8.33"
                        max="20"
                        className="hrm-form-control"
                        required
                        value={bonusForm.bonusPercentage}
                        onChange={(e) =>
                          setBonusForm({ ...bonusForm, bonusPercentage: e.target.value })
                        }
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Allocable Surplus (₹ optional)</label>
                      <input
                        type="number"
                        className="hrm-form-control"
                        value={bonusForm.allocableSurplus}
                        onChange={(e) =>
                          setBonusForm({ ...bonusForm, allocableSurplus: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={modalLoading}
                    onClick={() => setShowBonusModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Computing...' : 'Compute Statutory Bonus'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* FORM 16 VIEW MODAL */}
      {form16View &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setForm16View(null);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      Form 16 Statement — FY {form16View.financialYear}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>{form16View.disclaimer}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="erp-btn erp-btn-sm erp-btn-secondary"
                    onClick={() => window.print()}
                  >
                    Print
                  </button>
                  <button
                    type="button"
                    className="erp-modal-close"
                    onClick={() => setForm16View(null)}
                    aria-label="Close modal"
                  >
                    <XIcon size={18} />
                  </button>
                </div>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-stat-bar">
                  <span>
                    Employer: <strong>{form16View.partA?.employerName}</strong> (TAN:{' '}
                    {form16View.partA?.employerTan})
                  </span>
                  <span>
                    Employee: <strong>{form16View.partA?.employeeName}</strong> (PAN:{' '}
                    {form16View.partA?.employeePanMasked})
                  </span>
                </div>
                <div className="hrm-payroll-panel">
                  <table className="hrm-data-table">
                    <thead>
                      <tr>
                        <th>Part B Computation ({form16View.partB?.regime} Regime)</th>
                        <th className="is-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Gross Salary (Sec 17(1))</td>
                        <td className="is-right">{formatInr(form16View.partB?.grossSalarySec17_1)}</td>
                      </tr>
                      <tr>
                        <td>Exempt Allowances &amp; HRA (Sec 10)</td>
                        <td className="is-right">
                          {formatInr(form16View.partB?.exemptAllowancesSec10)}
                        </td>
                      </tr>
                      <tr>
                        <td>Standard Deduction</td>
                        <td className="is-right">{formatInr(form16View.partB?.standardDeduction)}</td>
                      </tr>
                      <tr>
                        <td>Chapter VI-A Deductions</td>
                        <td className="is-right">
                          {formatInr(form16View.partB?.chapter6ADeductions)}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Net Taxable Income</strong>
                        </td>
                        <td className="is-right">
                          <strong>{formatInr(form16View.partB?.taxableIncome)}</strong>
                        </td>
                      </tr>
                      <tr>
                        <td>Tax + Cess + Surcharge (After Rebate)</td>
                        <td className="is-right">{formatInr(form16View.partB?.netTaxLiability)}</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Total TDS Deducted YTD</strong>
                        </td>
                        <td className="is-right" style={{ color: '#059669' }}>
                          <strong>{formatInr(form16View.partB?.totalTdsDeducted)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setForm16View(null)}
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
