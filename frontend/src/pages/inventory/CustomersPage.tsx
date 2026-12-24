import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { formatInr, INDIAN_STATES, type InvCustomer } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, EditIcon, EyeIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<InvCustomer[]>([]);
  const [crmContacts, setCrmContacts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [custRes, contactsRes] = await Promise.all([
        inventoryService.getCustomers({ search: search || undefined, status: statusFilter }),
        inventoryService.getAvailableCrmContacts().catch(() => []),
      ]);
      setCustomers(custRes?.data || []);
      setCrmContacts(Array.isArray(contactsRes) ? contactsRes : (contactsRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load inventory customers');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save customer');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: InvCustomer) => {
    if (!window.confirm(`Deactivate Inventory profile for '${c.customerName}'? (CRM Contact record remains intact)`)) {
      return;
    }
    try {
      await inventoryService.deleteCustomer(c.id);
      setSuccess(`Deactivated '${c.customerName}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to deactivate customer');
    }
  };

  return (
    <InventoryLayout
      title="Customers (CRM Integrated)"
      subtitle="Zero duplicate customer records — links directly to CRM Contacts/Accounts with Indian GSTIN & credit limits"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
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
          <PlusIcon size={15} /> Link / Add Customer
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
            placeholder="Search customers by name, code, GSTIN, city, or CRM email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Customer / CRM Account</th>
                <th>Code & CRM Stage</th>
                <th>GSTIN / PAN</th>
                <th>Billing Location</th>
                <th className="is-right">Credit Limit</th>
                <th className="is-right">Receivable</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading CRM-linked customers...</td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No inventory customers configured yet. Link an existing CRM Contact or create one.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.customerName}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{c.contactPerson} • {c.email || c.mobile || '—'}</div>
                    </td>
                    <td>
                      <code>{c.customerCode}</code>
                      <div style={{ fontSize: 11.5, color: '#047857' }}>CRM: {c.contact?.stage || 'CUSTOMER'}</div>
                    </td>
                    <td>
                      <div><code>{c.gstin || 'B2C / Unreg.'}</code></div>
                      {c.panNumber && <div style={{ fontSize: 11.5, color: '#64748b' }}>PAN: {c.panNumber}</div>}
                    </td>
                    <td>{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                    <td className="is-right">{formatInr(c.creditLimit)}</td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(c.receivableBalance)}</td>
                    <td>
                      <span className={`erp-badge ${c.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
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
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(c);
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
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(c)}>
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

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 700, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? `Edit Customer — ${editing.customerCode}` : 'Link or Create CRM Customer'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                {!editing && (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className={`erp-btn ${mode === 'LINK' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
                      onClick={() => setMode('LINK')}
                    >
                      Link Existing CRM Contact ({crmContacts.length})
                    </button>
                    <button
                      type="button"
                      className={`erp-btn ${mode === 'CREATE' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
                      onClick={() => setMode('CREATE')}
                    >
                      Create New CRM Contact + Customer
                    </button>
                  </div>
                )}

                {!editing && mode === 'LINK' && (
                  <div className="erp-form-group">
                    <label className="erp-label">Select CRM Contact *</label>
                    <select className="erp-select" required value={form.contactId} onChange={(e) => setForm({ ...form, contactId: e.target.value })}>
                      <option value="">Choose an unlinked CRM Contact...</option>
                      {crmContacts.map((ct) => (
                        <option key={ct.id} value={ct.id}>
                          {ct.firstName} {ct.lastName} ({ct.email}) {ct.organization?.name ? `— ${ct.organization.name}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!editing && mode === 'CREATE' && (
                  <div className="erp-form-row">
                    <div className="erp-form-group">
                      <label className="erp-label">Company / Customer Name *</label>
                      <input className="erp-input" required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
                    </div>
                    <div className="erp-form-group">
                      <label className="erp-label">Contact Person</label>
                      <input className="erp-input" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
                    </div>
                    <div className="erp-form-group">
                      <label className="erp-label">CRM Email *</label>
                      <input type="email" className="erp-input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="erp-form-group">
                      <label className="erp-label">Mobile Number</label>
                      <input className="erp-input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                    </div>
                  </div>
                )}

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Customer Code</label>
                    <input className="erp-input" value={form.customerCode} onChange={(e) => setForm({ ...form, customerCode: e.target.value })} placeholder="Auto-generated if empty" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">GSTIN (Optional)</label>
                    <input className="erp-input" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">PAN Number</label>
                    <input className="erp-input" maxLength={10} value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">City</label>
                    <input className="erp-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">State</label>
                    <select className="erp-select" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">PIN Code</label>
                    <input className="erp-input" maxLength={6} value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Credit Limit (INR)</label>
                    <input type="number" step="0.01" min="0" className="erp-input" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Payment Terms</label>
                    <input className="erp-input" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Opening Balance (INR)</label>
                    <input type="number" step="0.01" className="erp-input" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} />
                  </div>
                </div>

                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Billing Address</label>
                    <input className="erp-input" value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Shipping Address</label>
                    <input className="erp-input" value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Customer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 620 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{viewing.customerName} — CRM & Billing Profile</h2>
              <button type="button" className="erp-modal-close" onClick={() => setViewing(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body" style={{ fontSize: 13.5 }}>
              <div><strong>CRM Contact ID:</strong> {viewing.contactId} | <strong>Email:</strong> {viewing.email || '—'}</div>
              <div><strong>GSTIN:</strong> {viewing.gstin || '—'} | <strong>Credit Limit:</strong> {formatInr(viewing.creditLimit)}</div>
              <div><strong>Billing:</strong> {viewing.billingAddress || '—'} | <strong>Shipping:</strong> {viewing.shippingAddress || '—'}</div>
              <div><strong>Sales Orders:</strong> {viewing.salesOrders?.length || 0} | <strong>Sales Invoices:</strong> {viewing.salesInvoices?.length || 0}</div>
            </div>
            <div className="erp-modal-footer">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setViewing(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
