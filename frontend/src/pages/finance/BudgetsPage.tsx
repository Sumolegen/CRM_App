import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinApprovalRequest,
  type FinApprovalWorkflowRule,
  type FinBudget,
  type FinChartOfAccount,
  type FinFiscalYear,
  type SharedLookups,
} from '../../types/finance.types';
import { CheckCircleIcon, PlusIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

export type BudgetTab =
  | 'annual'
  | 'department'
  | 'branch'
  | 'allocation'
  | 'approval'
  | 'variance';

export const BudgetsPage: React.FC<{ initialTab?: BudgetTab }> = ({
  initialTab = 'annual',
}) => {
  const [tab, setTab] = useState<BudgetTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [budgets, setBudgets] = useState<FinBudget[]>([]);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [coaList, setCoaList] = useState<FinChartOfAccount[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);
  const [approvalRules, setApprovalRules] = useState<FinApprovalWorkflowRule[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<FinApprovalRequest[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>('');
  const [variance, setVariance] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [budgetForm, setBudgetForm] = useState({
    name: '',
    budgetScope: 'ANNUAL',
    budgetType: 'EXPENSE',
    fiscalYearId: '',
    branchId: '',
    departmentId: '',
    costCenterId: '',
    accountId: '',
    allocatedAmt: '',
    notes: '',
  });

  const loadVariance = useCallback(async (id: string) => {
    if (!id) {
      setVariance(null);
      return;
    }
    try {
      const res = await financeService.getBudgetVariance(id);
      setVariance(res);
    } catch {
      setVariance(null);
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [bdgRes, fyRes, coaRes, lkpRes, rulesRes, reqRes] = await Promise.all([
        financeService.getBudgets(),
        financeService.getFiscalYears(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
        financeService.getSharedLookups(),
        financeService.getApprovalRules(),
        financeService.getApprovalRequests(),
      ]);
      const list = bdgRes.data || [];
      setBudgets(list);
      setFiscalYears(fyRes.data || []);
      setCoaList((coaRes.data || []).filter((a) => a.isPostable));
      setLookups(lkpRes);
      setApprovalRules(rulesRes.data || []);
      setApprovalRequests(reqRes.data || []);

      if (fyRes.data?.length && !budgetForm.fiscalYearId) {
        setBudgetForm((p) => ({ ...p, fiscalYearId: fyRes.data[0].id }));
      }
      if (coaRes.data?.length && !budgetForm.accountId) {
        const exp = coaRes.data.find((a) => a.classification === 'EXPENSE') || coaRes.data[0];
        setBudgetForm((p) => ({ ...p, accountId: exp.id }));
      }

      const activeId = selectedBudgetId || list[0]?.id || '';
      if (activeId) {
        setSelectedBudgetId(activeId);
        await loadVariance(activeId);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load Budget Management data');
    } finally {
      setLoading(false);
    }
  }, [budgetForm.fiscalYearId, budgetForm.accountId, selectedBudgetId, loadVariance]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createBudget({
        name: budgetForm.name.trim(),
        budgetScope: budgetForm.budgetScope,
        budgetType: budgetForm.budgetType,
        fiscalYearId: budgetForm.fiscalYearId,
        branchId: budgetForm.branchId || undefined,
        departmentId: budgetForm.departmentId || undefined,
        costCenterId: budgetForm.costCenterId || undefined,
        notes: budgetForm.notes || undefined,
        submitForApproval: true,
        entries: [{ accountId: budgetForm.accountId, allocatedAmt: Number(budgetForm.allocatedAmt) }],
      });
      setSuccess(`Created budget '${created.budgetCode}' (${formatInr(created.totalAmount)})`);
      setShowCreateModal(false);
      setSelectedBudgetId(created.id);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create budget');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: BudgetTab; label: string }> = [
    { id: 'annual', label: 'Annual Budget' },
    { id: 'department', label: 'Department Budget' },
    { id: 'branch', label: 'Branch Budget' },
    { id: 'allocation', label: 'Budget Allocation & Revision' },
    { id: 'approval', label: 'Approvals & Governance' },
    { id: 'variance', label: 'Budget vs Actual' },
  ];

  const filteredBudgets =
    tab === 'department'
      ? budgets.filter((b) => b.budgetScope === 'DEPARTMENT')
      : tab === 'branch'
        ? budgets.filter((b) => b.budgetScope === 'BRANCH')
        : budgets;

  return (
    <FinanceLayout
      title="Budget Management & Financial Approvals"
      subtitle="Annual, Department & Branch Budgets, Revisions, Central Approval Workflows & Live Budget vs Actual Variance"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setShowCreateModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>Create Budget</span>
          </button>
        </div>
      }
    >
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

      {/* BUDGET LISTS */}
      {(tab === 'annual' || tab === 'department' || tab === 'branch' || tab === 'allocation') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            {tab === 'department'
              ? 'Department Budgets'
              : tab === 'branch'
                ? 'Branch Budgets'
                : tab === 'allocation'
                  ? 'Budget Allocations & Revisions'
                  : 'Annual & Master Budgets'}
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code / Name</th>
                  <th>Scope / Type</th>
                  <th>FY / Org Entity</th>
                  <th style={{ textAlign: 'right' }}>Total Budget</th>
                  <th>Rev #</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBudgets.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.budgetCode}</div>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{b.name}</div>
                    </td>
                    <td>{b.budgetScope} • {b.budgetType}</td>
                    <td>
                      {b.fiscalYear?.code} • {b.department?.name || b.branch?.name || b.costCenter?.name || 'Company-Wide'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(b.totalAmount)}</td>
                    <td>v{b.revisionNumber}</td>
                    <td>
                      <span className={`erp-badge ${b.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            setSelectedBudgetId(b.id);
                            await loadVariance(b.id);
                            setTab('variance');
                          }}
                        >
                          View Variance
                        </button>
                        {b.entries && b.entries.length > 0 && b.status !== 'ARCHIVED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              const first = b.entries![0];
                              const val = window.prompt(
                                `Enter revised amount for ${first.account?.name || 'primary line'} (current total ${b.totalAmount}):`,
                                String(first.revisedAmt ?? first.allocatedAmt),
                              );
                              if (!val || Number.isNaN(Number(val))) return;
                              const nextEntries = b.entries!.map((e, idx) => ({
                                accountId: e.accountId,
                                periodNumber: e.periodNumber ?? undefined,
                                allocatedAmt: Number(e.allocatedAmt),
                                revisedAmt: idx === 0 ? Number(val) : e.revisedAmt !== null && e.revisedAmt !== undefined ? Number(e.revisedAmt) : undefined,
                              }));
                              await financeService.reviseBudget(b.id, { entries: nextEntries });
                              setSuccess(`Revised budget '${b.budgetCode}'`);
                              await loadAll();
                            }}
                          >
                            Revise
                          </button>
                        )}
                        {b.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveBudget(b.id);
                                setSuccess(`Approved budget '${b.budgetCode}'`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message);
                              }
                            }}
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* APPROVALS & WORKFLOW RULES */}
      {tab === 'approval' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Maker-Checker Approval Workflow Policies</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Entity Type</th>
                    <th>Require Approval</th>
                    <th>Enforce Maker-Checker</th>
                    <th style={{ textAlign: 'right' }}>Threshold (INR)</th>
                    <th>Approver Role</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {approvalRules.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 700 }}>{r.entityType}</td>
                      <td>{r.requireApproval ? 'Yes' : 'No'}</td>
                      <td>{r.enforceMakerCheck ? 'Enforced' : 'Bypassed'}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.thresholdAmount)}</td>
                      <td>{r.approverRoleName}</td>
                      <td>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            await financeService.upsertApprovalRule({
                              entityType: r.entityType,
                              requireApproval: r.requireApproval,
                              enforceMakerCheck: !r.enforceMakerCheck,
                              thresholdAmount: Number(r.thresholdAmount),
                              approverRoleName: r.approverRoleName,
                            });
                            setSuccess(`Toggled Maker-Checker for ${r.entityType}`);
                            await loadAll();
                          }}
                        >
                          Toggle Maker-Check
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Central Financial Approval Requests Log</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Document #</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {approvalRequests.map((req) => (
                    <tr key={req.id}>
                      <td style={{ fontWeight: 700 }}>{req.entityType}</td>
                      <td style={{ fontFamily: 'monospace' }}>{req.documentNumber}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(req.amount)}</td>
                      <td>
                        <span className={`erp-badge ${req.status === 'APPROVED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {req.status}
                        </span>
                      </td>
                      <td>
                        {req.status === 'PENDING' && req.entityType === 'BUDGET' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveBudget(req.entityId);
                                setSuccess(`Approved budget ${req.documentNumber}`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message);
                              }
                            }}
                          >
                            <CheckCircleIcon size={12} /> Approve Budget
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

      {/* BUDGET VS ACTUAL VARIANCE */}
      {tab === 'variance' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Budget vs Actual Variance Analysis</h3>
            <select
              className="hrm-form-control"
              style={{ maxWidth: 320 }}
              value={selectedBudgetId}
              onChange={(e) => {
                setSelectedBudgetId(e.target.value);
                loadVariance(e.target.value);
              }}
            >
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>{b.budgetCode} — {b.name}</option>
              ))}
            </select>
          </div>

          {variance && (
            <>
              <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
                <div className="erp-stat-card">
                  <div className="erp-stat-header">Total Budgeted</div>
                  <div className="erp-stat-value">{formatInr(variance.summary?.totalBudgeted)}</div>
                </div>
                <div className="erp-stat-card">
                  <div className="erp-stat-header">Posted GL Actuals</div>
                  <div className="erp-stat-value">{formatInr(variance.summary?.totalActual)}</div>
                </div>
                <div className="erp-stat-card">
                  <div className="erp-stat-header">Remaining Variance</div>
                  <div className="erp-stat-value" style={{ color: Number(variance.summary?.totalVariance || 0) >= 0 ? '#047857' : '#dc2626' }}>
                    {formatInr(variance.summary?.totalVariance)}
                  </div>
                </div>
                <div className="erp-stat-card">
                  <div className="erp-stat-header">Utilization %</div>
                  <div className="erp-stat-value">{variance.summary?.utilizationPct ?? 0}%</div>
                </div>
              </div>

              <div className="erp-table-responsive">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th style={{ textAlign: 'right' }}>Budgeted</th>
                      <th style={{ textAlign: 'right' }}>Posted Actuals</th>
                      <th style={{ textAlign: 'right' }}>Variance</th>
                      <th style={{ textAlign: 'right' }}>Utilization %</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(variance.lines || []).map((l: any) => (
                      <tr key={l.entryId}>
                        <td>{l.accountCode} - {l.accountName}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(l.effectiveBudgetAmount)}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(l.actualAmount)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(l.varianceAmount)}</td>
                        <td style={{ textAlign: 'right' }}>{l.utilizationPct}%</td>
                        <td>
                          <span className={`erp-badge ${l.status === 'OVER_BUDGET' ? 'erp-badge-amber' : 'erp-badge-emerald'}`}>
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* CREATE BUDGET MODAL */}
      {showCreateModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Create Budget Plan</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowCreateModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleCreateBudget} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Budget Title *</label>
                        <input className="hrm-form-control" required value={budgetForm.name} onChange={(e) => setBudgetForm({ ...budgetForm, name: e.target.value })} placeholder="FY 2026-27 Operations Budget" />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Scope</label>
                        <select className="hrm-form-control" value={budgetForm.budgetScope} onChange={(e) => setBudgetForm({ ...budgetForm, budgetScope: e.target.value })}>
                          <option value="ANNUAL">ANNUAL</option>
                          <option value="DEPARTMENT">DEPARTMENT</option>
                          <option value="BRANCH">BRANCH</option>
                          <option value="COST_CENTRE">COST_CENTRE</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Fiscal Year *</label>
                        <select className="hrm-form-control" required value={budgetForm.fiscalYearId} onChange={(e) => setBudgetForm({ ...budgetForm, fiscalYearId: e.target.value })}>
                          {fiscalYears.map((fy) => <option key={fy.id} value={fy.id}>{fy.code}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Department</label>
                        <select className="hrm-form-control" value={budgetForm.departmentId} onChange={(e) => setBudgetForm({ ...budgetForm, departmentId: e.target.value })}>
                          <option value="">All Departments</option>
                          {(lookups?.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select className="hrm-form-control" value={budgetForm.branchId} onChange={(e) => setBudgetForm({ ...budgetForm, branchId: e.target.value })}>
                          <option value="">All Branches</option>
                          {(lookups?.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Target COA Account *</label>
                        <select className="hrm-form-control" required value={budgetForm.accountId} onChange={(e) => setBudgetForm({ ...budgetForm, accountId: e.target.value })}>
                          {coaList.map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Allocated Budget (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={budgetForm.allocatedAmt} onChange={(e) => setBudgetForm({ ...budgetForm, allocatedAmt: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Create Budget</button>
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
