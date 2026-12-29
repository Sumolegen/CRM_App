import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import { formatInr, type SharedLookups } from '../../types/finance.types';
import { PlusIcon, RefreshCwIcon, EditIcon, XIcon } from '../../components/common/Icons';

export const CostCentresPage: React.FC = () => {
  const [costCenters, setCostCenters] = useState<SharedLookups['costCenters']>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    branchId: '',
    departmentId: '',
    budgetAmount: '0',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ccRes, lkRes] = await Promise.all([
        financeService.getCostCenters(),
        financeService.getSharedLookups().catch(() => null),
      ]);
      setCostCenters(ccRes?.data || []);
      setLookups(lkRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load organizational Cost Centres');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setModalError(null);
    setForm({ code: '', name: '', branchId: '', departmentId: '', budgetAmount: '0', status: 'ACTIVE' });
    setShowModal(true);
  };

  const openEdit = (cc: any) => {
    setEditing(cc);
    setModalError(null);
    setForm({
      code: cc.code,
      name: cc.name,
      branchId: cc.branchId || '',
      departmentId: cc.departmentId || '',
      budgetAmount: String(cc.budgetAmount ?? 0),
      status: cc.status || 'ACTIVE',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        branchId: form.branchId || null,
        departmentId: form.departmentId || null,
        budgetAmount: Number(form.budgetAmount || 0),
        status: form.status,
      };
      if (editing) {
        await financeService.updateCostCenter(editing.id, payload);
        setSuccess(`Updated Cost Centre '${payload.code}'`);
      } else {
        await financeService.createCostCenter(payload);
        setSuccess(`Created Cost Centre '${payload.code}'`);
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save cost centre');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FinanceLayout
      title="Finance Cost Centres"
      subtitle="Shared CRM/HRM Cost Centres linked to State Branches & Departments (zero duplicate records)"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
            <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={openCreate}>
            <PlusIcon size={15} />
            <span>New Cost Centre</span>
          </button>
        </div>
      }
    >
      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Cost Centre Name</th>
                <th>CRM / HRM Branch</th>
                <th>Department</th>
                <th style={{ textAlign: 'right' }}>Allocated Budget</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {costCenters.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Loading cost centres...' : 'No cost centres created yet.'}
                  </td>
                </tr>
              ) : (
                costCenters.map((cc) => (
                  <tr key={cc.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{cc.code}</td>
                    <td style={{ fontWeight: 600 }}>{cc.name}</td>
                    <td>{cc.branch ? `${cc.branch.code} - ${cc.branch.name}` : 'All Branches'}</td>
                    <td>{cc.department?.name || 'All Departments'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatInr(cc.budgetAmount)}</td>
                    <td>
                      <span className={`erp-badge ${cc.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {cc.status || 'ACTIVE'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary"
                        style={{ padding: '4px 10px' }}
                        onClick={() => openEdit(cc)}
                      >
                        <EditIcon size={13} />
                      </button>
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
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {editing ? `Edit Cost Centre (${editing.code})` : 'Create Cost Centre'}
                </h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cost Centre Code *</label>
                        <input
                          className="hrm-form-control"
                          required
                          disabled={Boolean(editing)}
                          value={form.code}
                          onChange={(e) => setForm({ ...form, code: e.target.value })}
                          placeholder="e.g. CC-CHN-OPS"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Branch</label>
                        <select
                          className="hrm-form-control"
                          value={form.branchId}
                          onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                        >
                          <option value="">All Branches</option>
                          {(lookups?.branches || []).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.code} - {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Department</label>
                        <select
                          className="hrm-form-control"
                          value={form.departmentId}
                          onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                        >
                          <option value="">All Departments</option>
                          {(lookups?.departments || []).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Allocated Budget (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="hrm-form-control"
                          value={form.budgetAmount}
                          onChange={(e) => setForm({ ...form, budgetAmount: e.target.value })}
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
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Cost Centre'}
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
              <div className="hrm-toast is-error">
                <span>{error}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setError(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success">
                <span>{success}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setSuccess(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </FinanceLayout>
  );
};
