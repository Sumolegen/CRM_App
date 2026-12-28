import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmExpense } from '../../../types/hrm.types';
import { formatInr } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckIcon,
  XIcon,
  FileTextIcon,
  ClockIcon,
  CheckCircleIcon,
  DollarSignIcon,
  EyeIcon,
  ExternalLinkIcon,
} from '../../../components/common/Icons';

const getInitials = (name?: string | null) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<HrmExpense[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [viewingExp, setViewingExp] = useState<any | null>(null);
  const [newExp, setNewExp] = useState({
    employeeId: '',
    title: '',
    category: 'Travel',
    amount: '',
    notes: '',
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) setError(null);
      const [expRes, empRes] = await Promise.all([
        hrmService.getExpenses(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setExpenses(Array.isArray(expRes?.data) ? expRes.data : []);
      setEmployees(Array.isArray((empRes as any)?.data) ? (empRes as any).data : []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.createExpense({
        employeeId: newExp.employeeId,
        title: newExp.title.trim(),
        category: newExp.category,
        amount: Number(newExp.amount) || 0,
        notes: newExp.notes.trim() || undefined,
      });
      setSuccess('Expense claim submitted successfully');
      setShowModal(false);
      setNewExp({ employeeId: '', title: '', category: 'Travel', amount: '', notes: '' });
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit expense claim'));
    } finally {
      setModalLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    if (actionLoading) return;
    try {
      setActionLoading(id);
      setError(null);
      await hrmService.approveExpense(id);
      setSuccess('Expense claim approved');
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to approve expense'));
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e: any) => {
      const title = String(e?.title || e?.merchant || e?.claimNumber || '').toLowerCase();
      const emp = String(e?.employeeName || e?.employeeId || '').toLowerCase();
      const cat = String(e?.category || '').toLowerCase();
      const matchesQ = !q || title.includes(q) || emp.includes(q) || cat.includes(q);
      const matchesS = statusFilter === 'ALL' || e?.status === statusFilter;
      return matchesQ && matchesS;
    });
  }, [expenses, search, statusFilter]);

  const pendingCount = useMemo(
    () => expenses.filter((e) => e?.status === 'PENDING').length,
    [expenses],
  );
  const approvedCount = useMemo(
    () => expenses.filter((e) => e?.status === 'APPROVED').length,
    [expenses],
  );
  const totalAmount = useMemo(
    () => expenses.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0),
    [expenses],
  );

  return (
    <HrmLayout
      title="Expense Claims & Reimbursements"
      activeTab="expenses"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setNewExp((prev) => ({ ...prev, employeeId: prev.employeeId || employees[0]?.id || '' }));
              setShowModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Submit Claim</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading || actionLoading !== null}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* KPI Summary Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Claims</span>
            <span className="hrm-kpi-icon-box">
              <FileTextIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{expenses.length}</div>
          <div className="hrm-kpi-sub">All reimbursement requests</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Pending Review</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{pendingCount}</div>
          <div className="hrm-kpi-sub">Awaiting approval</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Approved Claims</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{approvedCount}</div>
          <div className="hrm-kpi-sub">Cleared for payout</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Value</span>
            <span className="hrm-kpi-icon-box">
              <DollarSignIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{formatInr(totalAmount)}</div>
          <div className="hrm-kpi-sub">Cumulative claim amount</div>
        </div>
      </div>

      {/* Unified Search & Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search expenses by title, staff or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search expenses"
          />
          {search && (
            <button
              type="button"
              className="hrm-search-clear-btn"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </div>

        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <span className="hrm-count-pill">{filtered.length} claims</span>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Claim Title</th>
                <th>Staff</th>
                <th>Category</th>
                <th className="is-right">Amount</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    Loading expense claims...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    No expense claims found.
                  </td>
                </tr>
              ) : (
                filtered.map((e: any) => {
                  const displayTitle = e?.title || e?.merchant || e?.claimNumber || 'Expense Claim';
                  const displayStaff = e?.employeeName || e?.employeeId || 'Unknown';
                  const amount = Number(e?.amount) || 0;
                  return (
                    <tr key={e.id}>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{displayTitle}</span>
                          {e?.claimNumber && (
                            <span className="hrm-contact-phone">{e.claimNumber}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(displayStaff)}
                          </span>
                          <span className="hrm-emp-name">{displayStaff}</span>
                        </div>
                      </td>
                      <td>
                        <span className="hrm-type-badge">{e?.category || 'OTHER'}</span>
                      </td>
                      <td className="is-right">
                        <span className="hrm-salary-val" style={{ color: '#059669' }}>
                          {formatInr(amount)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            e?.status === 'APPROVED'
                              ? 'is-active'
                              : e?.status === 'REJECTED'
                                ? 'is-terminated'
                                : 'is-leave'
                          }`}
                        >
                          {e?.status || 'PENDING'}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {e?.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleApprove(e.id)}
                              disabled={actionLoading !== null}
                              className="erp-btn-icon erp-btn-icon-primary"
                              title={actionLoading === e.id ? 'Approving...' : 'Approve'}
                              aria-label="Approve claim"
                              style={{ width: 30, height: 30 }}
                            >
                              <CheckIcon size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewingExp(e)}
                            className="erp-btn-icon"
                            title="View Claim Details"
                            aria-label="View claim details"
                            style={{ width: 30, height: 30 }}
                          >
                            <EyeIcon size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Toast Feedback */}
      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss notification"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}

      {/* View Expense Claim Details Modal */}
      {viewingExp &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingExp(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(viewingExp?.employeeName || viewingExp?.employeeId)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {viewingExp?.title || viewingExp?.merchant || viewingExp?.claimNumber || 'Expense Claim'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>{viewingExp?.claimNumber || viewingExp?.id}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewingExp(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-form-grid-2">
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Employee</span>
                    <span className="hrm-emp-name">
                      {viewingExp?.employeeName || viewingExp?.employeeId || 'Unknown'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Status</span>
                    <span
                      className={`hrm-status-pill ${
                        viewingExp?.status === 'APPROVED'
                          ? 'is-active'
                          : viewingExp?.status === 'REJECTED'
                            ? 'is-terminated'
                            : 'is-leave'
                      }`}
                      style={{ width: 'fit-content', marginTop: 2 }}
                    >
                      {viewingExp?.status || 'PENDING'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Category</span>
                    <span className="hrm-type-badge" style={{ width: 'fit-content', marginTop: 2 }}>
                      {viewingExp?.category || 'OTHER'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Amount</span>
                    <span className="hrm-salary-val" style={{ color: '#059669' }}>
                      {formatInr(Number(viewingExp?.amount) || 0)}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Claim Date</span>
                    <span className="hrm-emp-name">{viewingExp?.date || '—'}</span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Merchant</span>
                    <span className="hrm-emp-name">
                      {viewingExp?.merchant || viewingExp?.title || '—'}
                    </span>
                  </div>
                </div>
                {viewingExp?.notes && (
                  <div className="hrm-lifecycle-note" style={{ marginTop: 14 }}>
                    {viewingExp.notes}
                  </div>
                )}
                {viewingExp?.receiptUrl && (
                  <div style={{ marginTop: 14 }}>
                    <a
                      href={viewingExp.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="erp-btn erp-btn-sm erp-btn-secondary"
                    >
                      <ExternalLinkIcon size={13} />
                      <span>Open Receipt</span>
                    </a>
                  </div>
                )}
              </div>
              <div className="hrm-edit-footer">
                {viewingExp?.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    className="erp-btn erp-btn-primary"
                    onClick={async () => {
                      const id = viewingExp.id;
                      await handleApprove(id);
                      setViewingExp((prev: any) =>
                        prev && prev.id === id ? { ...prev, status: 'APPROVED' } : prev,
                      );
                    }}
                  >
                    <CheckIcon size={14} />
                    <span>{actionLoading === viewingExp.id ? 'Approving...' : 'Approve Claim'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingExp(null)}
                  className="erp-btn erp-btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Submit Expense Claim Modal */}
      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <DollarSignIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Submit Expense Claim</h2>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Employee *</label>
                      {employees.length > 0 ? (
                        <select
                          className="hrm-form-control"
                          required
                          value={newExp.employeeId}
                          onChange={(e) => setNewExp({ ...newExp, employeeId: e.target.value })}
                        >
                          <option value="">Select Employee</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.firstName} {emp.lastName} ({emp.employeeNumber})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          placeholder="e.g. EMP-1001"
                          value={newExp.employeeId}
                          onChange={(e) => setNewExp({ ...newExp, employeeId: e.target.value })}
                          className="hrm-form-control"
                        />
                      )}
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Claim Title *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Client Dinner / Flight to Bengaluru"
                        value={newExp.title}
                        onChange={(e) => setNewExp({ ...newExp, title: e.target.value })}
                        className="hrm-form-control"
                      />
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select
                          value={newExp.category}
                          onChange={(e) => setNewExp({ ...newExp, category: e.target.value })}
                          className="hrm-form-control"
                        >
                          <option value="Travel">Travel</option>
                          <option value="Meals">Meals</option>
                          <option value="Lodging">Lodging</option>
                          <option value="Supplies">Supplies</option>
                          <option value="Equipment">Equipment</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Amount (₹) *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          placeholder="0.00"
                          value={newExp.amount}
                          onChange={(e) => setNewExp({ ...newExp, amount: e.target.value })}
                          className="hrm-form-control"
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Notes</label>
                      <textarea
                        className="hrm-form-textarea"
                        placeholder="Optional claim details or receipt reference..."
                        value={newExp.notes}
                        onChange={(e) => setNewExp({ ...newExp, notes: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    disabled={modalLoading}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Submitting...' : 'Submit Claim'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </HrmLayout>
  );
};
