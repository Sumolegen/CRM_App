import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployeeGoal, HrmPerformanceReview, HrmEmployee } from '../../../types/hrm.types';
import {
  PlusIcon,
  RefreshCwIcon,
  AwardIcon,
  TargetIcon,
  XIcon,
} from '../../../components/common/Icons';

type PerfTab = 'goals' | 'appraisals';

export const PerformancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PerfTab>('goals');
  const [goals, setGoals] = useState<HrmEmployeeGoal[]>([]);
  const [reviews, setReviews] = useState<HrmPerformanceReview[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState({
    employeeId: '',
    cycleName: 'FY 2026-27',
    title: '',
    kpiMetric: '',
    targetValue: '',
    weightagePercent: '25',
  });

  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    employeeId: '',
    cycleName: 'Annual Appraisal FY 2026-27',
    managerRating: '4',
    reviewNotes: '',
    incrementRecommendPct: '10',
    promotionRecommended: false,
    recommendedDesignation: '',
    isPipRecommended: false,
  });

  const [selfModal, setSelfModal] = useState<HrmPerformanceReview | null>(null);
  const [selfForm, setSelfForm] = useState({ selfRating: '4', selfAssessmentNotes: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [gRes, rRes, empRes] = await Promise.all([
        hrmService.getGoals().catch(() => ({ data: [] })),
        hrmService.getPerformanceReviews().catch(() => ({ data: [] })),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setGoals(gRes.data || []);
      setReviews(rRes.data || []);
      setEmployees(empRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load performance & KPI records');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createGoal({
        employeeId: goalForm.employeeId,
        cycleName: goalForm.cycleName,
        title: goalForm.title,
        kpiMetric: goalForm.kpiMetric || undefined,
        targetValue: goalForm.targetValue || undefined,
        weightagePercent: Number(goalForm.weightagePercent || 25),
      });
      setSuccess('KPI / Goal assigned');
      setShowGoalModal(false);
      setGoalForm({ employeeId: '', cycleName: 'FY 2026-27', title: '', kpiMetric: '', targetValue: '', weightagePercent: '25' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to assign goal');
    }
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createPerformanceReview({
        employeeId: reviewForm.employeeId,
        cycleName: reviewForm.cycleName,
        managerRating: Number(reviewForm.managerRating),
        rating: Number(reviewForm.managerRating),
        reviewNotes: reviewForm.reviewNotes,
        incrementRecommendPct: Number(reviewForm.incrementRecommendPct || 0),
        promotionRecommended: reviewForm.promotionRecommended,
        recommendedDesignation: reviewForm.promotionRecommended ? reviewForm.recommendedDesignation : undefined,
        isPipRecommended: reviewForm.isPipRecommended,
        status: 'COMPLETED',
      });
      setSuccess('Appraisal review recorded');
      setShowReviewModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save appraisal');
    }
  };

  const handleSelfAssess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfModal) return;
    try {
      await hrmService.submitSelfAssessment(selfModal.id, {
        selfRating: Number(selfForm.selfRating),
        selfAssessmentNotes: selfForm.selfAssessmentNotes,
      });
      setSuccess('Self-assessment submitted');
      setSelfModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit self-assessment');
    }
  };

  return (
    <HrmLayout
      title="Performance Goals, KPIs & Appraisal Cycles"
      subtitle="OKR/KPI tracking, employee self-assessments, calibrated manager appraisals, increment & PIP recommendations"
      activeTab="performance"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowGoalModal(true)} className="erp-btn erp-btn-secondary">
            <PlusIcon size={15} /><span>Assign KPI / Goal</span>
          </button>
          <button type="button" onClick={() => setShowReviewModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Initiate Appraisal</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Active Goals &amp; KPIs</div><div className="erp-stat-value">{goals.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Completed Goals</div><div className="erp-stat-value" style={{ color: '#059669' }}>{goals.filter((g) => g.status === 'COMPLETED').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Appraisal Cycles</div><div className="erp-stat-value">{reviews.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Promotions / PIP Flagged</div><div className="erp-stat-value">{reviews.filter((r) => r.promotionRecommended).length} / <span style={{ color: '#dc2626' }}>{reviews.filter((r) => r.isPipRecommended).length}</span></div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'goals' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('goals')}>
            <TargetIcon size={14} /><span>Goals &amp; KPIs ({goals.length})</span>
          </button>
          <button type="button" className={`erp-btn erp-btn-sm ${activeTab === 'appraisals' ? 'erp-btn-primary' : 'erp-btn-secondary'}`} onClick={() => setActiveTab('appraisals')}>
            <AwardIcon size={14} /><span>Appraisal Reviews ({reviews.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'goals' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Cycle</th>
                  <th>Goal &amp; KPI Metric</th>
                  <th>Target / Achieved</th>
                  <th className="is-right">Weight %</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Quick Update</th>
                </tr>
              </thead>
              <tbody>
                {goals.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No KPIs assigned yet.</td></tr>
                ) : goals.map((g) => (
                  <tr key={g.id}>
                    <td><strong>{g.employeeName}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{g.employeeNumber}</div></td>
                    <td>{g.cycleName}</td>
                    <td><strong>{g.title}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{g.kpiMetric || 'Qualitative KPI'}</div></td>
                    <td>{g.targetValue || '—'} / {g.achievedValue || 'Pending'}</td>
                    <td className="is-right">{g.weightagePercent}%</td>
                    <td style={{ minWidth: 110 }}>
                      <div style={{ fontSize: 11, fontWeight: 600 }}>{g.progressPercent}%</div>
                      <div style={{ height: 6, borderRadius: 3, background: '#e2e8f0', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.min(100, g.progressPercent)}%`, background: g.progressPercent >= 100 ? '#059669' : '#2563eb' }} />
                      </div>
                    </td>
                    <td><span className={`erp-badge ${g.status === 'COMPLETED' ? 'erp-badge-success' : 'erp-badge-warning'}`}>{g.status}</span></td>
                    <td>
                      {g.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={async () => {
                            const nextPct = Math.min(100, (g.progressPercent || 0) + 25);
                            await hrmService.updateGoalProgress(g.id, { progressPercent: nextPct, status: nextPct >= 100 ? 'COMPLETED' : 'IN_PROGRESS' });
                            loadData();
                          }}
                        >+25%</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'appraisals' && (
        <div className="hrm-table-card">
          <div className="hrm-table-scroll">
            <table className="hrm-data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Cycle</th>
                  <th>Self / Mgr Rating</th>
                  <th>Increment &amp; Promotion</th>
                  <th>PIP Flag</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviews.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No appraisal reviews created yet.</td></tr>
                ) : reviews.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.employeeName}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{r.employeeNumber}</div></td>
                    <td>{r.cycleName}</td>
                    <td>Self: <strong>{r.selfRating ?? '—'}</strong> · Mgr: <strong>{r.managerRating ?? r.rating ?? '—'} / 5</strong></td>
                    <td>
                      {r.incrementRecommendPct ? `+${r.incrementRecommendPct}%` : '0%'}
                      {r.promotionRecommended && <span className="erp-badge erp-badge-success" style={{ marginLeft: 6 }}>Promo: {r.recommendedDesignation || 'Yes'}</span>}
                    </td>
                    <td>{r.isPipRecommended ? <span className="erp-badge erp-badge-danger">PIP</span> : '—'}</td>
                    <td><span className={`erp-badge ${r.status === 'COMPLETED' ? 'erp-badge-success' : 'erp-badge-warning'}`}>{r.status}</span></td>
                    <td>
                      <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => { setSelfForm({ selfRating: String(r.selfRating || 4), selfAssessmentNotes: r.selfAssessmentNotes || '' }); setSelfModal(r); }}>Self-Assess</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showGoalModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowGoalModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Assign Employee KPI / Goal</h2><button type="button" className="erp-modal-close" onClick={() => setShowGoalModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateGoal} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Employee *</label><select className="erp-form-input" required value={goalForm.employeeId} onChange={(e) => setGoalForm({ ...goalForm, employeeId: e.target.value })}><option value="">Select Employee</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Cycle *</label><input className="erp-form-input" required value={goalForm.cycleName} onChange={(e) => setGoalForm({ ...goalForm, cycleName: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Goal Title *</label><input className="erp-form-input" required value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Weightage %</label><input type="number" min="1" max="100" className="erp-form-input" value={goalForm.weightagePercent} onChange={(e) => setGoalForm({ ...goalForm, weightagePercent: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">KPI Metric</label><input className="erp-form-input" value={goalForm.kpiMetric} onChange={(e) => setGoalForm({ ...goalForm, kpiMetric: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Target Value</label><input className="erp-form-input" value={goalForm.targetValue} onChange={(e) => setGoalForm({ ...goalForm, targetValue: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowGoalModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Create Goal</button></div>
            </form>
          </div>
        </div>
      )}

      {showReviewModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowReviewModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Record Appraisal &amp; Calibration</h2><button type="button" className="erp-modal-close" onClick={() => setShowReviewModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleCreateReview} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Employee *</label><select className="erp-form-input" required value={reviewForm.employeeId} onChange={(e) => setReviewForm({ ...reviewForm, employeeId: e.target.value })}><option value="">Select Employee</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Cycle</label><input className="erp-form-input" required value={reviewForm.cycleName} onChange={(e) => setReviewForm({ ...reviewForm, cycleName: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Manager Rating (1-5)</label><input type="number" min="1" max="5" step="0.5" className="erp-form-input" value={reviewForm.managerRating} onChange={(e) => setReviewForm({ ...reviewForm, managerRating: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Recommended Increment %</label><input type="number" min="0" step="0.5" className="erp-form-input" value={reviewForm.incrementRecommendPct} onChange={(e) => setReviewForm({ ...reviewForm, incrementRecommendPct: e.target.value })} /></div>
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 10, fontSize: 13 }}>
                <label><input type="checkbox" checked={reviewForm.promotionRecommended} onChange={(e) => setReviewForm({ ...reviewForm, promotionRecommended: e.target.checked })} /> Recommend Promotion</label>
                <label><input type="checkbox" checked={reviewForm.isPipRecommended} onChange={(e) => setReviewForm({ ...reviewForm, isPipRecommended: e.target.checked })} /> Place on PIP</label>
              </div>
              {reviewForm.promotionRecommended && (
                <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Recommended Designation</label><input className="erp-form-input" value={reviewForm.recommendedDesignation} onChange={(e) => setReviewForm({ ...reviewForm, recommendedDesignation: e.target.value })} /></div>
              )}
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Manager Feedback Notes</label><textarea className="erp-form-input" rows={3} value={reviewForm.reviewNotes} onChange={(e) => setReviewForm({ ...reviewForm, reviewNotes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowReviewModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Save Appraisal</button></div>
            </form>
          </div>
        </div>
      )}

      {selfModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setSelfModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Employee Self-Assessment — {selfModal.cycleName}</h2><button type="button" className="erp-modal-close" onClick={() => setSelfModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleSelfAssess} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Self Rating (1-5)</label><input type="number" min="1" max="5" step="0.5" className="erp-form-input" required value={selfForm.selfRating} onChange={(e) => setSelfForm({ ...selfForm, selfRating: e.target.value })} /></div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Self-Assessment Summary *</label><textarea className="erp-form-input" rows={4} required value={selfForm.selfAssessmentNotes} onChange={(e) => setSelfForm({ ...selfForm, selfAssessmentNotes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setSelfModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Submit Self-Assessment</button></div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
