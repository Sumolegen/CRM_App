import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinFiscalYear,
  type FinJournal,
  type SharedLookups,
} from '../../types/finance.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EyeIcon,
  CheckIcon,
  XIcon,
  TrashIcon,
} from '../../components/common/Icons';

interface JournalLineForm {
  accountId: string;
  costCenterId: string;
  description: string;
  debitAmount: string;
  creditAmount: string;
}

const EMPTY_LINES = (): JournalLineForm[] => [
  { accountId: '', costCenterId: '', description: '', debitAmount: '0', creditAmount: '0' },
  { accountId: '', costCenterId: '', description: '', debitAmount: '0', creditAmount: '0' },
];

export const JournalEntriesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [journals, setJournals] = useState<FinJournal[]>([]);
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [fiscalYears, setFiscalYears] = useState<FinFiscalYear[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);
  const [meta, setMeta] = useState<any>({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fyFilter, setFyFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<FinJournal | null>(null);
  const [journalDate, setJournalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [narration, setNarration] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [branchId, setBranchId] = useState('');
  const [lines, setLines] = useState<JournalLineForm[]>(EMPTY_LINES());

  const [viewing, setViewing] = useState<FinJournal | null>(null);
  const [reverseTarget, setReverseTarget] = useState<FinJournal | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const loadMaster = useCallback(async () => {
    const [coaRes, fyRes, lkRes] = await Promise.all([
      financeService.getChartOfAccounts({ isActive: 'true' }),
      financeService.getFiscalYears(),
      financeService.getSharedLookups().catch(() => null),
    ]);
    setAccounts((coaRes?.data || []).filter((a) => a.isPostable));
    setFiscalYears(fyRes?.data || []);
    setLookups(lkRes);
  }, []);

  const loadJournals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getJournals({
        search: search || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        fiscalYearId: fyFilter || undefined,
        branchId: branchFilter || undefined,
        page,
        limit: 15,
      });
      setJournals(res?.data || []);
      setMeta(res?.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err: any) {
      setError(err?.message || 'Failed to load journal entries');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, fyFilter, branchFilter, page]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadJournals();
  }, [loadJournals]);

  const totalDrPaise = lines.reduce(
    (s, l) => s + Math.round((Number(l.debitAmount || 0) + Number.EPSILON) * 100),
    0,
  );
  const totalCrPaise = lines.reduce(
    (s, l) => s + Math.round((Number(l.creditAmount || 0) + Number.EPSILON) * 100),
    0,
  );
  const isBalanced = totalDrPaise > 0 && totalDrPaise === totalCrPaise;

  const openCreate = () => {
    setEditing(null);
    setModalError(null);
    setJournalDate(new Date().toISOString().slice(0, 10));
    setNarration('');
    setReferenceNumber('');
    setBranchId('');
    setLines(EMPTY_LINES());
    setShowModal(true);
  };

  const openView = async (id: string) => {
    try {
      const detail = await financeService.getJournal(id);
      setViewing(detail);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch journal detail');
    }
  };

  const handleCreateOrSave = async (mode: 'DRAFT' | 'SUBMIT' | 'POST') => {
    if (!isBalanced) {
      setModalError(
        `Debits (${formatInr(totalDrPaise / 100)}) must strictly equal Credits (${formatInr(totalCrPaise / 100)}).`,
      );
      return;
    }
    try {
      setSaving(true);
      setModalError(null);
      const payloadLines = lines.map((l) => ({
        accountId: l.accountId,
        costCenterId: l.costCenterId || null,
        description: l.description || narration,
        debitAmount: Number(l.debitAmount || 0),
        creditAmount: Number(l.creditAmount || 0),
      }));

      if (editing) {
        await financeService.updateDraftJournal(editing.id, {
          journalDate,
          narration,
          referenceNumber: referenceNumber || undefined,
          branchId: branchId || null,
          lines: payloadLines,
        });
        setSuccess(`Updated draft journal '${editing.journalNumber}'`);
      } else {
        const created = await financeService.createJournal({
          journalDate,
          voucherType: 'JOURNAL',
          narration,
          referenceNumber: referenceNumber || undefined,
          branchId: branchId || null,
          submitForApproval: mode === 'SUBMIT',
          postImmediately: mode === 'POST',
          lines: payloadLines,
        });
        setSuccess(
          `Journal '${created.journalNumber}' saved with status ${created.status}`,
        );
      }
      setShowModal(false);
      await loadJournals();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save journal entry');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    actionFn: () => Promise<any>,
    okMsg: string,
  ) => {
    try {
      setError(null);
      await actionFn();
      setSuccess(okMsg);
      await loadJournals();
    } catch (err: any) {
      setError(err?.message || 'Operation failed');
    }
  };

  const handleConfirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    try {
      setSaving(true);
      const res = await financeService.reverseJournal(reverseTarget.id, reverseReason);
      setSuccess(
        `Reversed '${reverseTarget.journalNumber}' via counter-journal '${res?.reversalJournal?.journalNumber}'`,
      );
      setReverseTarget(null);
      setReverseReason('');
      await loadJournals();
    } catch (err: any) {
      setError(err?.message || 'Reversal failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FinanceLayout
      title="Journal Entries (Double-Entry)"
      subtitle="Strict balanced Debit = Credit General Ledger postings, Maker-Checker approvals & counter-reversals"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadJournals}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={openCreate}>
            <PlusIcon size={15} />
            <span>New Journal Entry</span>
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <SearchIcon size={15} style={{ position: 'absolute', left: 12, top: 11, color: '#64748b' }} />
          <input
            className="hrm-form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search journal #, reference or narration..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
        </div>

        <select
          className="hrm-form-control"
          style={{ width: 170 }}
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
          <option value="APPROVED">APPROVED</option>
          <option value="POSTED">POSTED</option>
          <option value="REVERSED">REVERSED</option>
          <option value="REJECTED">REJECTED</option>
        </select>

        <select
          className="hrm-form-control"
          style={{ width: 180 }}
          value={fyFilter}
          onChange={(e) => {
            setPage(1);
            setFyFilter(e.target.value);
          }}
        >
          <option value="">All Financial Years</option>
          {fiscalYears.map((fy) => (
            <option key={fy.id} value={fy.id}>
              {fy.name}
            </option>
          ))}
        </select>

        <select
          className="hrm-form-control"
          style={{ width: 180 }}
          value={branchFilter}
          onChange={(e) => {
            setPage(1);
            setBranchFilter(e.target.value);
          }}
        >
          <option value="">All Branches</option>
          {(lookups?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} - {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Journal #</th>
                <th>Date</th>
                <th>Period</th>
                <th>Source</th>
                <th>Branch</th>
                <th>Narration</th>
                <th style={{ textAlign: 'right' }}>Total Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {journals.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Loading journal entries...' : 'No journal entries found.'}
                  </td>
                </tr>
              ) : (
                journals.map((j) => (
                  <tr key={j.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{j.journalNumber}</td>
                    <td>{new Date(j.journalDate).toLocaleDateString('en-IN')}</td>
                    <td>{j.period?.periodCode || '—'}</td>
                    <td>{j.sourceModule}</td>
                    <td>{j.branch?.code || 'All'}</td>
                    <td>{j.narration}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(j.totalDebit)}</td>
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
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px' }}
                          onClick={() => openView(j.id)}
                          title="Inspect Lines & Audit Trail"
                        >
                          <EyeIcon size={13} />
                        </button>
                        {j.status === 'DRAFT' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() =>
                              handleAction(
                                () => financeService.submitJournal(j.id),
                                `Submitted '${j.journalNumber}' for approval`,
                              )
                            }
                          >
                            Submit
                          </button>
                        )}
                        {j.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() =>
                              handleAction(
                                () => financeService.approveJournal(j.id),
                                `Approved & posted '${j.journalNumber}'`,
                              )
                            }
                          >
                            Approve &amp; Post
                          </button>
                        )}
                        {j.status === 'POSTED' && !j.reversedByJournalId && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() => {
                              setReverseTarget(j);
                              setReverseReason('');
                            }}
                          >
                            Reverse
                          </button>
                        )}
                        {(j.status === 'DRAFT' || j.status === 'CANCELLED') && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', color: '#dc2626' }}
                            onClick={() =>
                              window.confirm(`Delete unposted draft '${j.journalNumber}'?`) &&
                              handleAction(
                                () => financeService.deleteDraftJournal(j.id),
                                `Deleted draft '${j.journalNumber}'`,
                              )
                            }
                          >
                            <TrashIcon size={13} />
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

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>
            Total Journals: <strong>{meta.total || 0}</strong>
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Prev
            </button>
            <span style={{ padding: '6px 10px', fontSize: 13 }}>
              Page {page} / {meta.totalPages || 1}
            </span>
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              disabled={page >= (meta.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create Journal Modal */}
      {showModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 880 }}>
              <div className="hrm-profile-header">
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>New Double-Entry Journal</h2>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                    Enforces Debit = Credit &amp; Open Period Check
                  </p>
                </div>
                <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                {modalError && <div className="hrm-modal-error">{modalError}</div>}
                <div className="hrm-form-stack">
                  <div className="hrm-form-grid-3">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Journal Date *</label>
                      <input
                        type="date"
                        className="hrm-form-control"
                        value={journalDate}
                        onChange={(e) => setJournalDate(e.target.value)}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Reference Number</label>
                      <input
                        className="hrm-form-control"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        placeholder="Bill / Memo #"
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Branch</label>
                      <select
                        className="hrm-form-control"
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                      >
                        <option value="">HQ / Consolidated</option>
                        {(lookups?.branches || []).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} - {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Narration *</label>
                    <input
                      className="hrm-form-control"
                      required
                      value={narration}
                      onChange={(e) => setNarration(e.target.value)}
                      placeholder="Describe accounting purpose"
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <strong>Journal Lines (Debit = Credit)</strong>
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() =>
                          setLines((prev) => [
                            ...prev,
                            { accountId: '', costCenterId: '', description: '', debitAmount: '0', creditAmount: '0' },
                          ])
                        }
                      >
                        + Add Line
                      </button>
                    </div>

                    <div className="erp-table-responsive">
                      <table className="erp-table">
                        <thead>
                          <tr>
                            <th>Account *</th>
                            <th>Cost Centre</th>
                            <th>Line Description</th>
                            <th style={{ width: 130 }}>Debit (INR)</th>
                            <th style={{ width: 130 }}>Credit (INR)</th>
                            <th style={{ width: 40 }} />
                          </tr>
                        </thead>
                        <tbody>
                          {lines.map((line, idx) => (
                            <tr key={idx}>
                              <td>
                                <select
                                  className="hrm-form-control"
                                  value={line.accountId}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, accountId: val } : x)),
                                    );
                                  }}
                                >
                                  <option value="">Select Account...</option>
                                  {accounts.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.code} - {a.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <select
                                  className="hrm-form-control"
                                  value={line.costCenterId}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, costCenterId: val } : x)),
                                    );
                                  }}
                                >
                                  <option value="">None</option>
                                  {(lookups?.costCenters || []).map((cc) => (
                                    <option key={cc.id} value={cc.id}>
                                      {cc.code} - {cc.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  className="hrm-form-control"
                                  value={line.description}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, description: val } : x)),
                                    );
                                  }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="hrm-form-control"
                                  value={line.debitAmount}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLines((prev) =>
                                      prev.map((x, i) =>
                                        i === idx
                                          ? { ...x, debitAmount: val, creditAmount: Number(val) > 0 ? '0' : x.creditAmount }
                                          : x,
                                      ),
                                    );
                                  }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="hrm-form-control"
                                  value={line.creditAmount}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLines((prev) =>
                                      prev.map((x, i) =>
                                        i === idx
                                          ? { ...x, creditAmount: val, debitAmount: Number(val) > 0 ? '0' : x.debitAmount }
                                          : x,
                                      ),
                                    );
                                  }}
                                />
                              </td>
                              <td>
                                {lines.length > 2 && (
                                  <button
                                    type="button"
                                    className="erp-btn erp-btn-secondary"
                                    style={{ padding: '4px 8px', color: '#dc2626' }}
                                    onClick={() =>
                                      setLines((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                  >
                                    ×
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 18, marginTop: 10 }}>
                      <span>Total Debit: <strong>{formatInr(totalDrPaise / 100)}</strong></span>
                      <span>Total Credit: <strong>{formatInr(totalCrPaise / 100)}</strong></span>
                      <span className={`erp-badge ${isBalanced ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {isBalanced ? 'Balanced' : `Diff: ${formatInr((totalDrPaise - totalCrPaise) / 100)}`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  disabled={saving || !isBalanced}
                  onClick={() => handleCreateOrSave('DRAFT')}
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  disabled={saving || !isBalanced}
                  onClick={() => handleCreateOrSave('SUBMIT')}
                >
                  Submit for Approval
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-primary"
                  disabled={saving || !isBalanced}
                  onClick={() => handleCreateOrSave('POST')}
                >
                  <CheckIcon size={14} />
                  <span>{saving ? 'Posting...' : 'Post Now'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Detail Inspection Modal */}
      {viewing &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 820 }}>
              <div className="hrm-profile-header">
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Journal {viewing.journalNumber}</h2>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                    {new Date(viewing.journalDate).toLocaleDateString('en-IN')} • {viewing.status} •{' '}
                    {viewing.fiscalYear?.code} ({viewing.period?.name})
                  </p>
                </div>
                <button type="button" className="erp-modal-close" onClick={() => setViewing(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <p><strong>Narration:</strong> {viewing.narration}</p>
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Cost Centre</th>
                      <th>Description</th>
                      <th style={{ textAlign: 'right' }}>Debit</th>
                      <th style={{ textAlign: 'right' }}>Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewing.entries || []).map((e) => (
                      <tr key={e.id}>
                        <td>{e.account?.code} - {e.account?.name}</td>
                        <td>{e.costCenter?.code || '—'}</td>
                        <td>{e.description || '—'}</td>
                        <td style={{ textAlign: 'right' }}>{Number(e.debitAmount) > 0 ? formatInr(e.debitAmount) : '—'}</td>
                        <td style={{ textAlign: 'right' }}>{Number(e.creditAmount) > 0 ? formatInr(e.creditAmount) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(viewing.auditHistory || []).length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <strong style={{ fontSize: 13 }}>Immutable Audit Trail</strong>
                    <ul style={{ fontSize: 12, color: '#475569', paddingLeft: 18 }}>
                      {viewing.auditHistory?.map((a) => (
                        <li key={a.id}>
                          {new Date(a.createdAt).toLocaleString('en-IN')} — <strong>{a.action}</strong>{' '}
                          by {a.userEmail || a.userName || 'System'}
                          {a.reversalReference ? ` (Reversal: ${a.reversalReference})` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="hrm-edit-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewing(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Reversal Modal */}
      {reverseTarget &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Reverse Journal {reverseTarget.journalNumber}</h2>
                <button type="button" className="erp-modal-close" onClick={() => setReverseTarget(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleConfirmReverse} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  <p style={{ fontSize: 13, color: '#475569' }}>
                    Posted journals are immutable. Confirming will post an automatic counter-reversal
                    entry flipping all debits and credits while keeping complete audit history.
                  </p>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Reason for Reversal *</label>
                    <input
                      className="hrm-form-control"
                      required
                      value={reverseReason}
                      onChange={(e) => setReverseReason(e.target.value)}
                      placeholder="e.g. Incorrect branch / account allocation"
                    />
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setReverseTarget(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Reversing...' : 'Confirm Counter-Reversal'}
                  </button>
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
