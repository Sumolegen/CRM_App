import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinFiscalYear,
  type FinTrialBalanceResult,
  type SharedLookups,
} from '../../types/finance.types';
import { CheckCircleIcon, DownloadIcon, FileTextIcon, RefreshCwIcon } from '../../components/common/Icons';

export const TrialBalancePage: React.FC = () => {
  const [tb, setTb] = useState<FinTrialBalanceResult | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [fiscalYearId, setFiscalYearId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [asOfDate, setAsOfDate] = useState('');
  const [hideZero, setHideZero] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      financeService.getFiscalYears(),
      financeService.getSharedLookups().catch(() => null),
    ])
      .then(([fy, lk]) => {
        setFiscalYears(fy?.data || []);
        setLookups(lk);
      })
      .catch(() => {});
  }, []);

  const loadTb = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getTrialBalance({
        fiscalYearId: fiscalYearId || undefined,
        branchId: branchId || undefined,
        asOfDate: asOfDate || undefined,
        hideZero: hideZero ? 'true' : 'false',
      });
      setTb(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to compute Trial Balance');
    } finally {
      setLoading(false);
    }
  }, [fiscalYearId, branchId, asOfDate, hideZero]);

  useEffect(() => {
    loadTb();
  }, [loadTb]);

  const exportCsv = () => {
    if (!tb) return;
    const header = ['Code', 'Account', 'Class', 'Opening Dr', 'Opening Cr', 'Period Dr', 'Period Cr', 'Closing Dr', 'Closing Cr'];
    const lines = tb.rows.map((r) => [
      r.code,
      `"${r.name.replace(/"/g, '""')}"`,
      r.classification,
      r.openingDebit,
      r.openingCredit,
      r.periodDebit,
      r.periodCredit,
      r.closingDebit,
      r.closingCredit,
    ]);
    const csv = [header.join(','), ...lines.map((x) => x.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `trial-balance-${tb.fiscalYear?.code || 'FY'}.csv`;
    a.click();
  };

  return (
    <FinanceLayout
      title="Trial Balance"
      subtitle="Live General Ledger verification across all Opening, Period Activity & Closing Debit/Credit balances"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv} disabled={!tb}>
            <DownloadIcon size={14} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => window.print()}>
            <FileTextIcon size={14} />
            <span>Print</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={loadTb}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Recalculate</span>
          </button>
        </div>
      }
    >
      {error && <div className="hrm-modal-error">{error}</div>}

      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="hrm-form-control" style={{ width: 200 }} value={fiscalYearId} onChange={(e) => setFiscalYearId(e.target.value)}>
          <option value="">Active FY ({tb?.fiscalYear?.code || 'FY-2026-27'})</option>
          {fiscalYears.map((fy) => (
            <option key={fy.id} value={fy.id}>{fy.name}</option>
          ))}
        </select>

        <select className="hrm-form-control" style={{ width: 200 }} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All Branches</option>
          {(lookups?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
          ))}
        </select>

        <input type="date" className="hrm-form-control" style={{ width: 165 }} value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)} />

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} />
          <span>Hide Zero Accounts</span>
        </label>

        {tb && (
          <span
            className={`erp-badge ${tb.totals.isBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <CheckCircleIcon size={14} />
            <span>
              {tb.totals.isBalanced
                ? 'Trial Balance Tallies (Total Dr = Total Cr)'
                : `Imbalance: ${formatInr(tb.totals.difference)}`}
            </span>
          </span>
        )}
      </div>

      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Account Name</th>
                <th>Group</th>
                <th style={{ textAlign: 'right' }}>Opening Dr</th>
                <th style={{ textAlign: 'right' }}>Opening Cr</th>
                <th style={{ textAlign: 'right' }}>Period Dr</th>
                <th style={{ textAlign: 'right' }}>Period Cr</th>
                <th style={{ textAlign: 'right' }}>Closing Dr</th>
                <th style={{ textAlign: 'right' }}>Closing Cr</th>
              </tr>
            </thead>
            <tbody>
              {!tb || tb.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Calculating Trial Balance...' : 'No balances found. Toggle "Hide Zero Accounts" or post transactions.'}
                  </td>
                </tr>
              ) : (
                <>
                  {tb.rows.map((r) => (
                    <tr key={r.accountId}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{r.code}</td>
                      <td>
                        <Link to={`/finance/general-ledger?accountId=${r.accountId}`} style={{ fontWeight: 600 }}>
                          {r.name}
                        </Link>
                      </td>
                      <td>{r.groupName || r.classification}</td>
                      <td style={{ textAlign: 'right' }}>{r.openingDebit > 0 ? formatInr(r.openingDebit) : '—'}</td>
                      <td style={{ textAlign: 'right' }}>{r.openingCredit > 0 ? formatInr(r.openingCredit) : '—'}</td>
                      <td style={{ textAlign: 'right' }}>{r.periodDebit > 0 ? formatInr(r.periodDebit) : '—'}</td>
                      <td style={{ textAlign: 'right' }}>{r.periodCredit > 0 ? formatInr(r.periodCredit) : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{r.closingDebit > 0 ? formatInr(r.closingDebit) : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{r.closingCredit > 0 ? formatInr(r.closingCredit) : '—'}</td>
                    </tr>
                  ))}
                  <tr style={{ background: '#f8fafc', fontWeight: 800 }}>
                    <td colSpan={3}>GRAND TOTAL (INDIAN INR)</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(tb.totals.openingDebit)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(tb.totals.openingCredit)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(tb.totals.periodDebit)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(tb.totals.periodCredit)}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(tb.totals.closingDebit)}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(tb.totals.closingCredit)}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </FinanceLayout>
  );
};
