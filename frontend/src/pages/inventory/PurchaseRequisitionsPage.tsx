import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvPurchaseRequisition,
  type InvSupplier,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  FileTextIcon,
  ArrowRightIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const statusPillClass = (st: string) => {
  if (st === 'APPROVED' || st === 'CONVERTED') return 'is-active';
  if (st === 'REJECTED') return 'is-terminated';
  return 'is-leave';
};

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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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

  const loadRequisitions = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getPurchaseRequisitions({
          search: search || undefined,
          approvalStatus: statusFilter,
          warehouseId: warehouseFilter || undefined,
        });
        setRequisitions(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load purchase requisitions'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, warehouseFilter],
  );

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
      setModalError(null);
      const created = await inventoryService.createPurchaseRequisition({
        warehouseId: form.warehouseId,
        requestedBy: form.requestedBy.trim() || undefined,
        requiredDate: form.requiredDate || undefined,
        reason: form.reason.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          remarks: it.remarks.trim() || undefined,
        })),
      });
      setSuccess(`Created requisition ${created.requisitionNumber}`);
      setShowCreateModal(false);
      await loadRequisitions({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create purchase requisition'));
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (pr: InvPurchaseRequisition, decision: 'APPROVED' | 'REJECTED') => {
    if (
      !window.confirm(
        `${decision === 'APPROVED' ? 'Approve' : 'Reject'} requisition ${pr.requisitionNumber}?`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.decidePurchaseRequisition(pr.id, { decision });
      setSuccess(`Requisition ${pr.requisitionNumber} marked ${decision}`);
      await loadRequisitions({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to process requisition decision'));
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingPr) return;
    try {
      setSaving(true);
      setModalError(null);
      const po = await inventoryService.convertRequisitionToPo(convertingPr.id, {
        supplierId: convertForm.supplierId,
        expectedDeliveryDate: convertForm.expectedDeliveryDate || undefined,
        paymentTerms: convertForm.paymentTerms.trim() || undefined,
        notes: convertForm.notes.trim() || undefined,
      });
      setSuccess(`Converted ${convertingPr.requisitionNumber} → PO ${po.poNumber}`);
      setConvertingPr(null);
      await loadRequisitions({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to convert requisition to PO'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <InventoryLayout
      title="Purchase Requisitions"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setModalError(null);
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
          <PlusIcon size={15} />
          <span>New Requisition</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by requisition #, requester, or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search requisitions"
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
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            aria-label="Filter by warehouse"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <select
            className="hrm-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="CONVERTED">CONVERTED</option>
          </select>
          <span className="hrm-count-pill">
            {requisitions.length} {requisitions.length === 1 ? 'indent' : 'indents'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadRequisitions()}
            title="Refresh"
            aria-label="Refresh requisitions"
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
                <th>Requisition #</th>
                <th>Warehouse</th>
                <th>Requested By</th>
                <th>Items</th>
                <th>Required Date</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading purchase requisitions...
                  </td>
                </tr>
              ) : requisitions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No purchase requisitions created yet.
                  </td>
                </tr>
              ) : (
                requisitions.map((pr) => (
                  <tr key={pr.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{pr.requisitionNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(pr.requisitionDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{pr.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{pr.warehouse?.code}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{pr.requestedBy}</span>
                        {pr.reason && <span className="hrm-contact-phone">{pr.reason}</span>}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {pr.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name || 'Item'}:{' '}
                            <strong>{formatQty(it.quantity)}</strong> {it.product?.unit?.symbol || ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {pr.requiredDate ? new Date(pr.requiredDate).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${statusPillClass(pr.approvalStatus)}`}>
                        {pr.approvalStatus}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {pr.approvalStatus === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Approve Requisition"
                              aria-label="Approve requisition"
                              onClick={() => handleDecision(pr, 'APPROVED')}
                            >
                              <CheckIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Reject Requisition"
                              aria-label="Reject requisition"
                              onClick={() => handleDecision(pr, 'REJECTED')}
                            >
                              <XIcon size={14} />
                            </button>
                          </>
                        )}
                        {pr.approvalStatus === 'APPROVED' && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Convert to Purchase Order"
                            aria-label="Convert to purchase order"
                            onClick={() => {
                              setModalError(null);
                              setConvertingPr(pr);
                              setConvertForm({
                                supplierId: suppliers[0]?.id || '',
                                expectedDeliveryDate: pr.requiredDate
                                  ? pr.requiredDate.slice(0, 10)
                                  : '',
                                paymentTerms: 'NET_30',
                                notes: `Generated from ${pr.requisitionNumber}`,
                              });
                            }}
                          >
                            <ArrowRightIcon size={14} />
                          </button>
                        )}
                        {pr.approvalStatus !== 'PENDING' && pr.approvalStatus !== 'APPROVED' && (
                          <span className="hrm-status-pill is-inactive">
                            {pr.approvalStatus === 'CONVERTED' ? 'Converted' : 'Closed'}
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

      {/* Create Requisition Modal */}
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 760, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">New Purchase Requisition</h2>
                    <div className="hrm-profile-meta">
                      <span>Internal warehouse material indent</span>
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
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Destination Warehouse *</label>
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
                        <label className="hrm-form-label">Requested By</label>
                        <input
                          className="hrm-form-control"
                          value={form.requestedBy}
                          onChange={(e) => setForm({ ...form, requestedBy: e.target.value })}
                          placeholder="Auto if blank"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Required By Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.requiredDate}
                          onChange={(e) => setForm({ ...form, requiredDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Business Reason</label>
                      <input
                        className="hrm-form-control"
                        value={form.reason}
                        onChange={(e) => setForm({ ...form, reason: e.target.value })}
                        placeholder="Monthly safety-stock replenishment"
                      />
                    </div>

                    <div className="hrm-form-stack" style={{ gap: 10 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <label className="hrm-form-label">Requisition Line Items *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={handleAddLine}
                        >
                          <PlusIcon size={13} />
                          <span>Add Line</span>
                        </button>
                      </div>
                      {form.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="hrm-form-grid-3"
                          style={{
                            padding: 10,
                            borderRadius: 10,
                            border: '1px solid rgba(16, 185, 129, 0.16)',
                            alignItems: 'end',
                          }}
                        >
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
                              <option value="">Select Product...</option>
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.sku})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Quantity
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              className="hrm-form-control"
                              required
                              value={it.quantity}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].quantity = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
                            <div className="hrm-form-field" style={{ flex: 1 }}>
                              <label className="hrm-form-label" style={{ fontSize: 11 }}>
                                Remarks
                              </label>
                              <input
                                className="hrm-form-control"
                                placeholder="Optional"
                                value={it.remarks}
                                onChange={(e) => {
                                  const next = [...form.items];
                                  next[idx].remarks = e.target.value;
                                  setForm({ ...form, items: next });
                                }}
                              />
                            </div>
                            {form.items.length > 1 && (
                              <button
                                type="button"
                                className="erp-btn-icon erp-btn-icon-danger"
                                style={{ width: 38, height: 38, flexShrink: 0 }}
                                title="Remove line"
                                onClick={() =>
                                  setForm({
                                    ...form,
                                    items: form.items.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <XIcon size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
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
                    {saving ? 'Creating...' : 'Create Requisition'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Convert to PO Modal */}
      {convertingPr &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setConvertingPr(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ArrowRightIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Convert to Purchase Order</h2>
                    <div className="hrm-profile-meta">
                      <span>{convertingPr.requisitionNumber}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setConvertingPr(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleConvert} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Supplier *</label>
                      <select
                        className="hrm-form-control"
                        required
                        value={convertForm.supplierId}
                        onChange={(e) =>
                          setConvertForm({ ...convertForm, supplierId: e.target.value })
                        }
                      >
                        <option value="">Select Supplier...</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.supplierName} ({s.state || 'IN'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Expected Delivery Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={convertForm.expectedDeliveryDate}
                          onChange={(e) =>
                            setConvertForm({
                              ...convertForm,
                              expectedDeliveryDate: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Terms</label>
                        <input
                          className="hrm-form-control"
                          value={convertForm.paymentTerms}
                          onChange={(e) =>
                            setConvertForm({ ...convertForm, paymentTerms: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Notes</label>
                      <input
                        className="hrm-form-control"
                        value={convertForm.notes}
                        onChange={(e) => setConvertForm({ ...convertForm, notes: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setConvertingPr(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Converting...' : 'Generate Draft PO'}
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
