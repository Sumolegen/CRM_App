import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinBankAccount,
  type FinTcsTransaction,
  type FinTdsChallan,
  type FinTdsReturn,
  type FinTdsRule,
  type FinTdsTransaction,
} from '../../types/finance.types';
import {
  CheckCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from '../../components/common/Icons';

export type TdsTab =
  | 'config'
  | 'payable'
  | 'receivable'
  | 'transactions'
  | 'challans'
  | 'returns'
  | 'certificates'
  | 'tcs'
  | 'reports';

export const TdsTcsPage: React.FC<{ initialTab?: TdsTab }> = ({
  initialTab = 'config',
}) => {
  const [tab, setTab] = useState<TdsTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [quarterFilter, setQuarterFilter] = useState<string>('ALL');
  const [rules, setRules] = useState<FinTdsRule[]>([]);
  const [txns, setTxns] = useState<FinTdsTransaction[]>([]);
  const [challans, setChallans] = useState<FinTdsChallan[]>([]);
  const [returns, setReturns] = useState<FinTdsReturn[]>([]);
  const [tcsList, setTcsList] = useState<FinTcsTransaction[]>([]);
  const [banks, setBanks] = useState<FinBankAccount[]>([]);
  const [report, setReport] = useState<any | null>(null);

  // Interactive Calculator state
  const [calcInput, setCalcInput] = useState({
    taxType: 'TDS',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'COMPANY_FIRM',
    transactionDate: new Date().toISOString().slice(0, 10),
    amount: '50000',
    deducteePan: 'AABCT1234D',
    lowerCertNumber: '',
    lowerCertRate: '',
  });
  const [calcResult, setCalcResult] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    ruleCode: '',
    actReference: 'Income-tax Act, 2025',
    provisionRef: '',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'RESIDENT_ALL',
    ratePercent: '2',
    higherRateNoPan: '20',
    singleTxnThreshold: '30000',
    annualThreshold: '100000',
    taxType: 'TDS',
    effectiveFrom: '2026-04-01',
    effectiveTo: '',
    lowerCertAllowed: true,
    isActive: true,
  });

  const [showTxnModal, setShowTxnModal] = useState(false);
  const [txnForm, setTxnForm] = useState({
    direction: 'PAYABLE',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'COMPANY_FIRM',
    deducteeName: '',
    deducteePan: '',
    deductorTan: '',
    paymentAmount: '',
    deductionDate: new Date().toISOString().slice(0, 10),
    lowerCertNumber: '',
    lowerCertRate: '',
    postJournal: true,
  });

  const [showChallanModal, setShowChallanModal] = useState(false);
  const [challanForm, setChallanForm] = useState({
    challanNumber: '',
    bsrCode: '',
    depositDate: new Date().toISOString().slice(0, 10),
    quarter: 'Q3',
    fiscalYearCode: 'FY-2026-27',
    provisionRef: 'ITA 2025 - Contractor Payments',
    tdsAmount: '',
    interestAmount: '0',
    lateFeeAmount: '0',
    bankAccountId: '',
    bankReference: '',
    transactionIds: [] as string[],
    postJournal: true,
  });

  const [showTcsModal, setShowTcsModal] = useState(false);
  const [tcsForm, setTcsForm] = useState({
    paymentCategory: 'PURCHASE_GOODS',
    buyerName: '',
    buyerPan: '',
    taxableValue: '',
    collectionDate: new Date().toISOString().slice(0, 10),
    postJournal: true,
  });

  const [returnPrep, setReturnPrep] = useState({
    formType: '26Q',
    quarter: 'Q3',
    fiscalYearCode: 'FY-2026-27',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const qParam = quarterFilter !== 'ALL' ? { quarter: quarterFilter } : undefined;
      const [ruleRes, txnRes, chRes, retRes, tcsRes, repRes, bankRes] = await Promise.all([
        financeService.getTdsRules(),
        financeService.getTdsTransactions(qParam),
        financeService.getTdsChallans(),
        financeService.getTdsReturns(),
        financeService.getTcsTransactions(qParam),
        financeService.getTdsTcsReport(qParam),
        financeService.getBankAccounts(),
      ]);
      setRules(ruleRes.data || []);
      setTxns(txnRes.data || []);
      setChallans(chRes.data || []);
      setReturns(retRes.data || []);
      setTcsList(tcsRes.data || []);
      setReport(repRes);
      setBanks(bankRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load TDS & TCS data');
    } finally {
      setLoading(false);
    }
  }, [quarterFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCalculatePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const res = await financeService.calculateTdsTcs({
        taxType: calcInput.taxType,
        paymentCategory: calcInput.paymentCategory,
        deducteeType: calcInput.deducteeType,
        transactionDate: calcInput.transactionDate,
        amount: Number(calcInput.amount),
        deducteePan: calcInput.deducteePan.trim() || undefined,
        lowerCertNumber: calcInput.lowerCertNumber.trim() || undefined,
        lowerCertRate: calcInput.lowerCertRate ? Number(calcInput.lowerCertRate) : undefined,
      });
      setCalcResult(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to calculate TDS/TCS');
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const saved = await financeService.upsertTdsRule({
        ...ruleForm,
        ratePercent: Number(ruleForm.ratePercent),
        higherRateNoPan: Number(ruleForm.higherRateNoPan),
        singleTxnThreshold: Number(ruleForm.singleTxnThreshold || 0),
        annualThreshold: Number(ruleForm.annualThreshold || 0),
        effectiveTo: ruleForm.effectiveTo || undefined,
      });
      setSuccess(`Saved statutory rule '${saved.ruleCode}'`);
      setShowRuleModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save rule');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.recordTdsTransaction({
        ...txnForm,
        paymentAmount: Number(txnForm.paymentAmount),
        deducteePan: txnForm.deducteePan.trim() || undefined,
        deductorTan: txnForm.deductorTan.trim() || undefined,
        lowerCertNumber: txnForm.lowerCertNumber.trim() || undefined,
        lowerCertRate: txnForm.lowerCertRate ? Number(txnForm.lowerCertRate) : undefined,
      });
      setSuccess(`Recorded TDS ${created.direction} entry (${formatInr(created.tdsAmount)})`);
      setShowTxnModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record TDS transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.recordTdsChallan({
        ...challanForm,
        tdsAmount: Number(challanForm.tdsAmount),
        interestAmount: Number(challanForm.interestAmount || 0),
        lateFeeAmount: Number(challanForm.lateFeeAmount || 0),
        bankAccountId: challanForm.bankAccountId || undefined,
        bankReference: challanForm.bankReference.trim() || undefined,
      });
      setSuccess(`Recorded ITNS 281 Challan '${created.challanNumber}' (${formatInr(created.totalPaid)})`);
      setShowChallanModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record challan');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordTcs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.recordTcsTransaction({
        ...tcsForm,
        taxableValue: Number(tcsForm.taxableValue),
        buyerPan: tcsForm.buyerPan.trim() || undefined,
      });
      setSuccess(`Recorded TCS collection from '${created.buyerName}' (${formatInr(created.tcsAmount)})`);
      setShowTcsModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record TCS transaction');
    } finally {
      setSaving(false);
    }
  };

  const handlePrepareReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await financeService.prepareTdsReturn(returnPrep);
      setSuccess(`Prepared ${res.returnRecord.formType} (${res.returnRecord.quarter} ${res.returnRecord.fiscalYearCode})`);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to prepare quarterly return');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = ['Direction', 'ProvisionRef', 'DeducteeName', 'PAN', 'GrossAmount', 'Rate%', 'TDSAmount', 'DeductionDate', 'DueDate', 'Quarter', 'FY', 'Challan', 'Certificate', 'Status'];
    const rows = txns.map((t) => [
      t.direction,
      `"${(t.provisionRef || '').replace(/"/g, '""')}"`,
      `"${(t.deducteeName || '').replace(/"/g, '""')}"`,
      t.deducteePan || '',
      t.paymentAmount,
      t.tdsRate,
      t.tdsAmount,
      t.deductionDate.slice(0, 10),
      t.depositDueDate.slice(0, 10),
      t.quarter,
      t.fiscalYearCode,
      t.challan?.challanNumber || '',
      t.certificateRef || '',
      t.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tds-register-${quarterFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: TdsTab; label: string }> = [
    { id: 'config', label: 'TDS Rules & Calc' },
    { id: 'payable', label: 'TDS Payable' },
    { id: 'receivable', label: 'TDS Receivable' },
    { id: 'transactions', label: 'All TDS Txns' },
    { id: 'challans', label: 'TDS Challans' },
    { id: 'returns', label: 'Quarterly Returns' },
    { id: 'certificates', label: 'TDS Certificates' },
    { id: 'tcs', label: 'TCS Management' },
    { id: 'reports', label: 'TDS/TCS Reports' },
  ];

  const payableTxns = txns.filter((t) => t.direction === 'PAYABLE');
  const receivableTxns = txns.filter((t) => t.direction === 'RECEIVABLE');
  const pendingPayableTxns = payableTxns.filter((t) => t.status === 'DEDUCTED' && !t.challanId);

  return (
    <FinanceLayout
      title="Indian TDS & TCS Management"
      subtitle="Effective-Dated Income-tax Act, 2025 & Historical Rules, ITNS 281 Challans, Quarterly Returns (24Q/26Q/27Q/27EQ) & Certificates"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="hrm-form-control"
            style={{ width: 130 }}
            value={quarterFilter}
            onChange={(e) => setQuarterFilter(e.target.value)}
          >
            <option value="ALL">All Quarters</option>
            <option value="Q1">Q1 (Apr-Jun)</option>
            <option value="Q2">Q2 (Jul-Sep)</option>
            <option value="Q3">Q3 (Oct-Dec)</option>
            <option value="Q4">Q4 (Jan-Mar)</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setTxnForm({
                ...txnForm,
                direction: tab === 'receivable' ? 'RECEIVABLE' : 'PAYABLE',
              });
              setShowTxnModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>Record TDS</span>
          </button>
        </div>
      }
    >
      {/* KPIs */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">TDS Payable (Deducted)</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalPayableTds)}</div>
          <div className="erp-stat-footer">
            Pending deposit: {formatInr(report?.kpis?.pendingDepositTds)}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">TDS Deposited (ITNS 281)</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(report?.kpis?.depositedPayableTds)}
          </div>
          <div className="erp-stat-footer">
            Total Challan Paid: {formatInr(report?.kpis?.totalChallanPaid)}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">TDS Receivable (Customers)</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalReceivableTds)}</div>
          <div className="erp-stat-footer">
            Certificates issued: {report?.kpis?.certificatesIssued ?? 0}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">TCS Collected</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalTcsCollected)}</div>
          <div className="erp-stat-footer">
            Deposited: {formatInr(report?.kpis?.totalTcsDeposited)}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`erp-btn ${tab === t.id ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. CONFIGURATION & EFFECTIVE-DATED CALCULATOR */}
      {tab === 'config' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
              Effective-Dated TDS / TCS Calculator (Supports Income-tax Act, 2025 &amp; Historical Rules)
            </h3>
            <form onSubmit={handleCalculatePreview} className="hrm-form-stack">
              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Tax Type</label>
                  <select className="hrm-form-control" value={calcInput.taxType} onChange={(e) => setCalcInput({ ...calcInput, taxType: e.target.value })}>
                    <option value="TDS">TDS</option>
                    <option value="TCS">TCS</option>
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Category</label>
                  <select className="hrm-form-control" value={calcInput.paymentCategory} onChange={(e) => setCalcInput({ ...calcInput, paymentCategory: e.target.value })}>
                    <option value="CONTRACTOR">CONTRACTOR</option>
                    <option value="PROFESSIONAL_FEES">PROFESSIONAL_FEES</option>
                    <option value="RENT">RENT</option>
                    <option value="COMMISSION">COMMISSION</option>
                    <option value="INTEREST">INTEREST</option>
                    <option value="PURCHASE_GOODS">PURCHASE_GOODS</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Transaction Date *</label>
                  <input type="date" required className="hrm-form-control" value={calcInput.transactionDate} onChange={(e) => setCalcInput({ ...calcInput, transactionDate: e.target.value })} />
                </div>
              </div>
              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Amount (INR) *</label>
                  <input type="number" step="0.01" required className="hrm-form-control" value={calcInput.amount} onChange={(e) => setCalcInput({ ...calcInput, amount: e.target.value })} />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">PAN (Leave blank to test No-PAN rate)</label>
                  <input className="hrm-form-control" value={calcInput.deducteePan} onChange={(e) => setCalcInput({ ...calcInput, deducteePan: e.target.value.toUpperCase() })} />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Deductee Type</label>
                  <select className="hrm-form-control" value={calcInput.deducteeType} onChange={(e) => setCalcInput({ ...calcInput, deducteeType: e.target.value })}>
                    <option value="COMPANY_FIRM">COMPANY_FIRM</option>
                    <option value="INDIVIDUAL_HUF">INDIVIDUAL_HUF</option>
                    <option value="RESIDENT_ALL">RESIDENT_ALL</option>
                    <option value="NON_RESIDENT">NON_RESIDENT</option>
                  </select>
                </div>
              </div>
              <div>
                <button type="submit" className="erp-btn erp-btn-primary">Compute Effective Statutory Tax</button>
              </div>
            </form>

            {calcResult && (
              <div style={{ marginTop: 12, padding: 12, background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8 }}>
                <strong>{calcResult.actReference}</strong> — {calcResult.provisionRef} | Rate: <strong>{calcResult.appliedRate}%</strong> | Tax: <strong>{formatInr(calcResult.taxAmount)}</strong> | Net: <strong>{formatInr(calcResult.netAmount)}</strong>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{calcResult.reason}</div>
              </div>
            )}
          </div>

          <div className="erp-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Configurable Statutory Rules Register</h3>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => {
                  setModalError(null);
                  setShowRuleModal(true);
                }}
              >
                <PlusIcon size={14} />
                <span>Add / Update Rule</span>
              </button>
            </div>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Act Reference</th>
                    <th>Provision Ref</th>
                    <th>Category / Deductee</th>
                    <th style={{ textAlign: 'right' }}>Rate / No-PAN</th>
                    <th style={{ textAlign: 'right' }}>Thresholds (Txn / Ann)</th>
                    <th>Effective Period</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.ruleCode}</td>
                      <td>{r.actReference}</td>
                      <td>{r.provisionRef}</td>
                      <td>{r.taxType} • {r.paymentCategory} ({r.deducteeType})</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{r.ratePercent}% / {r.higherRateNoPan}%</td>
                      <td style={{ textAlign: 'right', fontSize: 12 }}>
                        {formatInr(r.singleTxnThreshold)} / {formatInr(r.annualThreshold)}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {new Date(r.effectiveFrom).toLocaleDateString('en-IN')} -&gt; {r.effectiveTo ? new Date(r.effectiveTo).toLocaleDateString('en-IN') : 'Open'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2, 3, 4. PAYABLE / RECEIVABLE / ALL TRANSACTIONS */}
      {(tab === 'payable' || tab === 'receivable' || tab === 'transactions' || tab === 'certificates') && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              {tab === 'payable'
                ? 'TDS Payable Ledger (Deducted on Vendor / Expense Payments)'
                : tab === 'receivable'
                  ? 'TDS Receivable Ledger (Deducted by Customers)'
                  : tab === 'certificates'
                    ? 'TDS Certificates (Form 16A Tracking)'
                    : 'Unified TDS Transaction Register'}
            </h3>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date / Qtr</th>
                  <th>Direction</th>
                  <th>Deductee &amp; PAN</th>
                  <th>Provision Ref</th>
                  <th style={{ textAlign: 'right' }}>Gross Amount</th>
                  <th style={{ textAlign: 'right' }}>TDS Rate / Amt</th>
                  <th>Challan / Cert Ref</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'payable' || tab === 'certificates' ? payableTxns : tab === 'receivable' ? receivableTxns : txns).map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div>{new Date(t.deductionDate).toLocaleDateString('en-IN')}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{t.quarter} • {t.fiscalYearCode}</div>
                    </td>
                    <td>{t.direction}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.deducteeName}</div>
                      <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#64748b' }}>{t.deducteePan || 'NO PAN'}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>{t.provisionRef}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(t.paymentAmount)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatInr(t.tdsAmount)} <span style={{ fontSize: 11, color: '#64748b' }}>({t.tdsRate}%)</span>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {t.challan?.challanNumber || '—'}
                      {t.certificateRef ? ` • Cert: ${t.certificateRef}` : ''}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          t.status === 'CERTIFICATE_ISSUED' || t.status === 'DEPOSITED'
                            ? 'erp-badge-emerald'
                            : 'erp-badge-amber'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td>
                      {t.direction === 'PAYABLE' && !t.certificateRef && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            const ref = window.prompt('Enter Form 16A / TDS Certificate Reference:');
                            if (!ref) return;
                            await financeService.issueTdsCertificate(t.id, ref);
                            setSuccess(`Issued TDS Certificate '${ref}'`);
                            await loadAll();
                          }}
                        >
                          Issue Cert
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. TDS CHALLANS */}
      {tab === 'challans' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>ITNS 281 TDS Challans</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowChallanModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Record Challan</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Challan #</th>
                  <th>BSR / Deposit Date</th>
                  <th>Quarter / FY</th>
                  <th>Provision</th>
                  <th style={{ textAlign: 'right' }}>TDS / Interest / Fee</th>
                  <th style={{ textAlign: 'right' }}>Total Paid</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {challans.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.challanNumber}</td>
                    <td>{c.bsrCode || '—'} • {new Date(c.depositDate).toLocaleDateString('en-IN')}</td>
                    <td>{c.quarter} • {c.fiscalYearCode}</td>
                    <td>{c.provisionRef}</td>
                    <td style={{ textAlign: 'right', fontSize: 12 }}>
                      {formatInr(c.tdsAmount)} / {formatInr(c.interestAmount)} / {formatInr(c.lateFeeAmount)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.totalPaid)}</td>
                    <td>
                      <span className={`erp-badge ${c.status === 'VERIFIED' ? 'erp-badge-emerald' : 'erp-badge-blue'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      {c.status !== 'VERIFIED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            await financeService.verifyTdsChallan(c.id);
                            setSuccess(`Verified Challan '${c.challanNumber}'`);
                            await loadAll();
                          }}
                        >
                          <CheckCircleIcon size={12} /> Verify
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. QUARTERLY RETURNS */}
      {tab === 'returns' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Quarterly TDS / TCS Return Preparation</h3>
          <form onSubmit={handlePrepareReturn} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <select className="hrm-form-control" style={{ width: 130 }} value={returnPrep.formType} onChange={(e) => setReturnPrep({ ...returnPrep, formType: e.target.value })}>
              <option value="26Q">Form 26Q</option>
              <option value="24Q">Form 24Q</option>
              <option value="27Q">Form 27Q</option>
              <option value="27EQ">Form 27EQ (TCS)</option>
            </select>
            <select className="hrm-form-control" style={{ width: 100 }} value={returnPrep.quarter} onChange={(e) => setReturnPrep({ ...returnPrep, quarter: e.target.value })}>
              <option value="Q1">Q1</option>
              <option value="Q2">Q2</option>
              <option value="Q3">Q3</option>
              <option value="Q4">Q4</option>
            </select>
            <input className="hrm-form-control" style={{ width: 130 }} value={returnPrep.fiscalYearCode} onChange={(e) => setReturnPrep({ ...returnPrep, fiscalYearCode: e.target.value })} placeholder="FY-2026-27" />
            <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Prepare Return Draft</button>
          </form>

          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Form</th>
                  <th>Period</th>
                  <th style={{ textAlign: 'right' }}>Txns</th>
                  <th style={{ textAlign: 'right' }}>Deducted</th>
                  <th style={{ textAlign: 'right' }}>Deposited</th>
                  <th>Status / Token</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700 }}>{r.formType}</td>
                    <td>{r.quarter} • {r.fiscalYearCode}</td>
                    <td style={{ textAlign: 'right' }}>{r.transactionCount}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.totalDeducted)}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(r.totalDeposited)}</td>
                    <td>
                      <span className={`erp-badge ${r.preparationStatus === 'FILED_VERIFIED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {r.preparationStatus}
                      </span>
                      {r.provisionalToken && <div style={{ fontSize: 11 }}>{r.provisionalToken}</div>}
                    </td>
                    <td>
                      {r.preparationStatus !== 'FILED_VERIFIED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            const token = window.prompt('Verified TRACES / NSDL Provisional Receipt Token:');
                            if (!token) return;
                            await financeService.verifyTdsReturnFiling(r.id, { provisionalToken: token });
                            setSuccess(`Recorded filing receipt token '${token}'`);
                            await loadAll();
                          }}
                        >
                          Record Receipt Token
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. TCS MANAGEMENT */}
      {tab === 'tcs' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Tax Collected at Source (TCS) Register</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowTcsModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Record TCS Collection</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date / Qtr</th>
                  <th>Buyer &amp; PAN</th>
                  <th>Provision</th>
                  <th style={{ textAlign: 'right' }}>Taxable Value</th>
                  <th style={{ textAlign: 'right' }}>TCS % / Amount</th>
                  <th>Challan Ref</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tcsList.map((c) => (
                  <tr key={c.id}>
                    <td>{new Date(c.collectionDate).toLocaleDateString('en-IN')} ({c.quarter})</td>
                    <td>{c.buyerName} {c.buyerPan ? `(${c.buyerPan})` : ''}</td>
                    <td style={{ fontSize: 12 }}>{c.provisionRef}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(c.taxableValue)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.tcsAmount)} ({c.tcsRate}%)</td>
                    <td>{c.challanRef || '—'}</td>
                    <td><span className={`erp-badge ${c.status === 'DEPOSITED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>{c.status}</span></td>
                    <td>
                      {c.status === 'COLLECTED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            const ref = window.prompt('TCS Challan Reference:');
                            if (!ref) return;
                            await financeService.markTcsDeposited(c.id, ref);
                            setSuccess(`Marked TCS deposited via '${ref}'`);
                            await loadAll();
                          }}
                        >
                          Mark Deposited
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. TDS / TCS REPORTS */}
      {tab === 'reports' && report && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Provision-wise TDS Liability &amp; Deposit Summary</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>Export CSV</button>
              <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>Print Report</button>
            </div>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Statutory Provision Reference</th>
                  <th style={{ textAlign: 'right' }}>Count</th>
                  <th style={{ textAlign: 'right' }}>Gross Amount</th>
                  <th style={{ textAlign: 'right' }}>TDS Deducted</th>
                  <th style={{ textAlign: 'right' }}>Deposited</th>
                  <th style={{ textAlign: 'right' }}>Pending</th>
                </tr>
              </thead>
              <tbody>
                {(report.provisionSummary || []).map((row: any) => (
                  <tr key={row.provisionRef}>
                    <td style={{ fontWeight: 600 }}>{row.provisionRef}</td>
                    <td style={{ textAlign: 'right' }}>{row.transactionCount}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(row.grossAmount)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(row.tdsAmount)}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(row.depositedAmount)}</td>
                    <td style={{ textAlign: 'right', color: '#dc2626', fontWeight: 700 }}>{formatInr(row.pendingAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / UPDATE TDS RULE MODAL */}
      {showRuleModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Configure Effective-Dated TDS/TCS Rule</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowRuleModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSaveRule} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Rule Code *</label>
                        <input className="hrm-form-control" required value={ruleForm.ruleCode} onChange={(e) => setRuleForm({ ...ruleForm, ruleCode: e.target.value })} placeholder="TDS-PROF-CUSTOM" />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Act Reference *</label>
                        <input className="hrm-form-control" required value={ruleForm.actReference} onChange={(e) => setRuleForm({ ...ruleForm, actReference: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Provision Reference *</label>
                      <input className="hrm-form-control" required value={ruleForm.provisionRef} onChange={(e) => setRuleForm({ ...ruleForm, provisionRef: e.target.value })} placeholder="Configurable Provision Reference" />
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Type</label>
                        <select className="hrm-form-control" value={ruleForm.taxType} onChange={(e) => setRuleForm({ ...ruleForm, taxType: e.target.value })}>
                          <option value="TDS">TDS</option>
                          <option value="TCS">TCS</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Category</label>
                        <select className="hrm-form-control" value={ruleForm.paymentCategory} onChange={(e) => setRuleForm({ ...ruleForm, paymentCategory: e.target.value })}>
                          <option value="CONTRACTOR">CONTRACTOR</option>
                          <option value="PROFESSIONAL_FEES">PROFESSIONAL_FEES</option>
                          <option value="RENT">RENT</option>
                          <option value="COMMISSION">COMMISSION</option>
                          <option value="INTEREST">INTEREST</option>
                          <option value="PURCHASE_GOODS">PURCHASE_GOODS</option>
                          <option value="OTHER">OTHER</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Rate % *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={ruleForm.ratePercent} onChange={(e) => setRuleForm({ ...ruleForm, ratePercent: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Effective From *</label>
                        <input type="date" required className="hrm-form-control" value={ruleForm.effectiveFrom} onChange={(e) => setRuleForm({ ...ruleForm, effectiveFrom: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Effective Until (Blank = Open)</label>
                        <input type="date" className="hrm-form-control" value={ruleForm.effectiveTo} onChange={(e) => setRuleForm({ ...ruleForm, effectiveTo: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowRuleModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Rule</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* RECORD TDS TXN MODAL */}
      {showTxnModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record TDS Deduction</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowTxnModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleRecordTxn} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Direction</label>
                        <select className="hrm-form-control" value={txnForm.direction} onChange={(e) => setTxnForm({ ...txnForm, direction: e.target.value })}>
                          <option value="PAYABLE">PAYABLE (Deducted by us)</option>
                          <option value="RECEIVABLE">RECEIVABLE (Deducted by customer)</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select className="hrm-form-control" value={txnForm.paymentCategory} onChange={(e) => setTxnForm({ ...txnForm, paymentCategory: e.target.value })}>
                          <option value="CONTRACTOR">CONTRACTOR</option>
                          <option value="PROFESSIONAL_FEES">PROFESSIONAL_FEES</option>
                          <option value="RENT">RENT</option>
                          <option value="COMMISSION">COMMISSION</option>
                          <option value="INTEREST">INTEREST</option>
                          <option value="PURCHASE_GOODS">PURCHASE_GOODS</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deductee / Party Name *</label>
                        <input className="hrm-form-control" required value={txnForm.deducteeName} onChange={(e) => setTxnForm({ ...txnForm, deducteeName: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deductee PAN (Blank = Higher Rate)</label>
                        <input className="hrm-form-control" value={txnForm.deducteePan} onChange={(e) => setTxnForm({ ...txnForm, deducteePan: e.target.value.toUpperCase() })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Gross Payment Amount (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={txnForm.paymentAmount} onChange={(e) => setTxnForm({ ...txnForm, paymentAmount: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deduction Date *</label>
                        <input type="date" required className="hrm-form-control" value={txnForm.deductionDate} onChange={(e) => setTxnForm({ ...txnForm, deductionDate: e.target.value })} />
                      </div>
                    </div>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                      <input type="checkbox" checked={txnForm.postJournal} onChange={(e) => setTxnForm({ ...txnForm, postJournal: e.target.checked })} />
                      Auto-post balanced GL Journal Entry
                    </label>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowTxnModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Record TDS</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* CHALLAN MODAL */}
      {showChallanModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record ITNS 281 TDS Challan</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowChallanModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleRecordChallan} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Challan # *</label>
                        <input className="hrm-form-control" required value={challanForm.challanNumber} onChange={(e) => setChallanForm({ ...challanForm, challanNumber: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">BSR Code</label>
                        <input className="hrm-form-control" value={challanForm.bsrCode} onChange={(e) => setChallanForm({ ...challanForm, bsrCode: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deposit Date *</label>
                        <input type="date" required className="hrm-form-control" value={challanForm.depositDate} onChange={(e) => setChallanForm({ ...challanForm, depositDate: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TDS Amount (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={challanForm.tdsAmount} onChange={(e) => setChallanForm({ ...challanForm, tdsAmount: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Quarter</label>
                        <select className="hrm-form-control" value={challanForm.quarter} onChange={(e) => setChallanForm({ ...challanForm, quarter: e.target.value })}>
                          <option value="Q1">Q1</option>
                          <option value="Q2">Q2</option>
                          <option value="Q3">Q3</option>
                          <option value="Q4">Q4</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Account (Optional)</label>
                        <select className="hrm-form-control" value={challanForm.bankAccountId} onChange={(e) => setChallanForm({ ...challanForm, bankAccountId: e.target.value })}>
                          <option value="">Default Bank COA</option>
                          {banks.map((b) => <option key={b.id} value={b.id}>{b.accountName}</option>)}
                        </select>
                      </div>
                    </div>
                    {pendingPayableTxns.length > 0 && (
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Link Pending TDS Deductions</label>
                        <div style={{ maxHeight: 120, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 6, padding: 8 }}>
                          {pendingPayableTxns.map((pt) => (
                            <label key={pt.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, marginBottom: 4 }}>
                              <input
                                type="checkbox"
                                checked={challanForm.transactionIds.includes(pt.id)}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...challanForm.transactionIds, pt.id]
                                    : challanForm.transactionIds.filter((id) => id !== pt.id);
                                  setChallanForm({ ...challanForm, transactionIds: next });
                                }}
                              />
                              {pt.deducteeName} — {formatInr(pt.tdsAmount)}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowChallanModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Record Challan</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* TCS MODAL */}
      {showTcsModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record TCS Collection</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowTcsModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleRecordTcs} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Buyer Name *</label>
                        <input className="hrm-form-control" required value={tcsForm.buyerName} onChange={(e) => setTcsForm({ ...tcsForm, buyerName: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Buyer PAN</label>
                        <input className="hrm-form-control" value={tcsForm.buyerPan} onChange={(e) => setTcsForm({ ...tcsForm, buyerPan: e.target.value.toUpperCase() })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Taxable Value (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={tcsForm.taxableValue} onChange={(e) => setTcsForm({ ...tcsForm, taxableValue: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Collection Date *</label>
                        <input type="date" required className="hrm-form-control" value={tcsForm.collectionDate} onChange={(e) => setTcsForm({ ...tcsForm, collectionDate: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowTcsModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Record TCS</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error">
                <span>{error}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setError(null)}><XIcon size={14} /></button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success">
                <span>{success}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setSuccess(null)}><XIcon size={14} /></button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </FinanceLayout>
  );
};
