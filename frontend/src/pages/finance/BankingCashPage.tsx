import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinBankAccount,
  type FinBankReconciliation,
  type FinBankTransaction,
  type FinCashAccount,
  type FinChartOfAccount,
  type FinCheque,
  type SharedLookups,
} from '../../types/finance.types';
import {
  CheckIcon,
  EyeIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from '../../components/common/Icons';

type BankTab =
  | 'accounts'
  | 'cash'
  | 'transactions'
  | 'reconciliation'
  | 'cheques'
  | 'deposits'
  | 'withdrawals'
  | 'charges'
  | 'cash-flow';

export const BankingCashPage: React.FC<{ initialTab?: BankTab }> = ({
  initialTab = 'accounts',
}) => {
  const [tab, setTab] = useState<BankTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [banks, setBanks] = useState<FinBankAccount[]>([]);
  const [cashAccounts, setCashAccounts] = useState<FinCashAccount[]>([]);
  const [transactions, setTransactions] = useState<FinBankTransaction[]>([]);
  const [cheques, setCheques] = useState<FinCheque[]>([]);
  const [reconciliations, setReconciliations] = useState<FinBankReconciliation[]>([]);
  const [activeBrs, setActiveBrs] = useState<FinBankReconciliation | null>(null);
  const [cashFlow, setCashFlow] = useState<any | null>(null);
  const [coaList, setCoaList] = useState<FinChartOfAccount[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [revealedNumbers, setRevealedNumbers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankForm, setBankForm] = useState({
    accountName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    bankBranch: '',
    accountType: 'CURRENT',
    coaAccountId: '',
    branchId: '',
    openingBalance: '0',
  });

  const [showCashModal, setShowCashModal] = useState(false);
  const [cashForm, setCashForm] = useState({
    code: '',
    name: '',
    coaAccountId: '',
    branchId: '',
    openingBalance: '0',
  });

  const [showTxnModal, setShowTxnModal] = useState(false);
  const [txnForm, setTxnForm] = useState({
    bankAccountId: '',
    transactionDate: new Date().toISOString().slice(0, 10),
    transactionType: 'DEPOSIT',
    amount: '',
    destinationBankAccountId: '',
    counterAccountId: '',
    referenceNumber: '',
    description: '',
  });

  const [showChequeModal, setShowChequeModal] = useState(false);
  const [chqForm, setChqForm] = useState({
    bankAccountId: '',
    direction: 'RECEIVED',
    chequeNumber: '',
    partyName: '',
    chequeDate: new Date().toISOString().slice(0, 10),
    amount: '',
  });

  const [showBrsModal, setShowBrsModal] = useState(false);
  const [brsForm, setBrsForm] = useState({
    bankAccountId: '',
    statementFromDate: new Date().toISOString().slice(0, 8) + '01',
    statementToDate: new Date().toISOString().slice(0, 10),
    statementClosingBal: '',
    csvText: 'date,description,reference,debit,credit,balance\n2026-12-20,NEFT CR Client Receipt,UTR-9910,0,25000,125000\n2026-12-28,SMS & Bank Charges,CHG-12,118,0,124882',
    autoMatchSuggestions: true,
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [bRes, cRes, tRes, chqRes, recRes, cfRes, coaRes, lkRes] = await Promise.all([
        financeService.getBankAccounts(),
        financeService.getCashAccounts(),
        financeService.getBankTransactions(),
        financeService.getCheques(),
        financeService.getReconciliations(),
        financeService.getCashFlow(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
        financeService.getSharedLookups().catch(() => null),
      ]);
      const bankList = bRes?.data || [];
      setBanks(bankList);
      setCashAccounts(cRes?.data || []);
      setTransactions(tRes?.data || []);
      setCheques(chqRes?.data || []);
      setReconciliations(recRes?.data || []);
      setCashFlow(cfRes);
      const postableCoa = (coaRes?.data || []).filter((a) => a.isPostable);
      setCoaList(postableCoa);
      setLookups(lkRes);
      if (bankList.length > 0 && !txnForm.bankAccountId) {
        setTxnForm((f) => ({ ...f, bankAccountId: bankList[0].id }));
        setChqForm((f) => ({ ...f, bankAccountId: bankList[0].id }));
        setBrsForm((f) => ({ ...f, bankAccountId: bankList[0].id }));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load banking & cash data');
    } finally {
      setLoading(false);
    }
  }, [txnForm.bankAccountId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createBankAccount({
        ...bankForm,
        branchId: bankForm.branchId || null,
        coaAccountId: bankForm.coaAccountId || undefined,
        openingBalance: Number(bankForm.openingBalance || 0),
      });
      setSuccess(`Added Bank Account '${created.accountName}' (${created.accountNumberMasked})`);
      setShowBankModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create bank account');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCash = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createCashAccount({
        ...cashForm,
        branchId: cashForm.branchId || null,
        coaAccountId: cashForm.coaAccountId || undefined,
        openingBalance: Number(cashForm.openingBalance || 0),
      });
      setSuccess(`Added Cash Account '${created.code} - ${created.name}'`);
      setShowCashModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create cash account');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.recordBankTransaction({
        ...txnForm,
        amount: Number(txnForm.amount),
        destinationBankAccountId: txnForm.destinationBankAccountId || undefined,
        counterAccountId: txnForm.counterAccountId || undefined,
      });
      setSuccess(`Recorded & posted transaction '${created.transactionNumber}'`);
      setShowTxnModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record bank transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createCheque({
        ...chqForm,
        amount: Number(chqForm.amount),
      });
      setSuccess(`Recorded Cheque #${created.chequeNumber} (${created.direction})`);
      setShowChequeModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record cheque');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBrs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createReconciliation({
        ...brsForm,
        statementClosingBal: Number(brsForm.statementClosingBal || 0),
      });
      setSuccess(`Started Bank Reconciliation '${created.reconciliationNumber}'`);
      setShowBrsModal(false);
      setActiveBrs(created);
      setTab('reconciliation');
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to start BRS');
    } finally {
      setSaving(false);
    }
  };

  const openTxnForType = (t: string) => {
    setModalError(null);
    setTxnForm({
      bankAccountId: banks[0]?.id || '',
      transactionDate: new Date().toISOString().slice(0, 10),
      transactionType: t,
      amount: '',
      destinationBankAccountId: '',
      counterAccountId: '',
      referenceNumber: '',
      description: '',
    });
    setShowTxnModal(true);
  };

  const tabs: Array<{ id: BankTab; label: string }> = [
    { id: 'accounts', label: 'Bank Accounts' },
    { id: 'cash', label: 'Cash Accounts' },
    { id: 'transactions', label: 'Bank Transactions' },
    { id: 'deposits', label: 'Deposits' },
    { id: 'withdrawals', label: 'Withdrawals' },
    { id: 'charges', label: 'Bank Charges' },
    { id: 'reconciliation', label: 'Bank Reconciliation' },
    { id: 'cheques', label: 'Cheque Management' },
    { id: 'cash-flow', label: 'Cash Flow' },
  ];

  const filteredTxns =
    tab === 'deposits'
      ? transactions.filter((t) => t.transactionType === 'DEPOSIT')
      : tab === 'withdrawals'
        ? transactions.filter((t) => t.transactionType === 'WITHDRAWAL')
        : tab === 'charges'
          ? transactions.filter((t) => t.transactionType === 'BANK_CHARGES')
          : transactions;

  return (
    <FinanceLayout
      title="Banking & Cash Management"
      subtitle="Indian IFSC Bank Accounts (Masked), Cash Boxes, Treasury Transfers, Cheque Control & BRS"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => openTxnForType(tab === 'charges' ? 'BANK_CHARGES' : tab === 'withdrawals' ? 'WITHDRAWAL' : 'DEPOSIT')}
          >
            <PlusIcon size={14} />
            <span>Record Transaction</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setShowBankModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>Add Bank Account</span>
          </button>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Total Bank Balance</div>
          <div className="erp-stat-value">{formatInr(cashFlow?.totalBankBalance)}</div>
          <div className="erp-stat-footer">{banks.length} active bank account(s)</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Total Cash in Hand</div>
          <div className="erp-stat-value">{formatInr(cashFlow?.totalCashBalance)}</div>
          <div className="erp-stat-footer">{cashAccounts.length} petty cash / branch box(es)</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Period Inflow / Outflow</div>
          <div className="erp-stat-value" style={{ fontSize: 18 }}>
            +{formatInr(cashFlow?.periodInflow)} / -{formatInr(cashFlow?.periodOutflow)}
          </div>
          <div className="erp-stat-footer">Treasury ledger inflows vs outflows</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Net Treasury Cash Flow</div>
          <div
            className="erp-stat-value"
            style={{ color: (cashFlow?.netCashFlow || 0) >= 0 ? '#047857' : '#dc2626' }}
          >
            {formatInr(cashFlow?.netCashFlow)}
          </div>
          <div className="erp-stat-footer">Total liquidity: {formatInr(cashFlow?.totalLiquidity)}</div>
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

      {/* TAB 1: BANK ACCOUNTS */}
      {tab === 'accounts' && (
        <div className="erp-card">
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Bank &amp; Account Name</th>
                  <th>Account # (Masked)</th>
                  <th>IFSC</th>
                  <th>Type</th>
                  <th>COA Ledger</th>
                  <th style={{ textAlign: 'right' }}>Current Book Balance</th>
                  <th style={{ textAlign: 'right' }}>Last Reconciled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {banks.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                      No bank accounts added yet. Click "Add Bank Account" to set up IFSC treasury.
                    </td>
                  </tr>
                ) : (
                  banks.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{b.accountName}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{b.bankName}{b.bankBranch ? ` • ${b.bankBranch}` : ''}</div>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>
                        <span>{revealedNumbers[b.id] || b.accountNumberMasked}</span>{' '}
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '2px 7px', marginLeft: 4 }}
                          title="Authorized Unmask"
                          onClick={async () => {
                            if (revealedNumbers[b.id]) {
                              setRevealedNumbers((p) => {
                                const next = { ...p };
                                delete next[b.id];
                                return next;
                              });
                              return;
                            }
                            try {
                              const r = await financeService.revealBankAccountNumber(b.id);
                              setRevealedNumbers((p) => ({ ...p, [b.id]: r.accountNumber }));
                            } catch (err: any) {
                              setError(err?.message || 'Unauthorized to reveal bank account number');
                            }
                          }}
                        >
                          <EyeIcon size={12} />
                        </button>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{b.ifscCode}</td>
                      <td>{b.accountType}</td>
                      <td>{b.coaAccount ? `${b.coaAccount.code} - ${b.coaAccount.name}` : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(b.currentBookBalance)}</td>
                      <td style={{ textAlign: 'right' }}>
                        {b.lastReconciledDate ? (
                          <div>
                            {formatInr(b.lastReconciledBalance)}
                            <br />
                            <small style={{ color: '#64748b' }}>
                              {new Date(b.lastReconciledDate).toLocaleDateString('en-IN')}
                            </small>
                          </div>
                        ) : (
                          'Not reconciled'
                        )}
                      </td>
                      <td><span className="erp-badge erp-badge-emerald">{b.status}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CASH ACCOUNTS */}
      {tab === 'cash' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Cash Accounts &amp; Branch Petty Cash</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowCashModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Add Cash Box</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Cash Box Name</th>
                  <th>Branch</th>
                  <th>COA Ledger</th>
                  <th style={{ textAlign: 'right' }}>Opening</th>
                  <th style={{ textAlign: 'right' }}>Current Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {cashAccounts.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.code}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.branch ? `${c.branch.code} - ${c.branch.name}` : 'HQ'}</td>
                    <td>{c.coaAccount ? `${c.coaAccount.code} - ${c.coaAccount.name}` : '—'}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(c.openingBalance)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.currentBalance)}</td>
                    <td><span className="erp-badge erp-badge-emerald">{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TABS 3, 6, 7, 8: TRANSACTIONS / DEPOSITS / WITHDRAWALS / BANK CHARGES */}
      {(tab === 'transactions' || tab === 'deposits' || tab === 'withdrawals' || tab === 'charges') && (
        <div className="erp-card">
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Txn #</th>
                  <th>Date</th>
                  <th>Bank Account</th>
                  <th>Type</th>
                  <th>Direction</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>GL Journal</th>
                  <th>BRS</th>
                </tr>
              </thead>
              <tbody>
                {filteredTxns.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{t.transactionNumber}</td>
                    <td>{new Date(t.transactionDate).toLocaleDateString('en-IN')}</td>
                    <td>{t.bankAccount?.accountName} ({t.bankAccount?.accountNumberMasked})</td>
                    <td>{t.transactionType}</td>
                    <td>
                      <span className={`erp-badge ${t.direction === 'INFLOW' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {t.direction}
                      </span>
                    </td>
                    <td>{t.description}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(t.amount)}</td>
                    <td>{t.journal?.journalNumber || '—'}</td>
                    <td>
                      <span className={`erp-badge ${t.isReconciled ? 'erp-badge-emerald' : 'erp-badge-blue'}`}>
                        {t.isReconciled ? 'RECONCILED' : 'UNMATCHED'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BANK RECONCILIATION (BRS) */}
      {tab === 'reconciliation' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>Bank Reconciliation Statements (BRS)</h3>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                  Import CSV bank statements, review smart matching suggestions &amp; reconcile without altering posted GL entries
                </p>
              </div>
              <button
                type="button"
                className="erp-btn erp-btn-primary"
                onClick={() => {
                  setModalError(null);
                  setShowBrsModal(true);
                }}
              >
                <PlusIcon size={14} />
                <span>Import Bank Statement (BRS)</span>
              </button>
            </div>

            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>BRS #</th>
                    <th>Bank Account</th>
                    <th>Period</th>
                    <th style={{ textAlign: 'right' }}>Statement Closing</th>
                    <th style={{ textAlign: 'right' }}>Book Closing</th>
                    <th style={{ textAlign: 'right' }}>Difference</th>
                    <th>Matched / Unmatched</th>
                    <th>Status</th>
                    <th>Open</th>
                  </tr>
                </thead>
                <tbody>
                  {reconciliations.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.reconciliationNumber}</td>
                      <td>{r.bankAccount?.accountName} ({r.bankAccount?.accountNumberMasked})</td>
                      <td>
                        {new Date(r.statementFromDate).toLocaleDateString('en-IN')} –{' '}
                        {new Date(r.statementToDate).toLocaleDateString('en-IN')}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.statementClosingBal)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.bookClosingBal)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: Number(r.reconciledDifference) === 0 ? '#047857' : '#dc2626' }}>
                        {formatInr(r.reconciledDifference)}
                      </td>
                      <td>{r.matchedCount} matched / {r.unmatchedStatementCnt} stmt / {r.unmatchedBookCnt} book</td>
                      <td>
                        <span className={`erp-badge ${r.status === 'COMPLETED' ? 'erp-badge-emerald' : 'erp-badge-blue'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={async () => {
                            const detail = await financeService.getReconciliationDetail(r.id);
                            setActiveBrs(detail);
                          }}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {activeBrs && (
            <div className="erp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>
                    Workspace: {activeBrs.reconciliationNumber} ({activeBrs.status})
                  </h3>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    Reconciled Diff: <strong>{formatInr(activeBrs.reconciledDifference)}</strong>
                  </span>
                </div>
                {activeBrs.status === 'IN_PROGRESS' && (
                  <button
                    type="button"
                    className="erp-btn erp-btn-primary"
                    onClick={async () => {
                      await financeService.completeBrs(activeBrs.id);
                      setSuccess(`Completed BRS '${activeBrs.reconciliationNumber}'`);
                      const updated = await financeService.getReconciliationDetail(activeBrs.id);
                      setActiveBrs(updated);
                      await loadAll();
                    }}
                  >
                    <CheckIcon size={14} />
                    <span>Complete Reconciliation</span>
                  </button>
                )}
              </div>

              <div className="erp-table-responsive">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Stmt Date</th>
                      <th>Statement Description</th>
                      <th>Ref</th>
                      <th style={{ textAlign: 'right' }}>Debit</th>
                      <th style={{ textAlign: 'right' }}>Credit</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeBrs.statementLines || []).map((line: any) => (
                      <tr key={line.id}>
                        <td>{new Date(line.txnDate).toLocaleDateString('en-IN')}</td>
                        <td>{line.description}</td>
                        <td>{line.referenceNumber || '—'}</td>
                        <td style={{ textAlign: 'right' }}>{Number(line.debitAmount) > 0 ? formatInr(line.debitAmount) : '—'}</td>
                        <td style={{ textAlign: 'right' }}>{Number(line.creditAmount) > 0 ? formatInr(line.creditAmount) : '—'}</td>
                        <td>
                          <span className={`erp-badge ${line.matchStatus === 'UNMATCHED' ? 'erp-badge-amber' : 'erp-badge-emerald'}`}>
                            {line.matchStatus}
                          </span>
                        </td>
                        <td>
                          {activeBrs.status === 'IN_PROGRESS' && line.matchStatus === 'UNMATCHED' && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {line.suggestedBankTxnId && (
                                <button
                                  type="button"
                                  className="erp-btn erp-btn-primary"
                                  style={{ padding: '4px 9px', fontSize: 12 }}
                                  onClick={async () => {
                                    const res = await financeService.matchBrsLine(activeBrs.id, {
                                      statementLineId: line.id,
                                      bankTransactionId: line.suggestedBankTxnId,
                                    });
                                    setActiveBrs(res);
                                    setSuccess('Matched suggested book entry');
                                  }}
                                >
                                  Accept Suggested Match
                                </button>
                              )}
                              {Number(line.debitAmount) > 0 && (
                                <button
                                  type="button"
                                  className="erp-btn erp-btn-secondary"
                                  style={{ padding: '4px 9px', fontSize: 12 }}
                                  onClick={async () => {
                                    const res = await financeService.logBrsAdjustment(activeBrs.id, {
                                      statementLineId: line.id,
                                      transactionType: 'BANK_CHARGES',
                                    });
                                    setActiveBrs(res);
                                    setSuccess('Logged bank charge & matched line');
                                    await loadAll();
                                  }}
                                >
                                  Log Bank Charge
                                </button>
                              )}
                            </div>
                          )}
                          {activeBrs.status === 'IN_PROGRESS' && line.matchStatus === 'MATCHED' && (
                            <button
                              type="button"
                              className="erp-btn erp-btn-secondary"
                              style={{ padding: '4px 9px', fontSize: 12 }}
                              onClick={async () => {
                                const res = await financeService.unmatchBrsLine(activeBrs.id, line.id);
                                setActiveBrs(res);
                              }}
                            >
                              Unmatch
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CHEQUE MANAGEMENT */}
      {tab === 'cheques' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Cheque Register (Issued &amp; Received)</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowChequeModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Record Cheque</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Cheque #</th>
                  <th>Direction</th>
                  <th>Bank Account</th>
                  <th>Party</th>
                  <th>Cheque Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cheques.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.chequeNumber}</td>
                    <td>{c.direction}</td>
                    <td>{c.bankAccount?.accountName} ({c.bankAccount?.accountNumberMasked})</td>
                    <td>{c.partyName}</td>
                    <td>{new Date(c.chequeDate).toLocaleDateString('en-IN')}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.amount)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          c.status === 'CLEARED'
                            ? 'erp-badge-emerald'
                            : c.status === 'BOUNCED' || c.status === 'CANCELLED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>
                      {(c.status === 'ISSUED' || c.status === 'DEPOSITED') && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              await financeService.updateChequeStatus(c.id, { status: 'CLEARED' });
                              setSuccess(`Marked cheque #${c.chequeNumber} CLEARED`);
                              await loadAll();
                            }}
                          >
                            Mark Cleared
                          </button>
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={async () => {
                              const reason = window.prompt('Bounce reason:');
                              if (!reason) return;
                              await financeService.updateChequeStatus(c.id, {
                                status: 'BOUNCED',
                                bounceReason: reason,
                              });
                              setSuccess(`Recorded cheque bounce for #${c.chequeNumber}`);
                              await loadAll();
                            }}
                          >
                            Bounced
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 9: CASH FLOW */}
      {tab === 'cash-flow' && cashFlow && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Treasury Cash Flow Breakdown</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Transaction Category</th>
                  <th style={{ textAlign: 'right' }}>Total Inflow</th>
                  <th style={{ textAlign: 'right' }}>Total Outflow</th>
                  <th style={{ textAlign: 'right' }}>Net Movement</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(cashFlow.breakdownByType || {}).map(([type, vals]: [string, any]) => (
                  <tr key={type}>
                    <td style={{ fontWeight: 700 }}>{type}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(vals.inflow)}</td>
                    <td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(vals.outflow)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatInr(Number(vals.inflow || 0) - Number(vals.outflow || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD BANK ACCOUNT MODAL */}
      {showBankModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Bank Account</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowBankModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateBank} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Label *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={bankForm.accountName}
                          onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })}
                          placeholder="e.g. HDFC Main Current"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={bankForm.bankName}
                          onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                          placeholder="e.g. HDFC Bank"
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Number *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={bankForm.accountNumber}
                          onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IFSC Code *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={bankForm.ifscCode}
                          onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })}
                          placeholder="HDFC0001234"
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Type</label>
                        <select
                          className="hrm-form-control"
                          value={bankForm.accountType}
                          onChange={(e) => setBankForm({ ...bankForm, accountType: e.target.value })}
                        >
                          <option value="CURRENT">CURRENT</option>
                          <option value="SAVINGS">SAVINGS</option>
                          <option value="OVERDRAFT">OVERDRAFT</option>
                          <option value="CASH_CREDIT">CASH_CREDIT</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select
                          className="hrm-form-control"
                          value={bankForm.branchId}
                          onChange={(e) => setBankForm({ ...bankForm, branchId: e.target.value })}
                        >
                          <option value="">HQ / Consolidated</option>
                          {(lookups?.branches || []).map((b) => (
                            <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Opening Balance</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={bankForm.openingBalance}
                          onChange={(e) => setBankForm({ ...bankForm, openingBalance: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowBankModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Bank Account</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ADD CASH ACCOUNT MODAL */}
      {showCashModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Cash Account / Petty Cash</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowCashModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateCash} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Code *</label>
                        <input className="hrm-form-control" required value={cashForm.code} onChange={(e) => setCashForm({ ...cashForm, code: e.target.value })} placeholder="CASH-CHN" />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Name *</label>
                        <input className="hrm-form-control" required value={cashForm.name} onChange={(e) => setCashForm({ ...cashForm, name: e.target.value })} placeholder="Chennai Petty Cash" />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select className="hrm-form-control" value={cashForm.branchId} onChange={(e) => setCashForm({ ...cashForm, branchId: e.target.value })}>
                          <option value="">HQ</option>
                          {(lookups?.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Opening Balance</label>
                        <input type="number" step="0.01" min="0" className="hrm-form-control" value={cashForm.openingBalance} onChange={(e) => setCashForm({ ...cashForm, openingBalance: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCashModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Cash Account</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* RECORD BANK TRANSACTION MODAL */}
      {showTxnModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record Treasury / Bank Transaction</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowTxnModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleRecordTxn} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Account *</label>
                        <select className="hrm-form-control" required value={txnForm.bankAccountId} onChange={(e) => setTxnForm({ ...txnForm, bankAccountId: e.target.value })}>
                          {banks.map((b) => <option key={b.id} value={b.id}>{b.accountName} ({b.accountNumberMasked})</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Type *</label>
                        <select className="hrm-form-control" value={txnForm.transactionType} onChange={(e) => setTxnForm({ ...txnForm, transactionType: e.target.value })}>
                          <option value="DEPOSIT">DEPOSIT (Cash/Other → Bank)</option>
                          <option value="WITHDRAWAL">WITHDRAWAL (Bank → Cash/Other)</option>
                          <option value="BANK_TRANSFER">BANK_TRANSFER (Inter-Bank)</option>
                          <option value="BANK_CHARGES">BANK_CHARGES</option>
                          <option value="INTEREST_RECEIVED">INTEREST_RECEIVED</option>
                          <option value="INTEREST_PAID">INTEREST_PAID</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date *</label>
                        <input type="date" required className="hrm-form-control" value={txnForm.transactionDate} onChange={(e) => setTxnForm({ ...txnForm, transactionDate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Amount (INR) *</label>
                        <input type="number" step="0.01" min="0.01" required className="hrm-form-control" value={txnForm.amount} onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })} />
                      </div>
                    </div>
                    {txnForm.transactionType === 'BANK_TRANSFER' ? (
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Destination Bank Account *</label>
                        <select className="hrm-form-control" required value={txnForm.destinationBankAccountId} onChange={(e) => setTxnForm({ ...txnForm, destinationBankAccountId: e.target.value })}>
                          <option value="">Select destination bank...</option>
                          {banks.filter((b) => b.id !== txnForm.bankAccountId).map((b) => (
                            <option key={b.id} value={b.id}>{b.accountName} ({b.accountNumberMasked})</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Counterparty COA Ledger (Optional — auto uses Cash/BankCharges/Interest)</label>
                        <select className="hrm-form-control" value={txnForm.counterAccountId} onChange={(e) => setTxnForm({ ...txnForm, counterAccountId: e.target.value })}>
                          <option value="">Auto-detect default ledger</option>
                          {coaList.map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Description *</label>
                      <input className="hrm-form-control" required value={txnForm.description} onChange={(e) => setTxnForm({ ...txnForm, description: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowTxnModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Record &amp; Post to GL</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* CHEQUE MODAL */}
      {showChequeModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record Cheque</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowChequeModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateCheque} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Account *</label>
                        <select className="hrm-form-control" required value={chqForm.bankAccountId} onChange={(e) => setChqForm({ ...chqForm, bankAccountId: e.target.value })}>
                          {banks.map((b) => <option key={b.id} value={b.id}>{b.accountName}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Direction</label>
                        <select className="hrm-form-control" value={chqForm.direction} onChange={(e) => setChqForm({ ...chqForm, direction: e.target.value })}>
                          <option value="RECEIVED">RECEIVED</option>
                          <option value="ISSUED">ISSUED</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cheque Number *</label>
                        <input className="hrm-form-control" required value={chqForm.chequeNumber} onChange={(e) => setChqForm({ ...chqForm, chequeNumber: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cheque Date *</label>
                        <input type="date" required className="hrm-form-control" value={chqForm.chequeDate} onChange={(e) => setChqForm({ ...chqForm, chequeDate: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Party Name *</label>
                        <input className="hrm-form-control" required value={chqForm.partyName} onChange={(e) => setChqForm({ ...chqForm, partyName: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Amount *</label>
                        <input type="number" step="0.01" min="0.01" required className="hrm-form-control" value={chqForm.amount} onChange={(e) => setChqForm({ ...chqForm, amount: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowChequeModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Cheque</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* START BRS MODAL */}
      {showBrsModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 740 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Import Bank Statement for Reconciliation (BRS)</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowBrsModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateBrs} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Account *</label>
                        <select className="hrm-form-control" required value={brsForm.bankAccountId} onChange={(e) => setBrsForm({ ...brsForm, bankAccountId: e.target.value })}>
                          {banks.map((b) => <option key={b.id} value={b.id}>{b.accountName}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Statement Closing Balance (INR) *</label>
                        <input type="number" step="0.01" required className="hrm-form-control" value={brsForm.statementClosingBal} onChange={(e) => setBrsForm({ ...brsForm, statementClosingBal: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">From Date *</label>
                        <input type="date" required className="hrm-form-control" value={brsForm.statementFromDate} onChange={(e) => setBrsForm({ ...brsForm, statementFromDate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">To Date *</label>
                        <input type="date" required className="hrm-form-control" value={brsForm.statementToDate} onChange={(e) => setBrsForm({ ...brsForm, statementToDate: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">CSV Bank Statement Rows (date,description,reference,debit,credit,balance)</label>
                      <textarea rows={5} className="hrm-form-textarea" value={brsForm.csvText} onChange={(e) => setBrsForm({ ...brsForm, csvText: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowBrsModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Start Reconciliation</button>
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
