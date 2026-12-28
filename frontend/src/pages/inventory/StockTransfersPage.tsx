import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockTransfer,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  SendIcon,
  ArrowRightIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const statusPillClass = (s: string) => {
  if (s === 'RECEIVED' || s === 'APPROVED') return 'is-active';
  if (s === 'CANCELLED') return 'is-terminated';
  return 'is-leave';
};

export const StockTransfersPage: React.FC = () => {
  const [transfers, setTransfers] = useState<InvStockTransfer[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    expectedArrivalDate: '',
    notes: '',
    items: [{ productId: '', quantity: '5', batchNumber: '' }],
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMaster = useCallback(async () => {
    const [whRes, pRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
  }, []);

  const loadTransfers = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getStockTransfers({
          search: search || undefined,
          status: statusFilter,
        });
        setTransfers(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load stock transfers'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createStockTransfer({
        sourceWarehouseId: form.sourceWarehouseId,
        destinationWarehouseId: form.destinationWarehouseId,
        expectedArrivalDate: form.expectedArrivalDate || undefined,
        notes: form.notes.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Created transfer ${created.transferNumber} (${created.status})`);
      setShowModal(false);
      await loadTransfers({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create stock transfer'));
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    tr: InvStockTransfer,
    action: 'submit' | 'approve' | 'dispatch' | 'receive' | 'cancel',
  ) => {
    try {
      setError(null);
      if (action === 'submit') await inventoryService.submitStockTransfer(tr.id);
      if (action === 'approve') await inventoryService.approveStockTransfer(tr.id);
      if (action === 'dispatch') await inventoryService.dispatchStockTransfer(tr.id);
      if (action === 'receive') await inventoryService.receiveStockTransfer(tr.id);
      if (action === 'cancel') {
        if (!window.confirm(`Cancel stock transfer ${tr.transferNumber}?`)) return;
        await inventoryService.cancelStockTransfer(tr.id);
      }
      setSuccess(`Updated ${tr.transferNumber} → ${action.toUpperCase()}`);
      await loadTransfers({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, `Failed to ${action} transfer`));
    }
  };

  return (
    <InventoryLayout
      title="Warehouse Stock Transfers"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setModalError(null);
            setForm({
              sourceWarehouseId: warehouses[0]?.id || '',
              destinationWarehouseId: warehouses[1]?.id || '',
              expectedArrivalDate: '',
              notes: '',
              items: [{ productId: products[0]?.id || '', quantity: '5', batchNumber: '' }],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>New Transfer</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search transfer # or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search stock transfers"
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
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="IN_TRANSIT">IN TRANSIT</option>
            <option value="RECEIVED">RECEIVED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <span className="hrm-count-pill">
            {transfers.length} {transfers.length === 1 ? 'transfer' : 'transfers'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadTransfers()}
            title="Refresh"
            aria-label="Refresh stock transfers"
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
                <th>Transfer #</th>
                <th>Source → Destination</th>
                <th>Items</th>
                <th>Timeline</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    Loading transfers...
                  </td>
                </tr>
              ) : transfers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hrm-table-empty">
                    No warehouse stock transfers recorded yet.
                  </td>
                </tr>
              ) : (
                transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{tr.transferNumber}</span>
                        {tr.notes && <span className="hrm-contact-phone">{tr.notes}</span>}
                      </div>
                    </td>
                    <td>
                      <span className="hrm-emp-name">{tr.sourceWarehouse?.name}</span>{' '}
                      <span style={{ color: '#059669' }}>→</span>{' '}
                      <span className="hrm-emp-name">{tr.destinationWarehouse?.name}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {tr.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: <strong>{formatQty(it.quantity)}</strong>{' '}
                            {it.product?.unit?.symbol || ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        <span className="hrm-contact-phone">
                          Created: {new Date(tr.transferDate).toLocaleDateString('en-IN')}
                        </span>
                        {tr.dispatchedAt && (
                          <span className="hrm-contact-phone">
                            Dispatched: {new Date(tr.dispatchedAt).toLocaleDateString('en-IN')}
                          </span>
                        )}
                        {tr.receivedAt && (
                          <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                            Received: {new Date(tr.receivedAt).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${statusPillClass(tr.status)}`}>
                        {tr.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {tr.status === 'DRAFT' && (
                          <button
                            type="button"
                            className="erp-btn-icon"
                            style={{ width: 30, height: 30 }}
                            title="Submit for Approval"
                            aria-label="Submit transfer"
                            onClick={() => handleAction(tr, 'submit')}
                          >
                            <SendIcon size={14} />
                          </button>
                        )}
                        {(tr.status === 'DRAFT' || tr.status === 'PENDING_APPROVAL') && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Approve Transfer"
                            aria-label="Approve transfer"
                            onClick={() => handleAction(tr, 'approve')}
                          >
                            <CheckIcon size={14} />
                          </button>
                        )}
                        {tr.status === 'APPROVED' && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Dispatch Stock"
                            aria-label="Dispatch stock transfer"
                            onClick={() => handleAction(tr, 'dispatch')}
                          >
                            <SendIcon size={14} />
                          </button>
                        )}
                        {tr.status === 'IN_TRANSIT' && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Receive at Destination"
                            aria-label="Receive transfer"
                            onClick={() => handleAction(tr, 'receive')}
                          >
                            <CheckIcon size={14} />
                          </button>
                        )}
                        {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(tr.status) && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-danger"
                            style={{ width: 30, height: 30 }}
                            title="Cancel Transfer"
                            aria-label="Cancel transfer"
                            onClick={() => handleAction(tr, 'cancel')}
                          >
                            <XIcon size={14} />
                          </button>
                        )}
                        {(tr.status === 'RECEIVED' || tr.status === 'CANCELLED') && (
                          <span className="hrm-status-pill is-inactive">
                            {tr.status === 'RECEIVED' ? 'Done' : 'Cancelled'}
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

      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 740, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <ArrowRightIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Create Inter-Warehouse Transfer</h2>
                    <div className="hrm-profile-meta">
                      <span>Request → Approve → Dispatch → Receive workflow</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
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
                        <label className="hrm-form-label">Source Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.sourceWarehouseId}
                          onChange={(e) =>
                            setForm({ ...form, sourceWarehouseId: e.target.value })
                          }
                        >
                          <option value="">Select Source...</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Destination Warehouse *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.destinationWarehouseId}
                          onChange={(e) =>
                            setForm({ ...form, destinationWarehouseId: e.target.value })
                          }
                        >
                          <option value="">Select Destination...</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Expected Arrival</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.expectedArrivalDate}
                          onChange={(e) =>
                            setForm({ ...form, expectedArrivalDate: e.target.value })
                          }
                        />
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
                        <label className="hrm-form-label">Items to Transfer *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() =>
                            setForm({
                              ...form,
                              items: [
                                ...form.items,
                                { productId: products[0]?.id || '', quantity: '1', batchNumber: '' },
                              ],
                            })
                          }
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
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Batch # (Optional)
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
                        </div>
                      ))}
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Transfer Notes</label>
                      <input
                        className="hrm-form-control"
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                        placeholder="Branch stock balancing"
                      />
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Creating...' : 'Create Transfer'}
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
