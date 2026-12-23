import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmOnboardingTask } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  TrashIcon,
  ZapIcon,
  XIcon,
} from '../../../components/common/Icons';

export const OnboardingPage: React.FC = () => {
  const [tasks, setTasks] = useState<HrmOnboardingTask[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('ALL');
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', taskName: '', category: 'STATUTORY_KYC', dueDate: '', assignedTo: 'HR Team' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [tRes, eRes] = await Promise.all([
        hrmService.getOnboardingTasks(selectedEmpId !== 'ALL' ? { employeeId: selectedEmpId } : undefined),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setTasks(tRes?.data || []);
      setEmployees((eRes as any)?.data || []);
      if (selectedEmpId !== 'ALL') {
        const p = await hrmService.getOnboardingProgress(selectedEmpId).catch(() => null);
        setProgress(p);
      } else {
        setProgress(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load onboarding checklist');
    } finally {
      setLoading(false);
    }
  }, [selectedEmpId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateIndianChecklist = async () => {
    const targetEmpId = selectedEmpId !== 'ALL' ? selectedEmpId : employees[0]?.id;
    if (!targetEmpId) {
      setError('Select a specific employee first to generate their Indian KYC onboarding checklist');
      return;
    }
    try {
      const res = await hrmService.generateIndianOnboardingChecklist(targetEmpId);
      setSuccess(res.message || 'Generated 10-step Indian KYC & IT Onboarding checklist');
      if (selectedEmpId === 'ALL') setSelectedEmpId(targetEmpId);
      else loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate checklist');
    }
  };

  const handleToggleComplete = async (task: HrmOnboardingTask) => {
    try {
      await hrmService.updateOnboardingTaskStatus(task.id, task.isCompleted ? 'PENDING' : 'COMPLETED');
      setSuccess(`Task marked ${task.isCompleted ? 'pending' : 'completed'}`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update task');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createOnboardingTask(form);
      setSuccess('Onboarding task assigned');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create onboarding task');
    }
  };

  const overallPercent = useMemo(() => {
    if (progress) return progress.percentage;
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => t.isCompleted).length;
    return Math.round((done / tasks.length) * 100);
  }, [tasks, progress]);

  return (
    <HrmLayout
      title="Indian Statutory KYC & New Hire Onboarding"
      subtitle="Automate PAN, Aadhaar, EPF UAN Form 11, ESIC, Bank IFSC, Gratuity Form F & POSH induction checklists"
      activeTab="onboarding"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={handleGenerateIndianChecklist} className="erp-btn erp-btn-primary">
            <ZapIcon size={15} /><span>Generate Indian KYC Checklist</span>
          </button>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: selectedEmpId !== 'ALL' ? selectedEmpId : employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-secondary">
            <PlusIcon size={15} /><span>Add Custom Task</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <select className="hrm-filter-select" value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)}>
            <option value="ALL">All New Hires ({employees.length})</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>
            ))}
          </select>
          <span className="hrm-count-pill">Completion: {overallPercent}% ({tasks.filter((t) => t.isCompleted).length}/{tasks.length})</span>
        </div>
        <div style={{ flex: 1, minWidth: 180, maxWidth: 320, background: '#e2e8f0', borderRadius: 99, height: 10, overflow: 'hidden' }}>
          <div style={{ width: `${overallPercent}%`, height: '100%', background: 'linear-gradient(90deg, #059669, #10b981)', transition: 'width 0.3s ease' }} />
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Status</th><th>Employee</th><th>Category</th><th>Onboarding Task</th><th>Due Date</th><th>Owner</th><th className="is-right">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="hrm-table-empty">Loading onboarding tasks...</td></tr>
              ) : tasks.length === 0 ? (
                <tr><td colSpan={7} className="hrm-table-empty">No onboarding tasks yet. Select an employee and click "Generate Indian KYC Checklist".</td></tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <span className={`hrm-status-pill ${t.isCompleted ? 'is-active' : 'is-leave'}`}>
                        {t.isCompleted ? 'COMPLETED' : 'PENDING'}
                      </span>
                    </td>
                    <td className="hrm-emp-name">{t.employeeName || t.employeeId || 'General'}</td>
                    <td><span className="hrm-id-badge">{t.category || 'GENERAL'}</span></td>
                    <td style={{ textDecoration: t.isCompleted ? 'line-through' : 'none', opacity: t.isCompleted ? 0.7 : 1 }}>{t.taskName}</td>
                    <td>{formatIndianDate(t.dueDate)}</td>
                    <td>{t.assignedTo || 'HR Team'}</td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button type="button" className="erp-btn-icon erp-btn-icon-edit" title={t.isCompleted ? 'Reopen' : 'Mark Completed'} onClick={() => handleToggleComplete(t)}>
                          <CheckCircleIcon size={15} />
                        </button>
                        <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                          await hrmService.deleteOnboardingTask(t.id);
                          setSuccess('Task deleted');
                          loadData();
                        }}><TrashIcon size={14} /></button>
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
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Assign Custom Onboarding Task</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleAddTask} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee</label>
                <select className="erp-form-select" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
                  <option value="">General / All</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Task Description *</label>
                <input className="erp-form-input" required value={form.taskName} onChange={(e) => setForm({ ...form, taskName: e.target.value })} placeholder="Submit Form 11 EPF Transfer" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Category</label>
                  <select className="erp-form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="STATUTORY_KYC">Statutory KYC</option>
                    <option value="DOCUMENTATION">Documentation</option>
                    <option value="IT_SETUP">IT Setup</option>
                    <option value="TRAINING">Training</option>
                    <option value="ORIENTATION">Orientation</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Due Date</label>
                  <input type="date" className="erp-form-input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Owner</label>
                  <input className="erp-form-input" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
