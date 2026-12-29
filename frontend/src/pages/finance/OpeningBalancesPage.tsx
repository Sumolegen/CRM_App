import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinFiscalYear,
} from '../../types/finance.types';
import { CheckIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

export const OpeningBalancesPage: React.FC = () => {
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [fiscalYearId, setFiscalYearId] = useState('');
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [rows, setRows] = useState<Record<string, { debit: string; credit: string; notes: string }>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async (selectedFy?: string) => {
    try {
      setLoading(true);
      setError(null);
      const [fyRes, coaRes] = await Promise.all([
        financeService.getFiscalYears(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
      ]);
      const fys = fyRes?.data || [];
      setFiscalYears(fys);
      const fyToUse =
        selectedFy || fys.find((f) => f.isCurrent)?.id || fys[0]?.id || '';
      setFiscalYearId(fyToUse);

      const postable = (coaRes?.data || []).filter((a) => a.isPostable);
      setAccounts(postable);

      if (fyToUse) {
        const obRes = await financeService.getOpeningBalances(fyToUse);
        const map: Record<string, { debit: string; credit: string; notes: string }> = {};
        for (const acc of postable) {
          map[acc.id] = { debit: '0', credit: '0', notes: '' };
        }
        for (const ob of obRes?.data || []) {
          map[ob.accountId] = {
            debit: String(Number(ob.debitAmount || 0)),
            credit: String(Number(ob.creditAmount || 0)),
            notes: ob.notes || '',
          };
        }
        setRows(map);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load opening balances');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = accounts.reduce(
    (acc, item) => {
      const r = rows[item.id];
      const dr = Math.round((Number(r?.debit || 0) + Number.EPSILON) * 100);
      const cr = Math.round((Number(r?.credit || 0) + Number.EPSILON) * 100);
      acc.drPaise += dr;
      acc.crPaise += cr;
      return acc;
    },
    { drPaise: 0, crPaise: 0 },
  );
  const diffPaise = totals.drPaise - totals.crPaise;
  const isBalanced = diffPaise === 0;

  const handleSave = async () => {
    if (!fiscalYearId) return;
    if (!isBalanced) {
      setError(
        `Opening balances must balance before saving. Difference: ${formatInr(diffPaise / 100)}`,
      );
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const lines = accounts
        .map((acc) => ({
          accountId: acc.id,
          debitAmount: Number(rows[acc.id]?.debit || 0),
          creditAmount: Number(rows[acc.id]?.credit || 0),
          notes: rows[acc.id]?.notes || undefined,
        }))
        .filter((l) => l.debitAmount > 0 || l.creditAmount > 0);

      await financeService.saveOpeningBalances({ fiscalYearId, lines });
      setSuccess('Balanced Opening Balances saved to PostgreSQL successfully');
      await loadData(fiscalYearId);
    } catch (err: any) {
      setError(err?.message || 'Failed to save opening balances');
    } finally {
      setSaving(false);
    }
  };

  const activeFyObj = fiscalYears.find((f) => f.id === fiscalYearId);

  return (
    <FinanceLayout
      title="Fiscal Year Opening Balances"
      subtitle="Configure opening Trial Balance as of 1 April (Total Opening Debits must equal Credits)"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => loadData(fiscalYearId)}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            disabled={saving || !isBalanced || activeFyObj?.status === 'CLOSED'}
            onClick={handleSave}
          >
            <CheckIcon size={15} />
            <span>{saving ? 'Saving...' : 'Save Opening Balances'}</span>
          </button>
        </div>
      }
    >
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <label className="hrm-form-label" style={{ display: 'block', marginBottom: 4 }}>Financial Year</label>
          <select
            className="hrm-form-control"
            style={{ width: 220 }}
            value={fiscalYearId}
            onChange={(e) => loadData(e.target.value)}
          >
            {fiscalYears.map((fy) => (
              <option key={fy.id} value={fy.id}>
                {fy.name} ({fy.status})
              </option>
            ))}
          </select>
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Total Opening Debit</div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{formatInr(totals.drPaise / 100)}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Total Opening Credit</div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{formatInr(totals.crPaise / 100)}</div>
          </div>
          <span className={`erp-badge ${isBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
            {isBalanced ? 'Balanced (Diff = ₹0.00)' : `Out of Balance: ${formatInr(diffPaise / 100)}`}
          </span>
        </div>
      </div>

      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Account Name</th>
                <th>Class</th>
                <th style={{ width: 170 }}>Opening Debit (INR)</th>
                <th style={{ width: 170 }}>Opening Credit (INR)</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => {
                const cur = rows[acc.id] || { debit: '0', credit: '0', notes: '' };
                return (
                  <tr key={acc.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{acc.code}</td>
                    <td style={{ fontWeight: 600 }}>{acc.name}</td>
                    <td><span className="erp-badge erp-badge-blue">{acc.classification}</span></td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="hrm-form-control"
                        disabled={activeFyObj?.status === 'CLOSED'}
                        value={cur.debit}
                        onChange={(e) =>
                          setRows((prev) => ({
                            ...prev,
                            [acc.id]: { ...cur, debit: e.target.value, credit: Number(e.target.value) > 0 ? '0' : cur.credit },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="hrm-form-control"
                        disabled={activeFyObj?.status === 'CLOSED'}
                        value={cur.credit}
                        onChange={(e) =>
                          setRows((prev) => ({
                            ...prev,
                            [acc.id]: { ...cur, credit: e.target.value, debit: Number(e.target.value) > 0 ? '0' : cur.debit },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="hrm-form-control"
                        disabled={activeFyObj?.status === 'CLOSED'}
                        value={cur.notes}
                        placeholder="Optional note"
                        onChange={(e) =>
                          setRows((prev) => ({ ...prev, [acc.id]: { ...cur, notes: e.target.value } }))
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error">
                <span>{error}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setError(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success">
                <span>{success}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setSuccess(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </FinanceLayout>
  );
};
