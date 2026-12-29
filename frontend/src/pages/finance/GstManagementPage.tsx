import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinEInvoiceRecord,
  type FinEWayBillRecord,
  type FinGstDashboard,
  type FinGstReconciliation,
  type FinGstTransaction,
  type FinTaxRate,
} from '../../types/finance.types';
import {
  CheckCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from '../../components/common/Icons';

export type GstTab =
  | 'dashboard'
  | 'config'
  | 'input'
  | 'output'
  | 'itc'
  | 'reconciliation'
  | 'gstr1'
  | 'gstr3b'
  | 'gstr2b'
  | 'e-invoice'
  | 'e-way-bill'
  | 'reports';

function defaultReturnPeriod(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`;
}

export const GstManagementPage: React.FC<{ initialTab?: GstTab }> = ({
  initialTab = 'dashboard',
}) => {
  const [tab, setTab] = useState<GstTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [returnPeriod, setReturnPeriod] = useState<string>('');
  const [dashboard, setDashboard] = useState<FinGstDashboard | null>(null);
  const [rates, setRates] = useState<FinTaxRate[]>([]);
  const [transactions, setTransactions] = useState<FinGstTransaction[]>([]);
  const [reconciliations, setReconciliations] = useState<FinGstReconciliation[]>([]);
  const [gstr1, setGstr1] = useState<any | null>(null);
  const [gstr3b, setGstr3b] = useState<any | null>(null);
  const [eInvoices, setEInvoices] = useState<FinEInvoiceRecord[]>([]);
  const [eWayBills, setEWayBills] = useState<FinEWayBillRecord[]>([]);
  const [challanEwayRefs, setChallanEwayRefs] = useState<any[]>([]);
  const [gstr2bResult, setGstr2bResult] = useState<{ reconciliation: FinGstReconciliation; lineComparison: any[] } | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modals
  const [showRateModal, setShowRateModal] = useState(false);
  const [rateForm, setRateForm] = useState({
    code: '',
    name: '',
    taxType: 'GST',
    hsnSacCode: '',
    ratePercent: '18',
    cgstRate: '9',
    sgstRate: '9',
    igstRate: '18',
    cessRate: '0',
    supplyCategory: 'TAXABLE',
    isReverseChargeEligible: false,
    itcEligible: true,
    isActive: true,
  });

  const [showTxnModal, setShowTxnModal] = useState(false);
  const [txnForm, setTxnForm] = useState({
    direction: 'INPUT',
    supplyType: 'B2B',
    documentNumber: '',
    documentDate: new Date().toISOString().slice(0, 10),
    partyName: '',
    partyGstin: '',
    placeOfSupplyCode: '33',
    hsnSacCode: '',
    gstRate: '18',
    taxableValue: '',
    cessAmount: '0',
    isReverseCharge: false,
    itcEligibility: 'ELIGIBLE',
  });

  const [itcTarget, setItcTarget] = useState<FinGstTransaction | null>(null);
  const [itcForm, setItcForm] = useState({
    itcEligibility: 'REVERSED',
    itcReversedAmount: '',
    postReversalJournal: true,
  });

  const [gstr2bForm, setGstr2bForm] = useState({
    returnPeriod: defaultReturnPeriod(),
    portalAckNumber: '',
    csvRows: '27AAACT2727Q1ZW,SUP-INV-001,100000,18000',
  });

  const [showEInvoiceModal, setShowEInvoiceModal] = useState(false);
  const [eInvForm, setEInvForm] = useState({
    invoiceNumber: '',
    irn: '',
    ackNumber: '',
    ackDate: '',
    signedInvoiceRef: '',
    qrCodeRef: '',
  });

  const [showEWayModal, setShowEWayModal] = useState(false);
  const [eWayForm, setEWayForm] = useState({
    ewayBillNumber: '',
    documentNumber: '',
    validUntil: '',
    transporterName: '',
    transporterId: '',
    vehicleNumber: '',
    dispatchFrom: '',
    deliverTo: '',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const rp = returnPeriod.trim() || undefined;
      const [dashRes, rateRes, txnRes, recRes, g1Res, g3Res, eiRes, ewRes] = await Promise.all([
        financeService.getGstDashboard(rp),
        financeService.getGstRates(),
        financeService.getGstTransactions({ returnPeriod: rp }),
        financeService.getGstReconciliations(),
        financeService.prepareGstr1(rp),
        financeService.prepareGstr3b(rp),
        financeService.getEInvoices(),
        financeService.getEWayBills(),
      ]);
      setDashboard(dashRes);
      setRates(rateRes.data || []);
      setTransactions(txnRes.data || []);
      setReconciliations(recRes.data || []);
      setGstr1(g1Res);
      setGstr3b(g3Res);
      setEInvoices(eiRes.data || []);
      setEWayBills(ewRes.data || []);
      setChallanEwayRefs(ewRes.inventoryChallanEwayRefs || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load GST data');
    } finally {
      setLoading(false);
    }
  }, [returnPeriod]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSyncInventory = async () => {
    try {
      setSaving(true);
      const res = await financeService.syncGstFromInventory();
      setSuccess(
        `Synced Inventory invoices: ${res.syncedInput} Purchase (Input) + ${res.syncedOutput} Sales (Output)`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to sync Inventory GST records');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const saved = await financeService.upsertGstRate({
        ...rateForm,
        ratePercent: Number(rateForm.ratePercent),
        cgstRate: Number(rateForm.cgstRate),
        sgstRate: Number(rateForm.sgstRate),
        igstRate: Number(rateForm.igstRate),
        cessRate: Number(rateForm.cessRate || 0),
      });
      setSuccess(`Saved GST slab '${saved.code}' (${saved.ratePercent}%)`);
      setShowRateModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save GST rate');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createGstTransaction({
        ...txnForm,
        gstRate: Number(txnForm.gstRate),
        taxableValue: Number(txnForm.taxableValue),
        cessAmount: Number(txnForm.cessAmount || 0),
        partyGstin: txnForm.partyGstin.trim() || undefined,
      });
      setSuccess(`Recorded GST transaction '${created.documentNumber}'`);
      setShowTxnModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to record GST transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateItc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itcTarget) return;
    try {
      setSaving(true);
      setModalError(null);
      await financeService.updateItcStatus(itcTarget.id, {
        itcEligibility: itcForm.itcEligibility,
        itcReversedAmount: itcForm.itcReversedAmount ? Number(itcForm.itcReversedAmount) : undefined,
        postReversalJournal: itcForm.postReversalJournal,
      });
      setSuccess(`Updated ITC status for '${itcTarget.documentNumber}'`);
      setItcTarget(null);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to update ITC status');
    } finally {
      setSaving(false);
    }
  };

  const handleReconcileGstr2b = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const portalRows = gstr2bForm.csvRows
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [partyGstin = '', documentNumber = '', taxableValue = '0', totalTaxAmount = '0'] =
            line.split(',').map((c) => c.trim());
          return {
            partyGstin,
            documentNumber,
            taxableValue: Number(taxableValue),
            totalTaxAmount: Number(totalTaxAmount),
          };
        });
      const res = await financeService.reconcileGstr2b({
        returnPeriod: gstr2bForm.returnPeriod.trim(),
        portalRows,
        portalAckNumber: gstr2bForm.portalAckNumber.trim() || undefined,
      });
      setGstr2bResult(res);
      setSuccess(
        `GSTR-2B reconciled for ${res.reconciliation.returnPeriod}: ${res.reconciliation.matchedCount} matched, ${res.reconciliation.mismatchCount} mismatch`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to reconcile GSTR-2B');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const saved = await financeService.upsertEInvoice({
        invoiceNumber: eInvForm.invoiceNumber.trim(),
        irn: eInvForm.irn.trim() || undefined,
        ackNumber: eInvForm.ackNumber.trim() || undefined,
        ackDate: eInvForm.ackDate || undefined,
        signedInvoiceRef: eInvForm.signedInvoiceRef.trim() || undefined,
        qrCodeRef: eInvForm.qrCodeRef.trim() || undefined,
      });
      setSuccess(`Saved E-Invoice record for '${saved.invoiceNumber}' (${saved.status})`);
      setShowEInvoiceModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save E-Invoice metadata');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEWay = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await financeService.createEWayBill({
        ...eWayForm,
        validUntil: eWayForm.validUntil || undefined,
      });
      setSuccess(`Recorded E-Way Bill '${created.ewayBillNumber}'`);
      setShowEWayModal(false);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create E-Way Bill reference');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = ['Direction', 'SupplyType', 'DocNo', 'DocDate', 'PartyName', 'GSTIN', 'POS', 'Rate%', 'Taxable', 'CGST', 'SGST', 'IGST', 'Cess', 'TotalTax', 'ITC', 'GSTR2B', 'Period'];
    const rows = transactions.map((t) => [
      t.direction,
      t.supplyType,
      t.documentNumber,
      t.documentDate.slice(0, 10),
      `"${(t.partyName || '').replace(/"/g, '""')}"`,
      t.partyGstin || '',
      t.placeOfSupplyCode,
      t.gstRate,
      t.taxableValue,
      t.cgstAmount,
      t.sgstAmount,
      t.igstAmount,
      t.cessAmount,
      t.totalTaxAmount,
      t.itcEligibility,
      t.gstr2bStatus,
      t.returnPeriod,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gst-register-${returnPeriod || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: GstTab; label: string }> = [
    { id: 'dashboard', label: 'GST Dashboard' },
    { id: 'config', label: 'GST Config & Slabs' },
    { id: 'input', label: 'Input GST' },
    { id: 'output', label: 'Output GST' },
    { id: 'itc', label: 'Input Tax Credit' },
    { id: 'reconciliation', label: 'GST Reconciliation' },
    { id: 'gstr1', label: 'GSTR-1 Prep' },
    { id: 'gstr3b', label: 'GSTR-3B Prep' },
    { id: 'gstr2b', label: 'GSTR-2B Recon' },
    { id: 'e-invoice', label: 'E-Invoice IRN' },
    { id: 'e-way-bill', label: 'E-Way Bills' },
    { id: 'reports', label: 'GST Reports' },
  ];

  const inputTxns = transactions.filter((t) => t.direction === 'INPUT');
  const outputTxns = transactions.filter((t) => t.direction === 'OUTPUT');

  const openItcModal = (t: FinGstTransaction) => {
    setModalError(null);
    setItcTarget(t);
    setItcForm({
      itcEligibility: t.itcEligibility === 'REVERSED' ? 'ELIGIBLE' : 'REVERSED',
      itcReversedAmount: String(t.totalTaxAmount),
      postReversalJournal: true,
    });
  };

  return (
    <FinanceLayout
      title="Indian GST Management"
      subtitle="Configurable HSN/SAC Slabs, Input/Output GST, ITC Reversals, GSTR-1/3B/2B, E-Invoice IRN & E-Way Bills"
      actions={
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="hrm-form-control"
            style={{ width: 140 }}
            placeholder="Period MMYYYY"
            value={returnPeriod}
            onChange={(e) => setReturnPeriod(e.target.value)}
            title="Filter by Return Period e.g. 122026 (leave blank for all)"
          />
          <button type="button" className="erp-btn erp-btn-secondary" onClick={handleSyncInventory} disabled={saving}>
            <RefreshCwIcon size={14} className={saving || loading ? 'erp-spin' : ''} />
            <span>Sync Inventory GST</span>
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-primary"
            onClick={() => {
              setModalError(null);
              setShowTxnModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>Record GST Entry</span>
          </button>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Output GST Liability</div>
          <div className="erp-stat-value">{formatInr(dashboard?.kpis.totalOutputGst)}</div>
          <div className="erp-stat-footer">
            RCM Liability: {formatInr(dashboard?.kpis.rcmLiability)}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Eligible Input Tax Credit</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(dashboard?.kpis.eligibleItc)}
          </div>
          <div className="erp-stat-footer">
            Gross Input: {formatInr(dashboard?.kpis.totalInputGst)} • Reversed: {formatInr(dashboard?.kpis.reversedItc)}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Net Cash GST Payable</div>
          <div className="erp-stat-value" style={{ color: '#dc2626' }}>
            {formatInr(dashboard?.kpis.netGstPayable)}
          </div>
          <div className="erp-stat-footer">
            ITC Carry Forward: {formatInr(dashboard?.kpis.itcCarryForward)}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">GST Register Volume</div>
          <div className="erp-stat-value">{dashboard?.transactionCount ?? 0}</div>
          <div className="erp-stat-footer">
            Period: {dashboard?.returnPeriod || 'ALL_PERIODS'}
          </div>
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

      {/* 1. DASHBOARD */}
      {tab === 'dashboard' && dashboard && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Head-wise GST Liability vs Eligible ITC Breakup</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Tax Head</th>
                  <th style={{ textAlign: 'right' }}>Output Tax</th>
                  <th style={{ textAlign: 'right' }}>Eligible Input ITC</th>
                  <th style={{ textAlign: 'right' }}>Net Difference</th>
                </tr>
              </thead>
              <tbody>
                {(['cgst', 'sgst', 'igst'] as const).map((head) => {
                  const outAmt = dashboard.headwise.output[head] || 0;
                  const inAmt = dashboard.headwise.inputEligible[head] || 0;
                  return (
                    <tr key={head}>
                      <td style={{ fontWeight: 700 }}>{head.toUpperCase()}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(outAmt)}</td>
                      <td style={{ textAlign: 'right', color: '#047857' }}>{formatInr(inAmt)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(outAmt - inAmt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. CONFIGURABLE SLABS */}
      {tab === 'config' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Configurable GST / Cess Slabs &amp; HSN/SAC Rates</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setRateForm({
                  code: '',
                  name: '',
                  taxType: 'GST',
                  hsnSacCode: '',
                  ratePercent: '18',
                  cgstRate: '9',
                  sgstRate: '9',
                  igstRate: '18',
                  cessRate: '0',
                  supplyCategory: 'TAXABLE',
                  isReverseChargeEligible: false,
                  itcEligible: true,
                  isActive: true,
                });
                setShowRateModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Configure Slab</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Description</th>
                  <th>HSN/SAC</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Total %</th>
                  <th style={{ textAlign: 'right' }}>CGST / SGST / IGST</th>
                  <th>ITC</th>
                  <th>RCM</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.code}</td>
                    <td>{r.name}</td>
                    <td>{r.hsnSacCode || '—'}</td>
                    <td>{r.supplyCategory}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{r.ratePercent}%</td>
                    <td style={{ textAlign: 'right', fontSize: 12 }}>
                      {r.cgstRate}% / {r.sgstRate}% / {r.igstRate}%{Number(r.cessRate) > 0 ? ` + Cess ${r.cessRate}%` : ''}
                    </td>
                    <td>{r.itcEligible ? 'Yes' : 'No'}</td>
                    <td>{r.isReverseChargeEligible ? 'Yes' : 'No'}</td>
                    <td>
                      <span className={`erp-badge ${r.isActive ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {r.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        onClick={() => {
                          setModalError(null);
                          setRateForm({
                            code: r.code,
                            name: r.name,
                            taxType: r.taxType,
                            hsnSacCode: r.hsnSacCode || '',
                            ratePercent: String(r.ratePercent),
                            cgstRate: String(r.cgstRate),
                            sgstRate: String(r.sgstRate),
                            igstRate: String(r.igstRate),
                            cessRate: String(r.cessRate || 0),
                            supplyCategory: r.supplyCategory,
                            isReverseChargeEligible: r.isReverseChargeEligible,
                            itcEligible: r.itcEligible,
                            isActive: r.isActive,
                          });
                          setShowRateModal(true);
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3, 4, 5. INPUT / OUTPUT / ITC REGISTERS */}
      {(tab === 'input' || tab === 'output' || tab === 'itc') && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              {tab === 'output'
                ? 'Output GST Register (Sales Invoices, Exports & Notes)'
                : tab === 'itc'
                  ? 'Input Tax Credit (ITC) Eligibility & Reversal Register'
                  : 'Input GST Register (Purchase Invoices & RCM)'}
            </h3>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Document #</th>
                  <th>Date</th>
                  <th>Party &amp; GSTIN</th>
                  <th>Supply / POS</th>
                  <th style={{ textAlign: 'right' }}>Taxable</th>
                  <th style={{ textAlign: 'right' }}>CGST / SGST</th>
                  <th style={{ textAlign: 'right' }}>IGST</th>
                  <th style={{ textAlign: 'right' }}>Total Tax</th>
                  <th>ITC Status</th>
                  <th>2B Status</th>
                  {tab !== 'output' && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {(tab === 'output' ? outputTxns : inputTxns).length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                      No records found. Use "Sync Inventory GST" or "Record GST Entry".
                    </td>
                  </tr>
                ) : (
                  (tab === 'output' ? outputTxns : inputTxns).map((t) => (
                    <tr key={t.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{t.documentNumber}</td>
                      <td>{new Date(t.documentDate).toLocaleDateString('en-IN')}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{t.partyName}</div>
                        <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                          {t.partyGstin || 'Unregistered / B2C'}
                        </div>
                      </td>
                      <td>
                        {t.supplyType} • State {t.placeOfSupplyCode}
                        {t.isReverseCharge ? ' (RCM)' : ''}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatInr(t.taxableValue)}</td>
                      <td style={{ textAlign: 'right', fontSize: 12 }}>
                        {formatInr(t.cgstAmount)} / {formatInr(t.sgstAmount)}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatInr(t.igstAmount)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(t.totalTaxAmount)}</td>
                      <td>
                        <span
                          className={`erp-badge ${
                            t.itcEligibility === 'ELIGIBLE'
                              ? 'erp-badge-emerald'
                              : t.itcEligibility === 'REVERSED'
                                ? 'erp-badge-amber'
                                : 'erp-badge-blue'
                          }`}
                        >
                          {t.itcEligibility}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`erp-badge ${
                            t.gstr2bStatus === 'MATCHED' ? 'erp-badge-emerald' : 'erp-badge-amber'
                          }`}
                        >
                          {t.gstr2bStatus}
                        </span>
                      </td>
                      {tab !== 'output' && (
                        <td>
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() => openItcModal(t)}
                          >
                            Manage ITC
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. GST RECONCILIATION HISTORY */}
      {tab === 'reconciliation' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>GST Reconciliation History</h3>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => setTab('gstr2b')}>
              Run GSTR-2B Reconciliation
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Return Type</th>
                  <th>Period</th>
                  <th style={{ textAlign: 'right' }}>Books Tax</th>
                  <th style={{ textAlign: 'right' }}>Portal Tax</th>
                  <th>Matched / Mismatch</th>
                  <th>Missing (Books / Portal)</th>
                  <th>Status / Portal ACK</th>
                </tr>
              </thead>
              <tbody>
                {reconciliations.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                      No reconciliations run yet. Use GSTR-2B Recon tab to match portal ITC data.
                    </td>
                  </tr>
                ) : (
                  reconciliations.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 700 }}>{r.returnType}</td>
                      <td>{r.returnPeriod}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.bookTaxTotal)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(r.portalTaxTotal)}</td>
                      <td>{r.matchedCount} matched / {r.mismatchCount} mismatch</td>
                      <td>{r.missingInBooksCnt} / {r.missingInPortalCnt}</td>
                      <td>
                        <span className={`erp-badge ${r.portalAckNumber ? 'erp-badge-emerald' : 'erp-badge-blue'}`}>
                          {r.preparationStatus}
                        </span>
                        {r.portalAckNumber && <div style={{ fontSize: 11 }}>{r.portalAckNumber}</div>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. GSTR-1 PREPARATION */}
      {tab === 'gstr1' && gstr1 && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>GSTR-1 Preparation Sheet ({gstr1.returnPeriod})</h3>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>
              Export GSTR-1 CSV
            </button>
          </div>
          <p style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: '8px 12px', borderRadius: 6, marginBottom: 12 }}>
            {gstr1.notice}
          </p>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>GSTR-1 Table</th>
                  <th style={{ textAlign: 'right' }}>Invoices</th>
                  <th style={{ textAlign: 'right' }}>Taxable Value</th>
                  <th style={{ textAlign: 'right' }}>CGST</th>
                  <th style={{ textAlign: 'right' }}>SGST</th>
                  <th style={{ textAlign: 'right' }}>IGST</th>
                  <th style={{ textAlign: 'right' }}>Total Tax</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(gstr1.sections || {}).map(([sec, v]: [string, any]) => (
                  <tr key={sec}>
                    <td style={{ fontWeight: 700, textTransform: 'uppercase' }}>{sec}</td>
                    <td style={{ textAlign: 'right' }}>{v.count}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(v.taxableValue)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(v.cgst)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(v.sgst)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(v.igst)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(v.totalTax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. GSTR-3B PREPARATION */}
      {tab === 'gstr3b' && gstr3b && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>GSTR-3B Summary Preparation ({gstr3b.returnPeriod})</h3>
            <button type="button" className="erp-btn erp-btn-secondary" onClick={() => window.print()}>
              Print Summary
            </button>
          </div>
          <p style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: '8px 12px', borderRadius: 6, marginBottom: 12 }}>
            {gstr3b.notice}
          </p>
          <div className="erp-stats-grid">
            <div className="erp-stat-card">
              <div className="erp-stat-header">Table 3.1: Outward + RCM Tax</div>
              <div className="erp-stat-value">
                {formatInr(
                  Number(gstr3b.table3_1_outwardAndRcm?.outwardTaxableTax || 0) +
                    Number(gstr3b.table3_1_outwardAndRcm?.inwardRcmLiability || 0),
                )}
              </div>
              <div className="erp-stat-footer">
                Outward: {formatInr(gstr3b.table3_1_outwardAndRcm?.outwardTaxableTax)} • RCM: {formatInr(gstr3b.table3_1_outwardAndRcm?.inwardRcmLiability)}
              </div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header">Table 4: Net Eligible ITC</div>
              <div className="erp-stat-value" style={{ color: '#047857' }}>
                {formatInr(gstr3b.table4_eligibleItc?.netItcAvailable)}
              </div>
              <div className="erp-stat-footer">
                Reversed: {formatInr(gstr3b.table4_eligibleItc?.itcReversed)} • Ineligible: {formatInr(gstr3b.table4_eligibleItc?.ineligibleItc)}
              </div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-header">Table 6: Net Cash Payable</div>
              <div className="erp-stat-value" style={{ color: '#dc2626' }}>
                {formatInr(gstr3b.table6_taxPayable?.netCashGstPayable)}
              </div>
              <div className="erp-stat-footer">
                Credit Balance C/F: {formatInr(gstr3b.table6_taxPayable?.itcCarryForward)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. GSTR-2B RECONCILIATION WORKBENCH */}
      {tab === 'gstr2b' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>GSTR-2B Auto-Drafted ITC Statement Reconciliation</h3>
          <form onSubmit={handleReconcileGstr2b} className="hrm-form-stack">
            <div className="hrm-form-grid-2">
              <div className="hrm-form-field">
                <label className="hrm-form-label">Return Period (MMYYYY) *</label>
                <input
                  className="hrm-form-control"
                  required
                  value={gstr2bForm.returnPeriod}
                  onChange={(e) => setGstr2bForm({ ...gstr2bForm, returnPeriod: e.target.value })}
                />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Verified GSTN ACK / ARN (Leave blank if draft)</label>
                <input
                  className="hrm-form-control"
                  value={gstr2bForm.portalAckNumber}
                  onChange={(e) => setGstr2bForm({ ...gstr2bForm, portalAckNumber: e.target.value })}
                />
              </div>
            </div>
            <div className="hrm-form-field">
              <label className="hrm-form-label">Portal Rows CSV (supplierGstin,invoiceNumber,taxableValue,totalTaxAmount)</label>
              <textarea
                rows={4}
                className="hrm-form-textarea"
                value={gstr2bForm.csvRows}
                onChange={(e) => setGstr2bForm({ ...gstr2bForm, csvRows: e.target.value })}
              />
            </div>
            <div>
              <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                Run GSTR-2B Match
              </button>
            </div>
          </form>

          {gstr2bResult && (
            <div className="erp-table-responsive" style={{ marginTop: 16 }}>
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Invoice #</th>
                    <th>Supplier GSTIN</th>
                    <th style={{ textAlign: 'right' }}>Portal Tax</th>
                    <th style={{ textAlign: 'right' }}>Book Tax</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {gstr2bResult.lineComparison.map((row: any, idx: number) => (
                    <tr key={idx}>
                      <td>
                        <span className={`erp-badge ${row.status === 'MATCHED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>{row.documentNumber || row.portalRow?.documentNumber}</td>
                      <td style={{ fontFamily: 'monospace' }}>{row.partyGstin || row.portalRow?.partyGstin}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(row.portalTax ?? row.portalRow?.totalTaxAmount)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(row.bookTax ?? 0)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(row.variance ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 10. E-INVOICE IRN */}
      {tab === 'e-invoice' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>E-Invoice IRN Tracking Register</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
                IRN values are marked IRN_RECORDED only when a verified IRP Acknowledgement Number is supplied.
              </p>
            </div>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowEInvoiceModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Record E-Invoice / IRN</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>IRN Hash</th>
                  <th>IRP Ack # / Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {eInvoices.map((ei) => (
                  <tr key={ei.id}>
                    <td style={{ fontWeight: 700 }}>{ei.invoiceNumber}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{ei.irn || 'Pending IRP Generation'}</td>
                    <td>
                      {ei.ackNumber || '—'}
                      {ei.ackDate ? ` (${new Date(ei.ackDate).toLocaleDateString('en-IN')})` : ''}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          ei.status === 'IRN_RECORDED'
                            ? 'erp-badge-emerald'
                            : ei.status === 'CANCELLED'
                              ? 'erp-badge-amber'
                              : 'erp-badge-blue'
                        }`}
                      >
                        {ei.status}
                      </span>
                    </td>
                    <td>
                      {ei.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            const reason = window.prompt('E-Invoice cancellation reason:');
                            if (!reason) return;
                            await financeService.cancelEInvoice(ei.id, reason);
                            setSuccess(`Cancelled E-Invoice '${ei.invoiceNumber}'`);
                            await loadAll();
                          }}
                        >
                          Cancel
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

      {/* 11. E-WAY BILLS */}
      {tab === 'e-way-bill' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>E-Way Bill References (Finance &amp; Inventory Delivery Challans)</h3>
            <button
              type="button"
              className="erp-btn erp-btn-primary"
              onClick={() => {
                setModalError(null);
                setShowEWayModal(true);
              }}
            >
              <PlusIcon size={14} />
              <span>Record E-Way Bill</span>
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>E-Way Bill #</th>
                  <th>Document / Challan #</th>
                  <th>Transporter &amp; Vehicle</th>
                  <th>Route (From -&gt; To)</th>
                  <th>Validity</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {eWayBills.map((ew) => (
                  <tr key={ew.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{ew.ewayBillNumber}</td>
                    <td>{ew.documentNumber}</td>
                    <td>{ew.transporterName || '—'} {ew.vehicleNumber ? `(${ew.vehicleNumber})` : ''}</td>
                    <td>{ew.dispatchFrom || '—'} -&gt; {ew.deliverTo || '—'}</td>
                    <td>{ew.validUntil ? new Date(ew.validUntil).toLocaleDateString('en-IN') : 'Open'}</td>
                    <td><span className="erp-badge erp-badge-blue">FINANCE</span></td>
                  </tr>
                ))}
                {challanEwayRefs.map((ch) => (
                  <tr key={ch.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{ch.ewayBillRef}</td>
                    <td>{ch.challanNumber}</td>
                    <td>{ch.transportDetails || '—'} {ch.vehicleNumber ? `(${ch.vehicleNumber})` : ''}</td>
                    <td>Inventory Dispatch</td>
                    <td>{new Date(ch.dispatchDate).toLocaleDateString('en-IN')}</td>
                    <td><span className="erp-badge erp-badge-emerald">INV_CHALLAN</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 12. REPORTS */}
      {tab === 'reports' && dashboard && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Consolidated GST Compliance Summary</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>
                Download Register CSV
              </button>
              <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>
                Print Report
              </button>
            </div>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Summary Metric</th>
                  <th style={{ textAlign: 'right' }}>Amount (INR)</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Total Output GST (Outward Taxable Supplies)</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(dashboard.kpis.totalOutputGst)}</td></tr>
                <tr><td>Reverse Charge Mechanism (RCM) Liability</td><td style={{ textAlign: 'right' }}>{formatInr(dashboard.kpis.rcmLiability)}</td></tr>
                <tr><td>Gross Input GST Paid on Purchases</td><td style={{ textAlign: 'right' }}>{formatInr(dashboard.kpis.totalInputGst)}</td></tr>
                <tr><td>Net Eligible Input Tax Credit (ITC)</td><td style={{ textAlign: 'right', color: '#047857', fontWeight: 700 }}>{formatInr(dashboard.kpis.eligibleItc)}</td></tr>
                <tr><td>Reversed Input Tax Credit</td><td style={{ textAlign: 'right', color: '#d97706' }}>{formatInr(dashboard.kpis.reversedItc)}</td></tr>
                <tr><td>Ineligible ITC (Non-Creditable)</td><td style={{ textAlign: 'right' }}>{formatInr(dashboard.kpis.ineligibleItc)}</td></tr>
                <tr><td><strong>Net Cash GST Payable / (ITC Carry Forward)</strong></td><td style={{ textAlign: 'right', fontWeight: 800 }}>{dashboard.kpis.netGstPayable > 0 ? formatInr(dashboard.kpis.netGstPayable) : `(${formatInr(dashboard.kpis.itcCarryForward)})`}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAX SLAB MODAL */}
      {showRateModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Configure GST / Cess Slab</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowRateModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSaveRate} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Slab Code *</label>
                        <input className="hrm-form-control" required value={rateForm.code} onChange={(e) => setRateForm({ ...rateForm, code: e.target.value })} placeholder="GST-18" />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">HSN / SAC Code</label>
                        <input className="hrm-form-control" value={rateForm.hsnSacCode} onChange={(e) => setRateForm({ ...rateForm, hsnSacCode: e.target.value })} placeholder="9983" />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Slab Name *</label>
                      <input className="hrm-form-control" required value={rateForm.name} onChange={(e) => setRateForm({ ...rateForm, name: e.target.value })} />
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Rate % *</label>
                        <input type="number" step="0.01" className="hrm-form-control" required value={rateForm.ratePercent} onChange={(e) => setRateForm({ ...rateForm, ratePercent: e.target.value, cgstRate: String(Number(e.target.value) / 2), sgstRate: String(Number(e.target.value) / 2), igstRate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cess %</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={rateForm.cessRate} onChange={(e) => setRateForm({ ...rateForm, cessRate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select className="hrm-form-control" value={rateForm.supplyCategory} onChange={(e) => setRateForm({ ...rateForm, supplyCategory: e.target.value })}>
                          <option value="TAXABLE">TAXABLE</option>
                          <option value="EXEMPT">EXEMPT</option>
                          <option value="NIL_RATED">NIL_RATED</option>
                          <option value="NON_GST">NON_GST</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={rateForm.itcEligible} onChange={(e) => setRateForm({ ...rateForm, itcEligible: e.target.checked })} />
                        ITC Eligible
                      </label>
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={rateForm.isReverseChargeEligible} onChange={(e) => setRateForm({ ...rateForm, isReverseChargeEligible: e.target.checked })} />
                        RCM Applicable
                      </label>
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={rateForm.isActive} onChange={(e) => setRateForm({ ...rateForm, isActive: e.target.checked })} />
                        Active
                      </label>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowRateModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Slab</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* RECORD GST TRANSACTION MODAL */}
      {showTxnModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record Manual GST Transaction</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowTxnModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleCreateTxn} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Direction</label>
                        <select className="hrm-form-control" value={txnForm.direction} onChange={(e) => setTxnForm({ ...txnForm, direction: e.target.value })}>
                          <option value="INPUT">INPUT (Purchase/RCM)</option>
                          <option value="OUTPUT">OUTPUT (Sales/Note)</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supply Type</label>
                        <select className="hrm-form-control" value={txnForm.supplyType} onChange={(e) => setTxnForm({ ...txnForm, supplyType: e.target.value })}>
                          <option value="B2B">B2B</option>
                          <option value="B2C">B2C</option>
                          <option value="RCM">RCM (Reverse Charge)</option>
                          <option value="EXPORT">EXPORT</option>
                          <option value="CREDIT_NOTE">CREDIT_NOTE</option>
                          <option value="DEBIT_NOTE">DEBIT_NOTE</option>
                          <option value="EXEMPT">EXEMPT</option>
                          <option value="NIL_RATED">NIL_RATED</option>
                          <option value="NON_GST">NON_GST</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Place of Supply State Code *</label>
                        <input className="hrm-form-control" required value={txnForm.placeOfSupplyCode} onChange={(e) => setTxnForm({ ...txnForm, placeOfSupplyCode: e.target.value })} placeholder="33" />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Document # *</label>
                        <input className="hrm-form-control" required value={txnForm.documentNumber} onChange={(e) => setTxnForm({ ...txnForm, documentNumber: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Document Date *</label>
                        <input type="date" className="hrm-form-control" required value={txnForm.documentDate} onChange={(e) => setTxnForm({ ...txnForm, documentDate: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Party Name *</label>
                        <input className="hrm-form-control" required value={txnForm.partyName} onChange={(e) => setTxnForm({ ...txnForm, partyName: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Party GSTIN (Optional for B2C)</label>
                        <input className="hrm-form-control" value={txnForm.partyGstin} onChange={(e) => setTxnForm({ ...txnForm, partyGstin: e.target.value.toUpperCase() })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Taxable Value (INR) *</label>
                        <input type="number" step="0.01" className="hrm-form-control" required value={txnForm.taxableValue} onChange={(e) => setTxnForm({ ...txnForm, taxableValue: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">GST Rate % *</label>
                        <input type="number" step="0.01" className="hrm-form-control" required value={txnForm.gstRate} onChange={(e) => setTxnForm({ ...txnForm, gstRate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">HSN/SAC Code</label>
                        <input className="hrm-form-control" value={txnForm.hsnSacCode} onChange={(e) => setTxnForm({ ...txnForm, hsnSacCode: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowTxnModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Record Entry</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ITC ELIGIBILITY / REVERSAL MODAL */}
      {itcTarget &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Manage ITC: {itcTarget.documentNumber}</h2>
                <button type="button" className="erp-modal-close" onClick={() => setItcTarget(null)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleUpdateItc} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">ITC Eligibility Status</label>
                      <select className="hrm-form-control" value={itcForm.itcEligibility} onChange={(e) => setItcForm({ ...itcForm, itcEligibility: e.target.value })}>
                        <option value="ELIGIBLE">ELIGIBLE</option>
                        <option value="REVERSED">REVERSED</option>
                        <option value="INELIGIBLE">INELIGIBLE</option>
                      </select>
                    </div>
                    {itcForm.itcEligibility === 'REVERSED' && (
                      <>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Reversed Tax Amount (INR)</label>
                          <input type="number" step="0.01" className="hrm-form-control" value={itcForm.itcReversedAmount} onChange={(e) => setItcForm({ ...itcForm, itcReversedAmount: e.target.value })} />
                        </div>
                        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                          <input type="checkbox" checked={itcForm.postReversalJournal} onChange={(e) => setItcForm({ ...itcForm, postReversalJournal: e.target.checked })} />
                          Post GL ITC Reversal Journal (Dr Expense / Cr Input GST)
                        </label>
                      </>
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setItcTarget(null)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    <CheckCircleIcon size={14} /> Update ITC
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* E-INVOICE MODAL */}
      {showEInvoiceModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record E-Invoice Metadata / Verified IRN</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowEInvoiceModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSaveEInvoice} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Invoice Number *</label>
                      <input className="hrm-form-control" required value={eInvForm.invoiceNumber} onChange={(e) => setEInvForm({ ...eInvForm, invoiceNumber: e.target.value })} />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Verified IRP IRN (Leave blank if awaiting IRP)</label>
                      <input className="hrm-form-control" value={eInvForm.irn} onChange={(e) => setEInvForm({ ...eInvForm, irn: e.target.value })} />
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IRP Ack Number</label>
                        <input className="hrm-form-control" value={eInvForm.ackNumber} onChange={(e) => setEInvForm({ ...eInvForm, ackNumber: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IRP Ack Date</label>
                        <input type="date" className="hrm-form-control" value={eInvForm.ackDate} onChange={(e) => setEInvForm({ ...eInvForm, ackDate: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowEInvoiceModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save E-Invoice</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* E-WAY BILL MODAL */}
      {showEWayModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Record E-Way Bill Reference</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowEWayModal(false)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSaveEWay} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">E-Way Bill Number *</label>
                        <input className="hrm-form-control" required value={eWayForm.ewayBillNumber} onChange={(e) => setEWayForm({ ...eWayForm, ewayBillNumber: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Invoice / Challan # *</label>
                        <input className="hrm-form-control" required value={eWayForm.documentNumber} onChange={(e) => setEWayForm({ ...eWayForm, documentNumber: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Transporter Name</label>
                        <input className="hrm-form-control" value={eWayForm.transporterName} onChange={(e) => setEWayForm({ ...eWayForm, transporterName: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Vehicle Number</label>
                        <input className="hrm-form-control" value={eWayForm.vehicleNumber} onChange={(e) => setEWayForm({ ...eWayForm, vehicleNumber: e.target.value.toUpperCase() })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Dispatch From</label>
                        <input className="hrm-form-control" value={eWayForm.dispatchFrom} onChange={(e) => setEWayForm({ ...eWayForm, dispatchFrom: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Deliver To</label>
                        <input className="hrm-form-control" value={eWayForm.deliverTo} onChange={(e) => setEWayForm({ ...eWayForm, deliverTo: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Valid Until</label>
                        <input type="date" className="hrm-form-control" value={eWayForm.validUntil} onChange={(e) => setEWayForm({ ...eWayForm, validUntil: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowEWayModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save E-Way Bill</button>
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
