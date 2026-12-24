import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { formatInr, INDIAN_STATES, type InvSupplier } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, EditIcon, EyeIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const SuppliersPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvSupplier | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const [form, setForm] = useState({
    supplierName: '',
    supplierCode: '',
    contactPerson: '',
    mobile: '',
    email: '',
    address: '',
    city: '',
    state: 'Tamil Nadu',
    pinCode: '',
    gstin: '',
    panNumber: '',
    paymentTerms: 'NET_30',
    openingBalance: '0',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getSuppliers({ search: search || undefined, status: statusFilter });
      setSuppliers(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load suppliers');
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
      const payload = {
        supplierName: form.supplierName.trim(),
        supplierCode: form.supplierCode.trim().toUpperCase() || undefined,
        contactPerson: form.contactPerson.trim() || undefined,
        mobile: form.mobile.trim() || undefined,
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state || undefined,
        pinCode: form.pinCode.trim() || undefined,
        gstin: form.gstin.trim().toUpperCase() || undefined,
        panNumber: form.panNumber.trim().toUpperCase() || undefined,
        paymentTerms: form.paymentTerms.trim() || 'NET_30',
        openingBalance: Number(form.openingBalance || 0),
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateSupplier(editing.id, payload);
        setSuccess(`Updated supplier '${payload.supplierName}'`);
      } else {
        await inventoryService.createSupplier(payload);
        setSuccess(`Created supplier '${payload.supplierName}'`);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save supplier');
    } finally {
      setSaving(false);
    }
  };

  const handleViewHistory = async (sup: InvSupplier) => {
    try {
      const full = await inventoryService.getSupplier(sup.id);
      setViewing(full);
    } catch {
      setViewing(sup);
    }
  };

  const handleDelete = async (sup: InvSupplier) => {
    if (!window.confirm(`Deactivate supplier '${sup.supplierName}'?`)) return;
    try {
      await inventoryService.deleteSupplier(sup.id);
      setSuccess(`Deactivated '${sup.supplierName}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to remove supplier');
    }
  };

  return (
    <InventoryLayout
      title="Suppliers Management"
      subtitle="Indian supplier directory with GSTIN/PAN validation, payment terms & outstanding payable ledger"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setForm({
              supplierName: '',
              supplierCode: '',
              contactPerson: '',
              mobile: '',
              email: '',
              address: '',
              city: '',
              state: 'Tamil Nadu',
              pinCode: '',
              gstin: '',
              panNumber: '',
              paymentTerms: 'NET_30',
              openingBalance: '0',
              status: 'ACTIVE',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Add Supplier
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
            placeholder="Search suppliers by name, code, GSTIN, or city..."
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
                <th>Supplier</th>
                <th>GSTIN / PAN</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Terms</th>
                <th className="is-right">Outstanding Payable</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Loading suppliers...</td></tr>
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No suppliers found. Add your first vendor.</td></tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.supplierName}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{s.supplierCode}</div>
                    </td>
                    <td>
                      <div><code>{s.gstin || 'Unregistered'}</code></div>
                      {s.panNumber && <div style={{ fontSize: 11.5, color: '#64748b' }}>PAN: {s.panNumber}</div>}
                    </td>
                    <td>
                      <div>{s.contactPerson || '—'}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{s.mobile || s.email || ''}</div>
                    </td>
                    <td>{[s.city, s.state].filter(Boolean).join(', ') || '—'}</td>
                    <td>{s.paymentTerms}</td>
                    <td className="is-right" style={{ fontWeight: 700 }}>{formatInr(s.outstandingBalance)}</td>
                    <td>
                      <span className={`erp-badge ${s.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleViewHistory(s)} title="Purchase History">
                          <EyeIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(s);
                            setForm({
                              supplierName: s.supplierName,
                              supplierCode: s.supplierCode,
                              contactPerson: s.contactPerson || '',
                              mobile: s.mobile || '',
                              email: s.email || '',
                              address: s.address || '',
                              city: s.city || '',
                              state: s.state || 'Tamil Nadu',
                              pinCode: s.pinCode || '',
                              gstin: s.gstin || '',
                              panNumber: s.panNumber || '',
                              paymentTerms: s.paymentTerms || 'NET_30',
                              openingBalance: String(s.openingBalance ?? 0),
                              status: s.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(s)}>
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
          <div className="erp-modal" style={{ maxWidth: 680 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? `Edit Supplier — ${editing.supplierCode}` : 'Add Supplier'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Supplier Name *</label>
                    <input className="erp-input" required value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Supplier Code</label>
                    <input className="erp-input" value={form.supplierCode} onChange={(e) => setForm({ ...form, supplierCode: e.target.value })} placeholder="Auto-generated if empty" />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">GSTIN (15-Char Indian Format)</label>
                    <input className="erp-input" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} placeholder="33AABCU9603R1ZM" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">PAN Number</label>
                    <input className="erp-input" maxLength={10} value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} placeholder="AABCU9603R" />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Contact Person</label>
                    <input className="erp-input" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Mobile Number</label>
                    <input className="erp-input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Email</label>
                    <input type="email" className="erp-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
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
                    <label className="erp-label">Payment Terms</label>
                    <input className="erp-input" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} placeholder="NET_30 / IMMEDIATE" />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Opening Balance (INR)</label>
                    <input type="number" step="0.01" className="erp-input" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Status</label>
                    <select className="erp-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>
                <div className="erp-form-group">
                  <label className="erp-label">Address</label>
                  <input className="erp-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Supplier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 640 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{viewing.supplierName} — Ledger & Purchase History</h2>
              <button type="button" className="erp-modal-close" onClick={() => setViewing(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="erp-modal-body" style={{ fontSize: 13.5 }}>
              <div><strong>Code:</strong> {viewing.supplierCode} | <strong>GSTIN:</strong> {viewing.gstin || '—'}</div>
              <div><strong>Opening Balance:</strong> {formatInr(viewing.openingBalance)} | <strong>Outstanding Balance:</strong> {formatInr(viewing.outstandingBalance)}</div>
              <div>
                <strong>Purchase Orders ({viewing.purchaseOrders?.length || 0}):</strong>{' '}
                {(viewing.purchaseOrders || []).length === 0 ? 'None yet (Phase 2 Purchasing)' : `${viewing.purchaseOrders.length} orders`}
              </div>
              <div>
                <strong>Invoices ({viewing.purchaseInvoices?.length || 0}):</strong>{' '}
                {(viewing.purchaseInvoices || []).length === 0 ? 'None recorded yet' : `${viewing.purchaseInvoices.length} invoices`}
              </div>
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
