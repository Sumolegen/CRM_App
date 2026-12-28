import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatInr,
  type InvCustomer,
  type InvDeliveryChallan,
  type InvProduct,
  type InvSalesInvoice,
  type InvSalesOrder,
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

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const SalesInvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = useState<InvSalesInvoice[]>([]);
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [orders, setOrders] = useState<InvSalesOrder[]>([]);
  const [challans, setChallans] = useState<InvDeliveryChallan[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    warehouseId: '',
    salesOrderId: '',
    deliveryChallanId: '',
    dueDate: '',
    ewayBillRef: '',
    paymentStatus: 'UNPAID' as 'UNPAID' | 'PARTIAL' | 'PAID',
    items: [{ productId: '', quantity: '1', unitPrice: '0', gstRate: '18' }],
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadMaster = useCallback(async () => {
    const [custRes, whRes, soRes, dcRes, prodRes] = await Promise.all([
      inventoryService.getCustomers({ status: 'ACTIVE' }),
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getSalesOrders({ limit: 100 }),
      inventoryService.getDeliveryChallans({ limit: 100 }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setCustomers(custRes?.data || []);
    setWarehouses(whRes?.data || []);
    setOrders(soRes?.data || []);
    setChallans(dcRes?.data || []);
    setProducts(prodRes?.data || []);
  }, []);

  const loadInvoices = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getSalesInvoices({
          search: search || undefined,
          paymentStatus: paymentFilter,
        });
        setInvoices(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load sales invoices'));
      } finally {
        setLoading(false);
      }
    },
    [search, paymentFilter],
  );

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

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
        quantity: String(it.quantity),
        unitPrice: String(it.unitPrice),
        gstRate: String(it.gstRate ?? 18),
      })),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const created = await inventoryService.createSalesInvoice({
        customerId: form.customerId,
        warehouseId: form.warehouseId || undefined,
        salesOrderId: form.salesOrderId || undefined,
        deliveryChallanId: form.deliveryChallanId || undefined,
        dueDate: form.dueDate || undefined,
        ewayBillRef: form.ewayBillRef.trim() || undefined,
        paymentStatus: form.paymentStatus,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          gstRate: Number(it.gstRate || 0),
        })),
      });
      setSuccess(`Generated GST Tax Invoice ${created.invoiceNumber}`);
      setShowModal(false);
      await loadInvoices({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to generate Sales Invoice'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (inv: InvSalesInvoice) => {
    try {
      await inventoryService.updateSalesInvoicePayment(inv.id, 'PAID');
      setSuccess(`Marked ${inv.invoiceNumber} as PAID`);
      await loadInvoices({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update invoice payment status'));
    }
  };

  return (
    <InventoryLayout
      title="Sales Invoices (GST Tax Invoices)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
            setModalError(null);
            setForm({
              customerId: customers[0]?.id || '',
              warehouseId: warehouses[0]?.id || '',
              salesOrderId: '',
              deliveryChallanId: '',
              dueDate: '',
              ewayBillRef: '',
              paymentStatus: 'UNPAID',
              items: [
                {
                  productId: p?.id || '',
                  quantity: '1',
                  unitPrice: String(p?.sellingPrice ?? 0),
                  gstRate: String(p?.gstRate ?? 18),
                },
              ],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Create Invoice</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by invoice #, customer code, or E-Way Bill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search sales invoices"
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
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            aria-label="Filter by payment status"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="UNPAID">UNPAID</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="PAID">PAID</option>
          </select>
          <span className="hrm-count-pill">
            {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadInvoices()}
            title="Refresh"
            aria-label="Refresh sales invoices"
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
                <th>Invoice #</th>
                <th>Customer</th>
                <th>SO / Challan Ref</th>
                <th className="is-right">Taxable</th>
                <th className="is-right">GST</th>
                <th className="is-right">Total</th>
                <th>Payment</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading sales invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No sales invoices generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{inv.invoiceNumber}</span>
                        <span className="hrm-contact-phone">
                          {new Date(inv.invoiceDate).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="hrm-emp-name">
                        {inv.customerName || inv.customer?.customerCode}
                      </span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        {inv.salesOrder && (
                          <span className="hrm-contact-phone">
                            SO: {inv.salesOrder.salesOrderNumber}
                          </span>
                        )}
                        {inv.deliveryChallan && (
                          <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                            DC: {inv.deliveryChallan.challanNumber}
                          </span>
                        )}
                        {!inv.salesOrder && !inv.deliveryChallan && (
                          <span className="hrm-contact-phone">—</span>
                        )}
                      </div>
                    </td>
                    <td className="is-right">{formatInr(inv.taxableAmount)}</td>
                    <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                      {inv.igstAmount > 0
                        ? `IGST: ${formatInr(inv.igstAmount)}`
                        : `C: ${formatInr(inv.cgstAmount)} / S: ${formatInr(inv.sgstAmount)}`}
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(inv.totalAmount)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          inv.paymentStatus === 'PAID'
                            ? 'is-active'
                            : inv.paymentStatus === 'PARTIAL'
                              ? 'is-leave'
                              : 'is-terminated'
                        }`}
                      >
                        {inv.paymentStatus}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        {inv.paymentStatus !== 'PAID' ? (
                          <button
                            type="button"
                            className="erp-btn-icon erp-btn-icon-primary"
                            style={{ width: 30, height: 30 }}
                            title="Mark Paid"
                            aria-label="Mark invoice paid"
                            onClick={() => handleMarkPaid(inv)}
                          >
                            <CheckIcon size={14} />
                          </button>
                        ) : (
                          <span className="hrm-status-pill is-active">Settled</span>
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
                    <h2 className="hrm-profile-name">Generate GST Sales Invoice</h2>
                    <div className="hrm-profile-meta">
                      <span>CGST+SGST / IGST compliant customer tax invoice</span>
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
                        <label className="hrm-form-label">Link Sales Order</label>
                        <select
                          className="hrm-form-control"
                          value={form.salesOrderId}
                          onChange={(e) => handleSelectSo(e.target.value)}
                        >
                          <option value="">Optional SO...</option>
                          {orders.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.salesOrderNumber} — {o.customerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Delivery Challan Ref</label>
                        <select
                          className="hrm-form-control"
                          value={form.deliveryChallanId}
                          onChange={(e) =>
                            setForm({ ...form, deliveryChallanId: e.target.value })
                          }
                        >
                          <option value="">Optional Challan...</option>
                          {challans.map((dc) => (
                            <option key={dc.id} value={dc.id}>
                              {dc.challanNumber} ({dc.status})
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
                              {c.customerName} ({c.state || 'IN'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Dispatch Warehouse</label>
                        <select
                          className="hrm-form-control"
                          value={form.warehouseId}
                          onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                        >
                          <option value="">Company Default State</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.state || 'IN'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Due Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.dueDate}
                          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">E-Way Bill Ref</label>
                        <input
                          className="hrm-form-control"
                          value={form.ewayBillRef}
                          onChange={(e) => setForm({ ...form, ewayBillRef: e.target.value })}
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
                        <label className="hrm-form-label">Billed Lines *</label>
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
                                  quantity: '1',
                                  unitPrice: String(p?.sellingPrice ?? 0),
                                  gstRate: String(p?.gstRate ?? 18),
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
                                const p = products.find((x) => x.id === e.target.value);
                                const next = [...form.items];
                                next[idx] = {
                                  productId: e.target.value,
                                  quantity: next[idx].quantity,
                                  unitPrice: p ? String(p.sellingPrice ?? 0) : next[idx].unitPrice,
                                  gstRate: p ? String(p.gstRate ?? 18) : next[idx].gstRate,
                                };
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
                              Unit Price (₹)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="hrm-form-control"
                              required
                              value={it.unitPrice}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].unitPrice = e.target.value;
                                setForm({ ...form, items: next });
                              }}
                            />
                          </div>
                          <div className="hrm-form-field">
                            <label className="hrm-form-label" style={{ fontSize: 11 }}>
                              GST %
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="28"
                              className="hrm-form-control"
                              value={it.gstRate}
                              onChange={(e) => {
                                const next = [...form.items];
                                next[idx].gstRate = e.target.value;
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
                    {saving ? 'Generating...' : 'Generate Tax Invoice'}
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
