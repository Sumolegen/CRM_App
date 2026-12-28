import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvGoodsReceiptNote,
  type InvProduct,
  type InvPurchaseOrder,
  type InvSupplier,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

type GrnLineForm = {
  productId: string;
  orderedQty: string;
  receivedQty: string;
  acceptedQty: string;
  rejectedQty: string;
  unitCost: string;
  batchNumber: string;
  expiryDate: string;
  serialsCsv: string;
};

export const GoodsReceiptsPage: React.FC = () => {
  const [grns, setGrns] = useState<InvGoodsReceiptNote[]>([]);
  const [orders, setOrders] = useState<InvPurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState({
    purchaseOrderId: '',
    supplierId: '',
    warehouseId: '',
    qualityInspectionStatus: 'PASSED' as 'PENDING' | 'PASSED' | 'PARTIAL' | 'REJECTED',
    remarks: '',
    items: [] as GrnLineForm[],
  });

  const loadMasterData = useCallback(async () => {
    const [poRes, supRes, whRes, prodRes] = await Promise.all([
      inventoryService.getPurchaseOrders({ limit: 100 }),
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setOrders(
      (poRes?.data || []).filter((p) => p.status === 'APPROVED' || p.status === 'PARTIALLY_RECEIVED'),
    );
    setSuppliers(supRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadGrns = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getGoodsReceipts({
        search: search || undefined,
        status: statusFilter,
      });
      setGrns(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Goods Receipt Notes');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadGrns();
  }, [loadGrns]);

  const handleSelectPo = (poId: string) => {
    const po = orders.find((o) => o.id === poId);
    if (!po) {
      setForm((prev) => ({ ...prev, purchaseOrderId: '' }));
      return;
    }
    const items: GrnLineForm[] = po.items.map((it) => {
      const rem = Math.max(0, Number(it.quantity || 0) - Number(it.receivedQty || 0));
      return {
        productId: it.productId,
        orderedQty: String(it.quantity),
        receivedQty: String(rem || it.quantity),
        acceptedQty: String(rem || it.quantity),
        rejectedQty: '0',
        unitCost: String(it.unitPrice || 0),
        batchNumber: '',
        expiryDate: '',
        serialsCsv: '',
      };
    });
    setForm((prev) => ({
      ...prev,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      warehouseId: po.warehouseId,
      items,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createGoodsReceipt({
        purchaseOrderId: form.purchaseOrderId || undefined,
        supplierId: form.supplierId,
        warehouseId: form.warehouseId,
        qualityInspectionStatus: form.qualityInspectionStatus,
        remarks: form.remarks.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          orderedQty: Number(it.orderedQty || 0),
          receivedQty: Number(it.receivedQty),
          acceptedQty: Number(it.acceptedQty),
          rejectedQty: Number(it.rejectedQty || 0),
          unitCost: Number(it.unitCost || 0),
          batchNumber: it.batchNumber.trim() || undefined,
          expiryDate: it.expiryDate || undefined,
          serialNumbers: it.serialsCsv
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        })),
      });
      setSuccess(`Created draft GRN ${created.grnNumber} — review and click Post to Stock`);
      setShowCreateModal(false);
      await loadGrns();
    } catch (err: any) {
      setError(err?.message || 'Failed to create GRN');
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (grn: InvGoodsReceiptNote) => {
    if (!window.confirm(`Approve & post GRN ${grn.grnNumber}? This will atomically update warehouse stock & ledger.`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postGoodsReceipt(grn.id, {
        qualityInspectionStatus:
          grn.qualityInspectionStatus === 'PENDING' ? 'PASSED' : grn.qualityInspectionStatus,
      });
      setSuccess(`GRN ${grn.grnNumber} posted — warehouse stock and ledger updated atomically`);
      await Promise.all([loadGrns(), loadMasterData()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to post GRN');
    }
  };

  const handleCancel = async (grn: InvGoodsReceiptNote) => {
    if (!window.confirm(`Cancel draft GRN ${grn.grnNumber}?`)) return;
    try {
      await inventoryService.cancelGoodsReceipt(grn.id);
      setSuccess(`Cancelled ${grn.grnNumber}`);
      loadGrns();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel GRN');
    }
  };

  return (
    <InventoryLayout
      title="Goods Receipt Notes (GRN)"
      subtitle="QC inspection, batch/expiry & serial capture, partial PO deliveries & atomic warehouse stock posting"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setForm({
              purchaseOrderId: '',
              supplierId: suppliers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              qualityInspectionStatus: 'PASSED',
              remarks: '',
              items: [
                {
                  productId: p?.id || '',
                  orderedQty: '10',
                  receivedQty: '10',
                  acceptedQty: '10',
                  rejectedQty: '0',
                  unitCost: String(p?.purchasePrice ?? 0),
                  batchNumber: '',
                  expiryDate: '',
                  serialsCsv: '',
                },
              ],
            });
            setShowCreateModal(true);
          }}
        >
          <PlusIcon size={15} /> Create GRN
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
            placeholder="Search by GRN #, PO #, or supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadGrns}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>GRN Number</th>
                <th>PO Reference</th>
                <th>Supplier & Warehouse</th>
                <th>Items Accepted / Rejected</th>
                <th>QC Status</th>
                <th>Posting Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading GRNs...</td></tr>
              ) : grns.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No Goods Receipt Notes recorded yet.</td></tr>
              ) : (
                grns.map((grn) => (
                  <tr key={grn.id}>
                    <td>
                      <strong>{grn.grnNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(grn.receiptDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>{grn.purchaseOrder ? <code>{grn.purchaseOrder.poNumber}</code> : 'Direct Receipt'}</td>
                    <td>
                      <div>{grn.supplier?.supplierName}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{grn.warehouse?.name} ({grn.warehouse?.code})</div>
                    </td>
                    <td>
                      {grn.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: Acc <strong>{formatQty(it.acceptedQty)}</strong>
                          {Number(it.rejectedQty || 0) > 0 && ` / Rej ${formatQty(it.rejectedQty)}`}
                          {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                        </div>
                      ))}
                    </td>
                    <td><span className="erp-badge erp-badge-blue">{grn.qualityInspectionStatus}</span></td>
                    <td>
                      <span
                        className={`erp-badge ${
                          grn.status === 'APPROVED_POSTED'
                            ? 'erp-badge-emerald'
                            : grn.status === 'CANCELLED'
                              ? 'erp-badge-rose'
                              : 'erp-badge-amber'
                        }`}
                      >
                        {grn.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      {grn.status === 'DRAFT' ? (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handlePost(grn)}>
                            <CheckIcon size={14} /> Approve & Post Stock
                          </button>
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleCancel(grn)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          {grn.postedAt ? `Posted ${new Date(grn.postedAt).toLocaleDateString('en-IN')}` : 'Locked'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create GRN Modal */}
      {showCreateModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 920, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Goods Receipt Note (GRN)</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowCreateModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Link Approved PO (Optional - Auto-fills items)</label>
                    <select className="erp-select" value={form.purchaseOrderId} onChange={(e) => handleSelectPo(e.target.value)}>
                      <option value="">Direct GRN (No PO)</option>
                      {orders.map((po) => (
                        <option key={po.id} value={po.id}>{po.poNumber} — {po.supplier?.supplierName} ({po.status})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Supplier *</label>
                    <select className="erp-select" required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                      <option value="">Select Supplier...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>{s.supplierName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Receiving Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Select Warehouse...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">QC Inspection Status</label>
                    <select className="erp-select" value={form.qualityInspectionStatus} onChange={(e) => setForm({ ...form, qualityInspectionStatus: e.target.value as any })}>
                      <option value="PASSED">PASSED</option>
                      <option value="PARTIAL">PARTIAL</option>
                      <option value="PENDING">PENDING</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Received Items & QC Quantities *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() => {
                        const p = products[0];
                        setForm({
                          ...form,
                          items: [
                            ...form.items,
                            {
                              productId: p?.id || '',
                              orderedQty: '1',
                              receivedQty: '1',
                              acceptedQty: '1',
                              rejectedQty: '0',
                              unitCost: String(p?.purchasePrice ?? 0),
                              batchNumber: '',
                              expiryDate: '',
                              serialsCsv: '',
                            },
                          ],
                        });
                      }}
                    >
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>

                  {form.items.map((it, idx) => (
                    <div key={idx} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 8 }}>
                      <div className="erp-form-row">
                        <div className="erp-form-group">
                          <label className="erp-label">Product</label>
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
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                            ))}
                          </select>
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">Received</label>
                          <input
                            type="number"
                            step="0.001"
                            min="0.001"
                            className="erp-input"
                            required
                            value={it.receivedQty}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].receivedQty = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">Accepted</label>
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            className="erp-input"
                            required
                            value={it.acceptedQty}
                            onChange={(e) => {
                              const next = [...form.items];
                              const acc = Number(e.target.value || 0);
                              const rec = Number(next[idx].receivedQty || 0);
                              next[idx].acceptedQty = e.target.value;
                              next[idx].rejectedQty = String(Math.max(0, rec - acc));
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">Unit Cost (INR)</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="erp-input"
                            value={it.unitCost}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].unitCost = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                      <div className="erp-form-row" style={{ marginTop: 6 }}>
                        <div className="erp-form-group">
                          <label className="erp-label">Batch # (if batch tracked)</label>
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
                        <div className="erp-form-group">
                          <label className="erp-label">Expiry Date (if tracked)</label>
                          <input
                            type="date"
                            className="erp-input"
                            value={it.expiryDate}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].expiryDate = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="erp-form-group">
                          <label className="erp-label">Serials CSV (optional)</label>
                          <input
                            className="erp-input"
                            placeholder="SN001, SN002..."
                            value={it.serialsCsv}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].serialsCsv = e.target.value;
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="erp-form-group">
                  <label className="erp-label">Remarks</label>
                  <input className="erp-input" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Create Draft GRN'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
