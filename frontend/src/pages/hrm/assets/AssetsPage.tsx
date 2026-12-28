import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmAsset, HrmEmployee } from '../../../types/hrm.types';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  XIcon,
  EyeIcon,
  CheckCircleIcon,
  UsersIcon,
  MonitorIcon,
  TagIcon,
  UserPlusIcon,
} from '../../../components/common/Icons';

const getInitials = (name?: string | null) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const AssetsPage: React.FC = () => {
  const [assets, setAssets] = useState<HrmAsset[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [newAsset, setNewAsset] = useState({
    assetName: '',
    assetTag: '',
    category: 'LAPTOP',
    serialNumber: '',
    cost: '',
  });

  const [assignModalAsset, setAssignModalAsset] = useState<any | null>(null);
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [viewingAsset, setViewingAsset] = useState<any | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) setError(null);
      const [astRes, empRes] = await Promise.all([
        hrmService.getAssets(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setAssets(Array.isArray(astRes?.data) ? astRes.data : []);
      setEmployees(Array.isArray((empRes as any)?.data) ? (empRes as any).data : []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load company assets'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.createAsset({
        assetName: newAsset.assetName.trim(),
        assetTag: newAsset.assetTag.trim(),
        category: newAsset.category,
        serialNumber: newAsset.serialNumber.trim() || undefined,
        cost: newAsset.cost ? Number(newAsset.cost) : undefined,
      } as any);
      setSuccess('Company asset registered successfully');
      setShowRegisterModal(false);
      setNewAsset({ assetName: '', assetTag: '', category: 'LAPTOP', serialNumber: '', cost: '' });
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to register asset'));
    } finally {
      setModalLoading(false);
    }
  };

  const openAssignModal = (asset: any) => {
    setModalError(null);
    setAssignEmployeeId(employees[0]?.id || '');
    setAssignModalAsset(asset);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalAsset || !assignEmployeeId.trim()) return;
    try {
      setModalLoading(true);
      setModalError(null);
      await hrmService.assignAsset(assignModalAsset.id, { employeeId: assignEmployeeId.trim() });
      setSuccess(`Assigned ${assignModalAsset.assetTag} successfully`);
      setAssignModalAsset(null);
      setViewingAsset(null);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to assign asset'));
    } finally {
      setModalLoading(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a?.category) set.add(a.category.toUpperCase());
    });
    return Array.from(set).sort();
  }, [assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a: any) => {
      const name = String(a?.assetName || a?.name || '').toLowerCase();
      const tag = String(a?.assetTag || '').toLowerCase();
      const cat = String(a?.category || '').toLowerCase();
      const serial = String(a?.serialNumber || '').toLowerCase();
      const custodian = String(a?.assignedToName || '').toLowerCase();
      const matchesQ =
        !q || name.includes(q) || tag.includes(q) || cat.includes(q) || serial.includes(q) || custodian.includes(q);
      const matchesS = statusFilter === 'ALL' || a?.status === statusFilter;
      const matchesC = categoryFilter === 'ALL' || (a?.category || '').toUpperCase() === categoryFilter;
      return matchesQ && matchesS && matchesC;
    });
  }, [assets, search, statusFilter, categoryFilter]);

  const assignedCount = useMemo(
    () => assets.filter((a) => a?.status === 'ASSIGNED').length,
    [assets],
  );
  const availableCount = useMemo(
    () => assets.filter((a) => a?.status === 'AVAILABLE').length,
    [assets],
  );

  return (
    <HrmLayout
      title="Company Assets & Inventory"
      activeTab="assets"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowRegisterModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Register Asset</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Green KPI Summary Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Assets</span>
            <span className="hrm-kpi-icon-box">
              <MonitorIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{assets.length}</div>
          <div className="hrm-kpi-sub">Tracked company inventory</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Assigned</span>
            <span className="hrm-kpi-icon-box">
              <UsersIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{assignedCount}</div>
          <div className="hrm-kpi-sub">Issued to employees</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Available</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{availableCount}</div>
          <div className="hrm-kpi-sub">Ready in inventory</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Categories</span>
            <span className="hrm-kpi-icon-box">
              <TagIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{categories.length}</div>
          <div className="hrm-kpi-sub">Equipment classes</div>
        </div>
      </div>

      {/* Unified Search & Filters Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={15} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search assets by tag, name, serial or custodian..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search company assets"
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
            <option value="AVAILABLE">Available</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="RETIRED">Retired</option>
          </select>

          <select
            className="hrm-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <span className="hrm-count-pill">{filtered.length} assets</span>
        </div>
      </div>

      {/* Assets Data Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Asset Tag</th>
                <th>Asset Name</th>
                <th>Category</th>
                <th>Serial Number</th>
                <th>Status</th>
                <th>Assigned Custodian</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading company assets...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No company assets found.
                  </td>
                </tr>
              ) : (
                filtered.map((a: any) => {
                  const displayName = a?.assetName || a?.name || 'Company Asset';
                  const custodian = a?.assignedToName || a?.assignedToId || null;
                  return (
                    <tr key={a.id}>
                      <td>
                        <span className="hrm-id-badge">{a.assetTag}</span>
                      </td>
                      <td>
                        <span className="hrm-emp-name">{displayName}</span>
                      </td>
                      <td>
                        <span className="hrm-type-badge">{a.category || 'GENERAL'}</span>
                      </td>
                      <td>
                        <span className="hrm-cell-text">{a.serialNumber || '—'}</span>
                      </td>
                      <td>
                        <span
                          className={`hrm-status-pill ${
                            a.status === 'AVAILABLE'
                              ? 'is-active'
                              : a.status === 'ASSIGNED'
                                ? 'is-active'
                                : 'is-leave'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td>
                        {custodian ? (
                          <div className="hrm-emp-cell">
                            <span className="hrm-emp-avatar" aria-hidden="true">
                              {getInitials(custodian)}
                            </span>
                            <span className="hrm-emp-name">{custodian}</span>
                          </div>
                        ) : (
                          <span className="hrm-contact-phone">None (In Inventory)</span>
                        )}
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group">
                          {a.status === 'AVAILABLE' && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(a)}
                              className="erp-btn-icon erp-btn-icon-primary"
                              title="Assign Asset"
                              aria-label="Assign asset"
                              style={{ width: 30, height: 30 }}
                            >
                              <UserPlusIcon size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewingAsset(a)}
                            className="erp-btn-icon"
                            title="View Asset Details"
                            aria-label="View asset details"
                            style={{ width: 30, height: 30 }}
                          >
                            <EyeIcon size={14} />
                          </button>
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

      {/* Floating Feedback Toast */}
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

      {/* View Asset Details Modal */}
      {viewingAsset &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingAsset(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <MonitorIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {viewingAsset?.assetName || viewingAsset?.name || 'Company Asset'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>{viewingAsset?.assetTag}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewingAsset(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <div className="hrm-edit-body">
                <div className="hrm-form-grid-2">
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Asset Tag</span>
                    <span className="hrm-statutory-value">{viewingAsset?.assetTag || '—'}</span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Status</span>
                    <span className="hrm-status-pill is-active" style={{ width: 'fit-content', marginTop: 2 }}>
                      {viewingAsset?.status || '—'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Category</span>
                    <span className="hrm-type-badge" style={{ width: 'fit-content', marginTop: 2 }}>
                      {viewingAsset?.category || 'GENERAL'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Serial Number</span>
                    <span className="hrm-statutory-value">{viewingAsset?.serialNumber || '—'}</span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Assigned Custodian</span>
                    <span className="hrm-emp-name">
                      {viewingAsset?.assignedToName || viewingAsset?.assignedToId || 'None (In Inventory)'}
                    </span>
                  </div>
                  <div className="hrm-statutory-item">
                    <span className="hrm-statutory-label">Purchased Date</span>
                    <span className="hrm-emp-name">{viewingAsset?.purchasedDate || '—'}</span>
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                {viewingAsset?.status === 'AVAILABLE' && (
                  <button
                    type="button"
                    className="erp-btn erp-btn-primary"
                    onClick={() => openAssignModal(viewingAsset)}
                  >
                    <UserPlusIcon size={14} />
                    <span>Assign Asset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingAsset(null)}
                  className="erp-btn erp-btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Assign Asset Modal */}
      {assignModalAsset &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setAssignModalAsset(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <UserPlusIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Assign Asset</h2>
                    <div className="hrm-profile-meta">
                      <span>
                        {assignModalAsset.assetTag} • {assignModalAsset.assetName || assignModalAsset.name}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setAssignModalAsset(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleAssignSubmit} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Employee *</label>
                    {employees.length > 0 ? (
                      <select
                        className="hrm-form-control"
                        required
                        value={assignEmployeeId}
                        onChange={(e) => setAssignEmployeeId(e.target.value)}
                      >
                        <option value="">Select Employee</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.firstName} {emp.lastName} ({emp.employeeNumber})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        placeholder="e.g. EMP-1001"
                        value={assignEmployeeId}
                        onChange={(e) => setAssignEmployeeId(e.target.value)}
                        className="hrm-form-control"
                      />
                    )}
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setAssignModalAsset(null)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Assigning...' : 'Confirm Assignment'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Register New Asset Modal */}
      {showRegisterModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !modalLoading) setShowRegisterModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <MonitorIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Register New Asset</h2>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={modalLoading}
                  onClick={() => setShowRegisterModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleRegister} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Asset Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. MacBook Pro M3 16-inch"
                        value={newAsset.assetName}
                        onChange={(e) => setNewAsset({ ...newAsset, assetName: e.target.value })}
                        className="hrm-form-control"
                      />
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Asset Tag *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. AST-LAP-106"
                          value={newAsset.assetTag}
                          onChange={(e) => setNewAsset({ ...newAsset, assetTag: e.target.value })}
                          className="hrm-form-control"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select
                          value={newAsset.category}
                          onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                          className="hrm-form-control"
                        >
                          <option value="LAPTOP">Laptop</option>
                          <option value="PERIPHERAL">Peripheral</option>
                          <option value="HARDWARE">Hardware</option>
                          <option value="ELECTRONICS">Electronics</option>
                          <option value="FURNITURE">Furniture</option>
                          <option value="VEHICLE">Vehicle</option>
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Serial Number</label>
                        <input
                          type="text"
                          placeholder="e.g. C02X1234ABCD"
                          value={newAsset.serialNumber}
                          onChange={(e) => setNewAsset({ ...newAsset, serialNumber: e.target.value })}
                          className="hrm-form-control"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cost (₹ optional)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 85000"
                          value={newAsset.cost}
                          onChange={(e) => setNewAsset({ ...newAsset, cost: e.target.value })}
                          className="hrm-form-control"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setShowRegisterModal(false)}
                    className="erp-btn erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalLoading} className="erp-btn erp-btn-primary">
                    {modalLoading ? 'Saving...' : 'Save Asset'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </HrmLayout>
  );
};
