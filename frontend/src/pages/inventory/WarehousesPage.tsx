import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import { INDIAN_STATES, type InvWarehouse } from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EditIcon,
  TrashIcon,
  BuildingIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const EMPTY_FORM = {
  name: '',
  code: '',
  branchId: '',
  address: '',
  city: '',
  state: 'Tamil Nadu',
  pinCode: '',
  gstin: '',
  contactPerson: '',
  contactNumber: '',
  email: '',
  isDefault: false,
  status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
};

export const WarehousesPage: React.FC = () => {
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvWarehouse | null>(null);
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
        const [whRes, brRes] = await Promise.all([
          inventoryService.getWarehouses({ search: search || undefined, status: statusFilter }),
          inventoryService.getCrmBranches().catch(() => ({ data: [] })),
        ]);
        setWarehouses(whRes?.data || []);
        const brList = brRes?.data || (Array.isArray(brRes) ? brRes : []);
        setBranches(brList);
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load warehouses'));
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBranchPick = (branchId: string) => {
    const br = branches.find((b) => b.id === branchId);
    setForm((prev) => ({
      ...prev,
      branchId,
      city: br?.city || prev.city,
      state: br?.state || prev.state,
      pinCode: br?.pinCode || prev.pinCode,
      gstin: br?.gstin || prev.gstin,
      address: br?.address || prev.address,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        branchId: form.branchId || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state || undefined,
        pinCode: form.pinCode.trim() || undefined,
        gstin: form.gstin.trim().toUpperCase() || undefined,
        contactPerson: form.contactPerson.trim() || undefined,
        contactNumber: form.contactNumber.trim() || undefined,
        email: form.email.trim() || undefined,
        isDefault: form.isDefault,
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateWarehouse(editing.id, payload);
        setSuccess(`Updated warehouse '${payload.name}'`);
      } else {
        await inventoryService.createWarehouse(payload);
        setSuccess(`Created warehouse '${payload.name}'`);
      }
      setShowModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save warehouse'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (w: InvWarehouse) => {
    if (!window.confirm(`Deactivate warehouse '${w.name}'?`)) return;
    try {
      await inventoryService.deleteWarehouse(w.id);
      setSuccess(`Deactivated warehouse '${w.name}'`);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to deactivate warehouse'));
    }
  };

  return (
    <InventoryLayout
      title="Warehouses Management"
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
          <span>Add Warehouse</span>
        </button>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search warehouses by name, code, city, or state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search warehouses"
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
            {warehouses.length} {warehouses.length === 1 ? 'warehouse' : 'warehouses'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadData()}
            title="Refresh"
            aria-label="Refresh warehouses"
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
                <th>Warehouse</th>
                <th>CRM Branch</th>
                <th>Location</th>
                <th>GSTIN</th>
                <th>Contact</th>
                <th className="is-right">Bins / SKUs</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading warehouses...
                  </td>
                </tr>
              ) : warehouses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No warehouses configured yet.
                  </td>
                </tr>
              ) : (
                warehouses.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <div className="hrm-contact-cell" style={{ gap: 3 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="hrm-emp-name">{w.name}</span>
                          {w.isDefault && <span className="hrm-status-pill is-active">Default</span>}
                        </div>
                        <span className="hrm-contact-phone">{w.code}</span>
                      </div>
                    </td>
                    <td>
                      {w.branch ? (
                        w.branch.name
                      ) : (
                        <span className="hrm-contact-phone">Independent</span>
                      )}
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">
                          {[w.city, w.state].filter(Boolean).join(', ') || '—'}
                        </span>
                        {w.pinCode && <span className="hrm-contact-phone">PIN: {w.pinCode}</span>}
                      </div>
                    </td>
                    <td>
                      {w.gstin ? (
                        <span className="hrm-id-badge">{w.gstin}</span>
                      ) : (
                        <span className="hrm-contact-phone">—</span>
                      )}
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{w.contactPerson || '—'}</span>
                        <span className="hrm-contact-phone">
                          {w.contactNumber || w.email || ''}
                        </span>
                      </div>
                    </td>
                    <td className="is-right" style={{ whiteSpace: 'nowrap' }}>
                      {w._count?.locations ?? 0} bins / {w._count?.stockBalances ?? 0} SKUs
                    </td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          w.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {w.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="Edit Warehouse"
                          aria-label="Edit warehouse"
                          onClick={() => {
                            setEditing(w);
                            setModalError(null);
                            setForm({
                              name: w.name,
                              code: w.code,
                              branchId: w.branchId || '',
                              address: w.address || '',
                              city: w.city || '',
                              state: w.state || 'Tamil Nadu',
                              pinCode: w.pinCode || '',
                              gstin: w.gstin || '',
                              contactPerson: w.contactPerson || '',
                              contactNumber: w.contactNumber || '',
                              email: w.email || '',
                              isDefault: Boolean(w.isDefault),
                              status: w.status,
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
                          title="Deactivate Warehouse"
                          aria-label="Deactivate warehouse"
                          onClick={() => handleDelete(w)}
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
                    <BuildingIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing ? 'Edit Warehouse' : 'Create Warehouse'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Branch link, address, GSTIN &amp; contact details</span>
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
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Warehouse Code *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.code}
                          onChange={(e) => setForm({ ...form, code: e.target.value })}
                          placeholder="WH-CHN-01"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Link CRM Branch</label>
                        <select
                          className="hrm-form-control"
                          value={form.branchId}
                          onChange={(e) => handleBranchPick(e.target.value)}
                        >
                          <option value="">None (Standalone)</option>
                          {branches.map((br) => (
                            <option key={br.id} value={br.id}>
                              {br.name} ({br.state || 'IN'})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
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
                          placeholder="600001"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">GSTIN (Optional)</label>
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
                        <label className="hrm-form-label">Contact Person</label>
                        <input
                          className="hrm-form-control"
                          value={form.contactPerson}
                          onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Contact Number</label>
                        <input
                          className="hrm-form-control"
                          value={form.contactNumber}
                          onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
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
                      <label className="hrm-form-label">Street Address</label>
                      <input
                        className="hrm-form-control"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                      />
                    </div>

                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={form.isDefault}
                        onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                      />
                      <span>Set as Default Warehouse for stock &amp; purchasing</span>
                    </label>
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
                    {saving ? 'Saving...' : 'Save Warehouse'}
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
