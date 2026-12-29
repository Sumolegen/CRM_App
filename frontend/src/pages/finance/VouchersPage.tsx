import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinVoucher,
  type FinVoucherType,
  type SharedLookups,
} from '../../types/finance.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EyeIcon,
  XIcon,
  FileTextIcon,
} from '../../components/common/Icons';

const TYPE_META: Record<FinVoucherType, { title: string; subtitle: string; primaryLabel: string; lineSideLabel: string }> = {
  PAYMENT: {
    title: 'Payment Vouchers',
    subtitle: 'Vendor, expense & statutory payment vouchers posted with automatic Bank/Cash credit & TDS handling',
    primaryLabel: 'Paid From (Bank / Cash Account)',
    lineSideLabel: 'Payable / Expense Account (Debit)',
  },
  RECEIPT: {
    title: 'Receipt Vouchers',
    subtitle: 'Customer & income receipt vouchers debiting Bank/Cash automatically',
    primaryLabel: 'Deposited To (Bank / Cash Account)',
    lineSideLabel: 'Party / Income Account (Credit)',
  },
  CONTRA: {
    title: 'Contra Vouchers',
    subtitle: 'Cash-to-Bank, Bank-to-Cash & inter-account treasury fund transfers',
    primaryLabel: 'Source Bank / Cash Account (Credit)',
    lineSideLabel: 'Destination Bank / Cash Account (Debit)',
  },
  DEBIT_NOTE: {
    title: 'Accounting Debit Notes',
    subtitle: 'Vendor/party adjustment debit notes posted directly into General Ledger',
    primaryLabel: 'Party / Receivable Control Account',
    lineSideLabel: 'Purchase Return / Adjustment Account (Credit)',
  },
  CREDIT_NOTE: {
    title: 'Accounting Credit Notes',
    subtitle: 'Customer allowance / credit adjustment notes posted into General Ledger',
    primaryLabel: 'Party / Payable Control Account',
    lineSideLabel: 'Sales Return / Rebate Account (Debit)',
  },
  JOURNAL: {
    title: 'Journal Vouchers',
    subtitle: 'General non-cash adjustment vouchers',
    primaryLabel: 'Offset Account (Optional)',
    lineSideLabel: 'Target Account',
  },
};

export const VouchersPage: React.FC<{ voucherType?: FinVoucherType }> = ({
  voucherType: initialType = 'PAYMENT',
}) => {
  const [activeType, setActiveType] = useState<FinVoucherType>(initialType);
  useEffect(() => {
    setActiveType(initialType);
  }, [initialType]);

  const [vouchers, setVouchers] = useState<FinVoucher[]>([]);
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [voucherDate, setVoucherDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [primaryAccountId, setPrimaryAccountId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [paymentMode, setPaymentMode] = useState('NEFT');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [narration, setNarration] = useState('');
  const [tdsAmount, setTdsAmount] = useState('0');
  const [branchId, setBranchId] = useState('');
  const [postImmediately, setPostImmediately] = useState(true);
  const [lines, setLines] = useState<Array<{ accountId: string; costCenterId: string; description: string; amount: string }>>([
    { accountId: '', costCenterId: '', description: '', amount: '' },
  ]);

  const [printingVoucher, setPrintingVoucher] = useState<FinVoucher | null>(null);

  const loadMaster = useCallback(async () => {
    const [coaRes, lkRes] = await Promise.all([
      financeService.getChartOfAccounts({ isActive: 'true' }),
      financeService.getSharedLookups().catch(() => null),
    ]);
    const postable = (coaRes?.data || []).filter((a) => a.isPostable);
    setAccounts(postable);
    setLookups(lkRes);
    const defaultBankOrCash = postable.find((a) => a.accountSubType === 'BANK' || a.accountSubType === 'CASH');
    if (defaultBankOrCash && !primaryAccountId) setPrimaryAccountId(defaultBankOrCash.id);
  }, [primaryAccountId]);

  const loadVouchers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await financeService.getVouchers({
        voucherType: activeType,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        search: search || undefined,
      });
      setVouchers(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load vouchers');
    } finally {
      setLoading(false);
    }
  }, [activeType, statusFilter, search]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const meta = TYPE_META[activeType] || TYPE_META.PAYMENT;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createVoucher({
        voucherType: activeType,
        voucherDate,
        primaryAccountId: primaryAccountId || null,
        partyName: partyName || undefined,
        paymentMode: activeType === 'CONTRA' ? 'BANK_TRANSFER' : paymentMode,
        referenceNumber: referenceNumber || undefined,
        chequeNumber: chequeNumber || undefined,
        narration,
        tdsAmount: Number(tdsAmount || 0),
        branchId: branchId || null,
        postImmediately,
        entries: lines.map((l) => ({
          accountId: l.accountId,
          costCenterId: l.costCenterId || null,
          description: l.description || narration,
          amount: Number(l.amount || 0),
        })),
      });
      setSuccess(`Created Voucher '${created.voucherNumber}' (${created.status})`);
      setShowModal(false);
      await loadVouchers();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create voucher');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FinanceLayout
      title={meta.title}
      subtitle={meta.subtitle}
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadVouchers}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setNarration('');
              setPartyName('');
              setReferenceNumber('');
              setTdsAmount('0');
              setLines([{ accountId: '', costCenterId: '', description: '', amount: '' }]);
              setShowModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New {activeType.replace('_', ' ')}</span>
          </button>
        </div>
      }
    >
      {/* Search + Status */}
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <SearchIcon size={15} style={{ position: 'absolute', left: 12, top: 11, color: '#64748b' }} />
          <input
            className="hrm-form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search voucher #, party or reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="hrm-form-control"
          style={{ width: 170 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
          <option value="POSTED">POSTED</option>
          <option value="REVERSED">REVERSED</option>
        </select>
      </div>

      {/* Table */}
      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Voucher #</th>
                <th>Date</th>
                <th>Party / Payee</th>
                <th>Mode / Ref</th>
                <th>Primary Account</th>
                <th style={{ textAlign: 'right' }}>Gross Amount</th>
                <th style={{ textAlign: 'right' }}>TDS / Net</th>
                <th>GL Journal</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Loading vouchers...' : `No ${meta.title.toLowerCase()} recorded yet.`}
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{v.voucherNumber}</td>
                    <td>{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                    <td>{v.partyName || v.narration}</td>
                    <td>{v.paymentMode}{v.referenceNumber ? ` • ${v.referenceNumber}` : ''}</td>
                    <td>{v.primaryAccount ? `${v.primaryAccount.code} - ${v.primaryAccount.name}` : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(v.totalAmount)}</td>
                    <td style={{ textAlign: 'right' }}>
                      {Number(v.tdsAmount) > 0 ? (
                        <div style={{ fontSize: 12 }}>
                          TDS: {formatInr(v.tdsAmount)}
                          <br />
                          <strong>Net: {formatInr(v.netAmount)}</strong>
                        </div>
                      ) : (
                        formatInr(v.netAmount)
                      )}
                    </td>
                    <td>{v.journal?.journalNumber || 'Pending Post'}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          v.status === 'POSTED'
                            ? 'erp-badge-emerald'
                            : v.status === 'REVERSED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px' }}
                          onClick={() => setPrintingVoucher(v)}
                          title="View / Print Voucher"
                        >
                          <EyeIcon size={13} />
                        </button>
                        {v.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveAndPostVoucher(v.id);
                                setSuccess(`Approved & posted voucher '${v.voucherNumber}'`);
                                await loadVouchers();
                              } catch (err: any) {
                                setError(err?.message || 'Approval failed');
                              }
                            }}
                          >
                            Approve &amp; Post
                          </button>
                        )}
                        {v.status === 'POSTED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              const reason = window.prompt(`Reason to reverse '${v.voucherNumber}':`);
                              if (!reason) return;
                              try {
                                await financeService.reverseVoucher(v.id, reason);
                                setSuccess(`Reversed '${v.voucherNumber}'`);
                                await loadVouchers();
                              } catch (err: any) {
                                setError(err?.message || 'Reversal failed');
                              }
                            }}
                          >
                            Reverse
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

      {/* Create Voucher Modal */}
      {showModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 820 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Create {meta.title.slice(0, -1)}</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Voucher Date *</label>
                        <input
                          type="date"
                          required
                          className="hrm-form-control"
                          value={voucherDate}
                          onChange={(e) => setVoucherDate(e.target.value)}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Mode</label>
                        <select
                          className="hrm-form-control"
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value)}
                        >
                          <option value="NEFT">NEFT</option>
                          <option value="RTGS">RTGS</option>
                          <option value="IMPS">IMPS</option>
                          <option value="UPI">UPI</option>
                          <option value="CHEQUE">Cheque</option>
                          <option value="CASH">Cash</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select
                          className="hrm-form-control"
                          value={branchId}
                          onChange={(e) => setBranchId(e.target.value)}
                        >
                          <option value="">HQ / Default</option>
                          {(lookups?.branches || []).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.code} - {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">{meta.primaryLabel} *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={primaryAccountId}
                          onChange={(e) => setPrimaryAccountId(e.target.value)}
                        >
                          <option value="">Select Account...</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Party / Counterparty Name</label>
                        <input
                          className="hrm-form-control"
                          value={partyName}
                          onChange={(e) => setPartyName(e.target.value)}
                          placeholder="Vendor, Customer or Employee"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">UTR / Reference #</label>
                        <input
                          className="hrm-form-control"
                          value={referenceNumber}
                          onChange={(e) => setReferenceNumber(e.target.value)}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cheque # (if Cheque)</label>
                        <input
                          className="hrm-form-control"
                          value={chequeNumber}
                          onChange={(e) => setChequeNumber(e.target.value)}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TDS Deducted (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={tdsAmount}
                          onChange={(e) => setTdsAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Narration *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={narration}
                        onChange={(e) => setNarration(e.target.value)}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong>{meta.lineSideLabel}</strong>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() =>
                            setLines((p) => [...p, { accountId: '', costCenterId: '', description: '', amount: '' }])
                          }
                        >
                          + Add Row
                        </button>
                      </div>
                      {lines.map((l, idx) => (
                        <div key={idx} className="hrm-form-grid-3" style={{ marginBottom: 8 }}>
                          <select
                            className="hrm-form-control"
                            required
                            value={l.accountId}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLines((p) => p.map((x, i) => (i === idx ? { ...x, accountId: val } : x)));
                            }}
                          >
                            <option value="">Select Ledger Account...</option>
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.code} - {a.name}
                              </option>
                            ))}
                          </select>
                          <input
                            className="hrm-form-control"
                            placeholder="Line note"
                            value={l.description}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLines((p) => p.map((x, i) => (i === idx ? { ...x, description: val } : x)));
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            className="hrm-form-control"
                            placeholder="Amount (INR)"
                            value={l.amount}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLines((p) => p.map((x, i) => (i === idx ? { ...x, amount: val } : x)));
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={postImmediately}
                        onChange={(e) => setPostImmediately(e.target.checked)}
                      />
                      <span>Post immediately to General Ledger (if workflow settings allow direct posting)</span>
                    </label>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Voucher'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Printable Voucher View Modal */}
      {printingVoucher &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 740 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {printingVoucher.voucherType} Voucher • {printingVoucher.voucherNumber}
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setPrintingVoucher(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div>
                      <strong>Party:</strong> {printingVoucher.partyName || 'Internal / General'}
                      <br />
                      <strong>Mode:</strong> {printingVoucher.paymentMode}{' '}
                      {printingVoucher.referenceNumber ? `(Ref: ${printingVoucher.referenceNumber})` : ''}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>Date:</strong> {new Date(printingVoucher.voucherDate).toLocaleDateString('en-IN')}
                      <br />
                      <strong>GL Journal:</strong> {printingVoucher.journal?.journalNumber || 'Unposted'}
                    </div>
                  </div>
                  <p><strong>Narration:</strong> {printingVoucher.narration}</p>
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Description</th>
                        <th style={{ textAlign: 'right' }}>Debit</th>
                        <th style={{ textAlign: 'right' }}>Credit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(printingVoucher.entries || []).map((e) => (
                        <tr key={e.id}>
                          <td>{e.account?.code} - {e.account?.name}</td>
                          <td>{e.description}</td>
                          <td style={{ textAlign: 'right' }}>{Number(e.debitAmount) > 0 ? formatInr(e.debitAmount) : '—'}</td>
                          <td style={{ textAlign: 'right' }}>{Number(e.creditAmount) > 0 ? formatInr(e.creditAmount) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ textAlign: 'right', marginTop: 12 }}>
                    Gross: <strong>{formatInr(printingVoucher.totalAmount)}</strong> • Net Paid/Received:{' '}
                    <strong>{formatInr(printingVoucher.netAmount)}</strong>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setPrintingVoucher(null)}>
                  Close
                </button>
                <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>
                  <FileTextIcon size={14} />
                  <span>Print Voucher</span>
                </button>
              </div>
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
