import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinFiscalYear,
  type FinGeneralLedgerResult,
  type SharedLookups,
} from '../../types/finance.types';
import { DownloadIcon, RefreshCwIcon } from '../../components/common/Icons';

export const GeneralLedgerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [accountId, setAccountId] = useState(searchParams.get('accountId') || '');
  const [fiscalYearId, setFiscalYearId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [ledger, setLedger] = useState<FinGeneralLedgerResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMaster = useCallback(async () => {
    const [coaRes, fyRes, lkRes] = await Promise.all([
      financeService.getChartOfAccounts(),
      financeService.getFiscalYears(),
      financeService.getSharedLookups().catch(() => null),
    ]);
    const postable = (coaRes?.data || []).filter((a) => a.isPostable);
    setAccounts(postable);
    setFiscalYears(fyRes?.data || []);
    setLookups(lkRes);
    if (!accountId && postable.length > 0) {
      setAccountId(postable[0].id);
    }
  }, [accountId]);

  const loadLedger = useCallback(async () => {
    if (!accountId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getAccountLedger(accountId, {
        fiscalYearId: fiscalYearId || undefined,
        branchId: branchId || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setLedger(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load account ledger');
    } finally {
      setLoading(false);
    }
  }, [accountId, fiscalYearId, branchId, fromDate, toDate]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const exportCsv = () => {
    if (!ledger) return;
    const headers = ['Date', 'Journal #', 'Voucher Type', 'Source', 'Description', 'Debit', 'Credit', 'Running Balance'];
    const rows = ledger.entries.map((r) => [
      new Date(r.journalDate).toISOString().slice(0, 10),
      r.journalNumber,
      r.voucherType,
      r.sourceModule,
      `"${(r.description || '').replace(/"/g, '""')}"`,
      r.debitAmount,
      r.creditAmount,
      `${r.runningBalanceAbs} ${r.runningBalanceSide}`,
    ]);
    const csv = [headers.join(','), ...rows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `general-ledger-${ledger.account.code}.csv`;
    a.click();
  };

  return (
    <FinanceLayout
      title="General Ledger"
      subtitle="Chronological account-wise posted transactions with exact running balances"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv} disabled={!ledger}>
            <DownloadIcon size={14} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadLedger}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      {error && <div className="hrm-modal-error">{error}</div>}

      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 260px' }}>
          <label className="hrm-form-label">Ledger Account *</label>
          <select
            className="hrm-form-control"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} - {a.name} ({a.classification})
              </option>
            ))}
          </select>
        </div>

        <div style={{ width: 170 }}>
          <label className="hrm-form-label">Fiscal Year</label>
          <select
            className="hrm-form-control"
            value={fiscalYearId}
            onChange={(e) => setFiscalYearId(e.target.value)}
          >
            <option value="">Active FY</option>
            {fiscalYears.map((fy) => (
              <option key={fy.id} value={fy.id}>
                {fy.name}
              </option>
            ))}
          </select>
        </div>

        <div style={{ width: 180 }}>
          <label className="hrm-form-label">Branch</label>
          <select
            className="hrm-form-control"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            <option value="">All Branches</option>
            {(lookups?.branches || []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} - {b.name}
              </option>
            ))}
          </select>
        </div>

        <div style={{ width: 145 }}>
          <label className="hrm-form-label">From Date</label>
          <input type="date" className="hrm-form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </div>
        <div style={{ width: 145 }}>
          <label className="hrm-form-label">To Date</label>
          <input type="date" className="hrm-form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </div>

      {ledger && (
        <div className="erp-stats-grid">
          <div className="erp-stat-card">
            <div className="erp-stat-header">Opening Balance</div>
            <div className="erp-stat-value">
              {formatInr(ledger.openingBalance)} <small style={{ fontSize: 13 }}>{ledger.openingBalanceSide === 'DEBIT' ? 'Dr' : 'Cr'}</small>
            </div>
          </div>
          <div className="erp-stat-card">
            <div className="erp-stat-header">Period Total Debit</div>
            <div className="erp-stat-value">{formatInr(ledger.totalDebit)}</div>
          </div>
          <div className="erp-stat-card">
            <div className="erp-stat-header">Period Total Credit</div>
            <div className="erp-stat-value">{formatInr(ledger.totalCredit)}</div>
          </div>
          <div className="erp-stat-card">
            <div className="erp-stat-header">Closing Balance</div>
            <div className="erp-stat-value" style={{ color: '#047857' }}>
              {formatInr(ledger.closingBalance)} <small style={{ fontSize: 13 }}>{ledger.closingBalanceSide === 'DEBIT' ? 'Dr' : 'Cr'}</small>
            </div>
          </div>
        </div>
      )}

      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Journal / Voucher #</th>
                <th>Type</th>
                <th>Branch / Cost Centre</th>
                <th>Description / Narration</th>
                <th style={{ textAlign: 'right' }}>Debit</th>
                <th style={{ textAlign: 'right' }}>Credit</th>
                <th style={{ textAlign: 'right' }}>Running Balance</th>
              </tr>
            </thead>
            <tbody>
              {!ledger || ledger.entries.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Loading General Ledger entries...' : 'No posted entries in selected date range.'}
                  </td>
                </tr>
              ) : (
                ledger.entries.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.journalDate).toLocaleDateString('en-IN')}</td>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{row.journalNumber}</td>
                    <td>{row.voucherType}</td>
                    <td>{row.branch?.code || 'All'} {row.costCenter ? `/ ${row.costCenter.code}` : ''}</td>
                    <td>{row.description}</td>
                    <td style={{ textAlign: 'right' }}>{row.debitAmount > 0 ? formatInr(row.debitAmount) : '—'}</td>
                    <td style={{ textAlign: 'right' }}>{row.creditAmount > 0 ? formatInr(row.creditAmount) : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatInr(row.runningBalanceAbs)}{' '}
                      <span style={{ fontSize: 11, color: '#64748b' }}>
                        {row.runningBalanceSide === 'DEBIT' ? 'Dr' : 'Cr'}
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
