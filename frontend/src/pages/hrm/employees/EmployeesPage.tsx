import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmDepartment, HrmDesignation } from '../../../types/hrm.types';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  TrashIcon,
  EditIcon,
  XIcon,
} from '../../../components/common/Icons';

const getInitials = (firstName?: string, lastName?: string) => {
  const f = (firstName || '').trim().charAt(0);
  const l = (lastName || '').trim().charAt(0);
  return `${f}${l}`.toUpperCase() || 'EM';
};

type EmployeeFormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  salary: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE' | 'TERMINATED';
};

const EMPTY_FORM: EmployeeFormState = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: '',
  designation: '',
  salary: '',
  status: 'ACTIVE',
};

export const EmployeesPage: React.FC = () => {
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [designations, setDesignations] = useState<HrmDesignation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<HrmEmployee | null>(null);
  const [formState, setFormState] = useState<EmployeeFormState>(EMPTY_FORM);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [empRes, deptRes, desRes] = await Promise.all([
        hrmService.getEmployees(),
        hrmService.getDepartments().catch(() => ({ data: [] as HrmDepartment[] })),
        hrmService.getDesignations().catch(() => ({ data: [] as HrmDesignation[] })),
      ]);
      const list = (empRes as any)?.data || (Array.isArray(empRes) ? empRes : []);
      setEmployees(list);
      setDepartments((deptRes as any)?.data || (Array.isArray(deptRes) ? deptRes : []));
      setDesignations((desRes as any)?.data || (Array.isArray(desRes) ? desRes : []));
    } catch (err: any) {
      setError(err?.message || 'Failed to load employee directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const name = `${e.firstName || ''} ${e.lastName || ''}`.toLowerCase();
      const matchSearch =
        !q ||
        name.includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.employeeNumber || '').toLowerCase().includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.designation || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [employees, search, statusFilter]);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setFormState({
      ...EMPTY_FORM,
      department: 'Engineering',
      designation: 'Software Engineer',
      salary: '95000',
    });
    setShowModal(true);
  };

  const openEditModal = (emp: HrmEmployee) => {
    setEditingEmployee(emp);
    setFormState({
      firstName: emp.firstName || '',
      lastName: emp.lastName || '',
      email: emp.email || '',
      phone: emp.phone || '',
      department: emp.department || '',
      designation: emp.designation || '',
      salary: emp.salary !== undefined && emp.salary !== null ? String(emp.salary) : '',
      status: (emp.status as EmployeeFormState['status']) || 'ACTIVE',
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingEmployee(null);
    setFormState(EMPTY_FORM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.firstName.trim() || !formState.email.trim()) return;

    const payload: Partial<HrmEmployee> = {
      firstName: formState.firstName.trim(),
      lastName: formState.lastName.trim(),
      email: formState.email.trim(),
      phone: formState.phone.trim(),
      department: formState.department.trim(),
      designation: formState.designation.trim(),
      salary: formState.salary.trim() === '' ? undefined : parseFloat(formState.salary) || 0,
      status: formState.status,
    };

    try {
      setSaving(true);
      setError(null);
      if (editingEmployee) {
        await hrmService.updateEmployee(editingEmployee.id, payload);
        setSuccess(`Employee ${payload.firstName} ${payload.lastName} updated successfully!`);
      } else {
        await hrmService.createEmployee(payload);
        setSuccess(`Employee ${payload.firstName} ${payload.lastName} added successfully!`);
      }
      closeModal();
      loadData();
    } catch (err: any) {
      setError(
        err?.message || (editingEmployee ? 'Failed to update employee' : 'Failed to add employee'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this employee?')) return;
    try {
      await hrmService.deleteEmployee(id);
      setSuccess('Employee deleted successfully.');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete employee');
    }
  };

  const getStatusClass = (status?: string) => {
    if (status === 'ACTIVE') return 'is-active';
    if (status === 'ON_LEAVE') return 'is-leave';
    if (status === 'TERMINATED') return 'is-terminated';
    return 'is-inactive';
  };

  return (
    <HrmLayout
      title="Employee Directory"
      subtitle="Manage your organization workforce, roles, salaries, and employment status"
      activeTab="employees"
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
            <span>Add Employee</span>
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
            placeholder="Search by name, email, department, or EMP ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search employees"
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
            <option value="ON_LEAVE">On Leave</option>
            <option value="INACTIVE">Inactive</option>
            <option value="TERMINATED">Terminated</option>
          </select>

          <span className="hrm-count-pill">
            {filtered.length} {filtered.length === 1 ? 'employee' : 'employees'}
          </span>
        </div>
      </div>

      {/* Organized Employee Directory Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>EMP ID</th>
                <th>Employee</th>
                <th>Email &amp; Contact</th>
                <th>Department</th>
                <th>Designation</th>
                <th className="is-right">Salary</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    Loading employees...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hrm-table-empty">
                    No employees found matching criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <span className="hrm-id-badge">{emp.employeeNumber || emp.id}</span>
                    </td>
                    <td>
                      <div className="hrm-emp-cell">
                        <span className="hrm-emp-avatar" aria-hidden="true">
                          {getInitials(emp.firstName, emp.lastName)}
                        </span>
                        <span className="hrm-emp-name">
                          {emp.firstName} {emp.lastName}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-contact-email">{emp.email}</span>
                        {emp.phone && (
                          <span className="hrm-contact-phone">{emp.phone}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={emp.department ? 'hrm-cell-text' : 'hrm-cell-muted'}>
                        {emp.department || '—'}
                      </span>
                    </td>
                    <td>
                      <span className={emp.designation ? 'hrm-cell-text' : 'hrm-cell-muted'}>
                        {emp.designation || '—'}
                      </span>
                    </td>
                    <td className="is-right">
                      <span className={emp.salary ? 'hrm-salary-val' : 'hrm-cell-muted'}>
                        {emp.salary ? `$${Number(emp.salary).toLocaleString()}` : '—'}
                      </span>
                    </td>
                    <td>
                      <span className={`hrm-status-pill ${getStatusClass(emp.status)}`}>
                        {(emp.status || 'ACTIVE').replace('_', ' ')}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="erp-btn-icon erp-btn-icon-edit"
                          title="Edit employee"
                          aria-label={`Edit ${emp.firstName} ${emp.lastName}`}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(emp.id)}
                          className="erp-btn-icon erp-btn-icon-danger"
                          title="Delete employee"
                          aria-label={`Delete ${emp.firstName} ${emp.lastName}`}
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

      {/* Add / Edit Employee Modal */}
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
            aria-labelledby="emp-modal-title"
          >
            <div className="erp-modal-header">
              <h2 id="emp-modal-title" className="erp-modal-title">
                {editingEmployee ? `Edit Employee (${editingEmployee.employeeNumber || editingEmployee.firstName})` : 'Add New Employee'}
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">First Name *</label>
                  <input
                    type="text"
                    required
                    className="erp-form-input"
                    value={formState.firstName}
                    onChange={(e) => setFormState({ ...formState, firstName: e.target.value })}
                  />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Last Name *</label>
                  <input
                    type="text"
                    required
                    className="erp-form-input"
                    value={formState.lastName}
                    onChange={(e) => setFormState({ ...formState, lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className="erp-form-group" style={{ marginBottom: 14 }}>
                <label className="erp-form-label">Work Email *</label>
                <input
                  type="email"
                  required
                  className="erp-form-input"
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Phone</label>
                  <input
                    type="text"
                    className="erp-form-input"
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Department</label>
                  <input
                    type="text"
                    list="hrm-department-options"
                    className="erp-form-input"
                    placeholder="Select or type department"
                    value={formState.department}
                    onChange={(e) => setFormState({ ...formState, department: e.target.value })}
                  />
                  <datalist id="hrm-department-options">
                    {departments.map((d) => (
                      <option key={d.id} value={d.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Designation</label>
                  <input
                    type="text"
                    list="hrm-designation-options"
                    className="erp-form-input"
                    placeholder="Select or type designation"
                    value={formState.designation}
                    onChange={(e) => setFormState({ ...formState, designation: e.target.value })}
                  />
                  <datalist id="hrm-designation-options">
                    {designations.map((d) => (
                      <option key={d.id} value={d.title} />
                    ))}
                  </datalist>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Annual Salary ($)</label>
                  <input
                    type="number"
                    className="erp-form-input"
                    placeholder="e.g. 95000"
                    value={formState.salary}
                    onChange={(e) => setFormState({ ...formState, salary: e.target.value })}
                  />
                </div>
              </div>

              <div className="erp-form-group" style={{ marginBottom: 20 }}>
                <label className="erp-form-label">Status</label>
                <select
                  className="erp-form-select"
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      status: e.target.value as EmployeeFormState['status'],
                    })
                  }
                >
                  <option value="ACTIVE">Active</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="TERMINATED">Terminated</option>
                </select>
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
                    : editingEmployee
                      ? 'Update Employee'
                      : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
