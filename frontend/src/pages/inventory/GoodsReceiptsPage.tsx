import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  FileTextIcon,
  XIcon,
} from '../../components/common/Icons';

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

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMasterData = useCallback(async () => {
    const [poRes, supRes, whRes, prodRes] = await Promise.all([
      inventoryService.getPurchaseOrders({ limit: 100 }),
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setOrders(
      (poRes?.data || []).filter(
        (p) => p.status === 'APPROVED' || p.status === 'PARTIALLY_RECEIVED',
      ),
    );
    setSuppliers(supRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadGrns = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getGoodsReceipts({
          search: search || undefined,
          status: statusFilter,
        });
        setGrns(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load Goods Receipt Notes'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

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
      setModalError(null);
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
      setSuccess(`Created draft GRN ${created.grnNumber} — review and post to stock`);
      setShowCreateModal(false);
      await loadGrns({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create GRN'));
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (grn: InvGoodsReceiptNote) => {
    if (
      !window.confirm(
        `Approve & post GRN ${grn.grnNumber}? This will atomically update warehouse stock & ledger.`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.postGoodsReceipt(grn.id, {
        qualityInspectionStatus:
          grn.qualityInspectionStatus === 'PENDING' ? 'PASSED' : grn.qualityInspectionStatus,
      });
      setSuccess(`GRN ${grn.grnNumber} posted — warehouse stock and ledger updated`);
      await Promise.all([loadGrns({ preserveMessages: true }), loadMasterData()]);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to post GRN'));
    }
  };

  const handleCancel = async (grn: InvGoodsReceiptNote) => {
    if (!window.confirm(`Cancel draft GRN ${grn.grnNumber}?`)) return;
    try {
      await inventoryService.cancelGoodsReceipt(grn.id);
      setSuccess(`Cancelled ${grn.grnNumber}`);
      await loadGrns({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to cancel GRN'));
    }
  };

  return (
    <InventoryLayout
      title="Goods Receipt Notes (GRN)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setModalError(null);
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
          <PlusIcon size={15} />
          <span>Create GRN</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by GRN #, PO #, or supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search GRNs"
          />
          {search && (
            <button
              type="button"
              className="hrm-search-clear-btn"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </div>
        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="APPROVED_POSTED">APPROVED POSTED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <span className="hrm-count-pill">
            {grns.length} {grns.length === 1 ? 'GRN' : 'GRNs'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadGrns()}
            title="Refresh"
            aria-label="Refresh GRNs"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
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
                <th>Supplier &amp; Warehouse</th>
                <th>Items Accepted / Rejected</th>
                <th>QC Status</th>
                <th>Posting</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading GRNs...
                  </td>
                </tr>
              ) : grns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No Goods Receipt Notes recorded yet.
                  </td>
                </tr>
              ) : (
                grns.map((grn) => (
                  <tr key={grn.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{grn.grnNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(grn.receiptDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      {grn.purchaseOrder ? (
                        <span className="hrm-id-badge">{grn.purchaseOrder.poNumber}</span>
                      ) : (
                        <span className="hrm-contact-phone">Direct Receipt</span>
                      )}
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{grn.supplier?.supplierName}</span>
                        <span className="hrm-contact-phone">
                          {grn.warehouse?.name} ({grn.warehouse?.code})
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {grn.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: Acc <strong>{formatQty(it.acceptedQty)}</strong>
                            {Number(it.rejectedQty || 0) > 0 &&
                              ` / Rej ${formatQty(it.rejectedQty)}`}
                            {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className="hrm-type-badge">{grn.qualityInspectionStatus}</span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          grn.status === 'APPROVED_POSTED'
                            ? 'is-active'
                            : grn.status === 'CANCELLED'
                              ? 'is-terminated'
                              : 'is-leave'
                        }`}
                      >
                        {grn.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {grn.status === 'DRAFT' ? (
                          <>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Approve & Post Stock"
                              aria-label="Approve and post GRN"
                              onClick={() => handlePost(grn)}
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Cancel Draft GRN"
                              aria-label="Cancel draft GRN"
                              onClick={() => handleCancel(grn)}
                            >
                              <XIcon size={14} />
                            </button>
                          </>
                        ) : (
                          <span className="hrm-status-pill is-inactive">
                            {grn.postedAt
                              ? `Posted ${new Date(grn.postedAt).toLocaleDateString('en-IN')}`
                              : 'Locked'}
                          </span>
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

      {/* Create GRN Modal */}
      {showCreateModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowCreateModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 920, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Create Goods Receipt Note (GRN)</h2>
                    <div className="hrm-profile-meta">
                      <span>QC inspection, batch/expiry &amp; serial capture</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleCreate} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Link Approved PO</label>
                        <select
                          className="hrm-form-control"
                          value={form.purchaseOrderId}
                          onChange={(e) => handleSelectPo(e.target.value)}
                        >
                          <option value="">Direct GRN (No PO)</option>
                          {orders.map((po) => (
                            <option key={po.id} value={po.id}>
                              {po.poNumber} — {po.supplier?.supplierName} ({po.status})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supplier *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.supplierId}
                          onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                        >
                          <option value="">Select Supplier...</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.supplierName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.warehouseId}
                          onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                        >
                          <option value="">Select Warehouse...</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">QC Inspection Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.qualityInspectionStatus}
                          onChange={(e) =>
                            setForm({ ...form, qualityInspectionStatus: e.target.value as any })
                          }
                        >
                          <option value="PASSED">PASSED</option>
                          <option value="PARTIAL">PARTIAL</option>
                          <option value="PENDING">PENDING</option>
                          <option value="REJECTED">REJECTED</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-stack" style={{ gap: 10 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <label className="hrm-form-label">Received Items &amp; QC Quantities *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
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
                          <PlusIcon size={13} />
                          <span>Add Line</span>
                        </button>
                      </div>

                      {form.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="hrm-form-stack"
                          style={{
                            padding: 12,
                            border: '1px solid rgba(16, 185, 129, 0.18)',
                            borderRadius: 12,
                            gap: 10,
                          }}
                        >
                          <div className="hrm-form-grid-4">
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Product
                              </label>
                              <select
                                className="hrm-form-control"
                                required
                                value={it.productId}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].productId = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              >
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.sku})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Received
                              </label>
                              <input
                                type="number"
                                step="0.001"
                                min="0.001"
                                className="hrm-form-control"
                                required
                                value={it.receivedQty}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].receivedQty = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Accepted
                              </label>
                              <input
                                type="number"
                                step="0.001"
                                min="0"
                                className="hrm-form-control"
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
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Unit Cost (₹)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className="hrm-form-control"
                                value={it.unitCost}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].unitCost = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                          </div>
                          <div className="hrm-form-grid-3">
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Batch #
                              </label>
                              <input
                                className="hrm-form-control"
                                value={it.batchNumber}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].batchNumber = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Expiry Date
                              </label>
                              <input
                                type="date"
                                className="hrm-form-control"
                                value={it.expiryDate}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].expiryDate = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            <div className="hrm-form-field">
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Serials CSV (Optional)
                              </label>
                              <input
                                className="hrm-form-control"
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

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Remarks</label>
                      <input
                        className="hrm-form-control"
                        value={form.remarks}
                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Create Draft GRN'}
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
              <div className="hrm-toast is-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss notification"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </InventoryLayout>
  );
};
