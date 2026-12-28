import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { formatInr, INDIAN_STATES, type InvSupplier } from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EditIcon,
  EyeIcon,
  TrashIcon,
  BriefcaseIcon,
  XIcon,
} from '../../components/common/Icons';

const getInitials = (name?: string | null) => {
  const parts = (name || 'SP').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const EMPTY_FORM = {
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
};

export const SuppliersPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<InvSupplier[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvSupplier | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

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
        const res = await inventoryService.getSuppliers({
          search: search || undefined,
          status: statusFilter,
        });
        setSuppliers(res?.data || []);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load suppliers'));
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
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save supplier'));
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
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to remove supplier'));
    }
  };

  return (
    <InventoryLayout
      title="Suppliers Management"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setModalError(null);
            setForm(EMPTY_FORM);
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Add Supplier</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search suppliers by name, code, GSTIN, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search suppliers"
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
            {suppliers.length} {suppliers.length === 1 ? 'supplier' : 'suppliers'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadData()}
            title="Refresh"
            aria-label="Refresh suppliers"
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
                <th>Supplier</th>
                <th>GSTIN / PAN</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Terms</th>
                <th className="is-right">Payable</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading suppliers...
                  </td>
                </tr>
              ) : suppliers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No suppliers found. Add your first vendor.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="hrm-emp-cell">
                        <span className="hrm-emp-avatar" aria-hidden="true">
                          {getInitials(s.supplierName)}
                        </span>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{s.supplierName}</span>
                          <span className="hrm-contact-phone">{s.supplierCode}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <span className="hrm-id-badge">{s.gstin || 'Unregistered'}</span>
                        {s.panNumber && (
                          <span className="hrm-contact-phone">PAN: {s.panNumber}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{s.contactPerson || '—'}</span>
                        <span className="hrm-contact-phone">{s.mobile || s.email || ''}</span>
                      </div>
                    </td>
                    <td>{[s.city, s.state].filter(Boolean).join(', ') || '—'}</td>
                    <td>
                      <span className="hrm-type-badge">{s.paymentTerms}</span>
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val" style={{ color: '#059669' }}>
                        {formatInr(s.outstandingBalance)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          s.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          onClick={() => handleViewHistory(s)}
                          title="Purchase History"
                          aria-label="View purchase history"
                        >
                          <EyeIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="Edit Supplier"
                          aria-label="Edit supplier"
                          onClick={() => {
                            setEditing(s);
                            setModalError(null);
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
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          style={{ width: 30, height: 30 }}
                          title="Deactivate Supplier"
                          aria-label="Deactivate supplier"
                          onClick={() => handleDelete(s)}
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
            <div className="erp-modal hrm-edit-modal" style={{ maxWidth: 680, width: '96vw' }}>
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <BriefcaseIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing ? `Edit Supplier — ${editing.supplierCode}` : 'Add Supplier'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>GSTIN / PAN, contact &amp; payment terms</span>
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
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supplier Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.supplierName}
                          onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Supplier Code</label>
                        <input
                          className="hrm-form-control"
                          value={form.supplierCode}
                          onChange={(e) => setForm({ ...form, supplierCode: e.target.value })}
                          placeholder="Auto-generated if empty"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">GSTIN (15-Char)</label>
                        <input
                          className="hrm-form-control"
                          maxLength={15}
                          value={form.gstin}
                          onChange={(e) =>
                            setForm({ ...form, gstin: e.target.value.toUpperCase() })
                          }
                          placeholder="33AABCU9603R1ZM"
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
                          placeholder="AABCU9603R"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Contact Person</label>
                        <input
                          className="hrm-form-control"
                          value={form.contactPerson}
                          onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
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
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Email</label>
                        <input
                          type="email"
                          className="hrm-form-control"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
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
                        <label className="hrm-form-label">Payment Terms</label>
                        <input
                          className="hrm-form-control"
                          value={form.paymentTerms}
                          onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                          placeholder="NET_30 / IMMEDIATE"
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
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.status}
                          onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Address</label>
                      <input
                        className="hrm-form-control"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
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
                    {saving ? 'Saving...' : 'Save Supplier'}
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
                    {getInitials(viewing.supplierName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">{viewing.supplierName}</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewing.supplierCode} · Ledger &amp; Purchase History</span>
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
                    <div className="hrm-contact-phone">GSTIN</div>
                    <strong>{viewing.gstin || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Payment Terms</div>
                    <strong>{viewing.paymentTerms || '—'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Opening Balance</div>
                    <strong>{formatInr(viewing.openingBalance)}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Outstanding Balance</div>
                    <strong style={{ color: '#059669' }}>
                      {formatInr(viewing.outstandingBalance)}
                    </strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Purchase Orders</div>
                    <strong>{viewing.purchaseOrders?.length || 0}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Purchase Invoices</div>
                    <strong>{viewing.purchaseInvoices?.length || 0}</strong>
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
