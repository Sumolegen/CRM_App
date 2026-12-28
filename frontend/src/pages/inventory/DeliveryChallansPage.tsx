import React, { useCallback, useEffect, useState } from 'react';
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
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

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

  const loadMasterData = useCallback(async () => {
    const [soRes, custRes, whRes, prodRes] = await Promise.all([
      inventoryService.getSalesOrders({ limit: 100 }),
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setOrders(
      (soRes?.data || []).filter((s) => s.status === 'APPROVED' || s.status === 'PARTIALLY_DISPATCHED'),
    );
    setCustomers(custRes?.data || []);
    setWarehouses(whRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadChallans = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getDeliveryChallans({
        search: search || undefined,
        status: statusFilter,
      });
      setChallans(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load delivery challans');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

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
      setError(null);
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
          serialNumbers: it.serialsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        })),
      });
      setSuccess(`Created draft Delivery Challan ${created.challanNumber}`);
      setShowModal(false);
      await loadChallans();
    } catch (err: any) {
      setError(err?.message || 'Failed to create Delivery Challan');
    } finally {
      setSaving(false);
    }
  };

  const handleDispatch = async (dc: InvDeliveryChallan) => {
    if (!window.confirm(`Dispatch Challan ${dc.challanNumber}? Stock will be deducted atomically and SO reservations cleared.`)) {
      return;
    }
    try {
      setError(null);
      await inventoryService.dispatchDeliveryChallan(dc.id);
      setSuccess(`Dispatched ${dc.challanNumber} — outward stock & ledger posted cleanly`);
      await Promise.all([loadChallans(), loadMasterData()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to dispatch Delivery Challan');
    }
  };

  const handleDeliver = async (dc: InvDeliveryChallan) => {
    try {
      await inventoryService.deliverDeliveryChallan(dc.id);
      setSuccess(`Marked ${dc.challanNumber} as DELIVERED`);
      loadChallans();
    } catch (err: any) {
      setError(err?.message || 'Failed to mark delivered');
    }
  };

  const handleCancel = async (dc: InvDeliveryChallan) => {
    if (!window.confirm(`Cancel draft Challan ${dc.challanNumber}?`)) return;
    try {
      await inventoryService.cancelDeliveryChallan(dc.id);
      setSuccess(`Cancelled ${dc.challanNumber}`);
      loadChallans();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel challan');
    }
  };

  return (
    <InventoryLayout
      title="Delivery Challans & Dispatch"
      subtitle="Outward dispatch notes with E-Way Bill ref, transporter details, FEFO batch selection & SO fulfillment"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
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
          <PlusIcon size={15} /> Create Delivery Challan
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
            placeholder="Search by Challan #, vehicle #, or E-Way Bill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="DISPATCHED">DISPATCHED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadChallans}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Challan #</th>
                <th>Customer & SO Ref</th>
                <th>Warehouse</th>
                <th>Transport / E-Way Bill</th>
                <th>Items</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading delivery challans...</td></tr>
              ) : challans.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No delivery challans created yet.</td></tr>
              ) : (
                challans.map((dc) => (
                  <tr key={dc.id}>
                    <td>
                      <strong>{dc.challanNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(dc.dispatchDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>
                      <div>{dc.customerName || dc.customer?.customerCode}</div>
                      {dc.salesOrder && <div style={{ fontSize: 11.5, color: '#047857' }}>SO: <code>{dc.salesOrder.salesOrderNumber}</code></div>}
                    </td>
                    <td>{dc.warehouse?.name} ({dc.warehouse?.code})</td>
                    <td style={{ fontSize: 12 }}>
                      <div>{dc.transportDetails || '—'} {dc.vehicleNumber ? `(${dc.vehicleNumber})` : ''}</div>
                      {dc.ewayBillRef && <div>EWB: <code>{dc.ewayBillRef}</code></div>}
                    </td>
                    <td>
                      {dc.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: <strong>{formatQty(it.quantity)}</strong>
                          {it.batchNumber ? ` [${it.batchNumber}]` : ''}
                        </div>
                      ))}
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          dc.status === 'DELIVERED'
                            ? 'erp-badge-emerald'
                            : dc.status === 'DISPATCHED'
                              ? 'erp-badge-cyan'
                              : dc.status === 'CANCELLED'
                                ? 'erp-badge-rose'
                                : 'erp-badge-amber'
                        }`}
                      >
                        {dc.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {dc.status === 'DRAFT' && (
                          <>
                            <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleDispatch(dc)}>
                              <CheckIcon size={14} /> Dispatch Stock
                            </button>
                            <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleCancel(dc)}>
                              Cancel
                            </button>
                          </>
                        )}
                        {dc.status === 'DISPATCHED' && (
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleDeliver(dc)}>
                            Mark Delivered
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

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Delivery Challan</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Link Approved SO (Auto-fills remaining items)</label>
                    <select className="erp-select" value={form.salesOrderId} onChange={(e) => handleSelectSo(e.target.value)}>
                      <option value="">Direct Challan (No SO)</option>
                      {orders.map((so) => (
                        <option key={so.id} value={so.id}>{so.salesOrderNumber} — {so.customerName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Customer *</label>
                    <select className="erp-select" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.customerName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Dispatch Warehouse *</label>
                    <select className="erp-select" required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Transporter / Courier</label>
                    <input className="erp-input" value={form.transportDetails} onChange={(e) => setForm({ ...form, transportDetails: e.target.value })} placeholder="Delhivery Surface" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Vehicle Number</label>
                    <input className="erp-input" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} placeholder="TN-09-AB-1234" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">E-Way Bill Ref (Optional)</label>
                    <input className="erp-input" value={form.ewayBillRef} onChange={(e) => setForm({ ...form, ewayBillRef: e.target.value })} placeholder="EWB-33100..." />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Dispatch Line Items *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() =>
                        setForm({
                          ...form,
                          items: [...form.items, { productId: products[0]?.id || '', quantity: '1', batchNumber: '', serialsCsv: '' }],
                        })
                      }
                    >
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
                      <input
                        className="erp-input"
                        placeholder="Batch # (Blank = FEFO auto)"
                        value={it.batchNumber}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].batchNumber = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <input
                        className="erp-input"
                        placeholder="Serials CSV (optional)"
                        value={it.serialsCsv}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].serialsCsv = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Challan Draft'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
