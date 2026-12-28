import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { formatInr, INDIAN_STATES, type InvCustomer } from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EditIcon,
  EyeIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from '../../components/common/Icons';

const getInitials = (name?: string | null) => {
  const parts = (name || 'CU').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
  const [crmContacts, setCrmContacts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvCustomer | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const [mode, setMode] = useState<'LINK' | 'CREATE'>('LINK');
  const [form, setForm] = useState({
    contactId: '',
    customerCode: '',
    customerName: '',
    contactPerson: '',
    mobile: '',
    email: '',
    billingAddress: '',
    shippingAddress: '',
    city: '',
    state: 'Tamil Nadu',
    pinCode: '',
    gstin: '',
    panNumber: '',
    creditLimit: '0',
    paymentTerms: 'NET_15',
    openingBalance: '0',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const [custRes, contactsRes] = await Promise.all([
          inventoryService.getCustomers({ search: search || undefined, status: statusFilter }),
          inventoryService.getAvailableCrmContacts().catch(() => []),
        ]);
        setCustomers(custRes?.data || []);
        setCrmContacts(
          Array.isArray(contactsRes) ? contactsRes : (contactsRes as any)?.data || [],
        );
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load inventory customers'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      if (editing) {
        await inventoryService.updateCustomer(editing.id, {
          customerCode: form.customerCode.trim().toUpperCase() || undefined,
          billingAddress: form.billingAddress.trim() || undefined,
          shippingAddress: form.shippingAddress.trim() || undefined,
          city: form.city.trim() || undefined,
          state: form.state || undefined,
          pinCode: form.pinCode.trim() || undefined,
          gstin: form.gstin.trim().toUpperCase() || undefined,
          panNumber: form.panNumber.trim().toUpperCase() || undefined,
          creditLimit: Number(form.creditLimit || 0),
          paymentTerms: form.paymentTerms.trim() || 'NET_15',
          openingBalance: Number(form.openingBalance || 0),
          status: form.status,
        });
        setSuccess(`Updated customer '${editing.customerName}'`);
      } else {
        const payload: Record<string, any> = {
          customerCode: form.customerCode.trim().toUpperCase() || undefined,
          billingAddress: form.billingAddress.trim() || undefined,
          shippingAddress: form.shippingAddress.trim() || undefined,
          city: form.city.trim() || undefined,
          state: form.state || undefined,
          pinCode: form.pinCode.trim() || undefined,
          gstin: form.gstin.trim().toUpperCase() || undefined,
          panNumber: form.panNumber.trim().toUpperCase() || undefined,
          creditLimit: Number(form.creditLimit || 0),
          paymentTerms: form.paymentTerms.trim() || 'NET_15',
          openingBalance: Number(form.openingBalance || 0),
          status: form.status,
        };
        if (mode === 'LINK') {
          payload.contactId = form.contactId;
        } else {
          payload.customerName = form.customerName.trim();
          payload.contactPerson = form.contactPerson.trim() || form.customerName.trim();
          payload.email = form.email.trim();
          payload.mobile = form.mobile.trim() || undefined;
        }
        await inventoryService.createCustomer(payload);
        setSuccess('Customer profile linked to CRM Contact successfully');
      }
      setShowModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save customer'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: InvCustomer) => {
    if (
      !window.confirm(
        `Deactivate Inventory profile for '${c.customerName}'? (CRM Contact record remains intact)`,
      )
    ) {
      return;
    }
    try {
      await inventoryService.deleteCustomer(c.id);
      setSuccess(`Deactivated '${c.customerName}'`);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to deactivate customer'));
    }
  };

  return (
    <InventoryLayout
      title="Customers (CRM Integrated)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setModalError(null);
            setMode(crmContacts.length > 0 ? 'LINK' : 'CREATE');
            setForm({
              contactId: crmContacts[0]?.id || '',
              customerCode: '',
              customerName: '',
              contactPerson: '',
              mobile: '',
              email: '',
              billingAddress: '',
              shippingAddress: '',
              city: '',
              state: 'Tamil Nadu',
              pinCode: '',
              gstin: '',
              panNumber: '',
              creditLimit: '0',
              paymentTerms: 'NET_15',
              openingBalance: '0',
              status: 'ACTIVE',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Link / Add Customer</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search customers by name, code, GSTIN, city, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search customers"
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
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <span className="hrm-count-pill">
            {customers.length} {customers.length === 1 ? 'customer' : 'customers'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadData()}
            title="Refresh"
            aria-label="Refresh customers"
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
                <th>Customer / Account</th>
                <th>Code &amp; Stage</th>
                <th>GSTIN / PAN</th>
                <th>Location</th>
                <th className="is-right">Credit Limit</th>
                <th className="is-right">Receivable</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading CRM-linked customers...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No inventory customers configured yet. Link an existing CRM Contact or create
                    one.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="hrm-emp-cell">
                        <span className="hrm-emp-avatar" aria-hidden="true">
                          {getInitials(c.customerName)}
                        </span>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{c.customerName}</span>
                          <span className="hrm-contact-phone">
                            {c.contactPerson} · {c.email || c.mobile || '—'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{c.customerCode}</span>
                        <span className="hrm-contact-phone" style={{ color: '#059669' }}>
                          CRM: {c.contact?.stage || 'CUSTOMER'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{c.gstin || 'B2C / Unreg.'}</span>
                        {c.panNumber && (
                          <span className="hrm-contact-phone">PAN: {c.panNumber}</span>
                        )}
                      </div>
                    </td>
                    <td>{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                    <td className="is-right">
                      <span className="hrm-cell-text">{formatInr(c.creditLimit)}</span>
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(c.receivableBalance)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          c.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="View CRM & Billing Profile"
                          aria-label="View customer details"
                          onClick={async () => {
                            try {
                              setViewing(await inventoryService.getCustomer(c.id));
                            } catch {
                              setViewing(c);
                            }
                          }}
                        >
                          <EyeIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="Edit Customer"
                          aria-label="Edit customer"
                          onClick={() => {
                            setEditing(c);
                            setModalError(null);
                            setForm({
                              contactId: c.contactId,
                              customerCode: c.customerCode,
                              customerName: c.customerName,
                              contactPerson: c.contactPerson || '',
                              mobile: c.mobile || '',
                              email: c.email || '',
                              billingAddress: c.billingAddress || '',
                              shippingAddress: c.shippingAddress || '',
                              city: c.city || '',
                              state: c.state || 'Tamil Nadu',
                              pinCode: c.pinCode || '',
                              gstin: c.gstin || '',
                              panNumber: c.panNumber || '',
                              creditLimit: String(c.creditLimit ?? 0),
                              paymentTerms: c.paymentTerms || 'NET_15',
                              openingBalance: String(c.openingBalance ?? 0),
                              status: c.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          style={{ width: 30, height: 30 }}
                          title="Deactivate Customer"
                          aria-label="Deactivate customer"
                          onClick={() => handleDelete(c)}
                        >
                          <TrashIcon size={14} />
                        </button>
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 720, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <UsersIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing
                        ? `Edit Customer — ${editing.customerCode}`
                        : 'Link or Create CRM Customer'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Zero duplicate records — synced directly with CRM Contacts</span>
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
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    {!editing && (
                      <div className="hrm-segmented-tabs" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={mode === 'LINK'}
                          className={`hrm-segmented-tab ${mode === 'LINK' ? 'is-active' : ''}`}
                          onClick={() => setMode('LINK')}
                        >
                          <span>Link Existing CRM Contact</span>
                          <span className="hrm-segmented-count">{crmContacts.length}</span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={mode === 'CREATE'}
                          className={`hrm-segmented-tab ${mode === 'CREATE' ? 'is-active' : ''}`}
                          onClick={() => setMode('CREATE')}
                        >
                          <span>Create New Contact</span>
                        </button>
                      </div>
                    )}

                    {!editing && mode === 'LINK' && (
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Select CRM Contact *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={form.contactId}
                          onChange={(e) => setForm({ ...form, contactId: e.target.value })}
                        >
                          <option value="">Choose an unlinked CRM Contact...</option>
                          {crmContacts.map((ct) => (
                            <option key={ct.id} value={ct.id}>
                              {ct.firstName} {ct.lastName} ({ct.email}){' '}
                              {ct.organization?.name ? `— ${ct.organization.name}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {!editing && mode === 'CREATE' && (
                      <div className="hrm-form-grid-2">
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Company / Customer Name *</label>
                          <input
                            className="hrm-form-control"
                            required
                            value={form.customerName}
                            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Contact Person</label>
                          <input
                            className="hrm-form-control"
                            value={form.contactPerson}
                            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">CRM Email *</label>
                          <input
                            type="email"
                            className="hrm-form-control"
                            required
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                          />
                        </div>
                        <div className="hrm-form-field">
                          <label className="hrm-form-label">Mobile Number</label>
                          <input
                            className="hrm-form-control"
                            value={form.mobile}
                            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                          />
                        </div>
                      </div>
                    )}

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Customer Code</label>
                        <input
                          className="hrm-form-control"
                          value={form.customerCode}
                          onChange={(e) => setForm({ ...form, customerCode: e.target.value })}
                          placeholder="Auto-generated if empty"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">GSTIN (Optional)</label>
                        <input
                          className="hrm-form-control"
                          maxLength={15}
                          value={form.gstin}
                          onChange={(e) =>
                            setForm({ ...form, gstin: e.target.value.toUpperCase() })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">PAN Number</label>
                        <input
                          className="hrm-form-control"
                          maxLength={10}
                          value={form.panNumber}
                          onChange={(e) =>
                            setForm({ ...form, panNumber: e.target.value.toUpperCase() })
                          }
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">City</label>
                        <input
                          className="hrm-form-control"
                          value={form.city}
                          onChange={(e) => setForm({ ...form, city: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">State</label>
                        <select
                          className="hrm-form-control"
                          value={form.state}
                          onChange={(e) => setForm({ ...form, state: e.target.value })}
                        >
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">PIN Code</label>
                        <input
                          className="hrm-form-control"
                          maxLength={6}
                          value={form.pinCode}
                          onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Credit Limit (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={form.creditLimit}
                          onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Payment Terms</label>
                        <input
                          className="hrm-form-control"
                          value={form.paymentTerms}
                          onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Opening Balance (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="hrm-form-control"
                          value={form.openingBalance}
                          onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Billing Address</label>
                        <input
                          className="hrm-form-control"
                          value={form.billingAddress}
                          onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Shipping Address</label>
                        <input
                          className="hrm-form-control"
                          value={form.shippingAddress}
                          onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                        />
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
                    {saving ? 'Saving...' : 'Save Customer'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {viewing &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewing(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" style={{ maxWidth: 620, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(viewing.customerName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">{viewing.customerName}</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewing.customerCode} · CRM &amp; Billing Profile</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewing(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-payroll-meta-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <div className="hrm-contact-phone">Email</div>
                    <strong>{viewing.email || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">GSTIN</div>
                    <strong>{viewing.gstin || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Credit Limit</div>
                    <strong>{formatInr(viewing.creditLimit)}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Receivable Balance</div>
                    <strong style={{ color: '#059669' }}>
                      {formatInr(viewing.receivableBalance)}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Sales Orders</div>
                    <strong>{viewing.salesOrders?.length || 0}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Sales Invoices</div>
                    <strong>{viewing.salesInvoices?.length || 0}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Billing Address</div>
                    <strong>{viewing.billingAddress || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Shipping Address</div>
                    <strong>{viewing.shippingAddress || '—'}</strong>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setViewing(null)}
                >
                  Close
                </button>
              </div>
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
