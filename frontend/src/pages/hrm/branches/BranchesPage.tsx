import React, { useEffect, useState, useCallback } from 'react';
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
} from '../../../components/common/Icons';

type TabKey = 'branches' | 'cost-centers' | 'job-roles';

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
  const filteredBranches = branches.filter(
    (b) =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.code.toLowerCase().includes(q) ||
      b.state.toLowerCase().includes(q) ||
      (b.city || '').toLowerCase().includes(q),
  );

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
            <RefreshCwIcon size={15} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Sub-navigation Tabs & Search */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'branches' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('branches')}
          >
            <BuildingIcon size={14} />
            <span>Branches ({branches.length})</span>
          </button>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'cost-centers' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('cost-centers')}
          >
            <TagIcon size={14} />
            <span>Cost Centres ({costCenters.length})</span>
          </button>
          <button
            type="button"
            className={`erp-btn ${activeTab === 'job-roles' ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
            onClick={() => setActiveTab('job-roles')}
          >
            <BriefcaseIcon size={14} />
            <span>Job Roles ({jobRoles.length})</span>
          </button>
        </div>

        <div className="hrm-search-field" style={{ maxWidth: 320 }}>
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search branch, state, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: 14 }}
          />
        </div>
      </div>

      {/* BRANCHES GRID */}
      {activeTab === 'branches' && (
        <div className="hrm-dept-grid">
          {loading ? (
            <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>Loading Indian branches...</div>
          ) : filteredBranches.length === 0 ? (
            <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>
              <div className="hrm-empty-title">No branches found</div>
              <p className="hrm-empty-sub">Create a branch to map state PT, LWF, PF & ESIC codes.</p>
            </div>
          ) : (
            filteredBranches.map((b) => (
              <div key={b.id} className="hrm-dept-card">
                <div className="hrm-dept-top">
                  <div className="hrm-dept-badge-group">
                    <span className="hrm-dept-icon">
                      <BuildingIcon size={18} />
                    </span>
                    <div>
                      <span className="hrm-id-badge">{b.code}</span>
                      {b.isHeadOffice && (
                        <span className="erp-badge erp-badge-emerald" style={{ marginLeft: 6, padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 700 }}>
                          HQ
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="hrm-actions-group">
                    <button type="button" className="erp-btn-icon erp-btn-icon-edit" onClick={() => openEditBranch(b)} title="Edit branch">
                      <EditIcon size={14} />
                    </button>
                    <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={() => deleteBranch(b.id, b.name)} title="Delete branch">
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>

                <div className="hrm-dept-body">
                  <h3 className="hrm-dept-name">{b.name}</h3>
                  <p className="hrm-dept-desc">
                    {[b.city, b.state, b.pinCode].filter(Boolean).join(', ')} • {(b.establishmentType || '').replace(/_/g, ' ')}
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12, marginTop: 4 }}>
                    <div><span className="hrm-cell-muted">PF Code:</span> <strong>{b.pfEstablishmentCode || '—'}</strong></div>
                    <div><span className="hrm-cell-muted">ESI Code:</span> <strong>{b.esiEmployerCode || '—'}</strong></div>
                    <div><span className="hrm-cell-muted">PT Reg:</span> <strong>{b.ptRegistrationNumber || '—'}</strong></div>
                    <div><span className="hrm-cell-muted">TAN:</span> <strong>{b.tanNumber || '—'}</strong></div>
                  </div>
                </div>

                <div className="hrm-dept-footer">
                  <span className="hrm-dept-staff-pill">{b.employeeCount ?? 0} Employees</span>
                  <span className={`hrm-status-pill ${b.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{b.status}</span>
                </div>
              </div>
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
                {costCenters.length === 0 ? (
                  <tr><td colSpan={6} className="hrm-table-empty">No cost centres configured.</td></tr>
                ) : (
                  costCenters.map((cc) => (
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
                {jobRoles.length === 0 ? (
                  <tr><td colSpan={5} className="hrm-table-empty">No job roles defined yet.</td></tr>
                ) : (
                  jobRoles.map((jr) => (
                    <tr key={jr.id}>
                      <td><span className="hrm-id-badge">{jr.code || 'ROLE'}</span></td>
                      <td className="hrm-emp-name">{jr.title}</td>
                      <td>{jr.departmentName || 'General'}</td>
                      <td className="hrm-cell-muted">{jr.description || '—'}</td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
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
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowBranchModal(false); }}>
          <div className="erp-modal" style={{ maxWidth: 720, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editingBranch ? 'Edit Branch / Establishment' : 'Add Indian Branch / Establishment'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowBranchModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={saveBranch} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Branch / Establishment Name *</label>
                  <input className="erp-form-input" required value={branchForm.name || ''} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} placeholder="e.g. Chennai Registered HQ" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Branch Code *</label>
                  <input className="erp-form-input" required value={branchForm.code || ''} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} placeholder="e.g. TN-CHE-01" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">State (Governs PT / LWF / Min Wage) *</label>
                  <select className="erp-form-select" value={branchForm.state || 'Tamil Nadu'} onChange={(e) => setBranchForm({ ...branchForm, state: e.target.value })}>
                    {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">City</label>
                  <input className="erp-form-input" value={branchForm.city || ''} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">PIN Code</label>
                  <input className="erp-form-input" value={branchForm.pinCode || ''} onChange={(e) => setBranchForm({ ...branchForm, pinCode: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Establishment Act Type</label>
                  <select className="erp-form-select" value={branchForm.establishmentType || 'SHOPS_AND_ESTABLISHMENTS'} onChange={(e) => setBranchForm({ ...branchForm, establishmentType: e.target.value })}>
                    <option value="SHOPS_AND_ESTABLISHMENTS">Shops &amp; Establishments</option>
                    <option value="FACTORY">Factory (Factories Act)</option>
                    <option value="IT_ITES">IT / ITES Establishment</option>
                    <option value="CONTRACT_LABOUR">Contract Labour Unit</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">TAN (Tax Deduction Account No)</label>
                  <input className="erp-form-input" value={branchForm.tanNumber || ''} onChange={(e) => setBranchForm({ ...branchForm, tanNumber: e.target.value.toUpperCase() })} placeholder="e.g. CHEN12345A" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">EPF Establishment Code</label>
                  <input className="erp-form-input" value={branchForm.pfEstablishmentCode || ''} onChange={(e) => setBranchForm({ ...branchForm, pfEstablishmentCode: e.target.value })} placeholder="TN/MAS/0012345/000" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">ESIC Employer Code</label>
                  <input className="erp-form-input" value={branchForm.esiEmployerCode || ''} onChange={(e) => setBranchForm({ ...branchForm, esiEmployerCode: e.target.value })} placeholder="51001234560000999" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">PT Registration No.</label>
                  <input className="erp-form-input" value={branchForm.ptRegistrationNumber || ''} onChange={(e) => setBranchForm({ ...branchForm, ptRegistrationNumber: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">LWF Reg No.</label>
                  <input className="erp-form-input" value={branchForm.lwfRegistrationNumber || ''} onChange={(e) => setBranchForm({ ...branchForm, lwfRegistrationNumber: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">GSTIN</label>
                  <input className="erp-form-input" value={branchForm.gstin || ''} onChange={(e) => setBranchForm({ ...branchForm, gstin: e.target.value.toUpperCase() })} />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13 }}>
                <input type="checkbox" checked={Boolean(branchForm.isHeadOffice)} onChange={(e) => setBranchForm({ ...branchForm, isHeadOffice: e.target.checked })} />
                <span>Mark as Registered Head Office (HQ)</span>
              </label>

              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowBranchModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Branch'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COST CENTER MODAL */}
      {showCcModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCcModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Add Cost Centre</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowCcModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={saveCostCenter} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Cost Centre Code *</label>
                <input className="erp-form-input" required value={ccForm.code} onChange={(e) => setCcForm({ ...ccForm, code: e.target.value.toUpperCase() })} placeholder="CC-TECH-01" />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Name *</label>
                <input className="erp-form-input" required value={ccForm.name} onChange={(e) => setCcForm({ ...ccForm, name: e.target.value })} placeholder="Product Engineering" />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Branch (optional)</label>
                <select className="erp-form-select" value={ccForm.branchId} onChange={(e) => setCcForm({ ...ccForm, branchId: e.target.value })}>
                  <option value="">All Branches</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Description</label>
                <textarea className="erp-form-textarea" value={ccForm.description} onChange={(e) => setCcForm({ ...ccForm, description: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowCcModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Create Cost Centre</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOB ROLE MODAL */}
      {showRoleModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowRoleModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Add Functional Job Role</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowRoleModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={saveJobRole} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Role Code</label>
                <input className="erp-form-input" value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })} placeholder="JR-DEV-01" />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Role Title *</label>
                <input className="erp-form-input" required value={roleForm.title} onChange={(e) => setRoleForm({ ...roleForm, title: e.target.value })} placeholder="Full-Stack Engineer" />
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Department</label>
                <select className="erp-form-select" value={roleForm.departmentId} onChange={(e) => setRoleForm({ ...roleForm, departmentId: e.target.value })}>
                  <option value="">General</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Description</label>
                <textarea className="erp-form-textarea" value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowRoleModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>Create Role</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
