import React, { useCallback, useEffect, useState } from 'react';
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
import { PlusIcon, RefreshCwIcon, SearchIcon, XIcon } from '../../components/common/Icons';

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

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getSalesInvoices({
        search: search || undefined,
        paymentStatus: paymentFilter,
      });
      setInvoices(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales invoices');
    } finally {
      setLoading(false);
    }
  }, [search, paymentFilter]);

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
      setError(null);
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
      loadInvoices();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate Sales Invoice');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (inv: InvSalesInvoice) => {
    try {
      await inventoryService.updateSalesInvoicePayment(inv.id, 'PAID');
      setSuccess(`Marked ${inv.invoiceNumber} as PAID`);
      loadInvoices();
    } catch (err: any) {
      setError(err?.message || 'Failed to update invoice payment status');
    }
  };

  return (
    <InventoryLayout
      title="Sales Invoices (GST Tax Invoices)"
      subtitle="Compliant Indian GST customer invoices (CGST+SGST / IGST) linked to Sales Orders & Delivery Challans"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            const p = products[0];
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
          <PlusIcon size={15} /> Create Sales Invoice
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
            placeholder="Search by invoice #, customer code, or E-Way Bill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="ALL">All Payment Statuses</option>
            <option value="UNPAID">UNPAID</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="PAID">PAID</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadInvoices}>
            <RefreshCwIcon size={15} />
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
                <th className="is-right">CGST / SGST / IGST</th>
                <th className="is-right">Total</th>
                <th>Payment</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading sales invoices...</td></tr>
              ) : invoices.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No sales invoices generated yet.</td></tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoiceNumber}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</div>
                    </td>
                    <td>{inv.customerName || inv.customer?.customerCode}</td>
                    <td style={{ fontSize: 12 }}>
                      {inv.salesOrder && <div>SO: <code>{inv.salesOrder.salesOrderNumber}</code></div>}
                      {inv.deliveryChallan && <div>DC: <code>{inv.deliveryChallan.challanNumber}</code></div>}
                    </td>
                    <td className="is-right">{formatInr(inv.taxableAmount)}</td>
                    <td className="is-right" style={{ fontSize: 12 }}>
                      {inv.igstAmount > 0
                        ? `IGST: ${formatInr(inv.igstAmount)}`
                        : `C: ${formatInr(inv.cgstAmount)} / S: ${formatInr(inv.sgstAmount)}`}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(inv.totalAmount)}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          inv.paymentStatus === 'PAID'
                            ? 'erp-badge-emerald'
                            : inv.paymentStatus === 'PARTIAL'
                              ? 'erp-badge-amber'
                              : 'erp-badge-rose'
                        }`}
                      >
                        {inv.paymentStatus}
                      </span>
                    </td>
                    <td className="is-right">
                      {inv.paymentStatus !== 'PAID' && (
                        <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleMarkPaid(inv)}>
                          Mark Paid
                        </button>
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
          <div className="erp-modal" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Generate GST Sales Invoice</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Link Sales Order (Auto-fills items)</label>
                    <select className="erp-select" value={form.salesOrderId} onChange={(e) => handleSelectSo(e.target.value)}>
                      <option value="">Optional SO...</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>{o.salesOrderNumber} — {o.customerName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Delivery Challan Ref</label>
                    <select className="erp-select" value={form.deliveryChallanId} onChange={(e) => setForm({ ...form, deliveryChallanId: e.target.value })}>
                      <option value="">Optional Challan...</option>
                      {challans.map((dc) => (
                        <option key={dc.id} value={dc.id}>{dc.challanNumber} ({dc.status})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Customer *</label>
                    <select className="erp-select" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.customerName} ({c.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Dispatch Warehouse (Place of Origin)</label>
                    <select className="erp-select" value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Company Default State</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.state || 'IN'})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Due Date</label>
                    <input type="date" className="erp-input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">E-Way Bill Ref</label>
                    <input className="erp-input" value={form.ewayBillRef} onChange={(e) => setForm({ ...form, ewayBillRef: e.target.value })} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Billed Lines *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() => {
                        const p = products[0];
                        setForm({
                          ...form,
                          items: [
                            ...form.items,
                            { productId: p?.id || '', quantity: '1', unitPrice: String(p?.sellingPrice ?? 0), gstRate: String(p?.gstRate ?? 18) },
                          ],
                        });
                      }}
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
                          <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        className="erp-input"
                        required
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].quantity = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="erp-input"
                        required
                        value={it.unitPrice}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].unitPrice = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="28"
                        className="erp-input"
                        value={it.gstRate}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].gstRate = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Generating...' : 'Generate Tax Invoice'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
