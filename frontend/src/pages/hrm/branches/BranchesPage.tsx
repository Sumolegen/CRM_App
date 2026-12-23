import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmBranch, HrmCostCenter, HrmJobRole, HrmDepartment } from '../../../types/hrm.types';
import { INDIAN_STATES } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  BuildingIcon,
  TrashIcon,
  EditIcon,
  XIcon,
  BriefcaseIcon,
  TagIcon,
  SearchIcon,
  UsersIcon,
} from '../../../components/common/Icons';

type TabKey = 'branches' | 'cost-centers' | 'job-roles';

const formatEstType = (val?: string) => {
  if (!val) return 'Shops & Establishments';
  if (val === 'SHOPS_AND_ESTABLISHMENTS' || val === 'SHOPS_AND_ESTABLISHMENT') {
    return 'Shops & Establishments';
  }
  if (val === 'IT_ITES') return 'IT / ITES';
  if (val === 'FACTORY') return 'Factory';
  if (val === 'CONTRACT_LABOUR') return 'Contract Labour';
  return val
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const BranchesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('branches');
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [costCenters, setCostCenters] = useState<HrmCostCenter[]>([]);
  const [jobRoles, setJobRoles] = useState<HrmJobRole[]>([]);
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Branch Modal
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState<HrmBranch | null>(null);
  const [branchForm, setBranchForm] = useState<Partial<HrmBranch>>({
    name: '',
    code: '',
    state: 'Tamil Nadu',
    city: '',
    address: '',
    pinCode: '',
    establishmentType: 'SHOPS_AND_ESTABLISHMENTS',
    tanNumber: '',
    gstin: '',
    pfEstablishmentCode: '',
    esiEmployerCode: '',
    ptRegistrationNumber: '',
    lwfRegistrationNumber: '',
    shopsActRegNumber: '',
    isHeadOffice: false,
  });

  // Cost Center Modal
  const [showCcModal, setShowCcModal] = useState(false);
  const [ccForm, setCcForm] = useState({ code: '', name: '', branchId: '', description: '' });

  // Job Role Modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleForm, setRoleForm] = useState({ code: '', title: '', departmentId: '', description: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [bRes, ccRes, jrRes, deptRes] = await Promise.all([
        hrmService.getBranches(),
        hrmService.getCostCenters(),
        hrmService.getJobRoles(),
        hrmService.getDepartments().catch(() => ({ data: [] })),
      ]);
      setBranches(bRes?.data || []);
      setCostCenters(ccRes?.data || []);
      setJobRoles(jrRes?.data || []);
      setDepartments((deptRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load organisation establishments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateBranch = () => {
    setEditingBranch(null);
    setBranchForm({
      name: '',
      code: '',
      state: 'Tamil Nadu',
      city: '',
      address: '',
      pinCode: '',
      establishmentType: 'SHOPS_AND_ESTABLISHMENTS',
      tanNumber: '',
      gstin: '',
      pfEstablishmentCode: '',
      esiEmployerCode: '',
      ptRegistrationNumber: '',
      lwfRegistrationNumber: '',
      shopsActRegNumber: '',
      isHeadOffice: false,
    });
    setShowBranchModal(true);
  };

  const openEditBranch = (b: HrmBranch) => {
    setEditingBranch(b);
    setBranchForm({ ...b });
    setShowBranchModal(true);
  };

  const saveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      if (editingBranch) {
        await hrmService.updateBranch(editingBranch.id, branchForm);
        setSuccess(`Branch "${branchForm.name}" updated`);
      } else {
        await hrmService.createBranch(branchForm);
        setSuccess(`Branch "${branchForm.name}" created`);
      }
      setShowBranchModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save branch');
    } finally {
      setSaving(false);
    }
  };

  const deleteBranch = async (id: string, name: string) => {
    if (!window.confirm(`Archive branch "${name}"?`)) return;
    try {
      await hrmService.deleteBranch(id);
      setSuccess(`Branch "${name}" archived`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete branch');
    }
  };

  const saveCostCenter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await hrmService.createCostCenter(ccForm);
      setSuccess(`Cost Centre "${ccForm.name}" created`);
      setShowCcModal(false);
      setCcForm({ code: '', name: '', branchId: '', description: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create cost centre');
    } finally {
      setSaving(false);
    }
  };

  const saveJobRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await hrmService.createJobRole(roleForm);
      setSuccess(`Job Role "${roleForm.title}" created`);
      setShowRoleModal(false);
      setRoleForm({ code: '', title: '', departmentId: '', description: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create job role');
    } finally {
      setSaving(false);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredBranches = useMemo(
    () =>
      branches.filter(
        (b) =>
          !q ||
          b.name.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.state.toLowerCase().includes(q) ||
          (b.city || '').toLowerCase().includes(q),
      ),
    [branches, q],
  );

  const filteredCostCenters = useMemo(
    () =>
      costCenters.filter(
        (cc) =>
          !q ||
          cc.name.toLowerCase().includes(q) ||
          cc.code.toLowerCase().includes(q) ||
          (cc.branchName || '').toLowerCase().includes(q) ||
          (cc.description || '').toLowerCase().includes(q),
      ),
    [costCenters, q],
  );

  const filteredJobRoles = useMemo(
    () =>
      jobRoles.filter(
        (jr) =>
          !q ||
          jr.title.toLowerCase().includes(q) ||
          (jr.code || '').toLowerCase().includes(q) ||
          (jr.departmentName || '').toLowerCase().includes(q) ||
          (jr.description || '').toLowerCase().includes(q),
      ),
    [jobRoles, q],
  );

  const searchPlaceholder =
    activeTab === 'branches'
      ? 'Search branch, state, or code...'
      : activeTab === 'cost-centers'
        ? 'Search cost centre, code, or branch...'
        : 'Search job role, code, or department...';

  return (
    <HrmLayout
      title="Branches, Cost Centres & Job Roles"
      subtitle="Configure multi-state Indian establishments, statutory registration codes (PF/ESI/PT/LWF/TAN), cost centres, and job roles"
      activeTab="branches"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          {activeTab === 'branches' && (
            <button type="button" onClick={openCreateBranch} className="erp-btn erp-btn-primary">
              <PlusIcon size={15} />
              <span>Add Branch</span>
            </button>
          )}
          {activeTab === 'cost-centers' && (
            <button type="button" onClick={() => setShowCcModal(true)} className="erp-btn erp-btn-primary">
              <PlusIcon size={15} />
              <span>Add Cost Centre</span>
            </button>
          )}
          {activeTab === 'job-roles' && (
            <button type="button" onClick={() => setShowRoleModal(true)} className="erp-btn erp-btn-primary">
              <PlusIcon size={15} />
              <span>Add Job Role</span>
            </button>
          )}
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Unified Segmented Tabs & Search Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-segmented-tabs" role="tablist" aria-label="Organization views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'branches'}
            className={`hrm-segmented-tab ${activeTab === 'branches' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('branches')}
          >
            <BuildingIcon size={14} />
            <span>Branches</span>
            <span className="hrm-segmented-count">{branches.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cost-centers'}
            className={`hrm-segmented-tab ${activeTab === 'cost-centers' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('cost-centers')}
          >
            <TagIcon size={14} />
            <span>Cost Centres</span>
            <span className="hrm-segmented-count">{costCenters.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'job-roles'}
            className={`hrm-segmented-tab ${activeTab === 'job-roles' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('job-roles')}
          >
            <BriefcaseIcon size={14} />
            <span>Job Roles</span>
            <span className="hrm-segmented-count">{jobRoles.length}</span>
          </button>
        </div>

        <div className="hrm-search-field hrm-toolbar-search">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={searchPlaceholder}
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
      </div>

      {/* BRANCHES GRID */}
      {activeTab === 'branches' && (
        <div className="hrm-dept-grid">
          {loading ? (
            <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>
              Loading Indian branches...
            </div>
          ) : filteredBranches.length === 0 ? (
            <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>
              <BuildingIcon size={28} />
              <div className="hrm-empty-title">No branches found</div>
              <p className="hrm-empty-sub">
                Create a branch to map state PT, LWF, PF &amp; ESIC registration codes.
              </p>
            </div>
          ) : (
            filteredBranches.map((b) => (
              <article key={b.id} className="hrm-dept-card">
                <div className="hrm-dept-top">
                  <div className="hrm-dept-badge-group">
                    <span className="hrm-dept-icon" aria-hidden="true">
                      <BuildingIcon size={17} />
                    </span>
                    <span className="hrm-id-badge">{b.code}</span>
                    {b.isHeadOffice && <span className="hrm-hq-badge">HQ</span>}
                  </div>
                  <div className="hrm-actions-group">
                    <button
                      type="button"
                      className="erp-btn-icon erp-btn-icon-edit"
                      onClick={() => openEditBranch(b)}
                      title="Edit branch"
                      aria-label={`Edit ${b.name}`}
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="erp-btn-icon erp-btn-icon-danger"
                      onClick={() => deleteBranch(b.id, b.name)}
                      title="Delete branch"
                      aria-label={`Delete ${b.name}`}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>

                <div className="hrm-dept-body">
                  <h3 className="hrm-dept-name">{b.name}</h3>
                  <div className="hrm-branch-location">
                    {[b.city, b.state, b.pinCode].filter(Boolean).join(', ') || 'Location not specified'}
                  </div>
                  <span className="hrm-est-type-badge">{formatEstType(b.establishmentType)}</span>

                  <div className="hrm-statutory-grid">
                    <div className="hrm-statutory-item">
                      <span className="hrm-statutory-label">PF Code</span>
                      <span className="hrm-statutory-value">{b.pfEstablishmentCode || '—'}</span>
                    </div>
                    <div className="hrm-statutory-item">
                      <span className="hrm-statutory-label">ESI Code</span>
                      <span className="hrm-statutory-value">{b.esiEmployerCode || '—'}</span>
                    </div>
                    <div className="hrm-statutory-item">
                      <span className="hrm-statutory-label">PT Reg</span>
                      <span className="hrm-statutory-value">{b.ptRegistrationNumber || '—'}</span>
                    </div>
                    <div className="hrm-statutory-item">
                      <span className="hrm-statutory-label">TAN</span>
                      <span className="hrm-statutory-value">{b.tanNumber || '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="hrm-dept-footer">
                  <span className="hrm-dept-staff-pill">
                    <UsersIcon size={13} />
                    <span>
                      {b.employeeCount ?? 0} {(b.employeeCount ?? 0) === 1 ? 'Employee' : 'Employees'}
                    </span>
                  </span>
                  <span
                    className={`hrm-status-pill ${b.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}
                  >
                    {b.status || 'ACTIVE'}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* COST CENTRES TABLE */}
      {activeTab === 'cost-centers' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Cost Centre Name</th>
                  <th>Branch</th>
                  <th>Description</th>
                  <th className="is-right">Employees</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">Loading cost centres...</td>
                  </tr>
                ) : filteredCostCenters.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="hrm-table-empty">No cost centres configured.</td>
                  </tr>
                ) : (
                  filteredCostCenters.map((cc) => (
                    <tr key={cc.id}>
                      <td><span className="hrm-id-badge">{cc.code}</span></td>
                      <td className="hrm-emp-name">{cc.name}</td>
                      <td>{cc.branchName || 'All Branches'}</td>
                      <td className="hrm-cell-muted">{cc.description || '—'}</td>
                      <td className="is-right">{cc.employeeCount ?? 0}</td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          title="Delete cost centre"
                          onClick={async () => {
                            await hrmService.deleteCostCenter(cc.id);
                            setSuccess('Cost centre archived');
                            loadData();
                          }}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* JOB ROLES TABLE */}
      {activeTab === 'job-roles' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Role Code</th>
                  <th>Job Role Title</th>
                  <th>Department</th>
                  <th>Description</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="hrm-table-empty">Loading job roles...</td>
                  </tr>
                ) : filteredJobRoles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="hrm-table-empty">No job roles defined yet.</td>
                  </tr>
                ) : (
                  filteredJobRoles.map((jr) => (
                    <tr key={jr.id}>
                      <td><span className="hrm-id-badge">{jr.code || 'ROLE'}</span></td>
                      <td className="hrm-emp-name">{jr.title}</td>
                      <td>{jr.departmentName || 'General'}</td>
                      <td className="hrm-cell-muted">{jr.description || '—'}</td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          title="Delete job role"
                          onClick={async () => {
                            await hrmService.deleteJobRole(jr.id);
                            setSuccess('Job role deleted');
                            loadData();
                          }}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT BRANCH MODAL */}
      {showBranchModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBranchModal(false);
          }}
        >
          <div
            className="erp-modal hrm-edit-modal"
            style={{ maxWidth: 740 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="branch-modal-title"
          >
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <BuildingIcon size={20} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 id="branch-modal-title" className="hrm-profile-name">
                    {editingBranch ? 'Edit Branch / Establishment' : 'Add Indian Branch / Establishment'}
                  </h2>
                  <div className="hrm-profile-meta">
                    <span>State statutory registrations govern PT, LWF, PF &amp; ESIC rules</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowBranchModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={saveBranch} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-grid-3">
                    <div className="hrm-form-field" style={{ gridColumn: 'span 2' }}>
                      <label className="hrm-form-label">Branch / Establishment Name *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={branchForm.name || ''}
                        onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                        placeholder="e.g. Chennai Registered HQ"
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Branch Code *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={branchForm.code || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })
                        }
                        placeholder="e.g. TN-CHE-01"
                      />
                    </div>
                  </div>

                  <div className="hrm-form-grid-3">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">State (PT / LWF / Min Wage) *</label>
                      <select
                        className="hrm-form-control"
                        value={branchForm.state || 'Tamil Nadu'}
                        onChange={(e) => setBranchForm({ ...branchForm, state: e.target.value })}
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">City</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.city || ''}
                        onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">PIN Code</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.pinCode || ''}
                        onChange={(e) => setBranchForm({ ...branchForm, pinCode: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Establishment Act Type</label>
                      <select
                        className="hrm-form-control"
                        value={branchForm.establishmentType || 'SHOPS_AND_ESTABLISHMENTS'}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, establishmentType: e.target.value })
                        }
                      >
                        <option value="SHOPS_AND_ESTABLISHMENTS">Shops &amp; Establishments</option>
                        <option value="FACTORY">Factory (Factories Act)</option>
                        <option value="IT_ITES">IT / ITES Establishment</option>
                        <option value="CONTRACT_LABOUR">Contract Labour Unit</option>
                      </select>
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">TAN (Tax Deduction Account No)</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.tanNumber || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, tanNumber: e.target.value.toUpperCase() })
                        }
                        placeholder="e.g. CHEN12345A"
                      />
                    </div>
                  </div>

                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">EPF Establishment Code</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.pfEstablishmentCode || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, pfEstablishmentCode: e.target.value })
                        }
                        placeholder="TN/MAS/0012345/000"
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">ESIC Employer Code</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.esiEmployerCode || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, esiEmployerCode: e.target.value })
                        }
                        placeholder="51001234560000999"
                      />
                    </div>
                  </div>

                  <div className="hrm-form-grid-3">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">PT Registration No.</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.ptRegistrationNumber || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, ptRegistrationNumber: e.target.value })
                        }
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">LWF Reg No.</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.lwfRegistrationNumber || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, lwfRegistrationNumber: e.target.value })
                        }
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">GSTIN</label>
                      <input
                        className="hrm-form-control"
                        value={branchForm.gstin || ''}
                        onChange={(e) =>
                          setBranchForm({ ...branchForm, gstin: e.target.value.toUpperCase() })
                        }
                      />
                    </div>
                  </div>

                  <label className="hrm-check-card">
                    <input
                      type="checkbox"
                      checked={Boolean(branchForm.isHeadOffice)}
                      onChange={(e) =>
                        setBranchForm({ ...branchForm, isHeadOffice: e.target.checked })
                      }
                    />
                    <span>Mark as Registered Head Office (HQ)</span>
                  </label>
                </div>
              </div>

              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowBranchModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COST CENTER MODAL */}
      {showCcModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCcModal(false);
          }}
        >
          <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <TagIcon size={18} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 className="hrm-profile-name">Add Cost Centre</h2>
                  <div className="hrm-profile-meta">
                    <span>Map departmental budgets and branch expenses</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowCcModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={saveCostCenter} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Cost Centre Code *</label>
                      <input
                        className="hrm-form-control"
                        required
                        value={ccForm.code}
                        onChange={(e) =>
                          setCcForm({ ...ccForm, code: e.target.value.toUpperCase() })
                        }
                        placeholder="CC-TECH-01"
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Branch (optional)</label>
                      <select
                        className="hrm-form-control"
                        value={ccForm.branchId}
                        onChange={(e) => setCcForm({ ...ccForm, branchId: e.target.value })}
                      >
                        <option value="">All Branches</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.state})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Name *</label>
                    <input
                      className="hrm-form-control"
                      required
                      value={ccForm.name}
                      onChange={(e) => setCcForm({ ...ccForm, name: e.target.value })}
                      placeholder="Product Engineering"
                    />
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Description</label>
                    <textarea
                      className="hrm-form-textarea"
                      value={ccForm.description}
                      onChange={(e) => setCcForm({ ...ccForm, description: e.target.value })}
                      placeholder="Brief purpose or budget scope..."
                    />
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowCcModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Create Cost Centre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOB ROLE MODAL */}
      {showRoleModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRoleModal(false);
          }}
        >
          <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  <BriefcaseIcon size={18} />
                </span>
                <div className="hrm-profile-heading-group">
                  <h2 className="hrm-profile-name">Add Functional Job Role</h2>
                  <div className="hrm-profile-meta">
                    <span>Define standardized role mappings by department</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowRoleModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={saveJobRole} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-form-grid-2">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Role Code</label>
                      <input
                        className="hrm-form-control"
                        value={roleForm.code}
                        onChange={(e) =>
                          setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })
                        }
                        placeholder="JR-DEV-01"
                      />
                    </div>
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Department</label>
                      <select
                        className="hrm-form-control"
                        value={roleForm.departmentId}
                        onChange={(e) => setRoleForm({ ...roleForm, departmentId: e.target.value })}
                      >
                        <option value="">General</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Role Title *</label>
                    <input
                      className="hrm-form-control"
                      required
                      value={roleForm.title}
                      onChange={(e) => setRoleForm({ ...roleForm, title: e.target.value })}
                      placeholder="Full-Stack Engineer"
                    />
                  </div>
                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Description</label>
                    <textarea
                      className="hrm-form-textarea"
                      value={roleForm.description}
                      onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                      placeholder="Key responsibilities and scope..."
                    />
                  </div>
                </div>
              </div>
              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setShowRoleModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
