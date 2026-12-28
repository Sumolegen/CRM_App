import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { api } from '../../services/api';
import {
  formatInr,
  type InvGoodsReceiptNote,
  type InvPurchaseInvoice,
  type InvPurchaseOrder,
  type InvSupplier,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, XIcon } from '../../components/common/Icons';

export const PurchaseInvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = useState<InvPurchaseInvoice[]>([]);
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [orders, setOrders] = useState<InvPurchaseOrder[]>([]);
  const [grns, setGrns] = useState<InvGoodsReceiptNote[]>([]);

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    supplierId: '',
    supplierInvoiceNumber: '',
    purchaseOrderId: '',
    grnId: '',
    dueDate: '',
    taxableAmount: '0',
    cgstAmount: '0',
    sgstAmount: '0',
    igstAmount: '0',
    discountAmount: '0',
    paymentStatus: 'UNPAID' as 'UNPAID' | 'PARTIAL' | 'PAID',
  });

  const loadMasterData = useCallback(async () => {
    const [supRes, poRes, grnRes] = await Promise.all([
      inventoryService.getSuppliers({ status: 'ACTIVE' }),
      inventoryService.getPurchaseOrders({ limit: 100 }),
      inventoryService.getGoodsReceipts({ limit: 100 }),
    ]);
    setSuppliers(supRes?.data || []);
    setOrders(poRes?.data || []);
    setGrns(grnRes?.data || []);
  }, []);

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getPurchaseInvoices({
        search: search || undefined,
        paymentStatus: paymentFilter,
      });
      setInvoices(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchase invoices');
    } finally {
      setLoading(false);
    }
  }, [search, paymentFilter]);

  useEffect(() => {
    loadMasterData().catch(() => {});
  }, [loadMasterData]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleSelectPo = (poId: string) => {
    const po = orders.find((o) => o.id === poId);
    if (!po) {
      setForm((prev) => ({ ...prev, purchaseOrderId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      taxableAmount: String(po.taxableAmount),
      cgstAmount: String(po.cgstAmount),
      sgstAmount: String(po.sgstAmount),
      igstAmount: String(po.igstAmount),
      discountAmount: String(po.discountAmount),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createPurchaseInvoice({
        supplierId: form.supplierId,
        supplierInvoiceNumber: form.supplierInvoiceNumber.trim(),
        purchaseOrderId: form.purchaseOrderId || undefined,
        grnId: form.grnId || undefined,
        dueDate: form.dueDate || undefined,
        taxableAmount: Number(form.taxableAmount || 0),
        cgstAmount: Number(form.cgstAmount || 0),
        sgstAmount: Number(form.sgstAmount || 0),
        igstAmount: Number(form.igstAmount || 0),
        discountAmount: Number(form.discountAmount || 0),
        paymentStatus: form.paymentStatus,
      });
      if (attachmentFile && created?.id) {
        await inventoryService.uploadPurchaseInvoiceAttachment(created.id, attachmentFile);
      }
      setSuccess(`Recorded supplier invoice ${created.invoiceNumber} (${created.supplierInvoiceNumber})`);
      setShowModal(false);
      await loadInvoices();
    } catch (err: any) {
      setError(err?.message || 'Failed to create purchase invoice');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPayment = async (inv: InvPurchaseInvoice, paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID') => {
    try {
      setError(null);
      await inventoryService.updatePurchaseInvoicePayment(inv.id, paymentStatus);
      setSuccess(`Updated ${inv.invoiceNumber} payment status -> ${paymentStatus}`);
      loadInvoices();
    } catch (err: any) {
      setError(err?.message || 'Failed to update payment status');
    }
  };

  const computedTotal =
    Number(form.taxableAmount || 0) +
    Number(form.cgstAmount || 0) +
    Number(form.sgstAmount || 0) +
    Number(form.igstAmount || 0) -
    Number(form.discountAmount || 0);

  return (
    <InventoryLayout
      title="Purchase Invoices"
      subtitle="Supplier tax bills linked to PO & GRN (GST breakup + duplicate supplier bill check; never double-posts GRN stock)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setAttachmentFile(null);
            setForm({
              supplierId: suppliers[0]?.id || '',
              supplierInvoiceNumber: '',
              purchaseOrderId: '',
              grnId: '',
              dueDate: '',
              taxableAmount: '0',
              cgstAmount: '0',
              sgstAmount: '0',
              igstAmount: '0',
              discountAmount: '0',
              paymentStatus: 'UNPAID',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Record Purchase Invoice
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
            placeholder="Search by internal invoice #, supplier bill #, or vendor name..."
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
                <th>Supplier & Bill #</th>
                <th>PO / GRN Ref</th>
                <th className="is-right">Taxable</th>
                <th className="is-right">GST Tax</th>
                <th className="is-right">Total</th>
                <th>Payment</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading purchase invoices...</td></tr>
              ) : invoices.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No purchase invoices recorded yet.</td></tr>
              ) : (
                invoices.map((inv) => {
                  const attUrl = inv.attachmentUrl
                    ? `${api.getApiBaseUrl().replace(/\/+$/, '')}${inv.attachmentUrl}`
                    : null;
                  return (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.invoiceNumber}</strong>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</div>
                      </td>
                      <td>
                        <div>{inv.supplier?.supplierName}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>Bill: <code>{inv.supplierInvoiceNumber}</code></div>
                      </td>
                      <td>
                        {inv.purchaseOrder && <div>PO: <code>{inv.purchaseOrder.poNumber}</code></div>}
                        {inv.grn && <div style={{ fontSize: 11.5, color: '#047857' }}>GRN: <code>{inv.grn.grnNumber}</code></div>}
                      </td>
                      <td className="is-right">{formatInr(inv.taxableAmount)}</td>
                      <td className="is-right">{formatInr(inv.cgstAmount + inv.sgstAmount + inv.igstAmount)}</td>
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
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          {attUrl && (
                            <a href={attUrl} target="_blank" rel="noreferrer" className="erp-btn erp-btn-secondary">
                              Bill File
                            </a>
                          )}
                          {inv.paymentStatus !== 'PAID' && (
                            <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleMarkPayment(inv, 'PAID')}>
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Record Supplier Purchase Invoice</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Link PO (Auto-fills GST amounts)</label>
                    <select className="erp-select" value={form.purchaseOrderId} onChange={(e) => handleSelectPo(e.target.value)}>
                      <option value="">Optional PO Reference...</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>{o.poNumber} ({formatInr(o.totalAmount)})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Link Posted GRN (No double stock receipt)</label>
                    <select className="erp-select" value={form.grnId} onChange={(e) => setForm({ ...form, grnId: e.target.value })}>
                      <option value="">Optional GRN Reference...</option>
                      {grns.map((g) => (
                        <option key={g.id} value={g.id}>{g.grnNumber} ({g.status})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="erp-form-row">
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
                    <label className="erp-label">Supplier Invoice Number *</label>
                    <input className="erp-input" required value={form.supplierInvoiceNumber} onChange={(e) => setForm({ ...form, supplierInvoiceNumber: e.target.value })} placeholder="SUP-BILL-001" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Due Date</label>
                    <input type="date" className="erp-input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Taxable Amount</label>
                    <input type="number" step="0.01" className="erp-input" required value={form.taxableAmount} onChange={(e) => setForm({ ...form, taxableAmount: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">CGST</label>
                    <input type="number" step="0.01" className="erp-input" value={form.cgstAmount} onChange={(e) => setForm({ ...form, cgstAmount: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">SGST</label>
                    <input type="number" step="0.01" className="erp-input" value={form.sgstAmount} onChange={(e) => setForm({ ...form, sgstAmount: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">IGST</label>
                    <input type="number" step="0.01" className="erp-input" value={form.igstAmount} onChange={(e) => setForm({ ...form, igstAmount: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Discount</label>
                    <input type="number" step="0.01" className="erp-input" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Payment Status</label>
                    <select className="erp-select" value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as any })}>
                      <option value="UNPAID">UNPAID</option>
                      <option value="PARTIAL">PARTIAL</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Attachment (PDF/Image)</label>
                    <input type="file" accept=".pdf,image/*" className="erp-input" onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)} />
                  </div>
                </div>

                <div style={{ padding: 10, background: '#F4FAF6', borderRadius: 8, fontSize: 13.5 }}>
                  <strong>Invoice Total: {formatInr(computedTotal)}</strong> — Stock quantities remain governed solely by posted GRNs.
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Purchase Invoice'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
