import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmTrainingProgram, HrmTrainingEnrollment, HrmEmployee } from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  ShieldIcon,
  UsersIcon,
  XIcon,
  CheckIcon,
} from '../../../components/common/Icons';

type TrainTab = 'programs' | 'enrollments';

export const TrainingPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TrainTab>('programs');
  const [programs, setPrograms] = useState<HrmTrainingProgram[]>([]);
  const [enrollments, setEnrollments] = useState<HrmTrainingEnrollment[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showProgModal, setShowProgModal] = useState(false);
  const [progForm, setProgForm] = useState({
    title: '',
    category: 'TECHNICAL',
    isMandatoryCompliance: false,
    complianceType: '',
    trainer: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    capacity: '30',
    costPerSeat: '0',
    description: '',
  });

  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    programId: '',
    employeeId: '',
    trainingExpenseAmt: '0',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [pRes, eRes, empRes] = await Promise.all([
        hrmService.getTrainingPrograms(categoryFilter !== 'ALL' ? { category: categoryFilter } : undefined).catch(() => ({ data: [] })),
        hrmService.getTrainingEnrollments().catch(() => ({ data: [] })),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setPrograms(pRes.data || []);
      setEnrollments(eRes.data || []);
      setEmployees(empRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load training & compliance workshops');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createTrainingProgram({
        title: progForm.title,
        category: progForm.category,
        isMandatoryCompliance: progForm.isMandatoryCompliance,
        complianceType: progForm.isMandatoryCompliance ? (progForm.complianceType || progForm.category) : undefined,
        trainer: progForm.trainer || undefined,
        startDate: progForm.startDate,
        endDate: progForm.endDate || undefined,
        capacity: Number(progForm.capacity || 30),
        costPerSeat: Number(progForm.costPerSeat || 0),
        description: progForm.description || undefined,
      });
      setSuccess('Training / Compliance workshop created');
      setShowProgModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create program');
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.enrollTraining({
        programId: enrollForm.programId,
        employeeId: enrollForm.employeeId,
        trainingExpenseAmt: Number(enrollForm.trainingExpenseAmt || 0),
      });
      setSuccess('Employee enrolled in workshop');
      setShowEnrollModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to enroll employee');
    }
  };

  const totalSpend = programs.reduce((s, p) => s + Number(p.totalSpend || 0), 0);
  const mandatoryCount = programs.filter((p) => p.isMandatoryCompliance).length;

  return (
    <HrmLayout
      title="Training, Skill Development & Mandatory Compliance"
      subtitle="Technical upskilling, statutory POSH awareness workshops, safety drills, attendance tracking & L&D spend"
      activeTab="training"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowEnrollModal(true)} className="erp-btn erp-btn-secondary">
            <UsersIcon size={15} /><span>Enroll Employee</span>
          </button>
          <button type="button" onClick={() => setShowProgModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Launch Program</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Workshops / Programs</div><div className="erp-stat-value">{programs.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Mandatory Compliance (POSH/Safety)</div><div className="erp-stat-value" style={{ color: '#059669' }}>{mandatoryCount}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Total Enrollments</div><div className="erp-stat-value">{enrollments.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Total L&amp;D Spend</div><div className="erp-stat-value">{formatInr(totalSpend)}</div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'programs' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('programs')}>
            <ShieldIcon size={14} /><span>Training Programs ({programs.length})</span>
          </button>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'enrollments' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('enrollments')}>
            <UsersIcon size={14} /><span>Enrollments &amp; Certificates ({enrollments.length})</span>
          </button>
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">All Categories</option>
            <option value="POSH">POSH Awareness</option>
            <option value="COMPLIANCE">Statutory Compliance</option>
            <option value="SAFETY">Workplace Safety</option>
            <option value="TECHNICAL">Technical</option>
            <option value="LEADERSHIP">Leadership</option>
          </select>
        </div>
      </div>

      {activeTab === 'programs' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Program Title</th>
                  <th>Category / Compliance</th>
                  <th>Trainer / Body</th>
                  <th>Schedule</th>
                  <th className="is-right">Enrolled / Cap</th>
                  <th className="is-right">Completion %</th>
                  <th className="is-right">Spend (₹)</th>
                </tr>
              </thead>
              <tbody>
                {programs.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No training programs created yet.</td></tr>
                ) : programs.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.title}</strong></td>
                    <td>
                      <span className={`erp-badge ${p.isMandatoryCompliance ? 'erp-badge-danger' : 'erp-badge-secondary'}`}>{p.category || 'TECHNICAL'}</span>
                      {p.isMandatoryCompliance && <div style={{ fontSize: 11, color: '#b91c1c' }}>Mandatory Statutory</div>}
                    </td>
                    <td>{p.trainer || p.instructor || 'Internal L&D'}</td>
                    <td>{formatIndianDate(p.startDate)}{p.endDate ? ` — ${formatIndianDate(p.endDate)}` : ''}</td>
                    <td className="is-right">{p.enrolledCount ?? 0} / {p.capacity ?? 30}</td>
                    <td className="is-right">{p.completionRate ?? 0}%</td>
                    <td className="is-right">{formatInr(p.totalSpend || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'enrollments' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Workshop / Program</th>
                  <th>Attendance</th>
                  <th className="is-right">Expense (₹)</th>
                  <th>Rating</th>
                  <th>Mark Completed</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No training enrollments recorded yet.</td></tr>
                ) : enrollments.map((en) => (
                  <tr key={en.id}>
                    <td><strong>{en.employeeName}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{en.employeeNumber}</div></td>
                    <td>{en.programTitle} {en.isMandatoryCompliance && <span className="erp-badge erp-badge-warning">Mandatory</span>}</td>
                    <td><span className={`erp-badge ${en.attendanceStatus === 'COMPLETED' ? 'erp-badge-success' : 'erp-badge-secondary'}`}>{en.attendanceStatus}</span></td>
                    <td className="is-right">{formatInr(en.trainingExpenseAmt || 0)}</td>
                    <td>{en.feedbackRating ? `${en.feedbackRating}/5` : '—'}</td>
                    <td>
                      {en.attendanceStatus !== 'COMPLETED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-primary"
                          onClick={async () => {
                            await hrmService.updateTrainingEnrollment(en.id, { attendanceStatus: 'COMPLETED', feedbackRating: 5 });
                            loadData();
                          }}
                        ><CheckIcon size={13} /><span>Complete</span></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showProgModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowProgModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Launch Training / POSH Workshop</h2><button type="button" className="erp-modal-close" onClick={() => setShowProgModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateProgram} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Program Title *</label><input className="erp-form-input" required value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Category</label><select className="erp-form-input" value={progForm.category} onChange={(e) => setProgForm({ ...progForm, category: e.target.value })}><option value="TECHNICAL">Technical</option><option value="POSH">POSH Awareness</option><option value="COMPLIANCE">Statutory Compliance</option><option value="SAFETY">Safety</option><option value="LEADERSHIP">Leadership</option></select></div>
                <div className="erp-form-group"><label className="erp-form-label">Trainer / External NGO</label><input className="erp-form-input" value={progForm.trainer} onChange={(e) => setProgForm({ ...progForm, trainer: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Start Date *</label><input type="date" className="erp-form-input" required value={progForm.startDate} onChange={(e) => setProgForm({ ...progForm, startDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Cost per Seat (₹)</label><input type="number" className="erp-form-input" value={progForm.costPerSeat} onChange={(e) => setProgForm({ ...progForm, costPerSeat: e.target.value })} /></div>
              </div>
              <div style={{ marginBottom: 12, fontSize: 13 }}>
                <label><input type="checkbox" checked={progForm.isMandatoryCompliance} onChange={(e) => setProgForm({ ...progForm, isMandatoryCompliance: e.target.checked })} /> Mandatory Statutory Compliance Training (counts toward POSH / Labour Registers)</label>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowProgModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Create Workshop</button></div>
            </form>
          </div>
        </div>
      )}

      {showEnrollModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowEnrollModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Enroll Employee in Training</h2><button type="button" className="erp-modal-close" onClick={() => setShowEnrollModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleEnroll} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Workshop *</label><select className="erp-form-input" required value={enrollForm.programId} onChange={(e) => setEnrollForm({ ...enrollForm, programId: e.target.value })}><option value="">Select Program</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Employee *</label><select className="erp-form-input" required value={enrollForm.employeeId} onChange={(e) => setEnrollForm({ ...enrollForm, employeeId: e.target.value })}><option value="">Select Employee</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Training Expense (₹)</label><input type="number" className="erp-form-input" value={enrollForm.trainingExpenseAmt} onChange={(e) => setEnrollForm({ ...enrollForm, trainingExpenseAmt: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowEnrollModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Enroll Employee</button></div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
