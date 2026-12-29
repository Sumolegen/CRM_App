import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import type {
  FinAuditLog,
  FinChartOfAccount,
  FinFiscalYear,
  FinSettings,
} from '../../types/finance.types';
import { CheckIcon, PlusIcon, RefreshCwIcon, ShieldIcon, XIcon } from '../../components/common/Icons';

export const FinanceSettingsPage: React.FC = () => {
  const [tab, setTab] = useState<'company' | 'fiscal' | 'accounts' | 'audit' | 'rbac'>('company');
  const [settings, setSettings] = useState<FinSettings | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<FinAuditLog[]>([]);
  const [rbac, setRbac] = useState<{ permissions: any[]; roles: Record<string, string[]> } | null>(null);

  const [newFyStartYear, setNewFyStartYear] = useState('2027');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [sRes, fyRes, coaRes, logRes, rbacRes] = await Promise.all([
        financeService.getSettings(),
        financeService.getFiscalYears(),
        financeService.getChartOfAccounts(),
        financeService.getAuditLogs({ limit: 30 }).catch(() => ({ data: [] })),
        financeService.getRbacMatrix().catch(() => null),
      ]);
      setSettings(sRes);
      setFiscalYears(fyRes?.data || []);
      setAccounts((coaRes?.data || []).filter((a) => a.isPostable));
      setAuditLogs(logRes?.data || []);
      setRbac(rbacRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load finance settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setSaving(true);
      setError(null);
      const updated = await financeService.updateSettings({
        companyLegalName: settings.companyLegalName,
        gstin: settings.gstin || null,
        panNumber: settings.panNumber || null,
        tanNumber: settings.tanNumber || null,
        state: settings.state,
        stateCode: settings.stateCode,
        accountingStandard: settings.accountingStandard,
        requireJournalApproval: settings.requireJournalApproval,
        requirePaymentApproval: settings.requirePaymentApproval,
        requireExpenseApproval: settings.requireExpenseApproval,
        requireBudgetApproval: settings.requireBudgetApproval,
        enforceMakerChecker: settings.enforceMakerChecker,
        journalPrefix: settings.journalPrefix,
        paymentVoucherPrefix: settings.paymentVoucherPrefix,
        receiptVoucherPrefix: settings.receiptVoucherPrefix,
        contraVoucherPrefix: settings.contraVoucherPrefix,
        debitNotePrefix: settings.debitNotePrefix,
        creditNotePrefix: settings.creditNotePrefix,
        defaultCashAccountId: settings.defaultCashAccountId || null,
        defaultBankAccountId: settings.defaultBankAccountId || null,
        defaultArAccountId: settings.defaultArAccountId || null,
        defaultApAccountId: settings.defaultApAccountId || null,
        defaultSalesAccountId: settings.defaultSalesAccountId || null,
        defaultPurchaseAccountId: settings.defaultPurchaseAccountId || null,
        defaultRetainedEarningsAccountId: settings.defaultRetainedEarningsAccountId || null,
        defaultSalaryExpenseAccountId: settings.defaultSalaryExpenseAccountId || null,
        defaultSalaryPayableAccountId: settings.defaultSalaryPayableAccountId || null,
      });
      setSettings(updated);
      setSuccess('Finance Settings saved and audit-logged');
    } catch (err: any) {
      setError(err?.message || 'Failed to save Finance settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FinanceLayout
      title="Finance Settings, Periods & Governance"
      subtitle="Indian Fiscal Years (1 Apr - 31 Mar), Statutory IDs, Control Accounts, Maker-Checker & RBAC"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
          <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {[
          { key: 'company', label: 'Company & Workflows' },
          { key: 'fiscal', label: 'Financial Years & Periods' },
          { key: 'accounts', label: 'Control Accounts & Prefixes' },
          { key: 'audit', label: 'Audit Trail' },
          { key: 'rbac', label: 'RBAC Roles & Matrix' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`erp-btn ${tab === t.key ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setTab(t.key as any)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1 & 3 share save handler */}
      {(tab === 'company' || tab === 'accounts') && settings && (
        <form onSubmit={handleSaveSettings} className="erp-card">
          {tab === 'company' ? (
            <div className="hrm-form-stack">
              <div className="hrm-form-grid-2">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Company Legal Name *</label>
                  <input
                    className="hrm-form-control"
                    required
                    value={settings.companyLegalName}
                    onChange={(e) => setSettings({ ...settings, companyLegalName: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Accounting Framework</label>
                  <select
                    className="hrm-form-control"
                    value={settings.accountingStandard}
                    onChange={(e) => setSettings({ ...settings, accountingStandard: e.target.value })}
                  >
                    <option value="IND_AS">Indian Accounting Standards (Ind AS)</option>
                    <option value="AS_IGAAP">Accounting Standards (Indian GAAP)</option>
                  </select>
                </div>
              </div>

              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Primary GSTIN (15 chars)</label>
                  <input
                    className="hrm-form-control"
                    value={settings.gstin || ''}
                    placeholder="33AABCU9603R1ZM"
                    onChange={(e) => setSettings({ ...settings, gstin: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Company PAN (10 chars)</label>
                  <input
                    className="hrm-form-control"
                    value={settings.panNumber || ''}
                    placeholder="AABCU9603R"
                    onChange={(e) => setSettings({ ...settings, panNumber: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">TAN (for TDS Returns)</label>
                  <input
                    className="hrm-form-control"
                    value={settings.tanNumber || ''}
                    placeholder="CHEA12345B"
                    onChange={(e) => setSettings({ ...settings, tanNumber: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div className="hrm-form-grid-2">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Registered State</label>
                  <input
                    className="hrm-form-control"
                    value={settings.state}
                    onChange={(e) => setSettings({ ...settings, state: e.target.value })}
                  />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">GST State Code</label>
                  <input
                    className="hrm-form-control"
                    value={settings.stateCode}
                    onChange={(e) => setSettings({ ...settings, stateCode: e.target.value })}
                  />
                </div>
              </div>

              <div className="hrm-form-grid-2">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={settings.enforceMakerChecker}
                    onChange={(e) => setSettings({ ...settings, enforceMakerChecker: e.target.checked })}
                  />
                  <span>Enforce Maker-Checker Approval (Creator cannot self-approve)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={settings.requireJournalApproval}
                    onChange={(e) => setSettings({ ...settings, requireJournalApproval: e.target.checked })}
                  />
                  <span>Require Approval Gate on Manual Journal Drafts</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="hrm-form-stack">
              <div className="hrm-form-grid-3">
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Journal Prefix</label>
                  <input className="hrm-form-control" value={settings.journalPrefix} onChange={(e) => setSettings({ ...settings, journalPrefix: e.target.value })} />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Payment Voucher Prefix</label>
                  <input className="hrm-form-control" value={settings.paymentVoucherPrefix} onChange={(e) => setSettings({ ...settings, paymentVoucherPrefix: e.target.value })} />
                </div>
                <div className="hrm-form-field">
                  <label className="hrm-form-label">Receipt Voucher Prefix</label>
                  <input className="hrm-form-control" value={settings.receiptVoucherPrefix} onChange={(e) => setSettings({ ...settings, receiptVoucherPrefix: e.target.value })} />
                </div>
              </div>

              <div className="hrm-form-grid-2">
                {[
                  { key: 'defaultCashAccountId', label: 'Default Cash Account' },
                  { key: 'defaultBankAccountId', label: 'Default Bank Account' },
                  { key: 'defaultArAccountId', label: 'Accounts Receivable Control' },
                  { key: 'defaultApAccountId', label: 'Accounts Payable Control' },
                  { key: 'defaultSalesAccountId', label: 'Default Sales Revenue' },
                  { key: 'defaultPurchaseAccountId', label: 'Default Purchase / COGS' },
                  { key: 'defaultRetainedEarningsAccountId', label: 'Retained Earnings (Year-End Close)' },
                  { key: 'defaultSalaryExpenseAccountId', label: 'Payroll Salary Expense' },
                ].map((f) => (
                  <div key={f.key} className="hrm-form-field">
                    <label className="hrm-form-label">{f.label}</label>
                    <select
                      className="hrm-form-control"
                      value={(settings as any)[f.key] || ''}
                      onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value || null })}
                    >
                      <option value="">Not Linked</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} - {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
            <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
              <CheckIcon size={14} />
              <span>{saving ? 'Saving...' : 'Save Finance Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Indian Fiscal Years & Period Locks */}
      {tab === 'fiscal' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <strong>Create Indian Financial Year (1 April - 31 March):</strong>
            <input
              type="number"
              min="2020"
              max="2040"
              className="hrm-form-control"
              style={{ width: 120 }}
              value={newFyStartYear}
              onChange={(e) => setNewFyStartYear(e.target.value)}
            />
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={async () => {
                try {
                  await financeService.createFiscalYear({ startYear: Number(newFyStartYear) });
                  setSuccess(`Created FY ${newFyStartYear}-${String(Number(newFyStartYear) + 1).slice(-2)} with 12 periods`);
                  await loadAll();
                } catch (err: any) {
                  setError(err?.message || 'Failed to create fiscal year');
                }
              }}
            >
              <PlusIcon size={14} />
              <span>Create FY &amp; 12 Periods</span>
            </button>
          </div>

          {fiscalYears.map((fy) => (
            <div key={fy.id} className="erp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{fy.name} ({fy.code})</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                    {new Date(fy.startDate).toLocaleDateString('en-IN')} to{' '}
                    {new Date(fy.endDate).toLocaleDateString('en-IN')} • Status: <strong>{fy.status}</strong>
                    {fy.isCurrent ? ' • CURRENT ACTIVE FY' : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {!fy.isCurrent && fy.status === 'OPEN' && (
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={async () => {
                        await financeService.setCurrentFiscalYear(fy.id);
                        setSuccess(`Set ${fy.code} as current active FY`);
                        await loadAll();
                      }}
                    >
                      Set Active FY
                    </button>
                  )}
                  {fy.status === 'OPEN' && (
                    <button
                      type="button"
                      className="erp-btn erp-btn-primary"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Execute Year-End Closing for ${fy.code}? P&L balances will be transferred to Retained Earnings and Asset/Liability/Equity carried forward.`,
                          )
                        )
                          return;
                        try {
                          const res = await financeService.closeFiscalYear(fy.id, {
                            carryForwardBalances: true,
                          });
                          setSuccess(
                            `Closed ${fy.code}; Retained Earnings transferred: ₹${res?.retainedEarningsTransferred}`,
                          );
                          await loadAll();
                        } catch (err: any) {
                          setError(err?.message || 'Year-end close failed');
                        }
                      }}
                    >
                      Run Year-End Close
                    </button>
                  )}
                </div>
              </div>

              <div className="erp-table-responsive">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Period Name</th>
                      <th>Code</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(fy.periods || []).map((p) => (
                      <tr key={p.id}>
                        <td>{p.periodNumber}</td>
                        <td style={{ fontWeight: 600 }}>{p.name}</td>
                        <td style={{ fontFamily: 'monospace' }}>{p.periodCode}</td>
                        <td>{new Date(p.startDate).toLocaleDateString('en-IN')}</td>
                        <td>{new Date(p.endDate).toLocaleDateString('en-IN')}</td>
                        <td>
                          <span
                            className={`erp-badge ${
                              p.status === 'OPEN' ? 'erp-badge-emerald' : 'erp-badge-amber'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td>
                          {p.status === 'OPEN' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-secondary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={async () => {
                                try {
                                  await financeService.lockPeriod(p.id);
                                  setSuccess(`Locked period ${p.name}`);
                                  await loadAll();
                                } catch (err: any) {
                                  setError(err?.message || 'Failed to lock period');
                                }
                              }}
                            >
                              Lock Period
                            </button>
                          )}
                          {p.status === 'LOCKED' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-primary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={async () => {
                                const reason = window.prompt(`Authorized reason to reopen ${p.name}:`);
                                if (!reason) return;
                                try {
                                  await financeService.reopenPeriod(p.id, reason);
                                  setSuccess(`Reopened ${p.name}`);
                                  await loadAll();
                                } catch (err: any) {
                                  setError(err?.message || 'Failed to reopen period');
                                }
                              }}
                            >
                              Reopen
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Immutable Audit Log */}
      {tab === 'audit' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Immutable Financial Audit Trail</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Type</th>
                  <th>Doc #</th>
                  <th>Reversal Ref</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.createdAt).toLocaleString('en-IN')}</td>
                    <td>{a.userEmail || a.userName || 'System'}</td>
                    <td><span className="erp-badge erp-badge-blue">{a.action}</span></td>
                    <td>{a.transactionType}</td>
                    <td style={{ fontFamily: 'monospace' }}>{a.transactionNumber || '—'}</td>
                    <td>{a.reversalReference || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: RBAC Matrix */}
      {tab === 'rbac' && rbac && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldIcon size={18} />
            <span>Finance RBAC Roles &amp; Permissions Matrix</span>
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Assigned Permissions ({rbac.permissions?.length || 0} Total Defined)</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(rbac.roles || {}).map(([roleName, perms]) => (
                  <tr key={roleName}>
                    <td style={{ fontWeight: 700, verticalAlign: 'top' }}>{roleName}</td>
                    <td style={{ fontSize: 12, color: '#334155' }}>
                      {perms.includes('*') ? 'ALL FINANCE PERMISSIONS (*)' : perms.join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
