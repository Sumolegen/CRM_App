import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinAssetCategory,
  type FinAssetDisposal,
  type FinDepreciationEntry,
  type FinFixedAsset,
  type SharedLookups,
} from '../../types/finance.types';
import { CheckCircleIcon, PlusIcon, RefreshCwIcon, XIcon } from '../../components/common/Icons';

export type FixedAssetTab =
  | 'register'
  | 'categories'
  | 'acquisition'
  | 'allocation'
  | 'depreciation'
  | 'transfer'
  | 'disposal'
  | 'reports';

function defaultPeriodCode(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

export const FixedAssetsPage: React.FC<{ initialTab?: FixedAssetTab }> = ({
  initialTab = 'register',
}) => {
  const [tab, setTab] = useState<FixedAssetTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [categories, setCategories] = useState<FinAssetCategory[]>([]);
  const [assets, setAssets] = useState<FinFixedAsset[]>([]);
  const [depEntries, setDepEntries] = useState<FinDepreciationEntry[]>([]);
  const [disposals, setDisposals] = useState<FinAssetDisposal[]>([]);
  const [report, setReport] = useState<any | null>(null);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [acqForm, setAcqForm] = useState({
    assetCode: '',
    assetName: '',
    categoryId: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    putToUseDate: new Date().toISOString().slice(0, 10),
    purchaseCost: '',
    salvageValue: '0',
    supplierId: '',
    invoiceRef: '',
    branchId: '',
    locationText: '',
    assignedEmployeeId: '',
    depreciationMethod: 'SLM',
    postAcquisitionJournal: true,
  });

  const [depForm, setDepForm] = useState({
    depreciationDate: new Date().toISOString().slice(0, 10),
    periodCode: defaultPeriodCode(),
    postJournal: true,
    applyHalfYearTaxRule: false,
  });

  const [transferTarget, setTransferTarget] = useState<FinFixedAsset | null>(null);
  const [transferForm, setTransferForm] = useState({
    branchId: '',
    locationText: '',
    assignedEmployeeId: '',
    reason: '',
  });

  const [disposalTarget, setDisposalTarget] = useState<FinFixedAsset | null>(null);
  const [disposalForm, setDisposalForm] = useState({
    disposalType: 'SALE',
    disposalDate: new Date().toISOString().slice(0, 10),
    proceedsAmount: '0',
    reason: '',
  });

  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    bookMethod: 'SLM',
    defaultUsefulLifeYr: '5',
    defaultBookRatePct: '18',
    taxBlockName: '',
    defaultTaxRatePct: '15',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [catRes, astRes, depRes, dispRes, repRes, lkpRes] = await Promise.all([
        financeService.getAssetCategories(),
        financeService.getFixedAssets(),
        financeService.getAssetDepreciations(),
        financeService.getAssetDisposals(),
        financeService.getAssetReports(),
        financeService.getSharedLookups(),
      ]);
      setCategories(catRes.data || []);
      setAssets(astRes.data || []);
      setDepEntries(depRes.data || []);
      setDisposals(dispRes.data || []);
      setReport(repRes);
      setLookups(lkpRes);
      if (catRes.data?.length && !acqForm.categoryId) {
        setAcqForm((p) => ({ ...p, categoryId: catRes.data[0].id }));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load Fixed Assets data');
    } finally {
      setLoading(false);
    }
  }, [acqForm.categoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAcquire = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await financeService.acquireFixedAsset({
        ...acqForm,
        assetCode: acqForm.assetCode.trim() || undefined,
        purchaseCost: Number(acqForm.purchaseCost),
        salvageValue: Number(acqForm.salvageValue || 0),
        supplierId: acqForm.supplierId || undefined,
        branchId: acqForm.branchId || undefined,
        assignedEmployeeId: acqForm.assignedEmployeeId || undefined,
      });
      setSuccess(`Capitalised fixed asset '${created.assetCode}' (${created.assetName})`);
      setAcqForm({ ...acqForm, assetCode: '', assetName: '', purchaseCost: '', invoiceRef: '' });
      setTab('register');
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to capitalise fixed asset');
    } finally {
      setSaving(false);
    }
  };

  const handleRunDepreciation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const res = await financeService.runDepreciation(depForm);
      setSuccess(
        `Depreciation Run ${res.periodCode}: ${res.assetsDepreciated} asset(s), Book Dep ${formatInr(res.totalBookDepreciation)}`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to run depreciation');
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    try {
      setSaving(true);
      setModalError(null);
      await financeService.transferFixedAsset(transferTarget.id, transferForm);
      setSuccess(`Updated allocation/transfer for '${transferTarget.assetCode}'`);
      setTransferTarget(null);
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to transfer asset');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitDisposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disposalTarget) return;
    try {
      setSaving(true);
      setModalError(null);
      await financeService.submitAssetDisposal(disposalTarget.id, {
        ...disposalForm,
        proceedsAmount: Number(disposalForm.proceedsAmount || 0),
      });
      setSuccess(`Submitted ${disposalForm.disposalType} request for '${disposalTarget.assetCode}'`);
      setDisposalTarget(null);
      setTab('disposal');
      await loadAll();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to submit asset disposal');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: FixedAssetTab; label: string }> = [
    { id: 'register', label: 'Asset Register' },
    { id: 'categories', label: 'Asset Categories' },
    { id: 'acquisition', label: 'Asset Acquisition' },
    { id: 'allocation', label: 'Asset Allocation' },
    { id: 'depreciation', label: 'Depreciation' },
    { id: 'transfer', label: 'Asset Transfer' },
    { id: 'disposal', label: 'Asset Disposal' },
    { id: 'reports', label: 'Depreciation Reports' },
  ];

  const openTransfer = (a: FinFixedAsset) => {
    setModalError(null);
    setTransferTarget(a);
    setTransferForm({
      branchId: a.branchId || '',
      locationText: a.locationText || '',
      assignedEmployeeId: a.assignedEmployeeId || '',
      reason: '',
    });
  };

  return (
    <FinanceLayout
      title="Fixed Asset Management & Dual Depreciation"
      subtitle="Indian Schedule II Book Depreciation (SLM/WDV), Separate Income-Tax Block WDV, Custodian Allocation & Disposals"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAll}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={() => setTab('acquisition')}>
            <PlusIcon size={15} />
            <span>Acquire Asset</span>
          </button>
        </div>
      }
    >
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-header">Gross Fixed Assets</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalGrossCost)}</div>
          <div className="erp-stat-footer">{report?.kpis?.activeAssets ?? 0} active asset(s)</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Net Book Value (Ind AS)</div>
          <div className="erp-stat-value" style={{ color: '#047857' }}>
            {formatInr(report?.kpis?.totalNetBookValue)}
          </div>
          <div className="erp-stat-footer">Accum Dep: {formatInr(report?.kpis?.totalAccumBookDep)}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Income-Tax Block WDV</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.totalTaxWdv)}</div>
          <div className="erp-stat-footer">Maintained separately for Deferred Tax</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Book vs Tax Timing Diff</div>
          <div className="erp-stat-value">{formatInr(report?.kpis?.bookVsTaxTimingDiff)}</div>
          <div className="erp-stat-footer">{disposals.length} disposal request(s)</div>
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

      {/* 1, 4, 6. ASSET REGISTER / ALLOCATION / TRANSFER */}
      {(tab === 'register' || tab === 'allocation' || tab === 'transfer') && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
            {tab === 'allocation'
              ? 'Custodian Allocation & Branch Mapping'
              : tab === 'transfer'
                ? 'Inter-Branch & Employee Asset Transfers'
                : 'Fixed Asset Register'}
          </h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Asset Code / Name</th>
                  <th>Category &amp; Method</th>
                  <th>Custodian / Branch</th>
                  <th style={{ textAlign: 'right' }}>Gross Cost</th>
                  <th style={{ textAlign: 'right' }}>Net Book Value</th>
                  <th style={{ textAlign: 'right' }}>Tax WDV ({'%'})</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{a.assetCode}</div>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{a.assetName}</div>
                    </td>
                    <td>
                      <div>{a.category?.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {a.depreciationMethod} ({a.depreciationRatePct}%)
                      </div>
                    </td>
                    <td>
                      <div>
                        {a.assignedEmployee
                          ? `${a.assignedEmployee.firstName} ${a.assignedEmployee.lastName}`
                          : 'Unassigned'}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {a.branch?.name || 'HQ'} {a.locationText ? `• ${a.locationText}` : ''}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>{formatInr(a.purchaseCost)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(a.currentBookValue)}</td>
                    <td style={{ textAlign: 'right', fontSize: 12 }}>
                      {formatInr(a.currentTaxWdv)} ({a.taxDepreciationRatePct}%)
                    </td>
                    <td>
                      <span className={`erp-badge ${a.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td>
                      {a.status === 'ACTIVE' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() => openTransfer(a)}
                          >
                            Allocate / Transfer
                          </button>
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() => {
                              setModalError(null);
                              setDisposalTarget(a);
                            }}
                          >
                            Dispose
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

      {/* 2. CATEGORIES */}
      {tab === 'categories' && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Asset Categories (Book Method vs Income-Tax Act Blocks)</h3>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => setShowCatModal(true)}>
              <PlusIcon size={14} /> Add Category
            </button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Category</th>
                  <th>Book Method / Life</th>
                  <th style={{ textAlign: 'right' }}>Book Rate %</th>
                  <th>Income-Tax Block</th>
                  <th style={{ textAlign: 'right' }}>Tax Rate %</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.code}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.bookMethod} • {c.defaultUsefulLifeYr} yrs</td>
                    <td style={{ textAlign: 'right' }}>{c.defaultBookRatePct}%</td>
                    <td>{c.taxBlockName || 'Standard Block'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{c.defaultTaxRatePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ASSET ACQUISITION */}
      {tab === 'acquisition' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Capitalise / Acquire New Fixed Asset</h3>
          <form onSubmit={handleAcquire} className="hrm-form-stack">
            <div className="hrm-form-grid-3">
              <div className="hrm-form-field">
                <label className="hrm-form-label">Category *</label>
                <select className="hrm-form-control" required value={acqForm.categoryId} onChange={(e) => setAcqForm({ ...acqForm, categoryId: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.bookMethod})</option>)}
                </select>
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Asset Name *</label>
                <input className="hrm-form-control" required value={acqForm.assetName} onChange={(e) => setAcqForm({ ...acqForm, assetName: e.target.value })} />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Asset Code (Auto if blank)</label>
                <input className="hrm-form-control" value={acqForm.assetCode} onChange={(e) => setAcqForm({ ...acqForm, assetCode: e.target.value })} />
              </div>
            </div>
            <div className="hrm-form-grid-3">
              <div className="hrm-form-field">
                <label className="hrm-form-label">Purchase Date *</label>
                <input type="date" required className="hrm-form-control" value={acqForm.purchaseDate} onChange={(e) => setAcqForm({ ...acqForm, purchaseDate: e.target.value })} />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Purchase Cost (INR) *</label>
                <input type="number" step="0.01" required className="hrm-form-control" value={acqForm.purchaseCost} onChange={(e) => setAcqForm({ ...acqForm, purchaseCost: e.target.value })} />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Salvage Value (INR)</label>
                <input type="number" step="0.01" className="hrm-form-control" value={acqForm.salvageValue} onChange={(e) => setAcqForm({ ...acqForm, salvageValue: e.target.value })} />
              </div>
            </div>
            <div className="hrm-form-grid-3">
              <div className="hrm-form-field">
                <label className="hrm-form-label">Supplier (Inventory Linked)</label>
                <select className="hrm-form-control" value={acqForm.supplierId} onChange={(e) => setAcqForm({ ...acqForm, supplierId: e.target.value })}>
                  <option value="">None</option>
                  {(lookups?.suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
                </select>
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Branch</label>
                <select className="hrm-form-control" value={acqForm.branchId} onChange={(e) => setAcqForm({ ...acqForm, branchId: e.target.value })}>
                  <option value="">HQ</option>
                  {(lookups?.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Custodian Employee (HRM)</label>
                <select className="hrm-form-control" value={acqForm.assignedEmployeeId} onChange={(e) => setAcqForm({ ...acqForm, assignedEmployeeId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {(lookups?.employees || []).map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.employeeNumber})</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                <input type="checkbox" checked={acqForm.postAcquisitionJournal} onChange={(e) => setAcqForm({ ...acqForm, postAcquisitionJournal: e.target.checked })} />
                Post Capitalisation Journal (Dr Fixed Asset / Cr AP)
              </label>
              <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Capitalise Asset</button>
            </div>
          </form>
        </div>
      )}

      {/* 5. DEPRECIATION */}
      {tab === 'depreciation' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Run Monthly Book &amp; Tax Depreciation Batch</h3>
            <form onSubmit={handleRunDepreciation} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Period Code (YYYY-MM)</label>
                <input className="hrm-form-control" required value={depForm.periodCode} onChange={(e) => setDepForm({ ...depForm, periodCode: e.target.value })} />
              </div>
              <div className="hrm-form-field">
                <label className="hrm-form-label">Run Date</label>
                <input type="date" className="hrm-form-control" required value={depForm.depreciationDate} onChange={(e) => setDepForm({ ...depForm, depreciationDate: e.target.value })} />
              </div>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginBottom: 8 }}>
                <input type="checkbox" checked={depForm.applyHalfYearTaxRule} onChange={(e) => setDepForm({ ...depForm, applyHalfYearTaxRule: e.target.checked })} />
                Apply IT Act &lt;180 Days Half-Rate Rule
              </label>
              <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Run &amp; Post Depreciation</button>
            </form>
          </div>

          <div className="erp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Posted Depreciation Schedule (Book vs Income-Tax Act)</h3>
            <div className="erp-table-responsive">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Asset</th>
                    <th style={{ textAlign: 'right' }}>Book Dep (GL)</th>
                    <th style={{ textAlign: 'right' }}>Tax Dep (IT Block)</th>
                    <th style={{ textAlign: 'right' }}>Closing Book Val</th>
                    <th style={{ textAlign: 'right' }}>Closing Tax WDV</th>
                    <th>Journal #</th>
                  </tr>
                </thead>
                <tbody>
                  {depEntries.map((d) => (
                    <tr key={d.id}>
                      <td>{d.periodCode} ({d.fiscalYearCode})</td>
                      <td>{d.asset?.assetCode} — {d.asset?.assetName}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(d.bookDepreciationAmt)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(d.taxDepreciationAmt)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(d.closingBookValue)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(d.closingTaxWdv)}</td>
                      <td style={{ fontFamily: 'monospace' }}>{d.journal?.journalNumber || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 7. ASSET DISPOSALS */}
      {tab === 'disposal' && (
        <div className="erp-card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Asset Sales, Scraps &amp; Write-Offs</h3>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Type / Date</th>
                  <th style={{ textAlign: 'right' }}>Proceeds</th>
                  <th style={{ textAlign: 'right' }}>Book Value</th>
                  <th style={{ textAlign: 'right' }}>Gain / (Loss)</th>
                  <th>Status / GL</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {disposals.map((d) => (
                  <tr key={d.id}>
                    <td>{d.asset?.assetCode} — {d.asset?.assetName}</td>
                    <td>{d.disposalType} • {new Date(d.disposalDate).toLocaleDateString('en-IN')}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(d.proceedsAmount)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(d.bookValueAtDisp)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: Number(d.gainOrLossAmount) >= 0 ? '#047857' : '#dc2626' }}>
                      {formatInr(d.gainOrLossAmount)}
                    </td>
                    <td>
                      <span className={`erp-badge ${d.status === 'APPROVED_POSTED' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {d.status}
                      </span>
                      {d.journal && <div style={{ fontSize: 11 }}>{d.journal.journalNumber}</div>}
                    </td>
                    <td>
                      {d.status === 'PENDING_APPROVAL' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-primary"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={async () => {
                            try {
                              await financeService.approveAndPostAssetDisposal(d.id);
                              setSuccess('Approved & posted disposal GL entry');
                              await loadAll();
                            } catch (err: any) {
                              setError(err?.message);
                            }
                          }}
                        >
                          <CheckCircleIcon size={12} /> Approve &amp; Post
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

      {/* 8. REPORTS */}
      {tab === 'reports' && report && (
        <div className="erp-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Fixed Asset Valuation &amp; Dual Depreciation Report</h3>
            <button type="button" className="erp-btn erp-btn-primary" onClick={() => window.print()}>Print Schedule</button>
          </div>
          <div className="erp-table-responsive">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Asset Code</th>
                  <th>Name</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Gross Block</th>
                  <th style={{ textAlign: 'right' }}>Accum Book Dep</th>
                  <th style={{ textAlign: 'right' }}>Net Book Value</th>
                  <th style={{ textAlign: 'right' }}>Tax Block WDV</th>
                </tr>
              </thead>
              <tbody>
                {(report.assets || []).map((a: FinFixedAsset) => (
                  <tr key={a.id}>
                    <td style={{ fontFamily: 'monospace' }}>{a.assetCode}</td>
                    <td>{a.assetName}</td>
                    <td>{a.depreciationMethod}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(a.purchaseCost)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(a.accumulatedDepreciation)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatInr(a.currentBookValue)}</td>
                    <td style={{ textAlign: 'right' }}>{formatInr(a.currentTaxWdv)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODALS: TRANSFER / DISPOSAL / CATEGORY */}
      {transferTarget &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Allocate / Transfer {transferTarget.assetCode}</h2>
                <button type="button" className="erp-modal-close" onClick={() => setTransferTarget(null)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleTransfer} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Target Branch</label>
                        <select className="hrm-form-control" value={transferForm.branchId} onChange={(e) => setTransferForm({ ...transferForm, branchId: e.target.value })}>
                          <option value="">HQ / Default</option>
                          {(lookups?.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Custodian Employee</label>
                        <select className="hrm-form-control" value={transferForm.assignedEmployeeId} onChange={(e) => setTransferForm({ ...transferForm, assignedEmployeeId: e.target.value })}>
                          <option value="">Unassigned</option>
                          {(lookups?.employees || []).map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Location Desk / Floor</label>
                      <input className="hrm-form-control" value={transferForm.locationText} onChange={(e) => setTransferForm({ ...transferForm, locationText: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setTransferTarget(null)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Save Transfer</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {disposalTarget &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Dispose Asset {disposalTarget.assetCode}</h2>
                <button type="button" className="erp-modal-close" onClick={() => setDisposalTarget(null)}><XIcon size={18} /></button>
              </div>
              <form onSubmit={handleSubmitDisposal} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Disposal Type</label>
                        <select className="hrm-form-control" value={disposalForm.disposalType} onChange={(e) => setDisposalForm({ ...disposalForm, disposalType: e.target.value })}>
                          <option value="SALE">SALE</option>
                          <option value="SCRAP">SCRAP</option>
                          <option value="WRITE_OFF">WRITE_OFF</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date</label>
                        <input type="date" required className="hrm-form-control" value={disposalForm.disposalDate} onChange={(e) => setDisposalForm({ ...disposalForm, disposalDate: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Sale Proceeds (INR)</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={disposalForm.proceedsAmount} onChange={(e) => setDisposalForm({ ...disposalForm, proceedsAmount: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setDisposalTarget(null)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Submit Disposal Request</button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {showCatModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Asset Category</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowCatModal(false)}><XIcon size={18} /></button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await financeService.upsertAssetCategory({
                    ...catForm,
                    defaultUsefulLifeYr: Number(catForm.defaultUsefulLifeYr),
                    defaultBookRatePct: Number(catForm.defaultBookRatePct),
                    defaultTaxRatePct: Number(catForm.defaultTaxRatePct),
                  });
                  setShowCatModal(false);
                  await loadAll();
                }}
                className="hrm-edit-form"
              >
                <div className="hrm-edit-body">
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Code *</label>
                        <input className="hrm-form-control" required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Name *</label>
                        <input className="hrm-form-control" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                      </div>
                    </div>
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Book Method</label>
                        <select className="hrm-form-control" value={catForm.bookMethod} onChange={(e) => setCatForm({ ...catForm, bookMethod: e.target.value })}>
                          <option value="SLM">SLM</option>
                          <option value="WDV">WDV</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Book Rate %</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={catForm.defaultBookRatePct} onChange={(e) => setCatForm({ ...catForm, defaultBookRatePct: e.target.value })} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Income-Tax Rate %</label>
                        <input type="number" step="0.01" className="hrm-form-control" value={catForm.defaultTaxRatePct} onChange={(e) => setCatForm({ ...catForm, defaultTaxRatePct: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCatModal(false)}>Cancel</button>
                  <button type="submit" className="erp-btn erp-btn-primary">Save Category</button>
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
