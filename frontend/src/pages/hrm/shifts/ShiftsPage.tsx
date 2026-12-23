import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmShift } from '../../../types/hrm.types';
import { formatInr } from '../../../types/indian-hrms.constants';
import { PlusIcon, RefreshCwIcon, ClockIcon, UsersIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const ShiftsPage: React.FC = () => {
  const [shifts, setShifts] = useState<HrmShift[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    startTime: '09:30',
    endTime: '18:30',
    breakMinutes: '60',
    graceLateMinutes: '15',
    halfDayHours: '4',
    fullDayHours: '8',
    isNightShift: false,
    nightShiftAllowance: '0',
    overtimeEligible: true,
    weeklyOffDays: ['SUNDAY'],
  });

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({
    shiftId: '',
    employeeId: '',
    startDate: new Date().toISOString().split('T')[0],
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [sRes, eRes] = await Promise.all([
        hrmService.getShifts(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setShifts(sRes?.data || []);
      setEmployees((eRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load work shifts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createShift({
        name: form.name.trim(),
        code: form.code.trim().toUpperCase() || undefined,
        startTime: form.startTime,
        endTime: form.endTime,
        breakMinutes: Number(form.breakMinutes),
        graceLateMinutes: Number(form.graceLateMinutes),
        halfDayHours: Number(form.halfDayHours),
        fullDayHours: Number(form.fullDayHours),
        isNightShift: form.isNightShift,
        nightShiftAllowance: Number(form.nightShiftAllowance || 0),
        overtimeEligible: form.overtimeEligible,
        weeklyOffDays: form.weeklyOffDays,
      });
      setSuccess('Shift schedule created');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create shift');
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.assignShift(assignForm);
      setSuccess('Employee assigned to shift roster');
      setShowAssignModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Shift assignment failed');
    }
  };

  return (
    <HrmLayout
      title="Shift Rosters & Weekly Off Rules"
      subtitle="Define shift timings, late-arrival grace periods, full/half-day thresholds, night-shift ₹ allowances, and weekly offs"
      activeTab="shifts"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setAssignForm({ shiftId: shifts[0]?.id || '', employeeId: employees[0]?.id || '', startDate: new Date().toISOString().split('T')[0] });
              setShowAssignModal(true);
            }}
            className="erp-btn erp-btn-secondary"
          >
            <UsersIcon size={15} /><span>Assign Shift</span>
          </button>
          <button type="button" onClick={() => setShowModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Shift</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-dept-grid">
        {loading ? (
          <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>Loading shifts...</div>
        ) : shifts.length === 0 ? (
          <div className="hrm-empty-card" style={{ gridColumn: '1 / -1' }}>No shifts configured.</div>
        ) : (
          shifts.map((s) => (
            <div key={s.id} className="hrm-dept-card">
              <div className="hrm-dept-top">
                <div className="hrm-dept-badge-group">
                  <span className="hrm-dept-icon"><ClockIcon size={18} /></span>
                  <span className="hrm-id-badge">{s.code || 'SHIFT'}</span>
                </div>
                <button
                  type="button"
                  className="erp-btn-icon erp-btn-icon-danger"
                  onClick={async () => {
                    if (!window.confirm(`Archive shift "${s.name}"?`)) return;
                    await hrmService.deleteShift(s.id);
                    setSuccess('Shift archived');
                    loadData();
                  }}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
              <div className="hrm-dept-body">
                <h3 className="hrm-dept-name">{s.name}</h3>
                <p className="hrm-dept-desc">
                  <strong>{s.startTime} – {s.endTime}</strong> • Break: {s.breakMinutes ?? 60}m • Grace: {s.graceLateMinutes ?? 15}m
                </p>
                <div style={{ fontSize: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div>Half/Full: <strong>{s.halfDayHours ?? 4}h / {s.fullDayHours ?? 8}h</strong></div>
                  <div>Night Allowance: <strong>{formatInr(s.nightShiftAllowance)}</strong></div>
                  <div style={{ gridColumn: '1 / -1' }}>Weekly Offs: <strong>{(s.weeklyOffDays || ['SUNDAY']).join(', ')}</strong></div>
                </div>
              </div>
              <div className="hrm-dept-footer">
                <span className="hrm-dept-staff-pill">{s.assignedCount ?? 0} Assigned</span>
                <span className={`hrm-status-pill ${s.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{s.status}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ADD SHIFT MODAL */}
      {showModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Work Shift Schedule</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleCreateShift} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Shift Name *</label>
                  <input className="erp-form-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Morning Shift (08:00 - 17:00)" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Code</label>
                  <input className="erp-form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SH-M1" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Start Time</label><input type="time" className="erp-form-input" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">End Time</label><input type="time" className="erp-form-input" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Break (mins)</label><input type="number" className="erp-form-input" value={form.breakMinutes} onChange={(e) => setForm({ ...form, breakMinutes: e.target.value })} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Late Grace (mins)</label><input type="number" className="erp-form-input" value={form.graceLateMinutes} onChange={(e) => setForm({ ...form, graceLateMinutes: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Full Day (hrs)</label><input type="number" step="0.5" className="erp-form-input" value={form.fullDayHours} onChange={(e) => setForm({ ...form, fullDayHours: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Night Allow. (₹)</label><input type="number" className="erp-form-input" value={form.nightShiftAllowance} onChange={(e) => setForm({ ...form, nightShiftAllowance: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Create Shift</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN SHIFT MODAL */}
      {showAssignModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowAssignModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Assign Shift Roster to Employee</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowAssignModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleAssign} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={assignForm.employeeId} onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Shift *</label>
                <select className="erp-form-select" required value={assignForm.shiftId} onChange={(e) => setAssignForm({ ...assignForm, shiftId: e.target.value })}>
                  {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Effective Start Date *</label>
                <input type="date" className="erp-form-input" required value={assignForm.startDate} onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })} />
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowAssignModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Assign Roster</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
