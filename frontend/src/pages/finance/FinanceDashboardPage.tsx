import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinFiscalYear,
  type SharedLookups,
} from '../../types/finance.types';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  FileTextIcon,
  PlusIcon,
  RefreshCwIcon,
} from '../../components/common/Icons';

export const FinanceDashboardPage: React.FC = () => {
  const [dash, setDash] = useState<any | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [fiscalYearId, setFiscalYearId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [classification, setClassification] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    const [fyRes, lkRes] = await Promise.all([
      financeService.getFiscalYears(),
      financeService.getSharedLookups().catch(() => null),
    ]);
    setFiscalYears(fyRes?.data || []);
    setLookups(lkRes);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getEnterpriseDashboard({
        fiscalYearId: fiscalYearId || undefined,
        branchId: branchId || undefined,
        departmentId: departmentId || undefined,
        classification: classification || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setDash(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load financial dashboard');
    } finally {
      setLoading(false);
    }
  }, [fiscalYearId, branchId, departmentId, classification, fromDate, toDate]);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = dash?.kpis;
  const analytics = dash?.analytics;
  const maxMonthlyVal = Math.max(
    1,
    ...(analytics?.monthlyTrend || []).flatMap((m: any) => [
      Math.abs(m.revenue || 0),
      Math.abs(m.expenses || 0),
    ]),
  );

  return (
    <FinanceLayout
      title="Finance & Accounting Command Center"
      subtitle="Live PostgreSQL Enterprise Analytics • Ind AS / IGAAP Schedule III & Indian Tax Compliance"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/finance/journals" className="erp-btn erp-btn-primary">
            <PlusIcon size={15} />
            <span>New Journal Entry</span>
          </Link>
          <Link to="/finance/reports/pnl" className="erp-btn erp-btn-secondary">
            <FileTextIcon size={15} />
            <span>Financial Statements</span>
          </Link>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      {error && (
        <div className="hrm-modal-error" role="alert" style={{ marginBottom: 16 }}>
          <span>{error}</span>
        </div>
      )}

      {/* Complete Section 5 Filter Bar */}
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="hrm-form-control" style={{ width: 190 }} value={fiscalYearId} onChange={(e) => setFiscalYearId(e.target.value)}>
          <option value="">Active FY ({dash?.fiscalYear?.code || 'FY-2026-27'})</option>
          {fiscalYears.map((fy) => (
            <option key={fy.id} value={fy.id}>{fy.name} ({fy.status})</option>
          ))}
        </select>
        <input type="date" className="hrm-form-control" style={{ width: 145 }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="From Date" />
        <input type="date" className="hrm-form-control" style={{ width: 145 }} value={toDate} onChange={(e) => setToDate(e.target.value)} title="To Date" />
        <select className="hrm-form-control" style={{ width: 185 }} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All Branches</option>
          {(lookups?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
          ))}
        </select>
        <select className="hrm-form-control" style={{ width: 185 }} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
          <option value="">All Departments</option>
          {(lookups?.departments || []).map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select className="hrm-form-control" style={{ width: 165 }} value={classification} onChange={(e) => setClassification(e.target.value)}>
          <option value="">All Categories</option>
          <option value="ASSET">ASSET</option>
          <option value="LIABILITY">LIABILITY</option>
          <option value="EQUITY">EQUITY</option>
          <option value="INCOME">INCOME</option>
          <option value="EXPENSE">EXPENSE</option>
        </select>

        {kpis && (
          <span
            className={`erp-badge ${kpis.trialBalanceBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {kpis.trialBalanceBalanced ? <CheckCircleIcon size={14} /> : <AlertCircleIcon size={14} />}
            <span>{kpis.trialBalanceBalanced ? 'Books Balanced (Dr = Cr)' : 'Books Imbalance'}</span>
          </span>
        )}
      </div>

      {/* 12 Live Summary KPI Cards (Section 5 Complete) */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Revenue</span><span className="erp-badge erp-badge-emerald">Income</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalRevenue)}</div>
          <div className="erp-stat-footer">Posted GL revenue accounts</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Expenses</span><span className="erp-badge erp-badge-amber">Expenses</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalExpenses)}</div>
          <div className="erp-stat-footer">Posted COGS &amp; operating expenses</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Net Profit / (Loss)</span><span className={`erp-badge ${(kpis?.netProfit || 0) >= 0 ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>P&amp;L</span></div>
          <div className="erp-stat-value" style={{ color: (kpis?.netProfit || 0) >= 0 ? '#047857' : '#dc2626' }}>{formatInr(kpis?.netProfit)}</div>
          <div className="erp-stat-footer">Real-time GL profit margin</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Cash Balance</span><span className="erp-badge erp-badge-blue">Cash</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.cashBalance)}</div>
          <div className="erp-stat-footer">Cash in Hand &amp; branch boxes</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Bank Balance</span><span className="erp-badge erp-badge-blue">Treasury</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.bankBalance)}</div>
          <div className="erp-stat-footer">Book balance across Bank ledgers</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Accounts Receivable</span><span className="erp-badge erp-badge-emerald">AR</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalAccountsReceivable)}</div>
          <div className="erp-stat-footer">Outstanding customer receipts: {formatInr(kpis?.outstandingCustomerPayments)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Accounts Payable</span><span className="erp-badge erp-badge-amber">AP</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalAccountsPayable)}</div>
          <div className="erp-stat-footer">Outstanding supplier payments: {formatInr(kpis?.outstandingSupplierPayments)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Net GST Payable</span><span className="erp-badge erp-badge-amber">GST</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.gstPayable)}</div>
          <div className="erp-stat-footer">Output + RCM minus eligible ITC</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Pending TDS Payable</span><span className="erp-badge erp-badge-amber">TDS</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.tdsPayable)}</div>
          <div className="erp-stat-footer">Deducted &amp; awaiting ITNS 281 challan</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Fixed Assets</span><span className="erp-badge erp-badge-blue">Assets</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalFixedAssets)}</div>
          <div className="erp-stat-footer">Net Book Value after depreciation</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Total Equity &amp; Assets</span><span className="erp-badge erp-badge-emerald">Position</span></div>
          <div className="erp-stat-value" style={{ fontSize: 17 }}>A: {formatInr(kpis?.totalAssets)}</div>
          <div className="erp-stat-footer">L: {formatInr(kpis?.totalLiabilities)} • Eq: {formatInr(kpis?.totalEquity)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header"><span>Budget vs Expenses</span><span className="erp-badge erp-badge-blue">Budgets</span></div>
          <div className="erp-stat-value">{formatInr(kpis?.totalBudgetedAmount)}</div>
          <div className="erp-stat-footer">Variance: {formatInr(analytics?.budgetVsActual?.variance)}</div>
        </div>
      </div>

      {/* Analytics Visuals */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        {/* Monthly Revenue / Expenses / Cash Flow Trend */}
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Monthly P&amp;L &amp; Cash Flow Trend</h3>
          {(analytics?.monthlyTrend || []).length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>No monthly posted journal movements in selected range yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(analytics?.monthlyTrend || []).map((m: any) => (
                <div key={m.month} style={{ fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong>{m.month}</strong>
                    <span>Rev: {formatInr(m.revenue)} | Exp: {formatInr(m.expenses)} | Profit: {formatInr(m.netProfit)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4, height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, (m.revenue / maxMonthlyVal) * 100)}%`, background: '#10b981' }} />
                    <div style={{ width: `${Math.min(100, (m.expenses / maxMonthlyVal) * 100)}%`, background: '#f59e0b' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Branch & Expense Distribution */}
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Branch Revenue &amp; Expense Category Mix</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Branch / Category</th>
                  <th style={{ textAlign: 'right' }}>Revenue / Budget</th>
                  <th style={{ textAlign: 'right' }}>Expenses</th>
                </tr>
              </thead>
              <tbody>
                {(analytics?.revByBranch || []).map((b: any) => (
                  <tr key={b.branchId}>
                    <td style={{ fontWeight: 600 }}>{b.branchName}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(b.revenue)}</td>
                    <td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(b.expenses)}</td>
                  </tr>
                ))}
                {(analytics?.expenseCategoryDistribution || []).map((c: any) => (
                  <tr key={c.category}>
                    <td style={{ fontSize: 12, color: '#475569' }}>Category: {c.category}</td>
                    <td style={{ textAlign: 'right' }}>—</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatInr(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Upcoming Due Dates */}
      <div className="erp-card">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Upcoming Payment Due Dates (AP Bills, AR Collections &amp; TDS Challans)</h3>
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Obligation Type</th>
                <th>Reference #</th>
                <th>Counterparty</th>
                <th>Due Date</th>
                <th style={{ textAlign: 'right' }}>Amount Due</th>
              </tr>
            </thead>
            <tbody>
              {(dash?.upcomingDues || []).length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>No overdue or upcoming bills/challans found.</td></tr>
              ) : (
                (dash?.upcomingDues || []).map((d: any, idx: number) => (
                  <tr key={idx}>
                    <td><span className="erp-badge erp-badge-blue">{d.kind}</span></td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.documentNumber}</td>
                    <td>{d.party}</td>
                    <td>{d.dueDate ? new Date(d.dueDate).toLocaleDateString('en-IN') : 'Immediate'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(d.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Posted Financial Journals */}
      <div className="erp-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Recent Posted Financial Transactions</h3>
          <Link to="/finance/trial-balance" className="erp-btn erp-btn-secondary">
            <span>View Trial Balance</span>
          </Link>
        </div>
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Journal #</th>
                <th>Date</th>
                <th>Type</th>
                <th>Source</th>
                <th>Branch</th>
                <th>Narration</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(dash?.recentTransactions || []).map((j: any) => (
                <tr key={j.id}>
                  <td style={{ fontWeight: 700 }}>
                    <Link to={`/finance/journals?search=${encodeURIComponent(j.journalNumber)}`}>{j.journalNumber}</Link>
                  </td>
                  <td>{new Date(j.journalDate).toLocaleDateString('en-IN')}</td>
                  <td>{j.voucherType}</td>
                  <td>{j.sourceModule}</td>
                  <td>{j.branch?.name || 'HQ / Global'}</td>
                  <td>{j.narration}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatInr(j.totalDebit)}</td>
                  <td><span className="erp-badge erp-badge-emerald">{j.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </FinanceLayout>
  );
};
