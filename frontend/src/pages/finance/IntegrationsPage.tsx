import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import { formatInr, type FinBankAccount } from '../../types/finance.types';
import { CheckCircleIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

export type IntegrationTab = 'payroll' | 'inventory' | 'valuation' | 'crm';

export const IntegrationsPage: React.FC<{ initialTab?: IntegrationTab }> = ({
  initialTab = 'payroll',
}) => {
  const [tab, setTab] = useState<IntegrationTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [overview, setOverview] = useState<any | null>(null);
  const [payrollRuns, setPayrollRuns] = useState<any[]>([]);
  const [invDocs, setInvDocs] = useState<any | null>(null);
  const [valuation, setValuation] = useState<any | null>(null);
  const [crmRecon, setCrmRecon] = useState<any | null>(null);
  const [banks, setBanks] = useState<FinBankAccount[]>([]);

  const [cogsForm, setCogsForm] = useState({
    periodCode: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
    postingDate: new Date().toISOString().slice(0, 10),
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ov, pr, docs, val, crm, bnk] = await Promise.all([
        financeService.getIntegrationsOverview(),
        financeService.getIntegrationPayrollRuns(),
        financeService.getInventoryIntegrationDocs(),
        financeService.getInventoryValuationReconciliation(),
        financeService.getCrmBranchReconciliation(),
        financeService.getBankAccounts(),
      ]);
      setOverview(ov);
      setPayrollRuns(pr.data || []);
      setInvDocs(docs);
      setValuation(val);
      setCrmRecon(crm);
      setBanks(bnk.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Cross-Module Integration data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runAction = async (fn: () => Promise<any>, okMsg: string) => {
    try {
      setBusy(true);
      setError(null);
      await fn();
      setSuccess(okMsg);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Integration action failed');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: IntegrationTab; label: string }> = [
    { id: 'payroll', label: 'HRM Payroll GL & Payouts' },
    { id: 'inventory', label: 'Inventory Returns & Adjustments GL' },
    { id: 'valuation', label: 'Inventory Valuation & COGS GL' },
    { id: 'crm', label: 'CRM Customers, Branches & Depts' },
  ];

  return (
    <FinanceLayout
      title="Cross-Module Finance Integrations"
      subtitle="Unified Accounting Engine for HRM Payroll Runs, Inventory Valuation/Returns & CRM Customer/Branch Reconciliation"
      actions={
        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
          <RefreshCwIcon size={14} className={loading || busy ? 'erp-spin' : ''} />
          <span>Refresh Sync Status</span>
        </button>
      }
    >
      {/* KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">HRM Payroll Runs Posted</div>
          <div className="erp-stat-value">
            {overview?.hrmPayroll?.postedRunsCount ?? 0} / {overview?.hrmPayroll?.approvedOrLockedRuns ?? 0}
          </div>
          <div className="erp-stat-footer">
            Pending GL: {overview?.hrmPayroll?.pendingPayrollPostingCount ?? 0} • Paid: {overview?.hrmPayroll?.paidViaFinanceCount ?? 0}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">AP / AR Invoices Synced</div>
          <div className="erp-stat-value" style={{ fontSize: 18 }}>
            AP {overview?.inventory?.purchaseInvoicesPostedToAp ?? 0}/{overview?.inventory?.purchaseInvoicesTotal ?? 0} • AR {overview?.inventory?.salesInvoicesPostedToAr ?? 0}/{overview?.inventory?.salesInvoicesTotal ?? 0}
          </div>
          <div className="erp-stat-footer">Zero duplicate invoices or parties</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Inventory Valuation ({valuation?.valuationMethod || 'FIFO'})</div>
          <div className="erp-stat-value">{formatInr(valuation?.subledgerTotalValue)}</div>
          <div className="erp-stat-footer">GL Account 1140: {formatInr(valuation?.glInventoryBalance)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Sub-Ledger vs GL Variance</div>
          <div
            className="erp-stat-value"
            style={{ color: Number(valuation?.varianceAmount || 0) === 0 ? '#047857' : '#d97706' }}
          >
            {formatInr(valuation?.varianceAmount)}
          </div>
          <div className="erp-stat-footer">Post COGS / Returns / Adjustments to reconcile</div>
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

      {/* TAB 1: HRM PAYROLL GL */}
      {tab === 'payroll' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            HRM Payroll Runs -&gt; Salary Expense, Employer Statutory Contributions, TDS &amp; Payouts
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Payroll Month / Branch</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Gross Salary</th>
                  <th style={{ textAlign: 'right' }}>Employer Stat</th>
                  <th style={{ textAlign: 'right' }}>TDS / Adv Rec</th>
                  <th style={{ textAlign: 'right' }}>Net Payable</th>
                  <th>GL Journals</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollRuns.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                      No HRM payroll runs found.
                    </td>
                  </tr>
                ) : (
                  payrollRuns.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{r.month}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {r.branch?.name || 'All Branches'} • {r.employeeCount} emp(s)
                        </div>
                      </td>
                      <td>
                        <span className={`erp-badge ${r.status === 'PAID' || r.status === 'LOCKED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.totalGross)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.totalEmployerContributions)}</td>
                      <td style={{ textAlign: 'right', fontSize: 12 }}>
                        TDS {formatInr(r.totalTds)} / Rec {formatInr(r.advanceAndLoanRecoveryTotal)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.totalNet)}</td>
                      <td style={{ fontSize: 12, fontFamily: 'monospace' }}>
                        {r.liabilityJournal ? `Liab: ${r.liabilityJournal.journalNumber}` : 'Pending GL'}
                        {r.paymentJournal && <div>Pay: {r.paymentJournal.journalNumber}</div>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {!r.liabilityJournal && ['APPROVED', 'LOCKED', 'PAID'].includes(r.status) && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-primary"
                              style={{ padding: '4px 9px', fontSize: 12 }}
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => financeService.postPayrollRunToFinance(r.id),
                                  `Posted Payroll GL liability journal for ${r.month}`,
                                )
                              }
                            >
                              Post to GL
                            </button>
                          )}
                          {r.liabilityJournal && !r.paymentJournal && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-secondary"
                              style={{ padding: '4px 9px', fontSize: 12 }}
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => financeService.recordPayrollPayment(r.id, { bankAccountId: banks[0]?.id }),
                                  `Disbursed Net Salary via Bank & marked ${r.month} PAID`,
                                )
                              }
                            >
                              <CheckCircleIcon size={12} /> Disburse Salary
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
      )}

      {/* TAB 2: INVENTORY RETURNS & STOCK ADJUSTMENTS */}
      {tab === 'inventory' && invDocs && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Purchase &amp; Sales Returns Accounting</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Return # / Date</th>
                    <th>Party &amp; Warehouse</th>
                    <th style={{ textAlign: 'right' }}>Tax Adj</th>
                    <th style={{ textAlign: 'right' }}>Return Total</th>
                    <th>GL Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(invDocs.purchaseReturns || []).map((pr: any) => (
                    <tr key={`pr-${pr.id}`}>
                      <td>PURCHASE RETURN</td>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{pr.returnNumber}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{new Date(pr.returnDate).toLocaleDateString('en-IN')}</div>
                      </td>
                      <td>{pr.supplier?.supplierName} ({pr.warehouse?.name})</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(pr.taxAdjustmentAmt)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(pr.totalReturnAmount)}</td>
                      <td>
                        <span className={`erp-badge ${pr.postedJournal ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {pr.postedJournal ? pr.postedJournal.journalNumber : pr.status}
                        </span>
                      </td>
                      <td>
                        {!pr.postedJournal && pr.status === 'APPROVED_POSTED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => financeService.postInventoryPurchaseReturn(pr.id),
                                `Posted Purchase Return ${pr.returnNumber} to GL`,
                              )
                            }
                          >
                            Post Debit Note
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(invDocs.salesReturns || []).map((sr: any) => (
                    <tr key={`sr-${sr.id}`}>
                      <td>SALES RETURN</td>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{sr.returnNumber}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{new Date(sr.returnDate).toLocaleDateString('en-IN')}</div>
                      </td>
                      <td>
                        {sr.customer?.organization?.name || sr.customer?.customerCode} ({sr.warehouse?.name})
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatInr(sr.taxAdjustmentAmt)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(sr.totalReturnAmount)}</td>
                      <td>
                        <span className={`erp-badge ${sr.postedJournal ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {sr.postedJournal ? sr.postedJournal.journalNumber : sr.status}
                        </span>
                      </td>
                      <td>
                        {!sr.postedJournal && sr.status === 'ACCEPTED_POSTED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => financeService.postInventorySalesReturn(sr.id),
                                `Posted Sales Return ${sr.returnNumber} Credit Note to GL`,
                              )
                            }
                          >
                            Post Credit Note
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Approved Stock Adjustments &amp; Write-Offs GL</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Adjustment #</th>
                    <th>Type / Warehouse</th>
                    <th>Reason</th>
                    <th style={{ textAlign: 'right' }}>Valuation Impact</th>
                    <th>GL Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(invDocs.stockAdjustments || []).map((a: any) => (
                    <tr key={a.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{a.adjustmentNumber}</td>
                      <td>{a.adjustmentType} • {a.warehouse?.name}</td>
                      <td>{a.reason}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(a.valueDelta)}</td>
                      <td>
                        <span className={`erp-badge ${a.postedJournal ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {a.postedJournal ? a.postedJournal.journalNumber : a.status}
                        </span>
                      </td>
                      <td>
                        {!a.postedJournal && a.status === 'APPROVED_POSTED' && Number(a.valueDelta) !== 0 && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => financeService.postInventoryStockAdjustment(a.id),
                                `Posted Stock Adjustment ${a.adjustmentNumber} to GL`,
                              )
                            }
                          >
                            Post Valuation GL
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VALUATION & COGS */}
      {tab === 'valuation' && valuation && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            Inventory Valuation ({valuation.valuationMethod}) vs General Ledger &amp; COGS Recognition
          </h3>
          <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
            <div className="erp-stat-card">
              <div className="erp-stat-header">FIFO Layers Value</div>
              <div className="erp-stat-value">{formatInr(valuation.fifoValuationValue)}</div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header">Weighted Avg Value</div>
              <div className="erp-stat-value">{formatInr(valuation.wacValuationValue)}</div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header">Dispatch COGS Pool</div>
              <div className="erp-stat-value">{formatInr(valuation.dispatchMovementsTotalValue)}</div>
              <div className="erp-stat-footer">{valuation.dispatchMovementsCount} SALES_DISPATCH_OUT entries</div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () => financeService.postInventoryCogsBatch(cogsForm),
                `Posted Inventory COGS batch for ${cogsForm.periodCode}`,
              );
            }}
            style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', marginBottom: 16 }}
          >
            <div className="hrm-form-field">
              <label className="hrm-form-label">Period Code (e.g. 2026-12)</label>
              <input className="hrm-form-control" required value={cogsForm.periodCode} onChange={(e) => setCogsForm({ ...cogsForm, periodCode: e.target.value })} />
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Posting Date</label>
              <input type="date" className="hrm-form-control" required value={cogsForm.postingDate} onChange={(e) => setCogsForm({ ...cogsForm, postingDate: e.target.value })} />
            </div>
            <button type="submit" className="erp-btn erp-btn-primary" disabled={busy}>
              Post Periodic COGS Journal (Dr COGS / Cr Inventory)
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: CRM / BRANCH / DEPT RECONCILIATION */}
      {tab === 'crm' && crmRecon && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Unified Branch Profitability, Warehouses &amp; Headcount</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th>State</th>
                    <th style={{ textAlign: 'right' }}>HRM Staff</th>
                    <th style={{ textAlign: 'right' }}>Warehouses</th>
                    <th style={{ textAlign: 'right' }}>GL Revenue</th>
                    <th style={{ textAlign: 'right' }}>GL Expenses</th>
                    <th style={{ textAlign: 'right' }}>Net Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {(crmRecon.branches || []).map((b: any) => (
                    <tr key={b.branchId}>
                      <td style={{ fontWeight: 700 }}>{b.branchCode} — {b.branchName}</td>
                      <td>{b.state}</td>
                      <td style={{ textAlign: 'right' }}>{b.employeeCount}</td>
                      <td style={{ textAlign: 'right' }}>{b.warehouseCount}</td>
                      <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(b.postedRevenue)}</td>
                      <td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(b.postedExpenses)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(b.netContribution)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Unified CRM Customer Sales vs Finance Receivables</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>GSTIN</th>
                    <th style={{ textAlign: 'right' }}>Inventory Sales Total</th>
                    <th style={{ textAlign: 'right' }}>Finance AR Billed</th>
                    <th style={{ textAlign: 'right' }}>AR Outstanding</th>
                    <th style={{ textAlign: 'right' }}>Unposted Sync Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {(crmRecon.crmCustomers || []).map((c: any) => (
                    <tr key={c.customerId}>
                      <td style={{ fontWeight: 600 }}>{c.customerName} ({c.customerCode})</td>
                      <td style={{ fontFamily: 'monospace' }}>{c.gstin || '—'}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(c.inventorySalesTotal)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(c.financeReceivableBilled)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.financeOutstanding)}</td>
                      <td style={{ textAlign: 'right', color: Number(c.unpostedDelta || 0) === 0 ? '#047857' : '#d97706' }}>
                        {formatInr(c.unpostedDelta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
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
