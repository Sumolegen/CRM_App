import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockAdjustment,
  type InvStockBalance,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

export const StockAdjustmentsPage: React.FC = () => {
  const [adjustments, setAdjustments] = useState<InvStockAdjustment[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [balances, setBalances] = useState<InvStockBalance[]>([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    warehouseId: '',
    adjustmentType: 'PHYSICAL_COUNT' as InvStockAdjustment['adjustmentType'],
    reason: '',
    items: [{ productId: '', countedQty: '0', batchNumber: '' }],
  });

  const loadMaster = useCallback(async () => {
    const [whRes, pRes, balRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getStockBalances({ limit: 200 }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
    setBalances(balRes?.data || []);
  }, []);

  const loadAdjustments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getStockAdjustments({
        search: search || undefined,
        adjustmentType: typeFilter,
        status: statusFilter,
      });
      setAdjustments(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock adjustments');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadAdjustments();
  }, [loadAdjustments]);

  const getSystemQty = (whId: string, prodId: string) => {
    const b = balances.find((x) => x.warehouseId === whId && x.productId === prodId);
    return b ? b.physicalQty : 0;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createStockAdjustment({
        warehouseId: form.warehouseId,
        adjustmentType: form.adjustmentType,
        reason: form.reason.trim(),
        items: form.items.map((it) => ({
          productId: it.productId,
          countedQty: Number(it.countedQty),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Submitted adjustment ${created.adjustmentNumber} for approval`);
      setShowModal(false);
      await loadAdjustments();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit stock adjustment');
    } finally {
      setSaving(false);
    }
  };

  const handleApprovePost = async (adj: InvStockAdjustment) => {
    if (!window.confirm(`Approve & post adjustment ${adj.adjustmentNumber}? Stock balances & ledger will update atomically.`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.approveAndPostAdjustment(adj.id);
      setSuccess(`Posted adjustment ${adj.adjustmentNumber} — stock & ledger synchronized`);
      await Promise.all([loadAdjustments(), loadMaster()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to approve stock adjustment');
    }
  };

  const handleReject = async (adj: InvStockAdjustment) => {
    if (!window.confirm(`Reject adjustment ${adj.adjustmentNumber}?`)) return;
    try {
      await inventoryService.rejectStockAdjustment(adj.id);
      setSuccess(`Rejected ${adj.adjustmentNumber}`);
      loadAdjustments();
    } catch (err: any) {
      setError(err?.message || 'Failed to reject adjustment');
    }
  };

  return (
    <InventoryLayout
      title="Stock Adjustments"
      subtitle="Physical stock counts, excess, shortage, damaged & expired entries with approval workflow"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const wId = warehouses[0]?.id || '';
            const pId = products[0]?.id || '';
            setForm({
              warehouseId: wId,
              adjustmentType: 'PHYSICAL_COUNT',
              reason: '',
              items: [{ productId: pId, countedQty: String(getSystemQty(wId, pId)), batchNumber: '' }],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> New Stock Adjustment
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search adjustment # or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="ALL">All Types</option>
            <option value="PHYSICAL_COUNT">PHYSICAL COUNT</option>
            <option value="EXCESS">EXCESS</option>
            <option value="SHORTAGE">SHORTAGE</option>
            <option value="DAMAGED">DAMAGED</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CORRECTION">CORRECTION</option>
          </select>
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadAdjustments}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Adjustment #</th>
                <th>Warehouse</th>
                <th>Type & Reason</th>
                <th>System → Counted (Variance)</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Loading adjustments...</td></tr>
              ) : adjustments.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No stock adjustments created yet.</td></tr>
              ) : (
                adjustments.map((adj) => (
                  <tr key={adj.id}>
                    <td>
                      <strong>{adj.adjustmentNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(adj.adjustmentDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>{adj.warehouse?.name} ({adj.warehouse?.code})</td>
                    <td>
                      <span className="erp-badge erp-badge-blue">{adj.adjustmentType.replace(/_/g, ' ')}</span>
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{adj.reason}</div>
                    </td>
                    <td>
                      {adj.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: {formatQty(it.systemQty)} → {formatQty(it.countedQty)}{' '}
                          <strong style={{ color: it.varianceQty >= 0 ? '#047857' : '#be123c' }}>
                            ({it.varianceQty >= 0 ? `+${formatQty(it.varianceQty)}` : formatQty(it.varianceQty)})
                          </strong>
                        </div>
                      ))}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          adj.status === 'APPROVED_POSTED'
                            ? 'erp-badge-emerald'
                            : adj.status === 'REJECTED'
                              ? 'erp-badge-rose'
                              : 'erp-badge-amber'
                        }`}
                      >
                        {adj.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      {adj.status === 'PENDING_APPROVAL' || adj.status === 'DRAFT' ? (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleApprovePost(adj)}>
                            <CheckIcon size={14} /> Approve & Post
                          </button>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleReject(adj)}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>Finalized</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 740, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">New Stock Adjustment / Physical Count</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Warehouse *</label>
                    <select
                      className="erp-select"
                      required
                      value={form.warehouseId}
                      onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Adjustment Type *</label>
                    <select
                      className="erp-select"
                      value={form.adjustmentType}
                      onChange={(e) => setForm({ ...form, adjustmentType: e.target.value as any })}
                    >
                      <option value="PHYSICAL_COUNT">PHYSICAL COUNT</option>
                      <option value="EXCESS">EXCESS STOCK</option>
                      <option value="SHORTAGE">SHORTAGE STOCK</option>
                      <option value="DAMAGED">DAMAGED STOCK</option>
                      <option value="EXPIRED">EXPIRED STOCK</option>
                      <option value="CORRECTION">CORRECTION ENTRY</option>
                    </select>
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Mandatory Reason *</label>
                  <input
                    className="erp-input"
                    required
                    value={form.reason}
                    onChange={(e) => setForm({ ...form, reason: e.target.value })}
                    placeholder="Cycle count reconciliation / shelf damage inspection"
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Counted Items *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() => {
                        const pId = products[0]?.id || '';
                        setForm({
                          ...form,
                          items: [...form.items, { productId: pId, countedQty: String(getSystemQty(form.warehouseId, pId)), batchNumber: '' }],
                        });
                      }}
                    >
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>
                  {form.items.map((it, idx) => {
                    const sysQty = getSystemQty(form.warehouseId, it.productId);
                    const varQty = Number(it.countedQty || 0) - sysQty;
                    return (
                      <div key={idx} className="erp-form-row" style={{ marginBottom: 8, alignItems: 'end' }}>
                        <div className="erp-form-group">
                          <label className="erp-label">Product (System: {formatQty(sysQty)})</label>
                          <select
                            className="erp-select"
                            required
                            value={it.productId}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].productId = e.target.value;
                              next[idx].countedQty = String(getSystemQty(form.warehouseId, e.target.value));
                              setForm({ ...form, items: next });
                            }}
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                            ))}
                          </select>
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">
                            Counted Qty (Var: {varQty >= 0 ? `+${formatQty(varQty)}` : formatQty(varQty)})
                          </label>
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            className="erp-input"
                            required
                            value={it.countedQty}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].countedQty = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">Batch # (Optional)</label>
                          <input
                            className="erp-input"
                            value={it.batchNumber}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].batchNumber = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Submitting...' : 'Submit Adjustment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
