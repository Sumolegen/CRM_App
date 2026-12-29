import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinCustomerReceipt,
  type FinReceivable,
} from '../../types/finance.types';
import {
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from '../../components/common/Icons';

type ArTab =
  | 'outstanding'
  | 'invoices'
  | 'receipts'
  | 'advances'
  | 'allocations'
  | 'credit-notes'
  | 'ageing';

export const AccountsReceivablePage: React.FC<{ initialTab?: ArTab }> = ({
  initialTab = 'outstanding',
}) => {
  const [tab, setTab] = useState<ArTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [outstanding, setOutstanding] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [invInvoices, setInvInvoices] = useState<any[]>([]);
  const [receivables, setReceivables] = useState<FinReceivable[]>([]);
  const [receipts, setReceipts] = useState<FinCustomerReceipt[]>([]);
  const [ageingRows, setAgeingRows] = useState<any[]>([]);
  const [overdueInvoices, setOverdueInvoices] = useState<any[]>([]);
  const [bankCashAccounts, setBankCashAccounts] = useState<FinChartOfAccount[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showRecModal, setShowRecModal] = useState(false);
  const [recForm, setRecForm] = useState({
    customerId: '',
    receiptDate: new Date().toISOString().slice(0, 10),
    paymentMode: 'NEFT',
    coaAccountId: '',
    isAdvance: false,
    grossAmount: '',
    tdsDeductedByCust: '0',
    referenceNumber: '',
    chequeNumber: '',
    narration: '',
    postImmediately: true,
  });
  const [selectedAlloc, setSelectedAlloc] = useState<Record<string, string>>({});

  const [allocTargetReceipt, setAllocTargetReceipt] = useState<FinCustomerReceipt | null>(null);
  const [advAllocMap, setAdvAllocMap] = useState<Record<string, string>>({});

  const [historyData, setHistoryData] = useState<any | null>(null);

  const [showCnModal, setShowCnModal] = useState(false);
  const [cnForm, setCnForm] = useState({
    customerId: '',
    applyToReceivableId: '',
    documentNumber: '',
    documentDate: new Date().toISOString().slice(0, 10),
    taxableAmount: '',
    cgstAmount: '0',
    sgstAmount: '0',
    igstAmount: '0',
    notes: '',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [outRes, invRes, recRes, rctRes, ageRes, coaRes] = await Promise.all([
        financeService.getArOutstanding(),
        financeService.getArInventoryInvoices(),
        financeService.getReceivables(),
        financeService.getCustomerReceipts(),
        financeService.getReceivableAgeing(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
      ]);
      setOutstanding(outRes?.data || []);
      setSummary(outRes?.summary || {});
      setInvInvoices(invRes?.data || []);
      setReceivables(recRes?.data || []);
      setReceipts(rctRes?.data || []);
      setAgeingRows(ageRes?.rows || []);
      setOverdueInvoices(ageRes?.overdueInvoices || []);
      setBankCashAccounts(
        (coaRes?.data || []).filter(
          (a) => a.isPostable && (a.accountSubType === 'BANK' || a.accountSubType === 'CASH'),
        ),
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load Accounts Receivable data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openReceiptModal = (customerId = '', advanceOnly = false) => {
    setModalError(null);
    setSelectedAlloc({});
    setRecForm({
      customerId: customerId || outstanding[0]?.customerId || '',
      receiptDate: new Date().toISOString().slice(0, 10),
      paymentMode: 'NEFT',
      coaAccountId: bankCashAccounts[0]?.id || '',
      isAdvance: advanceOnly,
      grossAmount: '',
      tdsDeductedByCust: '0',
      referenceNumber: '',
      chequeNumber: '',
      narration: '',
      postImmediately: true,
    });
    setShowRecModal(true);
  };

  const openBillsForCust = receivables.filter(
    (r) =>
      r.customerId === recForm.customerId &&
      r.documentType !== 'CREDIT_NOTE' &&
      Number(r.balanceAmount) > 0,
  );
  const allocTotalFromMap = Object.values(selectedAlloc).reduce(
    (s, v) => s + Number(v || 0),
    0,
  );

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const allocations = Object.entries(selectedAlloc)
        .filter(([, amt]) => Number(amt || 0) > 0)
        .map(([receivableId, amt]) => ({ receivableId, allocatedAmount: Number(amt) }));

      const grossVal =
        Number(recForm.grossAmount || 0) > 0 ? Number(recForm.grossAmount) : allocTotalFromMap;
      if (grossVal <= 0) {
        setModalError('Enter a receipt amount or allocate against open sales invoices.');
        setSaving(false);
        return;
      }

      const created = await financeService.createCustomerReceipt({
        customerId: recForm.customerId,
        receiptDate: recForm.receiptDate,
        paymentMode: recForm.paymentMode,
        coaAccountId: recForm.coaAccountId || null,
        isAdvance: recForm.isAdvance || allocations.length === 0,
        grossAmount: grossVal,
        tdsDeductedByCust: Number(recForm.tdsDeductedByCust || 0),
        referenceNumber: recForm.referenceNumber || undefined,
        chequeNumber: recForm.chequeNumber || undefined,
        narration: recForm.narration || undefined,
        postImmediately: recForm.postImmediately,
        allocations,
      });

      setSuccess(`Customer receipt '${created.receiptNumber}' recorded (${created.status})`);
      setShowRecModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save customer receipt');
    } finally {
      setSaving(false);
    }
  };

  const handleAllocateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocTargetReceipt) return;
    try {
      setSaving(true);
      const allocations = Object.entries(advAllocMap)
        .filter(([, amt]) => Number(amt || 0) > 0)
        .map(([receivableId, amt]) => ({ receivableId, allocatedAmount: Number(amt) }));
      await financeService.allocateCustomerAdvance(allocTargetReceipt.id, allocations);
      setSuccess(`Allocated advance receipt '${allocTargetReceipt.receiptNumber}'`);
      setAllocTargetReceipt(null);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Allocation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createCustomerCreditNote({
        customerId: cnForm.customerId,
        applyToReceivableId: cnForm.applyToReceivableId || undefined,
        documentNumber: cnForm.documentNumber,
        documentDate: cnForm.documentDate,
        taxableAmount: Number(cnForm.taxableAmount),
        cgstAmount: Number(cnForm.cgstAmount || 0),
        sgstAmount: Number(cnForm.sgstAmount || 0),
        igstAmount: Number(cnForm.igstAmount || 0),
        notes: cnForm.notes || undefined,
      });
      setSuccess(`Issued Customer Credit Note '${created.receivableNumber}' & posted to GL`);
      setShowCnModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create credit note');
    } finally {
      setSaving(false);
    }
  };

  const exportAgeingCsv = () => {
    const hdr = ['Code', 'Customer', 'Current', '1-30 Days', '31-60 Days', '61-90 Days', '90+ Days', 'Total Receivable'];
    const csv = [
      hdr.join(','),
      ...ageingRows.map((r) =>
        [
          r.customerCode,
          `"${(r.customerName || '').replace(/"/g, '""')}"`,
          r.current,
          r.days1to30,
          r.days31to60,
          r.days61to90,
          r.days90Plus,
          r.totalOutstanding,
        ].join(','),
      ),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'accounts-receivable-ageing.csv';
    a.click();
  };

  const tabs: Array<{ id: ArTab; label: string }> = [
    { id: 'outstanding', label: 'Customer Outstanding' },
    { id: 'invoices', label: 'Sales Invoices' },
    { id: 'receipts', label: 'Customer Receipts' },
    { id: 'advances', label: 'Advance Receipts' },
    { id: 'allocations', label: 'Receipt Allocation' },
    { id: 'credit-notes', label: 'Customer Credit Notes' },
    { id: 'ageing', label: 'Receivable Ageing' },
  ];

  const creditNotes = receivables.filter((r) => r.documentType === 'CREDIT_NOTE');
  const openAdvances = receipts.filter((r) => r.status === 'POSTED' && Number(r.unallocatedAmount) > 0);

  return (
    <FinanceLayout
      title="Accounts Receivable Management"
      subtitle="CRM Customers & Sales Invoice GL Posting, Collections, Advance Receipts, Credit Notes & Ageing"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => openReceiptModal('', true)}
          >
            <PlusIcon size={14} />
            <span>Advance Receipt</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => openReceiptModal('', false)}
          >
            <PlusIcon size={15} />
            <span>Record Receipt</span>
          </button>
        </div>
      }
    >
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Open Receivables</div>
          <div className="erp-stat-value">{formatInr(summary.totalOpenReceivables)}</div>
          <div className="erp-stat-footer">Posted customer invoices due</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Overdue Payments</div>
          <div className="erp-stat-value" style={{ color: '#dc2626' }}>
            {formatInr(summary.totalOverdue)}
          </div>
          <div className="erp-stat-footer">{overdueInvoices.length} overdue invoice(s)</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Unallocated Advances</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(summary.totalUnallocatedAdvances)}
          </div>
          <div className="erp-stat-footer">Customer advance credits</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Net Accounts Receivable</div>
          <div className="erp-stat-value">{formatInr(summary.totalNetOutstanding)}</div>
          <div className="erp-stat-footer">Open AR - Credit Notes - Advances</div>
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

      {/* TAB 1: CUSTOMER OUTSTANDING */}
      {tab === 'outstanding' && (
        <div className="erp-card">
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Customer Name (CRM Linked)</th>
                  <th>GSTIN</th>
                  <th>Credit Limit</th>
                  <th style={{ textAlign: 'right' }}>Total Billed</th>
                  <th style={{ textAlign: 'right' }}>Open AR</th>
                  <th style={{ textAlign: 'right' }}>Overdue</th>
                  <th style={{ textAlign: 'right' }}>Net Receivable</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {outstanding.map((c) => (
                  <tr key={c.customerId}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.customerCode}</td>
                    <td style={{ fontWeight: 600 }}>{c.customerName}</td>
                    <td>{c.gstin || '—'}</td>
                    <td>{formatInr(c.creditLimit)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(c.totalBilled)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatInr(c.openReceivables)}</td>
                    <td style={{ textAlign: 'right', color: c.overdueAmount > 0 ? '#dc2626' : '#64748b' }}>
                      {formatInr(c.overdueAmount)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 800 }}>{formatInr(c.netOutstanding)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px' }}
                          title="Customer History"
                          onClick={async () => {
                            const h = await financeService.getCustomerHistory(c.customerId);
                            setHistoryData(h);
                          }}
                        >
                          <EyeIcon size={13} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn erp-btn-primary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => openReceiptModal(c.customerId, false)}
                        >
                          Collect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INVENTORY SALES INVOICES -> FINANCE POSTING */}
      {tab === 'invoices' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>
              Inventory Sales Invoices (Post Revenue, Output GST &amp; AR)
            </h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Sales Inv #</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Taxable</th>
                    <th style={{ textAlign: 'right' }}>Output GST</th>
                    <th style={{ textAlign: 'right' }}>Total Invoice</th>
                    <th>AR Record</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                        No Inventory Sales Invoices found.
                      </td>
                    </tr>
                  ) : (
                    invInvoices.map((inv) => {
                      const gst =
                        Number(inv.cgstAmount || 0) +
                        Number(inv.sgstAmount || 0) +
                        Number(inv.igstAmount || 0);
                      return (
                        <tr key={inv.id}>
                          <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{inv.invoiceNumber}</td>
                          <td>{inv.customerDisplayName}</td>
                          <td>{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</td>
                          <td style={{ textAlign: 'right' }}>{formatInr(inv.taxableAmount)}</td>
                          <td style={{ textAlign: 'right' }}>{formatInr(gst)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(inv.totalAmount)}</td>
                          <td>
                            {inv.isPostedToFinance ? (
                              <span className="erp-badge erp-badge-emerald">
                                {inv.financeReceivable?.receivableNumber} ({inv.financeReceivable?.status})
                              </span>
                            ) : (
                              <span className="erp-badge erp-badge-amber">Pending Finance Post</span>
                            )}
                          </td>
                          <td>
                            {!inv.isPostedToFinance && (
                              <button
                                type="button"
                                className="erp-btn erp-btn-primary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                onClick={async () => {
                                  try {
                                    const res = await financeService.postSalesInvoiceToFinance(inv.id);
                                    setSuccess(
                                      `Posted '${inv.invoiceNumber}' to GL as AR '${res.receivableNumber}'`,
                                    );
                                    await loadAll();
                                  } catch (err: any) {
                                    setError(err?.message || 'Failed to post sales invoice');
                                  }
                                }}
                              >
                                Post to GL
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card">
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Posted Accounts Receivable Ledger</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>AR #</th>
                    <th>Customer</th>
                    <th>Invoice #</th>
                    <th>Due Date</th>
                    <th>Journal #</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th style={{ textAlign: 'right' }}>Collected</th>
                    <th style={{ textAlign: 'right' }}>Balance Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {receivables
                    .filter((r) => r.documentType !== 'CREDIT_NOTE')
                    .map((r) => (
                      <tr key={r.id}>
                        <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{r.receivableNumber}</td>
                        <td>{r.customerDisplayName}</td>
                        <td>{r.documentNumber}</td>
                        <td>{r.dueDate ? new Date(r.dueDate).toLocaleDateString('en-IN') : '—'}</td>
                        <td>{r.journal?.journalNumber || '—'}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(r.grossAmount)}</td>
                        <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(r.receivedAmount)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(r.balanceAmount)}</td>
                        <td>
                          <span className={`erp-badge ${r.status === 'SETTLED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TABS 3, 4, 5: RECEIPTS, ADVANCES, ALLOCATIONS */}
      {(tab === 'receipts' || tab === 'advances' || tab === 'allocations') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            {tab === 'advances'
              ? 'Customer Advance Receipts'
              : tab === 'allocations'
                ? 'Unallocated Customer Advances'
                : 'Customer Receipts Register'}
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Receipt #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Mode / Ref</th>
                  <th style={{ textAlign: 'right' }}>Gross</th>
                  <th style={{ textAlign: 'right' }}>Customer TDS</th>
                  <th style={{ textAlign: 'right' }}>Net Received</th>
                  <th style={{ textAlign: 'right' }}>Unallocated</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'advances'
                  ? receipts.filter((r) => r.isAdvance)
                  : tab === 'allocations'
                    ? openAdvances
                    : receipts
                ).map((rct) => (
                  <tr key={rct.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{rct.receiptNumber}</td>
                    <td>{new Date(rct.receiptDate).toLocaleDateString('en-IN')}</td>
                    <td>{rct.customerDisplayName}</td>
                    <td>{rct.paymentMode}{rct.referenceNumber ? ` • ${rct.referenceNumber}` : ''}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(rct.grossAmount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(rct.tdsDeductedByCust)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(rct.netReceivedAmount)}</td>
                    <td style={{ textAlign: 'right', color: Number(rct.unallocatedAmount) > 0 ? '#047857' : '#64748b' }}>
                      {formatInr(rct.unallocatedAmount)}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          rct.status === 'POSTED'
                            ? 'erp-badge-emerald'
                            : rct.status === 'REVERSED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {rct.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {rct.status === 'DRAFT' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveAndPostCustomerReceipt(rct.id);
                                setSuccess(`Posted receipt '${rct.receiptNumber}' to GL`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message || 'Post failed');
                              }
                            }}
                          >
                            Post
                          </button>
                        )}
                        {rct.status === 'POSTED' && Number(rct.unallocatedAmount) > 0 && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => {
                              setAdvAllocMap({});
                              setAllocTargetReceipt(rct);
                            }}
                          >
                            Allocate
                          </button>
                        )}
                        {rct.status === 'POSTED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              const reason = window.prompt(`Reason to reverse '${rct.receiptNumber}':`);
                              if (!reason) return;
                              try {
                                await financeService.reverseCustomerReceipt(rct.id, reason);
                                setSuccess(`Reversed '${rct.receiptNumber}'`);
                                await loadAll();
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: CUSTOMER CREDIT NOTES */}
      {tab === 'credit-notes' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Customer Credit Notes</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setCnForm({
                  customerId: outstanding[0]?.customerId || '',
                  applyToReceivableId: '',
                  documentNumber: '',
                  documentDate: new Date().toISOString().slice(0, 10),
                  taxableAmount: '',
                  cgstAmount: '0',
                  sgstAmount: '0',
                  igstAmount: '0',
                  notes: '',
                });
                setShowCnModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Issue Credit Note</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>AR Credit #</th>
                  <th>Credit Note #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th style={{ textAlign: 'right' }}>Total Credit</th>
                  <th style={{ textAlign: 'right' }}>Unapplied</th>
                  <th>Journal #</th>
                </tr>
              </thead>
              <tbody>
                {creditNotes.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{c.receivableNumber}</td>
                    <td>{c.documentNumber}</td>
                    <td>{new Date(c.documentDate).toLocaleDateString('en-IN')}</td>
                    <td>{c.customerDisplayName}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.grossAmount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(c.balanceAmount)}</td>
                    <td>{c.journal?.journalNumber || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: RECEIVABLE AGEING & OVERDUE */}
      {tab === 'ageing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Customer Receivable Ageing Report</h3>
              <button type="button" className="erp-btn erp-btn-secondary" onClick={exportAgeingCsv}>
                <DownloadIcon size={14} />
                <span>Export CSV</span>
              </button>
            </div>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Customer</th>
                    <th style={{ textAlign: 'right' }}>Current</th>
                    <th style={{ textAlign: 'right' }}>1-30 Days</th>
                    <th style={{ textAlign: 'right' }}>31-60 Days</th>
                    <th style={{ textAlign: 'right' }}>61-90 Days</th>
                    <th style={{ textAlign: 'right' }}>90+ Days</th>
                    <th style={{ textAlign: 'right' }}>Total Receivable</th>
                  </tr>
                </thead>
                <tbody>
                  {ageingRows.map((r) => (
                    <tr key={r.customerId}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.customerCode}</td>
                      <td style={{ fontWeight: 600 }}>{r.customerName}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.current)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.days1to30)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.days31to60)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.days61to90)}</td>
                      <td style={{ textAlign: 'right', color: '#dc2626' }}>{formatInr(r.days90Plus)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>{formatInr(r.totalOutstanding)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {overdueInvoices.length > 0 && (
            <div className="erp-card">
              <h3 style={{ margin: '0 0 10px', fontSize: 16, color: '#dc2626' }}>Overdue Customer Invoices</h3>
              <div className="erp-table-responsive">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>AR #</th>
                      <th>Invoice #</th>
                      <th>Customer</th>
                      <th>Due Date</th>
                      <th>Days Overdue</th>
                      <th style={{ textAlign: 'right' }}>Balance Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overdueInvoices.map((o) => (
                      <tr key={o.receivableId}>
                        <td style={{ fontFamily: 'monospace' }}>{o.receivableNumber}</td>
                        <td>{o.documentNumber}</td>
                        <td>{o.customerName}</td>
                        <td>{o.dueDate ? new Date(o.dueDate).toLocaleDateString('en-IN') : '—'}</td>
                        <td><span className="erp-badge erp-badge-amber">{o.daysOverdue} days</span></td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(o.balanceAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CUSTOMER RECEIPT MODAL */}
      {showRecModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 820 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {recForm.isAdvance ? 'Record Customer Advance Receipt' : 'Record Customer Collection & Invoice Allocation'}
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowRecModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveReceipt} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={recForm.customerId}
                          onChange={(e) => {
                            setSelectedAlloc({});
                            setRecForm({ ...recForm, customerId: e.target.value });
                          }}
                        >
                          <option value="">Select Customer...</option>
                          {outstanding.map((c) => (
                            <option key={c.customerId} value={c.customerId}>
                              {c.customerCode} - {c.customerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Receipt Date *</label>
                        <input
                          type="date"
                          required
                          className="hrm-form-control"
                          value={recForm.receiptDate}
                          onChange={(e) => setRecForm({ ...recForm, receiptDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Mode</label>
                        <select
                          className="hrm-form-control"
                          value={recForm.paymentMode}
                          onChange={(e) => setRecForm({ ...recForm, paymentMode: e.target.value })}
                        >
                          <option value="NEFT">NEFT</option>
                          <option value="RTGS">RTGS</option>
                          <option value="UPI">UPI</option>
                          <option value="CHEQUE">Cheque</option>
                          <option value="CASH">Cash</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deposited Into Ledger *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={recForm.coaAccountId}
                          onChange={(e) => setRecForm({ ...recForm, coaAccountId: e.target.value })}
                        >
                          {bankCashAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Gross Settled (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={recForm.grossAmount}
                          placeholder={allocTotalFromMap > 0 ? String(allocTotalFromMap) : '0.00'}
                          onChange={(e) => setRecForm({ ...recForm, grossAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TDS Deducted by Customer</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={recForm.tdsDeductedByCust}
                          onChange={(e) => setRecForm({ ...recForm, tdsDeductedByCust: e.target.value })}
                        />
                      </div>
                    </div>

                    {openBillsForCust.length > 0 && (
                      <div>
                        <strong style={{ fontSize: 13 }}>
                          Settle Open Customer Invoices (Allocated: {formatInr(allocTotalFromMap)})
                        </strong>
                        <table className="erp-table" style={{ marginTop: 8 }}>
                          <thead>
                            <tr>
                              <th>AR #</th>
                              <th>Invoice #</th>
                              <th>Due Date</th>
                              <th style={{ textAlign: 'right' }}>Balance</th>
                              <th style={{ width: 150 }}>Allocate (INR)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {openBillsForCust.map((b) => (
                              <tr key={b.id}>
                                <td style={{ fontFamily: 'monospace' }}>{b.receivableNumber}</td>
                                <td>{b.documentNumber}</td>
                                <td>{b.dueDate ? new Date(b.dueDate).toLocaleDateString('en-IN') : '—'}</td>
                                <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(b.balanceAmount)}</td>
                                <td>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max={Number(b.balanceAmount)}
                                    className="hrm-form-control"
                                    value={selectedAlloc[b.id] || ''}
                                    onChange={(e) =>
                                      setSelectedAlloc((prev) => ({ ...prev, [b.id]: e.target.value }))
                                    }
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowRecModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    <CheckIcon size={14} />
                    <span>{saving ? 'Saving...' : 'Save Receipt'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ALLOCATE ADVANCE RECEIPT MODAL */}
      {allocTargetReceipt &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 720 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  Allocate Receipt {allocTargetReceipt.receiptNumber} (Available:{' '}
                  {formatInr(allocTargetReceipt.unallocatedAmount)})
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setAllocTargetReceipt(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleAllocateAdvance} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>AR #</th>
                        <th>Invoice #</th>
                        <th style={{ textAlign: 'right' }}>Balance</th>
                        <th style={{ width: 150 }}>Allocate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receivables
                        .filter(
                          (r) =>
                            r.customerId === allocTargetReceipt.customerId &&
                            r.documentType !== 'CREDIT_NOTE' &&
                            Number(r.balanceAmount) > 0,
                        )
                        .map((b) => (
                          <tr key={b.id}>
                            <td>{b.receivableNumber}</td>
                            <td>{b.documentNumber}</td>
                            <td style={{ textAlign: 'right' }}>{formatInr(b.balanceAmount)}</td>
                            <td>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={Math.min(
                                  Number(b.balanceAmount),
                                  Number(allocTargetReceipt.unallocatedAmount),
                                )}
                                className="hrm-form-control"
                                value={advAllocMap[b.id] || ''}
                                onChange={(e) =>
                                  setAdvAllocMap((p) => ({ ...p, [b.id]: e.target.value }))
                                }
                              />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setAllocTargetReceipt(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    Apply Allocation
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* CUSTOMER HISTORY MODAL */}
      {historyData &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 780 }}>
              <div className="hrm-profile-header">
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>
                    {historyData.customer?.customerName} ({historyData.customer?.customerCode})
                  </h2>
                  <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                    Customer Receivable &amp; Collection Transaction History
                  </p>
                </div>
                <button type="button" className="erp-modal-close" onClick={() => setHistoryData(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <strong>Invoices &amp; Credit Notes ({historyData.receivables?.length || 0})</strong>
                <table className="erp-table" style={{ margin: '8px 0 16px' }}>
                  <thead>
                    <tr>
                      <th>Doc #</th>
                      <th>Type</th>
                      <th>Date</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th style={{ textAlign: 'right' }}>Balance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(historyData.receivables || []).map((r: any) => (
                      <tr key={r.id}>
                        <td>{r.documentNumber}</td>
                        <td>{r.documentType}</td>
                        <td>{new Date(r.documentDate).toLocaleDateString('en-IN')}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(r.grossAmount)}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(r.balanceAmount)}</td>
                        <td>{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="hrm-edit-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setHistoryData(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* CUSTOMER CREDIT NOTE MODAL */}
      {showCnModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Issue Customer Credit Note</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowCnModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveCreditNote} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={cnForm.customerId}
                          onChange={(e) => setCnForm({ ...cnForm, customerId: e.target.value })}
                        >
                          {outstanding.map((c) => (
                            <option key={c.customerId} value={c.customerId}>
                              {c.customerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Credit Note # *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={cnForm.documentNumber}
                          onChange={(e) => setCnForm({ ...cnForm, documentNumber: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date *</label>
                        <input
                          type="date"
                          required
                          className="hrm-form-control"
                          value={cnForm.documentDate}
                          onChange={(e) => setCnForm({ ...cnForm, documentDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Taxable Value *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          className="hrm-form-control"
                          value={cnForm.taxableAmount}
                          onChange={(e) => setCnForm({ ...cnForm, taxableAmount: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCnModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    Post Credit Note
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
