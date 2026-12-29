import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinAccountingOverview,
  type FinFiscalYear,
  type SharedLookups,
} from '../../types/finance.types';
import {
  RefreshCwIcon,
  PlusIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  FileTextIcon,
} from '../../components/common/Icons';

export const FinanceDashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<FinAccountingOverview | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [fiscalYearId, setFiscalYearId] = useState('');
  const [branchId, setBranchId] = useState('');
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

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getAccountingOverview({
        fiscalYearId: fiscalYearId || undefined,
        branchId: branchId || undefined,
      });
      setOverview(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load financial accounting overview');
    } finally {
      setLoading(false);
    }
  }, [fiscalYearId, branchId]);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const kpis = overview?.kpis;

  return (
    <FinanceLayout
      title="Finance & Accounting Command Center"
      subtitle="Live PostgreSQL Double-Entry Accounting Overview • Indian Standards (Ind AS / IGAAP)"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/finance/journals" className="erp-btn erp-btn-primary">
            <PlusIcon size={15} />
            <span>New Journal Entry</span>
          </Link>
          <Link to="/finance/vouchers/payment" className="erp-btn erp-btn-secondary">
            <span>New Voucher</span>
          </Link>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={loadOverview}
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

      {/* Filter Bar */}
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="hrm-form-control"
          style={{ width: 220 }}
          value={fiscalYearId}
          onChange={(e) => setFiscalYearId(e.target.value)}
        >
          <option value="">Active Financial Year ({overview?.fiscalYear?.code || 'FY-2026-27'})</option>
          {fiscalYears.map((fy) => (
            <option key={fy.id} value={fy.id}>
              {fy.name} ({fy.status})
            </option>
          ))}
        </select>

        <select
          className="hrm-form-control"
          style={{ width: 240 }}
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
        >
          <option value="">All Branches (Consolidated)</option>
          {(lookups?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} - {b.name} ({b.state})
            </option>
          ))}
        </select>

        {kpis && (
          <span
            className={`erp-badge ${kpis.trialBalanceBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {kpis.trialBalanceBalanced ? <CheckCircleIcon size={14} /> : <AlertCircleIcon size={14} />}
            <span>{kpis.trialBalanceBalanced ? 'Double-Entry Books Balanced (Dr = Cr)' : 'Books Imbalance Detected'}</span>
          </span>
        )}
      </div>

      {/* Live Summary KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Revenue</span>
            <span className="erp-badge erp-badge-emerald">Income</span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.totalRevenue)}</div>
          <div className="erp-stat-footer">Posted Income &amp; Revenue ledgers</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Expenses</span>
            <span className="erp-badge erp-badge-amber">Expenses</span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.totalExpenses)}</div>
          <div className="erp-stat-footer">Posted Cost &amp; Operating expenses</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Net Profit / (Loss)</span>
            <span className={`erp-badge ${(kpis?.netProfit || 0) >= 0 ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
              P&amp;L
            </span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.netProfit)}</div>
          <div className="erp-stat-footer">Derived directly from General Ledger</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Cash &amp; Bank Balances</span>
            <span className="erp-badge erp-badge-blue">Liquidity</span>
          </div>
          <div className="erp-stat-value">
            {formatInr((kpis?.cashBalance || 0) + (kpis?.bankBalance || 0))}
          </div>
          <div className="erp-stat-footer">
            Cash: {formatInr(kpis?.cashBalance)} • Bank: {formatInr(kpis?.bankBalance)}
          </div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Assets</span>
            <span className="erp-badge erp-badge-blue">Assets</span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.totalAssets)}</div>
          <div className="erp-stat-footer">Current &amp; Fixed Asset accounts</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Liabilities</span>
            <span className="erp-badge erp-badge-amber">Liabilities</span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.totalLiabilities)}</div>
          <div className="erp-stat-footer">Payables, Tax &amp; Statutory dues</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Total Equity / Capital</span>
            <span className="erp-badge erp-badge-emerald">Equity</span>
          </div>
          <div className="erp-stat-value">{formatInr(kpis?.totalEquity)}</div>
          <div className="erp-stat-footer">Share capital &amp; Retained earnings</div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-header">
            <span>Ledger Activity</span>
            <span className="erp-badge erp-badge-blue">Postings</span>
          </div>
          <div className="erp-stat-value">{kpis?.postedJournalsCount ?? 0}</div>
          <div className="erp-stat-footer">
            Pending approvals: {kpis?.pendingApprovalJournals ?? 0} • Active COA: {kpis?.coaCount ?? 0}
          </div>
        </div>
      </div>

      {/* Quick Navigation + Recent Journals */}
      <div className="erp-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Recent Financial Journals</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Latest draft, pending approval, posted and reversed double-entry transactions
            </p>
          </div>
          <Link to="/finance/trial-balance" className="erp-btn erp-btn-secondary">
            <FileTextIcon size={15} />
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
                <th style={{ textAlign: 'right' }}>Debit / Credit</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.recentJournals || []).length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading
                      ? 'Loading financial ledger activity...'
                      : 'No journals posted yet. Create Opening Balances, a Journal Entry, or a Voucher to begin.'}
                  </td>
                </tr>
              ) : (
                (overview?.recentJournals || []).map((j) => (
                  <tr key={j.id}>
                    <td style={{ fontWeight: 700 }}>
                      <Link to={`/finance/journals?search=${encodeURIComponent(j.journalNumber)}`}>
                        {j.journalNumber}
                      </Link>
                    </td>
                    <td>{new Date(j.journalDate).toLocaleDateString('en-IN')}</td>
                    <td>{j.voucherType}</td>
                    <td>{j.sourceModule}</td>
                    <td>{j.branch ? `${j.branch.code} - ${j.branch.name}` : 'HQ / Global'}</td>
                    <td>{j.narration}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {formatInr(j.totalDebit)}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          j.status === 'POSTED'
                            ? 'erp-badge-emerald'
                            : j.status === 'REVERSED' || j.status === 'REJECTED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {j.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </FinanceLayout>
  );
};
