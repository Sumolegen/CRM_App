import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  CheckIcon,
  FileTextIcon,
  ExternalLinkIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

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
  const [modalError, setModalError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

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

  const loadInvoices = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getPurchaseInvoices({
          search: search || undefined,
          paymentStatus: paymentFilter,
        });
        setInvoices(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load purchase invoices'));
      } finally {
        setLoading(false);
      }
    },
    [search, paymentFilter],
  );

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
      setModalError(null);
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
      setSuccess(
        `Recorded supplier invoice ${created.invoiceNumber} (${created.supplierInvoiceNumber})`,
      );
      setShowModal(false);
      await loadInvoices({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to create purchase invoice'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPayment = async (
    inv: InvPurchaseInvoice,
    paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID',
  ) => {
    try {
      setError(null);
      await inventoryService.updatePurchaseInvoicePayment(inv.id, paymentStatus);
      setSuccess(`Updated ${inv.invoiceNumber} payment status → ${paymentStatus}`);
      await loadInvoices({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update payment status'));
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
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setModalError(null);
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
          <PlusIcon size={15} />
          <span>Record Invoice</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by invoice #, supplier bill #, or vendor name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search purchase invoices"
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
            aria-label="Refresh purchase invoices"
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
                <th>Supplier &amp; Bill #</th>
                <th>PO / GRN Ref</th>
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
                    Loading purchase invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No purchase invoices recorded yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const attUrl = inv.attachmentUrl
                    ? `${api.getApiBaseUrl().replace(/\/+$/, '')}${inv.attachmentUrl}`
                    : null;
                  return (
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
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{inv.supplier?.supplierName}</span>
                          <span className="hrm-contact-phone">
                            Bill: {inv.supplierInvoiceNumber}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="hrm-contact-cell" style={{ gap: 3 }}>
                          {inv.purchaseOrder && (
                            <span className="hrm-contact-phone">
                              PO: {inv.purchaseOrder.poNumber}
                            </span>
                          )}
                          {inv.grn && (
                            <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                              GRN: {inv.grn.grnNumber}
                            </span>
                          )}
                          {!inv.purchaseOrder && !inv.grn && (
                            <span className="hrm-contact-phone">—</span>
                          )}
                        </div>
                      </td>
                      <td className="is-right">{formatInr(inv.taxableAmount)}</td>
                      <td className="is-right">
                        {formatInr(inv.cgstAmount + inv.sgstAmount + inv.igstAmount)}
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
                          {attUrl && (
                            <a
                              href={attUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="erp-btn-icon"
                              style={{ width: 30, height: 30 }}
                              title="Open Bill File"
                              aria-label="Open bill attachment"
                            >
                              <ExternalLinkIcon size={14} />
                            </a>
                          )}
                          {inv.paymentStatus !== 'PAID' ? (
                            <button
                              type="button"
                              className="erp-btn-icon erp-btn-icon-primary"
                              style={{ width: 30, height: 30 }}
                              title="Mark Paid"
                              aria-label="Mark invoice paid"
                              onClick={() => handleMarkPayment(inv, 'PAID')}
                            >
                              <CheckIcon size={14} />
                            </button>
                          ) : (
                            <span className="hrm-status-pill is-active">Settled</span>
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 680, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <FileTextIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Record Supplier Purchase Invoice</h2>
                    <div className="hrm-profile-meta">
                      <span>GST breakup &amp; duplicate bill validation</span>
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
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Link PO (Auto-fills GST)</label>
                        <select
                          className="hrm-form-control"
                          value={form.purchaseOrderId}
                          onChange={(e) => handleSelectPo(e.target.value)}
                        >
                          <option value="">Optional PO Reference...</option>
                          {orders.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.poNumber} ({formatInr(o.totalAmount)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Link Posted GRN</label>
                        <select
                          className="hrm-form-control"
                          value={form.grnId}
                          onChange={(e) => setForm({ ...form, grnId: e.target.value })}
                        >
                          <option value="">Optional GRN Reference...</option>
                          {grns.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.grnNumber} ({g.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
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
                        <label className="hrm-form-label">Supplier Bill # *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.supplierInvoiceNumber}
                          onChange={(e) =>
                            setForm({ ...form, supplierInvoiceNumber: e.target.value })
                          }
                          placeholder="SUP-BILL-001"
                        />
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
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Taxable (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          required
                          value={form.taxableAmount}
                          onChange={(e) => setForm({ ...form, taxableAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">CGST (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          value={form.cgstAmount}
                          onChange={(e) => setForm({ ...form, cgstAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">SGST (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          value={form.sgstAmount}
                          onChange={(e) => setForm({ ...form, sgstAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IGST (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          value={form.igstAmount}
                          onChange={(e) => setForm({ ...form, igstAmount: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Discount (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          value={form.discountAmount}
                          onChange={(e) => setForm({ ...form, discountAmount: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.paymentStatus}
                          onChange={(e) =>
                            setForm({ ...form, paymentStatus: e.target.value as any })
                          }
                        >
                          <option value="UNPAID">UNPAID</option>
                          <option value="PARTIAL">PARTIAL</option>
                          <option value="PAID">PAID</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Attachment (PDF/Image)</label>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hrm-form-control"
                          style={{ paddingTop: 7 }}
                          onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                        />
                      </div>
                    </div>

                    <div className="hrm-payroll-summary-box">
                      <div className="hrm-payroll-summary-meta">
                        Stock quantities remain governed solely by posted GRNs.
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="hrm-payroll-summary-net-label">Invoice Total</div>
                        <div className="hrm-payroll-summary-net-val">
                          {formatInr(computedTotal)}
                        </div>
                      </div>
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
                    {saving ? 'Saving...' : 'Save Purchase Invoice'}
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
