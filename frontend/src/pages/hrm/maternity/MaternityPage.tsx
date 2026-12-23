import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmMaternityCase, HrmEmployee } from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  LockIcon,
  CheckIcon,
  XIcon,
} from '../../../components/common/Icons';

const CATEGORY_LABELS: Record<string, string> = {
  FIRST_TWO_CHILDREN: 'First 2 Surviving Children (26 Weeks)',
  THIRD_OR_SUBSEQUENT: '3rd or Subsequent Child (12 Weeks)',
  ADOPTING_MOTHER: 'Adopting Mother (Child < 3m · 12 Weeks)',
  COMMISSIONING_MOTHER: 'Commissioning Mother (12 Weeks)',
  MISCARRIAGE: 'Miscarriage / Medical Termination (6 Weeks)',
};

export const MaternityPage: React.FC = () => {
  const [cases, setCases] = useState<HrmMaternityCase[]>([]);
  const [scope, setScope] = useState<string>('');
  const [summary, setSummary] = useState<any>({});
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    claimCategory: 'FIRST_TWO_CHILDREN',
    expectedDeliveryDate: '',
    leaveStartDate: new Date().toISOString().split('T')[0],
    daysWorkedLast12M: '220',
    medicalBonusAmount: '3500',
    notes: '',
  });

  const [statusModal, setStatusModal] = useState<HrmMaternityCase | null>(null);
  const [statusForm, setStatusForm] = useState({
    status: 'APPROVED',
    actualDeliveryDate: '',
    actualReturnDate: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [matRes, empRes] = await Promise.all([
        hrmService.getMaternityCases(statusFilter !== 'ALL' ? { status: statusFilter } : undefined),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setCases(matRes.data || []);
      setScope(matRes.restrictedScope || 'SELF_ONLY');
      setSummary(matRes.summary || {});
      setEmployees((empRes as any).data || []);
    } catch (err: any) {
      setError(err?.message || 'Restricted Access: Maternity Benefit cases are viewable only by authorised HR Officers or the employee.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await hrmService.applyMaternityCase({
        employeeId: form.employeeId || undefined,
        claimCategory: form.claimCategory,
        expectedDeliveryDate: form.expectedDeliveryDate || undefined,
        leaveStartDate: form.leaveStartDate,
        daysWorkedLast12M: form.daysWorkedLast12M ? Number(form.daysWorkedLast12M) : undefined,
        medicalBonusAmount: Number(form.medicalBonusAmount || 3500),
        notes: form.notes || undefined,
      });
      setSuccess('Maternity Benefit application logged with statutory eligibility & wage check');
      setShowApplyModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to apply for Maternity Benefit');
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModal) return;
    try {
      await hrmService.updateMaternityStatus(statusModal.id, {
        status: statusForm.status,
        actualDeliveryDate: statusForm.actualDeliveryDate || undefined,
        actualReturnDate: statusForm.actualReturnDate || undefined,
        notes: statusForm.notes || undefined,
      });
      setSuccess(`Updated Maternity Case status to ${statusForm.status}`);
      setStatusModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update Maternity Case');
    }
  };

  return (
    <HrmLayout
      title="Maternity Benefits (Act 1961 / Amendment 2017)"
      subtitle="Restricted-access module: >= 80 working-days eligibility verification, 26w/12w/6w statutory entitlement, ₹3,500 medical bonus & return-to-work tracking"
      activeTab="maternity"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowApplyModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Apply Maternity Benefit</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          borderRadius: 10,
          background: '#fef3c7',
          border: '1px solid #f59e0b',
          fontSize: 13,
          marginBottom: 14,
          color: '#78350f',
        }}
      >
        <LockIcon size={16} />
        <span>
          <strong>Privacy &amp; Restricted Access ({scope || 'ENFORCED'}):</strong> Maternity Benefit records are shielded from general managers, peers, and unauthorised roles under Indian statutory privacy norms.
        </span>
      </div>

      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Total Cases</div><div className="erp-stat-value">{summary.total ?? cases.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Statutorily Eligible (&ge; 80d)</div><div className="erp-stat-value" style={{ color: '#059669' }}>{summary.eligibleCount ?? 0}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Active / On Leave</div><div className="erp-stat-value">{summary.activeOnLeave ?? 0}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Returned to Work</div><div className="erp-stat-value">{summary.returnedToWork ?? 0}</div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: '#475569' }}>
          Entitlements: <strong>26 wks</strong> (1st 2 children) · <strong>12 wks</strong> (3rd+ child / Adoptive / Commissioning) · <strong>₹3,500</strong> Medical Bonus
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="APPLIED">Applied</option>
            <option value="APPROVED">Approved</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="RETURNED">Returned to Work</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Statutory Category</th>
                <th>Days Worked / Eligible</th>
                <th>Leave Window</th>
                <th className="is-right">Benefit Est. (+Bonus)</th>
                <th>Return Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {cases.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No Maternity Benefit cases accessible for your account.</td></tr>
              ) : cases.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.employee?.firstName} {c.employee?.lastName}</strong>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{c.employee?.employeeNumber} · {c.employee?.branch?.state || 'India'}</div>
                  </td>
                  <td>
                    {CATEGORY_LABELS[c.claimCategory] || c.claimCategory}
                    <div style={{ fontSize: 11, color: '#059669' }}>{c.entitlementWeeks} weeks paid leave</div>
                  </td>
                  <td>
                    {c.daysWorkedLast12M} days ·{' '}
                    <span className={`erp-badge ${c.isEligible ? 'erp-badge-success' : 'erp-badge-danger'}`}>
                      {c.isEligible ? 'ELIGIBLE' : '< 80 DAYS'}
                    </span>
                  </td>
                  <td>{formatIndianDate(c.leaveStartDate)} &rarr; {formatIndianDate(c.leaveEndDate)}</td>
                  <td className="is-right">
                    <strong>{formatInr(c.benefitAmountEstimate)}</strong>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Incl. {formatInr(c.medicalBonusAmount)} bonus</div>
                  </td>
                  <td>{c.actualReturnDate ? formatIndianDate(c.actualReturnDate) : (c.expectedDeliveryDate ? `EDD: ${formatIndianDate(c.expectedDeliveryDate)}` : '—')}</td>
                  <td><span className={`erp-badge ${c.status === 'RETURNED' || c.status === 'APPROVED' ? 'erp-badge-success' : c.status === 'REJECTED' ? 'erp-badge-danger' : 'erp-badge-warning'}`}>{c.status}</span></td>
                  <td>
                    <button
                      type="button"
                      className="erp-btn erp-btn-sm erp-btn-secondary"
                      onClick={() => {
                        setStatusForm({
                          status: c.status === 'APPLIED' ? 'APPROVED' : c.status === 'APPROVED' ? 'ON_LEAVE' : 'RETURNED',
                          actualDeliveryDate: c.actualDeliveryDate ? c.actualDeliveryDate.split('T')[0] : '',
                          actualReturnDate: c.actualReturnDate ? c.actualReturnDate.split('T')[0] : '',
                          notes: c.notes || '',
                        });
                        setStatusModal(c);
                      }}
                    >
                      <CheckIcon size={13} /><span>Update</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showApplyModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowApplyModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Apply for Maternity Benefit Act Claim</h2><button type="button" className="erp-modal-close" onClick={() => setShowApplyModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleApply} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div className="erp-form-group"><label className="erp-form-label">Employee (if Officer)</label><select className="erp-form-input" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}><option value="">Self (Logged-in Employee)</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Statutory Category *</label><select className="erp-form-input" value={form.claimCategory} onChange={(e) => setForm({ ...form, claimCategory: e.target.value })}>{Object.entries(CATEGORY_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Expected Delivery Date</label><input type="date" className="erp-form-input" value={form.expectedDeliveryDate} onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Maternity Leave Start *</label><input type="date" className="erp-form-input" required value={form.leaveStartDate} onChange={(e) => setForm({ ...form, leaveStartDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Days Worked in Last 12M</label><input type="number" min="0" max="365" className="erp-form-input" value={form.daysWorkedLast12M} onChange={(e) => setForm({ ...form, daysWorkedLast12M: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Medical Bonus Sec 8 (₹)</label><input type="number" className="erp-form-input" value={form.medicalBonusAmount} onChange={(e) => setForm({ ...form, medicalBonusAmount: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Doctor Certificate / Confidential Notes</label><textarea className="erp-form-input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowApplyModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Submit Confidential Claim</button></div>
            </form>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setStatusModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Update Maternity Case — {statusModal.employee?.firstName}</h2><button type="button" className="erp-modal-close" onClick={() => setStatusModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleUpdateStatus} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Workflow Status *</label><select className="erp-form-input" value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}><option value="APPROVED">Approved (Paid Maternity)</option><option value="ON_LEAVE">On Maternity Leave</option><option value="RETURNED">Returned to Work</option><option value="REJECTED">Rejected</option></select></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Actual Delivery Date</label><input type="date" className="erp-form-input" value={statusForm.actualDeliveryDate} onChange={(e) => setStatusForm({ ...statusForm, actualDeliveryDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Actual Return Date</label><input type="date" className="erp-form-input" value={statusForm.actualReturnDate} onChange={(e) => setStatusForm({ ...statusForm, actualReturnDate: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Officer Remarks</label><textarea className="erp-form-input" rows={2} value={statusForm.notes} onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setStatusModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Save Update</button></div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
