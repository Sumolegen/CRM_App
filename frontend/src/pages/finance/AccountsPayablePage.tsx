import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinChartOfAccount,
  type FinPayable,
  type FinSupplierPayment,
} from '../../types/finance.types';
import {
  CheckIcon,
  DownloadIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from '../../components/common/Icons';

type ApTab =
  | 'outstanding'
  | 'invoices'
  | 'payments'
  | 'advances'
  | 'allocations'
  | 'credit-notes'
  | 'ageing';

export const AccountsPayablePage: React.FC<{ initialTab?: ApTab }> = ({
  initialTab = 'outstanding',
}) => {
  const [tab, setTab] = useState<ApTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [outstanding, setOutstanding] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [invInvoices, setInvInvoices] = useState<any[]>([]);
  const [payables, setPayables] = useState<FinPayable[]>([]);
  const [payments, setPayments] = useState<FinSupplierPayment[]>([]);
  const [ageingRows, setAgeingRows] = useState<any[]>([]);
  const [bankCashAccounts, setBankCashAccounts] = useState<FinChartOfAccount[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Payment Modal State
  const [showPayModal, setShowPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    supplierId: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: 'NEFT',
    coaAccountId: '',
    isAdvance: false,
    grossAmount: '',
    tdsSection: '',
    tdsDeducted: '0',
    referenceNumber: '',
    chequeNumber: '',
    narration: '',
    postImmediately: true,
  });
  const [selectedAlloc, setSelectedAlloc] = useState<Record<string, string>>({});

  // Advance Allocation Modal State
  const [allocTargetPayment, setAllocTargetPayment] = useState<FinSupplierPayment | null>(null);
  const [advAllocMap, setAdvAllocMap] = useState<Record<string, string>>({});

  // Supplier Credit Note Modal
  const [showCnModal, setShowCnModal] = useState(false);
  const [cnForm, setCnForm] = useState({
    supplierId: '',
    applyToPayableId: '',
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
      const [outRes, invRes, payRes, pmtRes, ageRes, coaRes] = await Promise.all([
        financeService.getApOutstanding(),
        financeService.getApInventoryInvoices(),
        financeService.getPayables(),
        financeService.getSupplierPayments(),
        financeService.getPayableAgeing(),
        financeService.getChartOfAccounts({ isActive: 'true' }),
      ]);
      setOutstanding(outRes?.data || []);
      setSummary(outRes?.summary || {});
      setInvInvoices(invRes?.data || []);
      setPayables(payRes?.data || []);
      setPayments(pmtRes?.data || []);
      setAgeingRows(ageRes?.rows || []);
      setBankCashAccounts(
        (coaRes?.data || []).filter(
          (a) => a.isPostable && (a.accountSubType === 'BANK' || a.accountSubType === 'CASH'),
        ),
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load Accounts Payable data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openPaymentModal = (supplierId = '', advanceOnly = false) => {
    const firstSup = supplierId || outstanding[0]?.supplierId || '';
    const defaultCoa = bankCashAccounts[0]?.id || '';
    setModalError(null);
    setSelectedAlloc({});
    setPayForm({
      supplierId: firstSup,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: 'NEFT',
      coaAccountId: defaultCoa,
      isAdvance: advanceOnly,
      grossAmount: '',
      tdsSection: '',
      tdsDeducted: '0',
      referenceNumber: '',
      chequeNumber: '',
      narration: '',
      postImmediately: true,
    });
    setShowPayModal(true);
  };

  const openBillsForPaySupplier = payables.filter(
    (p) =>
      p.supplierId === payForm.supplierId &&
      p.documentType !== 'SUPPLIER_CREDIT_NOTE' &&
      Number(p.balanceAmount) > 0,
  );

  const allocTotalFromMap = Object.values(selectedAlloc).reduce(
    (s, v) => s + Number(v || 0),
    0,
  );

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const allocations = Object.entries(selectedAlloc)
        .filter(([, amt]) => Number(amt || 0) > 0)
        .map(([payableId, amt]) => ({ payableId, allocatedAmount: Number(amt) }));

      const grossVal =
        Number(payForm.grossAmount || 0) > 0
          ? Number(payForm.grossAmount)
          : allocTotalFromMap;

      if (grossVal <= 0) {
        setModalError('Enter a payment amount or allocate against open invoices.');
        setSaving(false);
        return;
      }

      const created = await financeService.createSupplierPayment({
        supplierId: payForm.supplierId,
        paymentDate: payForm.paymentDate,
        paymentMode: payForm.paymentMode,
        coaAccountId: payForm.coaAccountId || null,
        isAdvance: payForm.isAdvance || allocations.length === 0,
        grossAmount: grossVal,
        tdsSection: payForm.tdsSection || undefined,
        tdsDeducted: Number(payForm.tdsDeducted || 0),
        referenceNumber: payForm.referenceNumber || undefined,
        chequeNumber: payForm.chequeNumber || undefined,
        narration: payForm.narration || undefined,
        postImmediately: payForm.postImmediately,
        allocations,
      });

      setSuccess(`Supplier payment '${created.paymentNumber}' created (${created.status})`);
      setShowPayModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record supplier payment');
    } finally {
      setSaving(false);
    }
  };

  const handleAllocateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocTargetPayment) return;
    try {
      setSaving(true);
      const allocations = Object.entries(advAllocMap)
        .filter(([, amt]) => Number(amt || 0) > 0)
        .map(([payableId, amt]) => ({ payableId, allocatedAmount: Number(amt) }));
      await financeService.allocateSupplierAdvance(allocTargetPayment.id, allocations);
      setSuccess(`Allocated advance '${allocTargetPayment.paymentNumber}' successfully`);
      setAllocTargetPayment(null);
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
      const created = await financeService.createSupplierCreditNote({
        supplierId: cnForm.supplierId,
        applyToPayableId: cnForm.applyToPayableId || undefined,
        documentNumber: cnForm.documentNumber,
        documentDate: cnForm.documentDate,
        taxableAmount: Number(cnForm.taxableAmount),
        cgstAmount: Number(cnForm.cgstAmount || 0),
        sgstAmount: Number(cnForm.sgstAmount || 0),
        igstAmount: Number(cnForm.igstAmount || 0),
        notes: cnForm.notes || undefined,
      });
      setSuccess(`Posted Supplier Credit Note '${created.payableNumber}' to GL`);
      setShowCnModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to post Supplier Credit Note');
    } finally {
      setSaving(false);
    }
  };

  const exportAgeingCsv = () => {
    const hdr = ['Code', 'Supplier', 'Current', '1-30 Days', '31-60 Days', '61-90 Days', '90+ Days', 'Total Outstanding'];
    const csv = [
      hdr.join(','),
      ...ageingRows.map((r) =>
        [
          r.supplierCode,
          `"${(r.supplierName || '').replace(/"/g, '""')}"`,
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
    a.download = 'accounts-payable-ageing.csv';
    a.click();
  };

  const tabs: Array<{ id: ApTab; label: string }> = [
    { id: 'outstanding', label: 'Supplier Outstanding' },
    { id: 'invoices', label: 'Purchase Invoices' },
    { id: 'payments', label: 'Supplier Payments' },
    { id: 'advances', label: 'Advance Payments' },
    { id: 'allocations', label: 'Payment Allocation' },
    { id: 'credit-notes', label: 'Supplier Credit Notes' },
    { id: 'ageing', label: 'Payable Ageing' },
  ];

  const creditNotes = payables.filter((p) => p.documentType === 'SUPPLIER_CREDIT_NOTE');
  const openAdvances = payments.filter((p) => p.status === 'POSTED' && Number(p.unallocatedAmount) > 0);

  return (
    <FinanceLayout
      title="Accounts Payable Management"
      subtitle="Inventory Purchase Invoice GL Integration, Supplier Payments, Advances, Partial Allocations & Ageing"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => openPaymentModal('', true)}
          >
            <PlusIcon size={14} />
            <span>Advance Payment</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => openPaymentModal('', false)}
          >
            <PlusIcon size={15} />
            <span>Record Payment</span>
          </button>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Open Payables</div>
          <div className="erp-stat-value">{formatInr(summary.totalOpenPayables)}</div>
          <div className="erp-stat-footer">Posted supplier bills awaiting settlement</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Overdue Payables</div>
          <div className="erp-stat-value" style={{ color: '#dc2626' }}>
            {formatInr(summary.totalOverdue)}
          </div>
          <div className="erp-stat-footer">Past invoice due date</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Unallocated Advances</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(summary.totalUnallocatedAdvances)}
          </div>
          <div className="erp-stat-footer">Available vendor advance credits</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Net Accounts Payable</div>
          <div className="erp-stat-value">{formatInr(summary.totalNetOutstanding)}</div>
          <div className="erp-stat-footer">Open Payables - Credits - Advances</div>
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

      {/* TAB 1: SUPPLIER OUTSTANDING */}
      {tab === 'outstanding' && (
        <div className="erp-card">
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Supplier Code</th>
                  <th>Supplier Name</th>
                  <th>GSTIN</th>
                  <th>Bills</th>
                  <th style={{ textAlign: 'right' }}>Total Billed</th>
                  <th style={{ textAlign: 'right' }}>Open Payables</th>
                  <th style={{ textAlign: 'right' }}>Advances / Credits</th>
                  <th style={{ textAlign: 'right' }}>Overdue</th>
                  <th style={{ textAlign: 'right' }}>Net Payable</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {outstanding.map((r) => (
                  <tr key={r.supplierId}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.supplierCode}</td>
                    <td style={{ fontWeight: 600 }}>{r.supplierName}</td>
                    <td>{r.gstin || '—'}</td>
                    <td>{r.invoiceCount}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(r.totalBilled)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatInr(r.openPayables)}</td>
                    <td style={{ textAlign: 'right', color: '#047857' }}>
                      {formatInr(Number(r.unallocatedAdvances) + Number(r.unappliedCreditNotes))}
                    </td>
                    <td style={{ textAlign: 'right', color: r.overdueAmount > 0 ? '#dc2626' : '#64748b' }}>
                      {formatInr(r.overdueAmount)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 800 }}>{formatInr(r.netOutstanding)}</td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-primary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => openPaymentModal(r.supplierId, false)}
                      >
                        Pay
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INVENTORY PURCHASE INVOICES -> FINANCE POSTING */}
      {tab === 'invoices' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>
              Inventory Purchase Invoices (Sync &amp; Post to General Ledger)
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b' }}>
              Sourced directly from Inventory without duplicating bills or creating a second stock receipt.
            </p>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Inv Bill #</th>
                    <th>Vendor Ref #</th>
                    <th>Supplier</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Taxable</th>
                    <th style={{ textAlign: 'right' }}>GST</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th>AP Record</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                        No Inventory Purchase Invoices found.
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
                          <td>{inv.supplierInvoiceNumber}</td>
                          <td>{inv.supplier?.supplierName}</td>
                          <td>{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</td>
                          <td style={{ textAlign: 'right' }}>{formatInr(inv.taxableAmount)}</td>
                          <td style={{ textAlign: 'right' }}>{formatInr(gst)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(inv.totalAmount)}</td>
                          <td>
                            {inv.isPostedToFinance ? (
                              <span className="erp-badge erp-badge-emerald">
                                {inv.financePayable?.payableNumber} ({inv.financePayable?.status})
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
                                    const res = await financeService.postPurchaseInvoiceToFinance(inv.id);
                                    setSuccess(
                                      `Posted '${inv.invoiceNumber}' to GL as AP Payable '${res.payableNumber}'`,
                                    );
                                    await loadAll();
                                  } catch (err: any) {
                                    setError(err?.message || 'Failed to post invoice');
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
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Posted AP Sub-Ledger Payables</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>AP #</th>
                    <th>Supplier</th>
                    <th>Invoice #</th>
                    <th>Due Date</th>
                    <th>Journal #</th>
                    <th style={{ textAlign: 'right' }}>Net Payable</th>
                    <th style={{ textAlign: 'right' }}>Paid</th>
                    <th style={{ textAlign: 'right' }}>Balance Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payables
                    .filter((p) => p.documentType !== 'SUPPLIER_CREDIT_NOTE')
                    .map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{p.payableNumber}</td>
                        <td>{p.supplier?.supplierName}</td>
                        <td>{p.documentNumber}</td>
                        <td>{p.dueDate ? new Date(p.dueDate).toLocaleDateString('en-IN') : '—'}</td>
                        <td>{p.journal?.journalNumber || '—'}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(p.netPayableAmount)}</td>
                        <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(p.paidAmount)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(p.balanceAmount)}</td>
                        <td>
                          <span className={`erp-badge ${p.status === 'SETTLED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                            {p.status}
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

      {/* TABS 3 & 4 & 5: SUPPLIER PAYMENTS, ADVANCES & ALLOCATIONS */}
      {(tab === 'payments' || tab === 'advances' || tab === 'allocations') && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              {tab === 'advances'
                ? 'Supplier Advance Payments'
                : tab === 'allocations'
                  ? 'Unallocated Advances Available for Settlement'
                  : 'Supplier Payments Register'}
            </h3>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Payment #</th>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Mode / Ref</th>
                  <th style={{ textAlign: 'right' }}>Gross Settled</th>
                  <th style={{ textAlign: 'right' }}>TDS</th>
                  <th style={{ textAlign: 'right' }}>Net Paid</th>
                  <th style={{ textAlign: 'right' }}>Unallocated</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'advances'
                  ? payments.filter((p) => p.isAdvance)
                  : tab === 'allocations'
                    ? openAdvances
                    : payments
                ).map((pmt) => (
                  <tr key={pmt.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{pmt.paymentNumber}</td>
                    <td>{new Date(pmt.paymentDate).toLocaleDateString('en-IN')}</td>
                    <td>{pmt.supplier?.supplierName}</td>
                    <td>{pmt.paymentMode}{pmt.referenceNumber ? ` • ${pmt.referenceNumber}` : ''}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(pmt.grossAmount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(pmt.tdsDeducted)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(pmt.netPaidAmount)}</td>
                    <td style={{ textAlign: 'right', color: Number(pmt.unallocatedAmount) > 0 ? '#047857' : '#64748b' }}>
                      {formatInr(pmt.unallocatedAmount)}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          pmt.status === 'POSTED'
                            ? 'erp-badge-emerald'
                            : pmt.status === 'REVERSED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {pmt.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {pmt.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              try {
                                await financeService.approveAndPostSupplierPayment(pmt.id);
                                setSuccess(`Posted payment '${pmt.paymentNumber}' to GL`);
                                await loadAll();
                              } catch (err: any) {
                                setError(err?.message || 'Approval failed');
                              }
                            }}
                          >
                            Approve &amp; Post
                          </button>
                        )}
                        {pmt.status === 'POSTED' && Number(pmt.unallocatedAmount) > 0 && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => {
                              setAdvAllocMap({});
                              setAllocTargetPayment(pmt);
                            }}
                          >
                            Allocate
                          </button>
                        )}
                        {pmt.status === 'POSTED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={async () => {
                              const reason = window.prompt(`Reason to reverse '${pmt.paymentNumber}':`);
                              if (!reason) return;
                              try {
                                await financeService.reverseSupplierPayment(pmt.id, reason);
                                setSuccess(`Reversed '${pmt.paymentNumber}' & restored payable balances`);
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

      {/* TAB 6: SUPPLIER CREDIT NOTES */}
      {tab === 'credit-notes' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Supplier Credit Notes &amp; Return Adjustments</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setCnForm({
                  supplierId: outstanding[0]?.supplierId || '',
                  applyToPayableId: '',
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
              <span>Record Credit Note</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>AP Ref #</th>
                  <th>Vendor Credit Note #</th>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th style={{ textAlign: 'right' }}>Total Credit</th>
                  <th style={{ textAlign: 'right' }}>Unapplied</th>
                  <th>Journal #</th>
                </tr>
              </thead>
              <tbody>
                {creditNotes.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{c.payableNumber}</td>
                    <td>{c.documentNumber}</td>
                    <td>{new Date(c.documentDate).toLocaleDateString('en-IN')}</td>
                    <td>{c.supplier?.supplierName}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(c.netPayableAmount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(c.balanceAmount)}</td>
                    <td>{c.journal?.journalNumber || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: PAYABLE AGEING */}
      {tab === 'ageing' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Accounts Payable Ageing Analysis</h3>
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
                  <th>Supplier</th>
                  <th style={{ textAlign: 'right' }}>Current (Not Due)</th>
                  <th style={{ textAlign: 'right' }}>1-30 Days</th>
                  <th style={{ textAlign: 'right' }}>31-60 Days</th>
                  <th style={{ textAlign: 'right' }}>61-90 Days</th>
                  <th style={{ textAlign: 'right' }}>90+ Days</th>
                  <th style={{ textAlign: 'right' }}>Total Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {ageingRows.map((r) => (
                  <tr key={r.supplierId}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.supplierCode}</td>
                    <td style={{ fontWeight: 600 }}>{r.supplierName}</td>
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
      )}

      {/* PAYMENT CREATE MODAL */}
      {showPayModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 820 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {payForm.isAdvance ? 'Record Supplier Advance Payment' : 'Record Supplier Payment & Invoice Allocation'}
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowPayModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSavePayment} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supplier *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={payForm.supplierId}
                          onChange={(e) => {
                            setSelectedAlloc({});
                            setPayForm({ ...payForm, supplierId: e.target.value });
                          }}
                        >
                          <option value="">Select Supplier...</option>
                          {outstanding.map((s) => (
                            <option key={s.supplierId} value={s.supplierId}>
                              {s.supplierCode} - {s.supplierName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Date *</label>
                        <input
                          type="date"
                          required
                          className="hrm-form-control"
                          value={payForm.paymentDate}
                          onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Mode</label>
                        <select
                          className="hrm-form-control"
                          value={payForm.paymentMode}
                          onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}
                        >
                          <option value="NEFT">NEFT</option>
                          <option value="RTGS">RTGS</option>
                          <option value="IMPS">IMPS</option>
                          <option value="UPI">UPI</option>
                          <option value="CHEQUE">Cheque</option>
                          <option value="CASH">Cash</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Paid From Ledger *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={payForm.coaAccountId}
                          onChange={(e) => setPayForm({ ...payForm, coaAccountId: e.target.value })}
                        >
                          {bankCashAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Gross Settlement (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={payForm.grossAmount}
                          placeholder={allocTotalFromMap > 0 ? String(allocTotalFromMap) : '0.00'}
                          onChange={(e) => setPayForm({ ...payForm, grossAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">TDS Deducted (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={payForm.tdsDeducted}
                          onChange={(e) => setPayForm({ ...payForm, tdsDeducted: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">UTR / Reference #</label>
                        <input
                          className="hrm-form-control"
                          value={payForm.referenceNumber}
                          onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Narration</label>
                        <input
                          className="hrm-form-control"
                          value={payForm.narration}
                          onChange={(e) => setPayForm({ ...payForm, narration: e.target.value })}
                        />
                      </div>
                    </div>

                    {openBillsForPaySupplier.length > 0 && (
                      <div>
                        <strong style={{ fontSize: 13 }}>
                          Settle Open Supplier Bills (Allocated Total: {formatInr(allocTotalFromMap)})
                        </strong>
                        <table className="erp-table" style={{ marginTop: 8 }}>
                          <thead>
                            <tr>
                              <th>AP #</th>
                              <th>Vendor Bill #</th>
                              <th>Due Date</th>
                              <th style={{ textAlign: 'right' }}>Open Balance</th>
                              <th style={{ width: 150 }}>Allocate (INR)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {openBillsForPaySupplier.map((b) => (
                              <tr key={b.id}>
                                <td style={{ fontFamily: 'monospace' }}>{b.payableNumber}</td>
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
                                    placeholder="0.00"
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
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowPayModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    <CheckIcon size={14} />
                    <span>{saving ? 'Saving...' : 'Save Supplier Payment'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ALLOCATE ADVANCE MODAL */}
      {allocTargetPayment &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal" style={{ maxWidth: 720 }}>
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  Allocate Advance {allocTargetPayment.paymentNumber} (Available:{' '}
                  {formatInr(allocTargetPayment.unallocatedAmount)})
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setAllocTargetPayment(null)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleAllocateAdvance} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>AP #</th>
                        <th>Invoice #</th>
                        <th style={{ textAlign: 'right' }}>Balance Due</th>
                        <th style={{ width: 150 }}>Allocate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payables
                        .filter(
                          (p) =>
                            p.supplierId === allocTargetPayment.supplierId &&
                            p.documentType !== 'SUPPLIER_CREDIT_NOTE' &&
                            Number(p.balanceAmount) > 0,
                        )
                        .map((b) => (
                          <tr key={b.id}>
                            <td>{b.payableNumber}</td>
                            <td>{b.documentNumber}</td>
                            <td style={{ textAlign: 'right' }}>{formatInr(b.balanceAmount)}</td>
                            <td>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={Math.min(
                                  Number(b.balanceAmount),
                                  Number(allocTargetPayment.unallocatedAmount),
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
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setAllocTargetPayment(null)}>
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

      {/* SUPPLIER CREDIT NOTE MODAL */}
      {showCnModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record Supplier Credit Note</h2>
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
                        <label className="hrm-form-label">Supplier *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={cnForm.supplierId}
                          onChange={(e) => setCnForm({ ...cnForm, supplierId: e.target.value })}
                        >
                          {outstanding.map((s) => (
                            <option key={s.supplierId} value={s.supplierId}>
                              {s.supplierName}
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
                        <label className="hrm-form-label">Apply to Open Bill (Optional)</label>
                        <select
                          className="hrm-form-control"
                          value={cnForm.applyToPayableId}
                          onChange={(e) => setCnForm({ ...cnForm, applyToPayableId: e.target.value })}
                        >
                          <option value="">Keep Unapplied Credit</option>
                          {payables
                            .filter(
                              (p) =>
                                p.supplierId === cnForm.supplierId &&
                                p.documentType !== 'SUPPLIER_CREDIT_NOTE' &&
                                Number(p.balanceAmount) > 0,
                            )
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.payableNumber} (Bal: {formatInr(b.balanceAmount)})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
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
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IGST Reversal</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={cnForm.igstAmount}
                          onChange={(e) => setCnForm({ ...cnForm, igstAmount: e.target.value })}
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
