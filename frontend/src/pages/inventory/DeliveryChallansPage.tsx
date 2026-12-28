import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvCustomer,
  type InvDeliveryChallan,
  type InvProduct,
  type InvSalesOrder,
  type InvWarehouse,
} from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  SendIcon,
  FileTextIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const statusPillClass = (s: string) => {
  if (s === 'DELIVERED' || s === 'DISPATCHED') return 'is-active';
  if (s === 'CANCELLED') return 'is-terminated';
  return 'is-leave';
};

export const DeliveryChallansPage: React.FC = () => {
  const [challans, setChallans] = useState<InvDeliveryChallan[]>([]);
  const [orders, setOrders] = useState<InvSalesOrder[]>([]);
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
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
    salesOrderId: '',
    customerId: '',
    warehouseId: '',
    transportDetails: '',
    vehicleNumber: '',
    ewayBillRef: '',
    remarks: '',
    items: [{ productId: '', quantity: '1', batchNumber: '', serialsCsv: '' }],
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMasterData = useCallback(async () => {
    const [soRes, custRes, whRes, prodRes] = await Promise.all([
      inventoryService.getSalesOrders({ limit: 100 }),
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setOrders(
      (soRes?.data || []).filter(
        (s) => s.status === 'APPROVED' || s.status === 'PARTIALLY_DISPATCHED',
      ),
    );
    setCustomers(custRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadChallans = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getDeliveryChallans({
          search: search || undefined,
          status: statusFilter,
        });
        setChallans(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load delivery challans'));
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
    loadChallans();
  }, [loadChallans]);

  const handleSelectSo = (soId: string) => {
    const so = orders.find((o) => o.id === soId);
    if (!so) {
      setForm((prev) => ({ ...prev, salesOrderId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      salesOrderId: so.id,
      customerId: so.customerId,
      warehouseId: so.warehouseId,
      items: so.items.map((it) => ({
        productId: it.productId,
        quantity: String(Math.max(0.001, Number(it.quantity || 0) - Number(it.dispatchedQty || 0))),
        batchNumber: '',
        serialsCsv: '',
      })),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createDeliveryChallan({
        salesOrderId: form.salesOrderId || undefined,
        customerId: form.customerId,
        warehouseId: form.warehouseId,
        transportDetails: form.transportDetails.trim() || undefined,
        vehicleNumber: form.vehicleNumber.trim().toUpperCase() || undefined,
        ewayBillRef: form.ewayBillRef.trim() || undefined,
        remarks: form.remarks.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          batchNumber: it.batchNumber.trim() || undefined,
          serialNumbers: it.serialsCsv
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        })),
      });
      setSuccess(`Created draft Delivery Challan ${created.challanNumber}`);
      setShowModal(false);
      await loadChallans({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create Delivery Challan'));
    } finally {
      setSaving(false);
    }
  };

  const handleDispatch = async (dc: InvDeliveryChallan) => {
    if (
      !window.confirm(
        `Dispatch Challan ${dc.challanNumber}? Stock will be deducted atomically and SO reservations cleared.`,
      )
    ) {
      return;
    }
    try {
      setError(null);
      await inventoryService.dispatchDeliveryChallan(dc.id);
      setSuccess(`Dispatched ${dc.challanNumber} — outward stock & ledger posted cleanly`);
      await Promise.all([loadChallans({ preserveMessages: true }), loadMasterData()]);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to dispatch Delivery Challan'));
    }
  };

  const handleDeliver = async (dc: InvDeliveryChallan) => {
    try {
      await inventoryService.deliverDeliveryChallan(dc.id);
      setSuccess(`Marked ${dc.challanNumber} as DELIVERED`);
      await loadChallans({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to mark delivered'));
    }
  };

  const handleCancel = async (dc: InvDeliveryChallan) => {
    if (!window.confirm(`Cancel draft Challan ${dc.challanNumber}?`)) return;
    try {
      await inventoryService.cancelDeliveryChallan(dc.id);
      setSuccess(`Cancelled ${dc.challanNumber}`);
      await loadChallans({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to cancel challan'));
    }
  };

  return (
    <InventoryLayout
      title="Delivery Challans & Dispatch"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setModalError(null);
            setForm({
              salesOrderId: '',
              customerId: customers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              transportDetails: '',
              vehicleNumber: '',
              ewayBillRef: '',
              remarks: '',
              items: [{ productId: products[0]?.id || '', quantity: '1', batchNumber: '', serialsCsv: '' }],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Create Challan</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by Challan #, vehicle #, or E-Way Bill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search delivery challans"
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
            <option value="DISPATCHED">DISPATCHED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <span className="hrm-count-pill">
            {challans.length} {challans.length === 1 ? 'challan' : 'challans'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadChallans()}
            title="Refresh"
            aria-label="Refresh delivery challans"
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
                <th>Challan #</th>
                <th>Customer &amp; SO Ref</th>
                <th>Warehouse</th>
                <th>Transport / E-Way Bill</th>
                <th>Items</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading delivery challans...
                  </td>
                </tr>
              ) : challans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No delivery challans created yet.
                  </td>
                </tr>
              ) : (
                challans.map((dc) => (
                  <tr key={dc.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{dc.challanNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(dc.dispatchDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">
                          {dc.customerName || dc.customer?.customerCode}
                        </span>
                        {dc.salesOrder && (
                          <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                            SO: {dc.salesOrder.salesOrderNumber}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{dc.warehouse?.name}</span>
                        <span className="hrm-contact-phone">{dc.warehouse?.code}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">
                          {dc.transportDetails || '—'}{' '}
                          {dc.vehicleNumber ? `(${dc.vehicleNumber})` : ''}
                        </span>
                        {dc.ewayBillRef && (
                          <span className="hrm-contact-phone">EWB: {dc.ewayBillRef}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 2 }}>
                        {dc.items.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 12.5 }}>
                            {it.product?.name}: <strong>{formatQty(it.quantity)}</strong>
                            {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${statusPillClass(dc.status)}`}>
                        {dc.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {dc.status === 'DRAFT' && (
                          <>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Dispatch Stock"
                              aria-label="Dispatch challan"
                              onClick={() => handleDispatch(dc)}
                            >
                              <SendIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-danger"
                              style={{ width: 30, height: 30 }}
                              title="Cancel Draft Challan"
                              aria-label="Cancel draft challan"
                              onClick={() => handleCancel(dc)}
                            >
                              <XIcon size={14} />
                            </button>
                          </>
                        )}
                        {dc.status === 'DISPATCHED' && (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Mark Delivered"
                            aria-label="Mark challan delivered"
                            onClick={() => handleDeliver(dc)}
                          >
                            <CheckIcon size={14} />
                          </button>
                        )}
                        {dc.status !== 'DRAFT' && dc.status !== 'DISPATCHED' && (
                          <span className="hrm-status-pill is-inactive">
                            {dc.status === 'DELIVERED' ? 'Delivered' : 'Cancelled'}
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 820, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Create Delivery Challan</h2>
                    <div className="hrm-profile-meta">
                      <span>E-Way Bill, transport details &amp; FEFO batch dispatch</span>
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
                        <label className="hrm-form-label">Link Approved SO</label>
                        <select
                          className="hrm-form-control"
                          value={form.salesOrderId}
                          onChange={(e) => handleSelectSo(e.target.value)}
                        >
                          <option value="">Direct Challan (No SO)</option>
                          {orders.map((so) => (
                            <option key={so.id} value={so.id}>
                              {so.salesOrderNumber} — {so.customerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.customerId}
                          onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                        >
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.customerName}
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
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Transporter / Courier</label>
                        <input
                          className="hrm-form-control"
                          value={form.transportDetails}
                          onChange={(e) => setForm({ ...form, transportDetails: e.target.value })}
                          placeholder="Delhivery Surface"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Vehicle Number</label>
                        <input
                          className="hrm-form-control"
                          value={form.vehicleNumber}
                          onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                          placeholder="TN-09-AB-1234"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">E-Way Bill Ref</label>
                        <input
                          className="hrm-form-control"
                          value={form.ewayBillRef}
                          onChange={(e) => setForm({ ...form, ewayBillRef: e.target.value })}
                          placeholder="EWB-33100..."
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
                        <label className="hrm-form-label">Dispatch Line Items *</label>
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={() =>
                            setForm({
                              ...form,
                              items: [
                                ...form.items,
                                {
                                  productId: products[0]?.id || '',
                                  quantity: '1',
                                  batchNumber: '',
                                  serialsCsv: '',
                                },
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
                          className="hrm-form-grid-4"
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
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.sku})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              Qty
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
                              Batch # (FEFO auto)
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
                              Serials CSV
                            </label>
                            <input
                              className="hrm-form-control"
                              placeholder="Optional"
                              value={it.serialsCsv}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].serialsCsv = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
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
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Creating...' : 'Create Challan Draft'}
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
