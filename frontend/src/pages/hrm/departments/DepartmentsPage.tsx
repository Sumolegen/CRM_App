import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmDepartment } from '../../../types/hrm.types';
import {
  PlusIcon,
  RefreshCwIcon,
  TrashIcon,
  EditIcon,
  SearchIcon,
  UsersIcon,
  UserIcon,
  BuildingIcon,
  XIcon,
} from '../../../components/common/Icons';

type DeptFormState = {
  name: string;
  code: string;
  headOfDepartment: string;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
};

const EMPTY_FORM: DeptFormState = {
  name: '',
  code: '',
  headOfDepartment: '',
  description: '',
  status: 'ACTIVE',
};

export const DepartmentsPage: React.FC = () => {
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState<HrmDepartment | null>(null);
  const [formState, setFormState] = useState<DeptFormState>(EMPTY_FORM);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await hrmService.getDepartments();
      const list = (res as any)?.data || (Array.isArray(res) ? res : []);
      setDepartments(list);
    } catch (err: any) {
      setError(err?.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter((d) => {
      const matchSearch =
        !q ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.code || '').toLowerCase().includes(q) ||
        (d.headOfDepartment || '').toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [departments, search, statusFilter]);

  const openCreateModal = () => {
    setEditingDept(null);
    setFormState(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (dept: HrmDepartment) => {
    setEditingDept(dept);
    setFormState({
      name: dept.name || '',
      code: dept.code || '',
      headOfDepartment: dept.headOfDepartment || '',
      description: dept.description || '',
      status: (dept.status as DeptFormState['status']) || 'ACTIVE',
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingDept(null);
    setFormState(EMPTY_FORM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) return;

    const payload: Partial<HrmDepartment> = {
      name: formState.name.trim(),
      code: formState.code.trim().toUpperCase() || undefined,
      headOfDepartment: formState.headOfDepartment.trim(),
      description: formState.description.trim(),
      status: formState.status,
    };

    try {
      setSaving(true);
      setError(null);
      if (editingDept) {
        await hrmService.updateDepartment(editingDept.id, payload);
        setSuccess(`Department ${payload.name} updated successfully!`);
      } else {
        await hrmService.createDepartment(payload);
        setSuccess(`Department ${payload.name} created successfully!`);
      }
      closeModal();
      loadData();
    } catch (err: any) {
      setError(
        err?.message || (editingDept ? 'Failed to update department' : 'Failed to create department'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this department?')) return;
    try {
      await hrmService.deleteDepartment(id);
      setSuccess('Department deleted successfully.');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete department');
    }
  };

  return (
    <HrmLayout
      title="Department Management"
      subtitle="Organize business divisions, assign leadership, and track departmental staffing"
      activeTab="departments"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={openCreateModal}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Add Department</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Unified Search & Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by department name, code, or head..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search departments"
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
            {filtered.length} {filtered.length === 1 ? 'department' : 'departments'}
          </span>
        </div>
      </div>

      {/* Organized Department Cards Grid */}
      {loading ? (
        <div className="hrm-empty-card">Loading departments...</div>
      ) : filtered.length === 0 ? (
        <div className="hrm-empty-card">
          <BuildingIcon size={28} />
          <div className="hrm-empty-title">No departments found</div>
          <p className="hrm-empty-sub">
            {departments.length === 0
              ? 'Create your first department to organize teams and headcount.'
              : 'Try adjusting your search or status filter.'}
          </p>
        </div>
      ) : (
        <div className="hrm-dept-grid">
          {filtered.map((dept) => {
            const count = Number((dept as any).employeeCount ?? 0);
            return (
              <article key={dept.id} className="hrm-dept-card">
                <div className="hrm-dept-top">
                  <div className="hrm-dept-badge-group">
                    <span className="hrm-dept-icon" aria-hidden="true">
                      <BuildingIcon size={17} />
                    </span>
                    <span className="hrm-id-badge">{dept.code || 'DEPT'}</span>
                  </div>

                  <div className="hrm-actions-group">
                    <button
                      type="button"
                      onClick={() => openEditModal(dept)}
                      className="erp-btn-icon erp-btn-icon-edit"
                      title="Edit department"
                      aria-label={`Edit ${dept.name}`}
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(dept.id)}
                      className="erp-btn-icon erp-btn-icon-danger"
                      title="Delete department"
                      aria-label={`Delete ${dept.name}`}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>

                <div className="hrm-dept-body">
                  <h3 className="hrm-dept-name">{dept.name}</h3>
                  <p className="hrm-dept-desc">
                    {dept.description || 'General organizational division'}
                  </p>
                </div>

                <div className="hrm-dept-meta-row">
                  <span className="hrm-dept-staff-pill">
                    <UsersIcon size={13} />
                    <span>
                      {count} {count === 1 ? 'employee' : 'employees'}
                    </span>
                  </span>
                  <span
                    className={`hrm-status-pill ${
                      dept.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                    }`}
                  >
                    {dept.status || 'ACTIVE'}
                  </span>
                </div>

                <div className="hrm-dept-footer">
                  <span className="hrm-dept-head-label">
                    <UserIcon size={13} />
                    <span>Department Head</span>
                  </span>
                  <span
                    className={`hrm-dept-head-val ${
                      dept.headOfDepartment ? '' : 'is-unassigned'
                    }`}
                  >
                    {dept.headOfDepartment || 'Unassigned'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Department Modal */}
      {showModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="erp-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dept-modal-title"
          >
            <div className="erp-modal-header">
              <h2 id="dept-modal-title" className="erp-modal-title">
                {editingDept ? `Edit Department (${editingDept.code || editingDept.name})` : 'Add New Department'}
              </h2>
              <button
                type="button"
                className="erp-modal-close"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Department Name *</label>
                  <input
                    type="text"
                    required
                    className="erp-form-input"
                    placeholder="e.g. Engineering"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Code</label>
                  <input
                    type="text"
                    className="erp-form-input"
                    placeholder="e.g. ENG"
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Head of Department</label>
                  <input
                    type="text"
                    className="erp-form-input"
                    placeholder="e.g. Alex Mercer"
                    value={formState.headOfDepartment}
                    onChange={(e) =>
                      setFormState({ ...formState, headOfDepartment: e.target.value })
                    }
                  />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Status</label>
                  <select
                    className="erp-form-select"
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        status: e.target.value as DeptFormState['status'],
                      })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="erp-form-group" style={{ marginBottom: 20 }}>
                <label className="erp-form-label">Description</label>
                <textarea
                  className="erp-form-textarea"
                  rows={3}
                  placeholder="Brief summary of responsibilities and scope"
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                />
              </div>

              <div className="erp-modal-footer">
                <button
                  type="button"
                  onClick={closeModal}
                  className="erp-btn erp-btn-secondary"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving
                    ? 'Saving...'
                    : editingDept
                      ? 'Update Department'
                      : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
