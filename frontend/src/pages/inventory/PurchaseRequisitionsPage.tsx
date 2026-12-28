import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvPurchaseRequisition,
  type InvSupplier,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

export const PurchaseRequisitionsPage: React.FC = () => {
  const [requisitions, setRequisitions] = useState<InvPurchaseRequisition[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState({
    warehouseId: '',
    requestedBy: '',
    requiredDate: '',
    reason: '',
    items: [{ productId: '', quantity: '10', remarks: '' }],
  });

  const [convertingPr, setConvertingPr] = useState<InvPurchaseRequisition | null>(null);
  const [convertForm, setConvertForm] = useState({
    supplierId: '',
    expectedDeliveryDate: '',
    paymentTerms: 'NET_30',
    notes: '',
  });

  const loadMasterData = useCallback(async () => {
    const [whRes, pRes, supRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
    setSuppliers(supRes?.data || []);
  }, []);

  const loadRequisitions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getPurchaseRequisitions({
        search: search || undefined,
        approvalStatus: statusFilter,
        warehouseId: warehouseFilter || undefined,
      });
      setRequisitions(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchase requisitions');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, warehouseFilter]);

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadRequisitions();
  }, [loadRequisitions]);

  const handleAddLine = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { productId: products[0]?.id || '', quantity: '1', remarks: '' }],
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload = {
        warehouseId: form.warehouseId,
        requestedBy: form.requestedBy.trim() || undefined,
        requiredDate: form.requiredDate || undefined,
        reason: form.reason.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          remarks: it.remarks.trim() || undefined,
        })),
      };
      const created = await inventoryService.createPurchaseRequisition(payload);
      setSuccess(`Created requisition ${created.requisitionNumber}`);
      setShowCreateModal(false);
      await loadRequisitions();
    } catch (err: any) {
      setError(err?.message || 'Failed to create purchase requisition');
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (pr: InvPurchaseRequisition, decision: 'APPROVED' | 'REJECTED') => {
    if (!window.confirm(`${decision === 'APPROVED' ? 'Approve' : 'Reject'} requisition ${pr.requisitionNumber}?`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.decidePurchaseRequisition(pr.id, { decision });
      setSuccess(`Requisition ${pr.requisitionNumber} marked ${decision}`);
      await loadRequisitions();
    } catch (err: any) {
      setError(err?.message || 'Failed to process requisition decision');
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingPr) return;
    try {
      setSaving(true);
      setError(null);
      const po = await inventoryService.convertRequisitionToPo(convertingPr.id, {
        supplierId: convertForm.supplierId,
        expectedDeliveryDate: convertForm.expectedDeliveryDate || undefined,
        paymentTerms: convertForm.paymentTerms.trim() || undefined,
        notes: convertForm.notes.trim() || undefined,
      });
      setSuccess(`Converted ${convertingPr.requisitionNumber} -> PO ${po.poNumber}`);
      setConvertingPr(null);
      await loadRequisitions();
    } catch (err: any) {
      setError(err?.message || 'Failed to convert requisition to PO');
    } finally {
      setSaving(false);
    }
  };

  const badgeForStatus = (st: string) => {
    if (st === 'APPROVED') return 'erp-badge-emerald';
    if (st === 'CONVERTED') return 'erp-badge-blue';
    if (st === 'REJECTED') return 'erp-badge-rose';
    return 'erp-badge-amber';
  };

  return (
    <InventoryLayout
      title="Purchase Requisitions"
      subtitle="Internal warehouse material indents with approval gate and one-click Purchase Order conversion"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setForm({
              warehouseId: warehouses[0]?.id || '',
              requestedBy: '',
              requiredDate: '',
              reason: '',
              items: [{ productId: products[0]?.id || '', quantity: '10', remarks: '' }],
            });
            setShowCreateModal(true);
          }}
        >
          <PlusIcon size={15} /> New Requisition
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
            placeholder="Search by requisition #, requester, or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="CONVERTED">CONVERTED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadRequisitions}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Requisition #</th>
                <th>Warehouse</th>
                <th>Requested By</th>
                <th>Items</th>
                <th>Required Date</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading purchase requisitions...</td></tr>
              ) : requisitions.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No purchase requisitions created yet.</td></tr>
              ) : (
                requisitions.map((pr) => (
                  <tr key={pr.id}>
                    <td>
                      <strong>{pr.requisitionNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(pr.requisitionDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>{pr.warehouse?.name} ({pr.warehouse?.code})</td>
                    <td>
                      <div>{pr.requestedBy}</div>
                      {pr.reason && <div style={{ fontSize: 11.5, color: '#64748b' }}>{pr.reason}</div>}
                    </td>
                    <td>
                      {pr.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name || 'Item'}: <strong>{formatQty(it.quantity)}</strong> {it.product?.unit?.symbol || ''}
                        </div>
                      ))}
                    </td>
                    <td>{pr.requiredDate ? new Date(pr.requiredDate).toLocaleDateString('en-IN') : '—'}</td>
                    <td><span className={`erp-badge ${badgeForStatus(pr.approvalStatus)}`}>{pr.approvalStatus}</span></td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {pr.approvalStatus === 'PENDING' && (
                          <>
                            <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleDecision(pr, 'APPROVED')}>
                              <CheckIcon size={14} /> Approve
                            </button>
                            <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDecision(pr, 'REJECTED')}>
                              Reject
                            </button>
                          </>
                        )}
                        {pr.approvalStatus === 'APPROVED' && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-primary"
                            onClick={() => {
                              setConvertingPr(pr);
                              setConvertForm({
                                supplierId: suppliers[0]?.id || '',
                                expectedDeliveryDate: pr.requiredDate ? pr.requiredDate.slice(0, 10) : '',
                                paymentTerms: 'NET_30',
                                notes: `Generated from ${pr.requisitionNumber}`,
                              });
                            }}
                          >
                            Convert to PO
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

      {/* Create Requisition Modal */}
      {showCreateModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 740, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">New Purchase Requisition</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowCreateModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Destination Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Select Warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Requested By</label>
                    <input className="erp-input" value={form.requestedBy} onChange={(e) => setForm({ ...form, requestedBy: e.target.value })} placeholder="Auto from logged-in user if blank" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Required By Date</label>
                    <input type="date" className="erp-input" value={form.requiredDate} onChange={(e) => setForm({ ...form, requiredDate: e.target.value })} />
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Business Reason</label>
                  <input className="erp-input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Monthly safety-stock replenishment" />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Requisition Line Items *</strong>
                    <button type="button" className="erp-btn erp-btn-secondary" onClick={handleAddLine}>
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="erp-form-row" style={{ marginBottom: 8 }}>
                      <select
                        className="erp-select"
                        required
                        value={it.productId}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].productId = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      >
                        <option value="">Select Product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        className="erp-input"
                        required
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].quantity = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          className="erp-input"
                          placeholder="Line remarks"
                          value={it.remarks}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].remarks = e.target.value;
                            setForm({ ...form, items: next });
                          }}
                        />
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            onClick={() =>
                              setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Requisition'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert to PO Modal */}
      {convertingPr && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 520 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Convert {convertingPr.requisitionNumber} to PO</h2>
              <button type="button" className="erp-modal-close" onClick={() => setConvertingPr(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleConvert}>
              <div className="erp-modal-body">
                <div className="erp-form-group">
                  <label className="erp-label">Supplier *</label>
                  <select className="erp-select" required value={convertForm.supplierId} onChange={(e) => setConvertForm({ ...convertForm, supplierId: e.target.value })}>
                    <option value="">Select Supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.supplierName} ({s.state || 'IN'})</option>
                    ))}
                  </select>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Expected Delivery Date</label>
                    <input type="date" className="erp-input" value={convertForm.expectedDeliveryDate} onChange={(e) => setConvertForm({ ...convertForm, expectedDeliveryDate: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Payment Terms</label>
                    <input className="erp-input" value={convertForm.paymentTerms} onChange={(e) => setConvertForm({ ...convertForm, paymentTerms: e.target.value })} />
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Notes</label>
                  <input className="erp-input" value={convertForm.notes} onChange={(e) => setConvertForm({ ...convertForm, notes: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setConvertingPr(null)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Converting...' : 'Generate Draft PO'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
