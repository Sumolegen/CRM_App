import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinBankAccount,
  type FinChartOfAccount,
  type FinExpense,
  type FinExpenseCategory,
  type FinExpenseClaim,
  type SharedLookups,
} from '../../types/finance.types';
import { CheckCircleIcon, PlusIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

export type ExpenseTab =
  | 'categories'
  | 'entries'
  | 'claims'
  | 'approvals'
  | 'reimbursements'
  | 'travel'
  | 'recurring'
  | 'reports';

export const ExpenseManagementPage: React.FC<{ initialTab?: ExpenseTab }> = ({
  initialTab = 'entries',
}) => {
  const [tab, setTab] = useState<ExpenseTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [categories, setCategories] = useState<FinExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<FinExpense[]>([]);
  const [claims, setClaims] = useState<FinExpenseClaim[]>([]);
  const [report, setReport] = useState<any | null>(null);
  const [coaList, setCoaList] = useState<FinChartOfAccount[]>([]);
  const [banks, setBanks] = useState<FinBankAccount[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    coaAccountId: '',
    defaultGstRate: '18',
    description: '',
    isActive: true,
  });

  const [showExpModal, setShowExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    expenseDate: new Date().toISOString().slice(0, 10),
    categoryId: '',
    branchId: '',
    departmentId: '',
    costCenterId: '',
    amount: '',
    gstAmount: '0',
    tdsAmount: '0',
    paymentMethod: 'BANK_TRANSFER',
    description: '',
    isRecurring: false,
    recurringFrequency: 'MONTHLY',
    submitForApproval: true,
  });

  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({
    employeeId: '',
    claimType: 'BUSINESS',
    claimDate: new Date().toISOString().slice(0, 10),
    claimedAmount: '',
    advanceAdjustedAmt: '0',
    description: '',
    receiptUrl: '',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [catRes, expRes, clmRes, repRes, coaRes, bankRes, lkpRes] = await Promise.all([
        financeService.getExpenseCategories(),
        financeService.getExpenses(),
        financeService.getExpenseClaims(),
        financeService.getExpenseReport(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
        financeService.getBankAccounts(),
        financeService.getSharedLookups(),
      ]);
      setCategories(catRes.data || []);
      setExpenses(expRes.data || []);
      setClaims(clmRes.data || []);
      setReport(repRes);
      setCoaList((coaRes.data || []).filter((a) => a.isPostable));
      setBanks(bankRes.data || []);
      setLookups(lkpRes);
      if (catRes.data?.length && !expForm.categoryId) {
        setExpForm((p) => ({ ...p, categoryId: catRes.data[0].id }));
      }
      if (lkpRes?.employees?.length && !claimForm.employeeId) {
        setClaimForm((p) => ({ ...p, employeeId: lkpRes.employees![0].id }));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load Expense Management data');
    } finally {
      setLoading(false);
    }
  }, [expForm.categoryId, claimForm.employeeId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const saved = await financeService.upsertExpenseCategory({
        ...catForm,
        coaAccountId: catForm.coaAccountId || undefined,
        defaultGstRate: Number(catForm.defaultGstRate || 0),
      });
      setSuccess(`Saved expense category '${saved.name}'`);
      setShowCatModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createExpense({
        ...expForm,
        branchId: expForm.branchId || undefined,
        departmentId: expForm.departmentId || undefined,
        costCenterId: expForm.costCenterId || undefined,
        amount: Number(expForm.amount),
        gstAmount: Number(expForm.gstAmount || 0),
        tdsAmount: Number(expForm.tdsAmount || 0),
      });
      setSuccess(`Recorded expense '${created.expenseNumber}' (${formatInr(created.netPayableAmount)})`);
      setShowExpModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create expense');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createExpenseClaim({
        ...claimForm,
        claimedAmount: Number(claimForm.claimedAmount),
        advanceAdjustedAmt: Number(claimForm.advanceAdjustedAmt || 0),
        receiptUrl: claimForm.receiptUrl.trim() || undefined,
      });
      setSuccess(`Submitted claim '${created.claimNumber}' (${formatInr(created.netRepayableAmount)})`);
      setShowClaimModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to submit employee claim');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: ExpenseTab; label: string }> = [
    { id: 'categories', label: 'Expense Categories' },
    { id: 'entries', label: 'Expense Entries' },
    { id: 'claims', label: 'Employee Claims' },
    { id: 'approvals', label: 'Expense Approvals' },
    { id: 'reimbursements', label: 'Reimbursements' },
    { id: 'travel', label: 'Travel Expenses' },
    { id: 'recurring', label: 'Recurring Expenses' },
    { id: 'reports', label: 'Expense Reports' },
  ];

  const pendingExpenses = expenses.filter((e) => e.status === 'PENDING_APPROVAL' || e.status === 'DRAFT');
  const pendingClaims = claims.filter((c) => c.approvalStatus === 'PENDING_APPROVAL');
  const approvedForReimburse = claims.filter((c) => c.approvalStatus === 'APPROVED');
  const travelClaims = claims.filter((c) => c.claimType === 'TRAVEL');
  const recurringExpenses = expenses.filter((e) => e.isRecurring);

  return (
    <FinanceLayout
      title="Expense Management & Employee Claims"
      subtitle="Indian Business Expenses (GST & TDS), Recurring Bills, HRM-Integrated Reimbursements & Maker-Checker Approvals"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={async () => {
              const res = await financeService.syncHrmExpenses();
              setSuccess(`Synced ${res.syncedCount} HRM expense claim(s)`);
              await loadAll();
            }}
          >
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Sync HRM Expenses</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => {
              setModalError(null);
              setShowClaimModal(true);
            }}
          >
            <PlusIcon size={14} />
            <span>New Employee Claim</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setShowExpModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>Record Expense</span>
          </button>
        </div>
      }
    >
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Posted Business Expenses</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalPostedExpenses)}</div>
          <div className="erp-stat-footer">Input GST: {formatInr(report?.kpis?.totalInputGstOnExpenses)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Reimbursed Claims</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(report?.kpis?.totalReimbursedClaims)}
          </div>
          <div className="erp-stat-footer">Travel claims: {formatInr(report?.kpis?.travelExpensesTotal)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Pending Approvals</div>
          <div className="erp-stat-value" style={{ color: '#d97706' }}>
            {report?.kpis?.pendingApprovals ?? 0}
          </div>
          <div className="erp-stat-footer">Maker-Checker controlled</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Recurring Schedules</div>
          <div className="erp-stat-value">{report?.kpis?.recurringTemplates ?? 0}</div>
          <div className="erp-stat-footer">{categories.length} expense categories</div>
        </div>
      </div>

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

      {/* 1. CATEGORIES */}
      {tab === 'categories' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Expense Categories</h3>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => setShowCatModal(true)}>
              <PlusIcon size={14} /> Add Category
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Category Name</th>
                  <th>Mapped COA Ledger</th>
                  <th style={{ textAlign: 'right' }}>Default GST %</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.code}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.coaAccount ? `${c.coaAccount.code} - ${c.coaAccount.name}` : '—'}</td>
                    <td style={{ textAlign: 'right' }}>{c.defaultGstRate}%</td>
                    <td><span className="erp-badge erp-badge-emerald">{c.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2 & 7. EXPENSE ENTRIES / RECURRING */}
      {(tab === 'entries' || tab === 'recurring') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            {tab === 'recurring' ? 'Recurring Expense Schedules' : 'Expense Entries & Bills'}
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Expense # / Date</th>
                  <th>Category &amp; Branch</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Base / GST / TDS</th>
                  <th style={{ textAlign: 'right' }}>Net Payable</th>
                  <th>Status / GL</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'recurring' ? recurringExpenses : expenses).map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{e.expenseNumber}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {new Date(e.expenseDate).toLocaleDateString('en-IN')}
                        {e.isRecurring && e.nextDueDate ? ` • Next: ${new Date(e.nextDueDate).toLocaleDateString('en-IN')}` : ''}
                      </div>
                    </td>
                    <td>
                      <div>{e.category?.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{e.branch?.name || e.department?.name || 'HQ'}</div>
                    </td>
                    <td>{e.description}</td>
                    <td style={{ textAlign: 'right', fontSize: 12 }}>
                      {formatInr(e.amount)} / +{formatInr(e.gstAmount)} / -{formatInr(e.tdsAmount)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(e.netPayableAmount)}</td>
                    <td>
                      <span className={`erp-badge ${e.status === 'POSTED' ? 'erp-badge-emerald' : e.status === 'REJECTED' ? 'erp-badge-amber' : 'erp-badge-blue'}`}>
                        {e.status}
                      </span>
                      {e.journal && <div style={{ fontSize: 11 }}>{e.journal.journalNumber}</div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {(e.status === 'PENDING_APPROVAL' || e.status === 'DRAFT') && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveAndPostExpense(e.id);
                                setSuccess(`Approved & posted ${e.expenseNumber}`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message || 'Approval blocked');
                              }
                            }}
                          >
                            Approve &amp; Post
                          </button>
                        )}
                        {e.isRecurring && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              const next = await financeService.generateRecurringExpense(e.id);
                              setSuccess(`Generated next recurring bill '${next.expenseNumber}'`);
                              await loadAll();
                            }}
                          >
                            Generate Next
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

      {/* 3, 5, 6. EMPLOYEE CLAIMS / REIMBURSEMENTS / TRAVEL */}
      {(tab === 'claims' || tab === 'reimbursements' || tab === 'travel') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            {tab === 'reimbursements'
              ? 'Approved Employee Reimbursements Queue'
              : tab === 'travel'
                ? 'Business Travel Expense Claims'
                : 'Employee Expense Claims (HRM Integrated)'}
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Claim # / Date</th>
                  <th>Employee</th>
                  <th>Type / Description</th>
                  <th style={{ textAlign: 'right' }}>Claimed / Adv Adj</th>
                  <th style={{ textAlign: 'right' }}>Net Repayable</th>
                  <th>Approval / Payout</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'reimbursements' ? approvedForReimburse : tab === 'travel' ? travelClaims : claims).map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.claimNumber}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{new Date(c.claimDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>
                      {c.employee ? `${c.employee.firstName} ${c.employee.lastName} (${c.employee.employeeNumber})` : c.employeeId}
                    </td>
                    <td>
                      <strong>{c.claimType}</strong> — {c.description}
                    </td>
                    <td style={{ textAlign: 'right', fontSize: 12 }}>
                      {formatInr(c.claimedAmount)} / -{formatInr(c.advanceAdjustedAmt)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.netRepayableAmount)}</td>
                    <td>
                      <span className={`erp-badge ${c.approvalStatus === 'REIMBURSED' || c.approvalStatus === 'APPROVED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {c.approvalStatus}
                      </span>
                      <div style={{ fontSize: 11 }}>{c.reimbursementStatus}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {c.approvalStatus === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveExpenseClaim(c.id);
                                setSuccess(`Approved claim '${c.claimNumber}'`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message || 'Approval blocked');
                              }
                            }}
                          >
                            Approve
                          </button>
                        )}
                        {c.approvalStatus === 'APPROVED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              await financeService.reimburseExpenseClaim(c.id, { bankAccountId: banks[0]?.id });
                              setSuccess(`Reimbursed '${c.claimNumber}' & posted GL payment`);
                              await loadAll();
                            }}
                          >
                            Disburse &amp; Post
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

      {/* 4. APPROVALS QUEUE */}
      {tab === 'approvals' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Pending Expense &amp; Claim Approvals (Maker-Checker)</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Doc #</th>
                  <th>Kind</th>
                  <th>Summary</th>
                  <th style={{ textAlign: 'right' }}>Net Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingExpenses.map((e) => (
                  <tr key={`e-${e.id}`}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{e.expenseNumber}</td>
                    <td>DIRECT EXPENSE</td>
                    <td>{e.description}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(e.netPayableAmount)}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="erp-btn erp-btn-primary"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={async () => {
                          try {
                            await financeService.approveAndPostExpense(e.id);
                            setSuccess(`Approved & posted ${e.expenseNumber}`);
                            await loadAll();
                          } catch (err: any) {
                            setError(err?.message);
                          }
                        }}
                      >
                        <CheckCircleIcon size={12} /> Approve &amp; Post
                      </button>
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={async () => {
                          const r = window.prompt('Rejection reason:');
                          if (!r) return;
                          await financeService.rejectExpense(e.id, r);
                          setSuccess(`Rejected ${e.expenseNumber}`);
                          await loadAll();
                        }}
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
                {pendingClaims.map((c) => (
                  <tr key={`c-${c.id}`}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.claimNumber}</td>
                    <td>EMPLOYEE CLAIM</td>
                    <td>{c.description}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.netRepayableAmount)}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="erp-btn erp-btn-primary"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={async () => {
                          try {
                            await financeService.approveExpenseClaim(c.id);
                            setSuccess(`Approved claim ${c.claimNumber}`);
                            await loadAll();
                          } catch (err: any) {
                            setError(err?.message);
                          }
                        }}
                      >
                        <CheckCircleIcon size={12} /> Approve
                      </button>
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={async () => {
                          const r = window.prompt('Rejection reason:');
                          if (!r) return;
                          await financeService.rejectExpenseClaim(c.id, r);
                          setSuccess(`Rejected claim ${c.claimNumber}`);
                          await loadAll();
                        }}
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
                {pendingExpenses.length + pendingClaims.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                      All expense bills &amp; claims have been reviewed.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. REPORTS */}
      {tab === 'reports' && report && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Category-Wise Expense Analysis</h3>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>
              Print Report
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Expense Category</th>
                  <th style={{ textAlign: 'right' }}>Bills</th>
                  <th style={{ textAlign: 'right' }}>Base Amount</th>
                  <th style={{ textAlign: 'right' }}>Input GST</th>
                </tr>
              </thead>
              <tbody>
                {(report.byCategory || []).map((r: any) => (
                  <tr key={r.category}>
                    <td style={{ fontWeight: 600 }}>{r.category}</td>
                    <td style={{ textAlign: 'right' }}>{r.count}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.amount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.gstAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORY MODAL */}
      {showCatModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Expense Category</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowCatModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSaveCategory} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Code *</label>
                        <input className="hrm-form-control" required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} placeholder="EXP-CLOUD" />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Name *</label>
                        <input className="hrm-form-control" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} placeholder="Cloud & SaaS Hosting" />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">COA Ledger</label>
                        <select className="hrm-form-control" value={catForm.coaAccountId} onChange={(e) => setCatForm({ ...catForm, coaAccountId: e.target.value })}>
                          <option value="">Default Expense Ledger</option>
                          {coaList.filter((a) => a.classification === 'EXPENSE').map((a) => (
                            <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Default GST %</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={catForm.defaultGstRate} onChange={(e) => setCatForm({ ...catForm, defaultGstRate: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCatModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Category</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* CREATE EXPENSE MODAL */}
      {showExpModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record Business Expense</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowExpModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleCreateExpense} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category *</label>
                        <select className="hrm-form-control" required value={expForm.categoryId} onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}>
                          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date *</label>
                        <input type="date" required className="hrm-form-control" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Method</label>
                        <select className="hrm-form-control" value={expForm.paymentMethod} onChange={(e) => setExpForm({ ...expForm, paymentMethod: e.target.value })}>
                          <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                          <option value="CASH">CASH</option>
                          <option value="UPI">UPI</option>
                          <option value="PAYABLE">PAYABLE (Accrued)</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Base Amount (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Input GST (INR)</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={expForm.gstAmount} onChange={(e) => setExpForm({ ...expForm, gstAmount: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TDS Deducted (INR)</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={expForm.tdsAmount} onChange={(e) => setExpForm({ ...expForm, tdsAmount: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select className="hrm-form-control" value={expForm.branchId} onChange={(e) => setExpForm({ ...expForm, branchId: e.target.value })}>
                          <option value="">HQ / Unspecified</option>
                          {lookups?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Department</label>
                        <select className="hrm-form-control" value={expForm.departmentId} onChange={(e) => setExpForm({ ...expForm, departmentId: e.target.value })}>
                          <option value="">None</option>
                          {lookups?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cost Centre</label>
                        <select className="hrm-form-control" value={expForm.costCenterId} onChange={(e) => setExpForm({ ...expForm, costCenterId: e.target.value })}>
                          <option value="">None</option>
                          {lookups?.costCenters.map((cc) => <option key={cc.id} value={cc.id}>{cc.code} - {cc.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Description *</label>
                      <input className="hrm-form-control" required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
                    </div>
                    <div className="hrm-form-grid-2">
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={expForm.isRecurring} onChange={(e) => setExpForm({ ...expForm, isRecurring: e.target.checked })} />
                        Recurring Bill Schedule
                      </label>
                      {expForm.isRecurring && (
                        <select className="hrm-form-control" value={expForm.recurringFrequency} onChange={(e) => setExpForm({ ...expForm, recurringFrequency: e.target.value })}>
                          <option value="MONTHLY">MONTHLY</option>
                          <option value="QUARTERLY">QUARTERLY</option>
                          <option value="YEARLY">YEARLY</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowExpModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Submit Expense</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* EMPLOYEE CLAIM MODAL */}
      {showClaimModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Submit Employee Expense Claim</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowClaimModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleCreateClaim} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">HRM Employee *</label>
                        <select className="hrm-form-control" required value={claimForm.employeeId} onChange={(e) => setClaimForm({ ...claimForm, employeeId: e.target.value })}>
                          {(lookups?.employees || []).map((emp) => (
                            <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.employeeNumber})</option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Claim Type</label>
                        <select className="hrm-form-control" value={claimForm.claimType} onChange={(e) => setClaimForm({ ...claimForm, claimType: e.target.value })}>
                          <option value="BUSINESS">BUSINESS</option>
                          <option value="TRAVEL">TRAVEL</option>
                          <option value="REIMBURSEMENT">REIMBURSEMENT</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Claim Date *</label>
                        <input type="date" required className="hrm-form-control" value={claimForm.claimDate} onChange={(e) => setClaimForm({ ...claimForm, claimDate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Claimed Amount *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={claimForm.claimedAmount} onChange={(e) => setClaimForm({ ...claimForm, claimedAmount: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Advance Adjusted</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={claimForm.advanceAdjustedAmt} onChange={(e) => setClaimForm({ ...claimForm, advanceAdjustedAmt: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Description *</label>
                      <input className="hrm-form-control" required value={claimForm.description} onChange={(e) => setClaimForm({ ...claimForm, description: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowClaimModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Submit Claim</button>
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
