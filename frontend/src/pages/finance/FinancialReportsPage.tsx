import React, { useCallback, useEffect, useState } from 'react';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinFiscalYear,
  type SharedLookups,
} from '../../types/finance.types';
import { DownloadIcon, RefreshCwIcon } from '../../components/common/Icons';

export type FinancialReportTab =
  | 'pnl'
  | 'balance-sheet'
  | 'cash-flow'
  | 'registers'
  | 'ap'
  | 'ar'
  | 'gst'
  | 'tds'
  | 'expenses'
  | 'brs'
  | 'assets';

function exportReportFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  format: 'csv' | 'excel',
) {
  if (format === 'csv') {
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','),
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const html = `<html><head><meta charset="UTF-8"/></head><body><table><thead><tr>${headers
    .map((h) => `<th>${h}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${String(c ?? '')}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

export const FinancialReportsPage: React.FC<{ initialTab?: FinancialReportTab }> = ({
  initialTab = 'pnl',
}) => {
  const [tab, setTab] = useState<FinancialReportTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [fiscalYearId, setFiscalYearId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [branchId, setBranchId] = useState('');
  const [registerType, setRegisterType] = useState<'JOURNAL' | 'PAYMENT' | 'RECEIPT'>('JOURNAL');

  const [pnl, setPnl] = useState<any | null>(null);
  const [balanceSheet, setBalanceSheet] = useState<any | null>(null);
  const [cashFlow, setCashFlow] = useState<any | null>(null);
  const [registers, setRegisters] = useState<any | null>(null);
  const [apAgeing, setApAgeing] = useState<any | null>(null);
  const [arAgeing, setArAgeing] = useState<any | null>(null);
  const [gstDash, setGstDash] = useState<any | null>(null);
  const [tdsRep, setTdsRep] = useState<any | null>(null);
  const [expRep, setExpRep] = useState<any | null>(null);
  const [brsList, setBrsList] = useState<any[]>([]);
  const [assetRep, setAssetRep] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const q = {
        fiscalYearId: fiscalYearId || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        branchId: branchId || undefined,
      };
      const [
        fyRes,
        lkpRes,
        pnlRes,
        bsRes,
        cfRes,
        regRes,
        apRes,
        arRes,
        gstRes,
        tdsRes,
        expRes,
        brsRes,
        astRes,
      ] = await Promise.all([
        financeService.getFiscalYears(),
        financeService.getSharedLookups().catch(() => null),
        financeService.getProfitAndLoss(q),
        financeService.getBalanceSheet({ fiscalYearId: q.fiscalYearId, toDate: q.toDate, branchId: q.branchId }),
        financeService.getCashFlowStatement(q),
        financeService.getFinancialRegisters({ ...q, registerType }),
        financeService.getPayableAgeing(),
        financeService.getReceivableAgeing(),
        financeService.getGstDashboard(),
        financeService.getTdsTcsReport(),
        financeService.getExpenseReport(),
        financeService.getReconciliations(),
        financeService.getAssetReports(),
      ]);
      setFiscalYears(fyRes.data || []);
      setLookups(lkpRes);
      setPnl(pnlRes);
      setBalanceSheet(bsRes);
      setCashFlow(cfRes);
      setRegisters(regRes);
      setApAgeing(apRes);
      setArAgeing(arRes);
      setGstDash(gstRes);
      setTdsRep(tdsRes);
      setExpRep(expRes);
      setBrsList(brsRes.data || []);
      setAssetRep(astRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate financial reports');
    } finally {
      setLoading(false);
    }
  }, [fiscalYearId, fromDate, toDate, branchId, registerType]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExport = (format: 'csv' | 'excel') => {
    if (tab === 'pnl' && pnl) {
      const headers = ['Section', 'Code', 'Account', 'Schedule III Ref', 'Amount (INR)'];
      const rows = [
        ...(pnl.incomeRows || []).map((r: any) => ['INCOME', r.accountCode, r.accountName, r.scheduleRef, r.amount]),
        ...(pnl.expenseRows || []).map((r: any) => ['EXPENSE', r.accountCode, r.accountName, r.scheduleRef, r.amount]),
      ];
      exportReportFile('profit-and-loss-schedule-iii', headers, rows, format);
    } else if (tab === 'balance-sheet' && balanceSheet) {
      const headers = ['Side', 'Code', 'Account', 'Schedule III Ref', 'Amount (INR)'];
      const rows = [
        ...(balanceSheet.assetRows || []).map((r: any) => ['ASSET', r.accountCode, r.accountName, r.scheduleRef, r.amount]),
        ...(balanceSheet.liabilityRows || []).map((r: any) => ['LIABILITY', r.accountCode, r.accountName, r.scheduleRef, r.amount]),
        ...(balanceSheet.equityRows || []).map((r: any) => ['EQUITY', r.accountCode, r.accountName, r.scheduleRef, r.amount]),
      ];
      exportReportFile('balance-sheet-schedule-iii', headers, rows, format);
    } else if (tab === 'cash-flow' && cashFlow) {
      const headers = ['Section', 'Journal #', 'Date', 'Source', 'Narration', 'Inflow', 'Outflow'];
      const rows = (cashFlow.activityLines || []).map((l: any) => [
        l.section,
        l.journalNumber,
        l.journalDate.slice(0, 10),
        l.sourceModule,
        l.narration,
        l.inflow,
        l.outflow,
      ]);
      exportReportFile('cash-flow-statement', headers, rows, format);
    } else if (tab === 'ap' && apAgeing) {
      const headers = ['Supplier', '0-30d', '31-60d', '61-90d', '90+d', 'Total Outstanding'];
      const rows = (apAgeing.rows || []).map((r: any) => [r.supplierName, r.bucket0_30, r.bucket31_60, r.bucket61_90, r.bucket90Plus, r.totalOutstanding]);
      exportReportFile('accounts-payable-ageing', headers, rows, format);
    } else if (tab === 'ar' && arAgeing) {
      const headers = ['Customer', '0-30d', '31-60d', '61-90d', '90+d', 'Total Outstanding'];
      const rows = (arAgeing.rows || []).map((r: any) => [r.customerName, r.bucket0_30, r.bucket31_60, r.bucket61_90, r.bucket90Plus, r.totalOutstanding]);
      exportReportFile('accounts-receivable-ageing', headers, rows, format);
    } else if (tab === 'assets' && assetRep) {
      const headers = ['Asset Code', 'Name', 'Method', 'Gross Cost', 'Accum Dep', 'Book Value', 'Tax WDV'];
      const rows = (assetRep.assets || []).map((a: any) => [a.assetCode, a.assetName, a.depreciationMethod, a.purchaseCost, a.accumulatedDepreciation, a.currentBookValue, a.currentTaxWdv]);
      exportReportFile('fixed-asset-register-report', headers, rows, format);
    } else {
      const headers = ['Journal #', 'Date', 'Type', 'Source', 'Narration', 'Amount', 'Status'];
      const rows = (registers?.rows || []).map((r: any) => [r.journalNumber, r.journalDate.slice(0, 10), r.voucherType, r.sourceModule, r.narration, r.totalDebit, r.status]);
      exportReportFile(`finance-register-${tab}`, headers, rows, format);
    }
  };

  const tabs: Array<{ id: FinancialReportTab; label: string }> = [
    { id: 'pnl', label: 'Profit & Loss' },
    { id: 'balance-sheet', label: 'Balance Sheet' },
    { id: 'cash-flow', label: 'Cash Flow Statement' },
    { id: 'registers', label: 'Journal / Payment / Receipt Registers' },
    { id: 'ap', label: 'Accounts Payable Report' },
    { id: 'ar', label: 'Accounts Receivable Report' },
    { id: 'gst', label: 'GST Report' },
    { id: 'tds', label: 'TDS Report' },
    { id: 'expenses', label: 'Expense Report' },
    { id: 'brs', label: 'BRS Report' },
    { id: 'assets', label: 'Fixed Asset Report' },
  ];

  return (
    <FinanceLayout
      title="Financial Statements & Statutory Reports Hub"
      subtitle="Indian Schedule III Statements, Registers, AP/AR Ageing, GST/TDS, BRS, Expense & Fixed Asset Reports (CSV / Excel / Print)"
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} /> Refresh
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleExport('csv')}>
            <DownloadIcon size={14} /> Export CSV
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleExport('excel')}>
            <DownloadIcon size={14} /> Export Excel
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>
            Print / PDF
          </button>
        </div>
      }
    >
      {error && <div className="hrm-modal-error" style={{ marginBottom: 14 }}>{error}</div>}

      {/* Filter Bar */}
      <div className="erp-card" style={{ padding: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <select className="hrm-form-control" style={{ width: 200 }} value={fiscalYearId} onChange={(e) => setFiscalYearId(e.target.value)}>
          <option value="">Active Financial Year</option>
          {fiscalYears.map((fy) => <option key={fy.id} value={fy.id}>{fy.code} ({fy.name})</option>)}
        </select>
        <input type="date" className="hrm-form-control" style={{ width: 145 }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <input type="date" className="hrm-form-control" style={{ width: 145 }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        <select className="hrm-form-control" style={{ width: 200 }} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All Branches</option>
          {(lookups?.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {/* Report Selector Tabs */}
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

      {/* 1. PROFIT & LOSS */}
      {tab === 'pnl' && pnl && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            Statement of Profit &amp; Loss ({pnl.fiscalYear?.code || 'FY'}) — Margin: {pnl.summary?.profitMarginPct}%
          </h3>
          <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Total Revenue</div><div className="erp-stat-value" style={{ color: '#047857' }}>{formatInr(pnl.summary?.totalRevenue)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Total Expenses</div><div className="erp-stat-value" style={{ color: '#dc2626' }}>{formatInr(pnl.summary?.totalExpenses)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Net Profit / (Loss)</div><div className="erp-stat-value">{formatInr(pnl.summary?.netProfit)}</div></div>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Class</th><th>Account</th><th>Schedule III Line</th><th style={{ textAlign: 'right' }}>Amount (INR)</th></tr></thead>
              <tbody>
                {(pnl.incomeRows || []).map((r: any) => (
                  <tr key={r.accountId}><td><span className="erp-badge erp-badge-emerald">INCOME</span></td><td>{r.accountCode} - {r.accountName}</td><td>{r.scheduleRef}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td></tr>
                ))}
                {(pnl.expenseRows || []).map((r: any) => (
                  <tr key={r.accountId}><td><span className="erp-badge erp-badge-amber">EXPENSE</span></td><td>{r.accountCode} - {r.accountName}</td><td>{r.scheduleRef}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. BALANCE SHEET */}
      {tab === 'balance-sheet' && balanceSheet && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Balance Sheet (Indian Schedule III)</h3>
            <span className={`erp-badge ${balanceSheet.summary?.isBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
              {balanceSheet.summary?.isBalanced ? 'Assets === Equities + Liabilities' : `Diff: ${formatInr(balanceSheet.summary?.difference)}`}
            </span>
          </div>
          <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Total Assets</div><div className="erp-stat-value">{formatInr(balanceSheet.summary?.totalAssets)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Total Liabilities</div><div className="erp-stat-value">{formatInr(balanceSheet.summary?.totalLiabilities)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Equity &amp; P&amp;L Surplus</div><div className="erp-stat-value">{formatInr(balanceSheet.summary?.totalEquityAndReserves)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Equities + Liabilities</div><div className="erp-stat-value">{formatInr(balanceSheet.summary?.totalEquityAndLiabilities)}</div></div>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Section</th><th>Code / Account</th><th>Schedule Ref</th><th style={{ textAlign: 'right' }}>Closing Balance</th></tr></thead>
              <tbody>
                {(balanceSheet.assetRows || []).map((r: any) => (
                  <tr key={r.accountId}><td><span className="erp-badge erp-badge-blue">ASSET</span></td><td>{r.accountCode} - {r.accountName}</td><td>{r.scheduleRef}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td></tr>
                ))}
                {(balanceSheet.liabilityRows || []).map((r: any) => (
                  <tr key={r.accountId}><td><span className="erp-badge erp-badge-amber">LIABILITY</span></td><td>{r.accountCode} - {r.accountName}</td><td>{r.scheduleRef}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td></tr>
                ))}
                {(balanceSheet.equityRows || []).map((r: any) => (
                  <tr key={r.accountId}><td><span className="erp-badge erp-badge-emerald">EQUITY</span></td><td>{r.accountCode} - {r.accountName}</td><td>{r.scheduleRef}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. CASH FLOW STATEMENT */}
      {tab === 'cash-flow' && cashFlow && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Cash Flow Statement (Operating, Investing &amp; Financing)</h3>
          <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
            <div className="erp-stat-card"><div className="erp-stat-header">Opening Cash &amp; Bank</div><div className="erp-stat-value">{formatInr(cashFlow.summary?.openingCashAndBank)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Net Operating</div><div className="erp-stat-value">{formatInr(cashFlow.sections?.operating?.net)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Net Investing / Financing</div><div className="erp-stat-value" style={{ fontSize: 17 }}>{formatInr(cashFlow.sections?.investing?.net)} / {formatInr(cashFlow.sections?.financing?.net)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Closing Cash &amp; Bank</div><div className="erp-stat-value" style={{ color: '#047857' }}>{formatInr(cashFlow.summary?.closingCashAndBank)}</div></div>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Activity Section</th><th>Journal # / Date</th><th>Narration</th><th style={{ textAlign: 'right' }}>Inflow</th><th style={{ textAlign: 'right' }}>Outflow</th></tr></thead>
              <tbody>
                {(cashFlow.activityLines || []).map((l: any, idx: number) => (
                  <tr key={idx}>
                    <td><span className="erp-badge erp-badge-blue">{l.section}</span></td>
                    <td>{l.journalNumber} • {new Date(l.journalDate).toLocaleDateString('en-IN')}</td>
                    <td>{l.narration}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(l.inflow)}</td>
                    <td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(l.outflow)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. REGISTERS */}
      {tab === 'registers' && registers && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Accounting Registers</h3>
            <select className="hrm-form-control" style={{ width: 200 }} value={registerType} onChange={(e) => setRegisterType(e.target.value as any)}>
              <option value="JOURNAL">Journal Register</option>
              <option value="PAYMENT">Payment Register</option>
              <option value="RECEIPT">Receipt Register</option>
            </select>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Journal #</th><th>Date</th><th>Type</th><th>Narration</th><th style={{ textAlign: 'right' }}>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {(registers.rows || []).map((r: any) => (
                  <tr key={r.id}><td style={{ fontWeight: 700 }}>{r.journalNumber}</td><td>{new Date(r.journalDate).toLocaleDateString('en-IN')}</td><td>{r.voucherType}</td><td>{r.narration}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.totalDebit)}</td><td>{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5 & 6. AP / AR AGEING */}
      {(tab === 'ap' || tab === 'ar') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>{tab === 'ap' ? 'Accounts Payable & Supplier Ageing Report' : 'Accounts Receivable & Customer Ageing Report'}</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Party</th><th style={{ textAlign: 'right' }}>0-30 Days</th><th style={{ textAlign: 'right' }}>31-60 Days</th><th style={{ textAlign: 'right' }}>61-90 Days</th><th style={{ textAlign: 'right' }}>90+ Days</th><th style={{ textAlign: 'right' }}>Total Outstanding</th></tr></thead>
              <tbody>
                {((tab === 'ap' ? apAgeing?.rows : arAgeing?.rows) || []).map((r: any, idx: number) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{r.supplierName || r.customerName}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.bucket0_30)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.bucket31_60)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.bucket61_90)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.bucket90Plus)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.totalOutstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. GST REPORT */}
      {tab === 'gst' && gstDash && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>GST Liability &amp; Input Tax Credit Report</h3>
          <div className="erp-stats-grid">
            <div className="erp-stat-card"><div className="erp-stat-header">Output GST</div><div className="erp-stat-value">{formatInr(gstDash.kpis?.totalOutputGst)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Eligible Input ITC</div><div className="erp-stat-value" style={{ color: '#047857' }}>{formatInr(gstDash.kpis?.eligibleItc)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">RCM Liability</div><div className="erp-stat-value">{formatInr(gstDash.kpis?.rcmLiability)}</div></div>
            <div className="erp-stat-card"><div className="erp-stat-header">Net Cash Payable</div><div className="erp-stat-value" style={{ color: '#dc2626' }}>{formatInr(gstDash.kpis?.netGstPayable)}</div></div>
          </div>
        </div>
      )}

      {/* 8. TDS REPORT */}
      {tab === 'tds' && tdsRep && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>TDS &amp; TCS Compliance Report</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Provision Ref</th><th style={{ textAlign: 'right' }}>Count</th><th style={{ textAlign: 'right' }}>Gross Amount</th><th style={{ textAlign: 'right' }}>TDS Deducted</th><th style={{ textAlign: 'right' }}>Deposited</th><th style={{ textAlign: 'right' }}>Pending</th></tr></thead>
              <tbody>
                {(tdsRep.provisionSummary || []).map((p: any) => (
                  <tr key={p.provisionRef}><td>{p.provisionRef}</td><td style={{ textAlign: 'right' }}>{p.transactionCount}</td><td style={{ textAlign: 'right' }}>{formatInr(p.grossAmount)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(p.tdsAmount)}</td><td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(p.depositedAmount)}</td><td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(p.pendingAmount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. EXPENSE REPORT */}
      {tab === 'expenses' && expRep && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Category-Wise Expense &amp; Claim Report</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Category</th><th style={{ textAlign: 'right' }}>Entries</th><th style={{ textAlign: 'right' }}>Base Expense</th><th style={{ textAlign: 'right' }}>Input GST</th></tr></thead>
              <tbody>
                {(expRep.byCategory || []).map((c: any) => (
                  <tr key={c.category}><td style={{ fontWeight: 600 }}>{c.category}</td><td style={{ textAlign: 'right' }}>{c.count}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.amount)}</td><td style={{ textAlign: 'right' }}>{formatInr(c.gstAmount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 10. BRS REPORT */}
      {tab === 'brs' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Bank Reconciliation Statements Report</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>BRS #</th><th>Bank Account</th><th>Period</th><th style={{ textAlign: 'right' }}>Statement Bal</th><th style={{ textAlign: 'right' }}>Book Bal</th><th style={{ textAlign: 'right' }}>Difference</th><th>Status</th></tr></thead>
              <tbody>
                {brsList.map((b: any) => (
                  <tr key={b.id}><td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.reconciliationNumber}</td><td>{b.bankAccount?.accountName}</td><td>{new Date(b.statementFromDate).toLocaleDateString('en-IN')} - {new Date(b.statementToDate).toLocaleDateString('en-IN')}</td><td style={{ textAlign: 'right' }}>{formatInr(b.statementClosingBal)}</td><td style={{ textAlign: 'right' }}>{formatInr(b.bookClosingBal)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(b.reconciledDifference)}</td><td>{b.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 11. FIXED ASSETS REPORT */}
      {tab === 'assets' && assetRep && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Fixed Asset Register &amp; Book vs Income-Tax WDV Report</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead><tr><th>Code / Name</th><th>Method</th><th style={{ textAlign: 'right' }}>Gross Cost</th><th style={{ textAlign: 'right' }}>Accum Book Dep</th><th style={{ textAlign: 'right' }}>Book Value</th><th style={{ textAlign: 'right' }}>Tax WDV</th></tr></thead>
              <tbody>
                {(assetRep.assets || []).map((a: any) => (
                  <tr key={a.id}><td>{a.assetCode} — {a.assetName}</td><td>{a.depreciationMethod}</td><td style={{ textAlign: 'right' }}>{formatInr(a.purchaseCost)}</td><td style={{ textAlign: 'right' }}>{formatInr(a.accumulatedDepreciation)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(a.currentBookValue)}</td><td style={{ textAlign: 'right' }}>{formatInr(a.currentTaxWdv)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </FinanceLayout>
  );
};
