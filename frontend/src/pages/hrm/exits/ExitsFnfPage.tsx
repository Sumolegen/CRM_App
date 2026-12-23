import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmExitRecord, HrmEmployee, HrmFnfSettlement } from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  RefreshCwIcon,
  UserMinusIcon,
  CheckIcon,
  XIcon,
  FileTextIcon,
} from '../../../components/common/Icons';

export const ExitsFnfPage: React.FC = () => {
  const [exits, setExits] = useState<HrmExitRecord[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showResignModal, setShowResignModal] = useState(false);
  const [resForm, setResForm] = useState({
    employeeId: '',
    resignationDate: new Date().toISOString().split('T')[0],
    requestedLastDay: '',
    exitType: 'RESIGNATION',
    reason: '',
  });

  const [approveModal, setApproveModal] = useState<HrmExitRecord | null>(null);
  const [appForm, setAppForm] = useState({
    approvedLastDay: '',
    noticeWaiverDays: '0',
    exitInterviewNotes: '',
  });

  const [clearanceModal, setClearanceModal] = useState<HrmExitRecord | null>(null);
  const [clrForm, setClrForm] = useState({
    assetClearanceStatus: 'CLEARED',
    itAccessRevoked: true,
    exitInterviewNotes: '',
    relievingLetterUrl: '',
    experienceCertUrl: '',
  });

  const [fnfModal, setFnfModal] = useState<HrmExitRecord | null>(null);
  const [fnfInputs, setFnfInputs] = useState({
    workedDaysInFinalMonth: '',
    reimbursementsPayable: '0',
    otherEarnings: '0',
    otherDeductions: '0',
  });
  const [viewSettlement, setViewSettlement] = useState<{ exit: HrmExitRecord; fnf: HrmFnfSettlement } | null>(null);
  const [payRef, setPayRef] = useState('');
  const [letterModal, setLetterModal] = useState<HrmExitRecord | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [exRes, empRes] = await Promise.all([
        hrmService.getExitRecords(statusFilter !== 'ALL' ? { status: statusFilter } : undefined),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setExits(exRes.data || []);
      setEmployees((empRes as any).data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load exit & F&F records');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitResignation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.submitResignation({
        employeeId: resForm.employeeId || undefined,
        resignationDate: resForm.resignationDate,
        requestedLastDay: resForm.requestedLastDay,
        exitType: resForm.exitType,
        reason: resForm.reason || undefined,
      });
      setSuccess('Resignation submitted; employee placed in Notice Period with Code on Wages F&F due date');
      setShowResignModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit resignation');
    }
  };

  const handleApproveExit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModal) return;
    try {
      await hrmService.approveExit(approveModal.id, {
        approvedLastDay: appForm.approvedLastDay,
        noticeWaiverDays: Number(appForm.noticeWaiverDays || 0),
        exitInterviewNotes: appForm.exitInterviewNotes || undefined,
      });
      setSuccess('Resignation approved & notice period shortfall computed');
      setApproveModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to approve exit');
    }
  };

  const handleSaveClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clearanceModal) return;
    try {
      await hrmService.updateExitClearance(clearanceModal.id, clrForm);
      setSuccess('Asset clearance & IT access revocation updated');
      setClearanceModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update clearance');
    }
  };

  const handleComputeFnf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fnfModal) return;
    try {
      const fnf = await hrmService.computeFnfSettlement(fnfModal.id, {
        workedDaysInFinalMonth: fnfInputs.workedDaysInFinalMonth ? Number(fnfInputs.workedDaysInFinalMonth) : undefined,
        reimbursementsPayable: Number(fnfInputs.reimbursementsPayable || 0),
        otherEarnings: Number(fnfInputs.otherEarnings || 0),
        otherDeductions: Number(fnfInputs.otherDeductions || 0),
      });
      setSuccess(`Computed F&F Settlement ${fnf.settlementNumber}: Net Payable ${formatInr(fnf.netSettlementAmount)}`);
      setViewSettlement({ exit: fnfModal, fnf });
      setFnfModal(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to compute F&F settlement');
    }
  };

  const activeFnfList = exits.map((ex) => ex.fnfSettlement || ex.settlement).filter(Boolean) as HrmFnfSettlement[];
  const totalSettled = activeFnfList.filter((f) => f.status === 'PAID').reduce((s, f) => s + Number(f.netSettlementAmount || 0), 0);

  return (
    <HrmLayout
      title="Resignations, Exit Clearance & Full & Final (F&F) Settlement"
      subtitle="Notice period & waivers, asset/IT clearance, Code on Wages settlement due dates, EL encashment, Gratuity CSS 2020 & Relieving Letters"
      activeTab="exits"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => setShowResignModal(true)} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Initiate Resignation / Exit</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="erp-stats-grid" style={{ marginBottom: 14 }}>
        <div className="erp-stat-card"><div className="erp-stat-header">Exit Cases</div><div className="erp-stat-value">{exits.length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Notice / Clearance</div><div className="erp-stat-value">{exits.filter((e) => e.status === 'SUBMITTED' || e.status === 'APPROVED').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">F&amp;F Pending Payout</div><div className="erp-stat-value" style={{ color: '#d97706' }}>{exits.filter((e) => e.status === 'FNF_PENDING').length}</div></div>
        <div className="erp-stat-card"><div className="erp-stat-header">Total F&amp;F Paid</div><div className="erp-stat-value" style={{ color: '#059669' }}>{formatInr(totalSettled)}</div></div>
      </div>

      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <UserMinusIcon size={16} />
          <span>Full &amp; Final Settlement Register (Earned Leave Encashment + Gratuity &minus; Notice Shortfall &minus; Loans/Advances)</span>
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Exit Stages</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved / Notice</option>
            <option value="FNF_PENDING">F&amp;F Pending</option>
            <option value="COMPLETED">Completed / Relieved</option>
          </select>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Exit &amp; LWD (Due)</th>
                <th>Notice / Shortfall</th>
                <th>Asset &amp; IT Clearance</th>
                <th className="is-right">F&amp;F Net Settlement</th>
                <th>Status</th>
                <th>Workflow Actions</th>
              </tr>
            </thead>
            <tbody>
              {exits.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No resignation or separation cases recorded yet.</td></tr>
              ) : exits.map((ex) => {
                const fnf = ex.fnfSettlement || ex.settlement;
                return (
                  <tr key={ex.id}>
                    <td>
                      <strong>{ex.employee?.firstName} {ex.employee?.lastName}</strong>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{ex.employee?.employeeNumber} · {ex.employee?.designation?.name || ex.exitType}</div>
                    </td>
                    <td>
                      <div>LWD: <strong>{formatIndianDate(ex.approvedLastDay || ex.requestedLastDay)}</strong></div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Resigned: {formatIndianDate(ex.resignationDate)}{ex.statutoryDueDate ? ` · Due ${formatIndianDate(ex.statutoryDueDate)}` : ''}</div>
                    </td>
                    <td>
                      <div>{ex.noticePeriodDays}d policy · {ex.noticeWaiverDays}d waived</div>
                      <div style={{ fontSize: 11, color: ex.noticeShortfallDays > 0 ? '#dc2626' : '#059669' }}>
                        {ex.noticeShortfallDays > 0 ? `${ex.noticeShortfallDays}d shortfall recovery` : 'Notice Served/Waived'}
                      </div>
                    </td>
                    <td>
                      <span className={`erp-badge ${ex.assetClearanceStatus === 'CLEARED' ? 'erp-badge-success' : 'erp-badge-warning'}`}>Assets: {ex.assetClearanceStatus}</span>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>IT Revoked: {ex.itAccessRevoked ? 'Yes' : 'No'}</div>
                    </td>
                    <td className="is-right">
                      {fnf ? (
                        <>
                          <strong>{formatInr(fnf.netSettlementAmount)}</strong>
                          <div style={{ fontSize: 11, color: fnf.status === 'PAID' ? '#059669' : '#d97706' }}>{fnf.settlementNumber} ({fnf.status})</div>
                        </>
                      ) : 'Not Computed'}
                    </td>
                    <td><span className={`erp-badge ${ex.status === 'COMPLETED' ? 'erp-badge-success' : 'erp-badge-warning'}`}>{ex.status}</span></td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {ex.status === 'SUBMITTED' && (
                        <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => { setAppForm({ approvedLastDay: (ex.approvedLastDay || ex.requestedLastDay).split('T')[0], noticeWaiverDays: String(ex.noticeWaiverDays || 0), exitInterviewNotes: ex.exitInterviewNotes || '' }); setApproveModal(ex); }}>Approve</button>
                      )}
                      <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => { setClrForm({ assetClearanceStatus: ex.assetClearanceStatus, itAccessRevoked: ex.itAccessRevoked, exitInterviewNotes: ex.exitInterviewNotes || '', relievingLetterUrl: ex.relievingLetterUrl || '', experienceCertUrl: ex.experienceCertUrl || '' }); setClearanceModal(ex); }}>Clearance</button>
                      <button type="button" className="erp-btn erp-btn-sm erp-btn-primary" onClick={() => { if (fnf) setViewSettlement({ exit: ex, fnf }); else setFnfModal(ex); }}>
                        {fnf ? 'View F&F' : 'Compute F&F'}
                      </button>
                      <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => setLetterModal(ex)}>
                        <FileTextIcon size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RESIGNATION MODAL */}
      {showResignModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowResignModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Initiate Resignation / Separation</h2><button type="button" className="erp-modal-close" onClick={() => setShowResignModal(false)}><XIcon size={18} /></button></div>
            <form onSubmit={handleSubmitResignation} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Employee *</label><select className="erp-form-input" value={resForm.employeeId} onChange={(e) => setResForm({ ...resForm, employeeId: e.target.value })}><option value="">Self / Select Employee</option>{employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeNumber} — {emp.firstName} {emp.lastName}</option>)}</select></div>
                <div className="erp-form-group"><label className="erp-form-label">Separation Type</label><select className="erp-form-input" value={resForm.exitType} onChange={(e) => setResForm({ ...resForm, exitType: e.target.value })}><option value="RESIGNATION">Voluntary Resignation</option><option value="RETIREMENT">Retirement / Superannuation</option><option value="END_OF_CONTRACT">Fixed-Term Contract End</option><option value="TERMINATION">Termination</option><option value="MUTUAL_SEPARATION">Mutual Separation</option></select></div>
                <div className="erp-form-group"><label className="erp-form-label">Resignation Date *</label><input type="date" className="erp-form-input" required value={resForm.resignationDate} onChange={(e) => setResForm({ ...resForm, resignationDate: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Requested Last Working Day *</label><input type="date" className="erp-form-input" required value={resForm.requestedLastDay} onChange={(e) => setResForm({ ...resForm, requestedLastDay: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Reason / Handover Plan</label><textarea className="erp-form-input" rows={3} value={resForm.reason} onChange={(e) => setResForm({ ...resForm, reason: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowResignModal(false)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Submit Resignation</button></div>
            </form>
          </div>
        </div>
      )}

      {/* APPROVE / WAIVER MODAL */}
      {approveModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setApproveModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Approve Exit &amp; Notice Waiver</h2><button type="button" className="erp-modal-close" onClick={() => setApproveModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleApproveExit} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="erp-form-group"><label className="erp-form-label">Approved Last Working Day *</label><input type="date" className="erp-form-input" required value={appForm.approvedLastDay} onChange={(e) => setAppForm({ ...appForm, approvedLastDay: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Notice Period Waiver Days</label><input type="number" min="0" className="erp-form-input" value={appForm.noticeWaiverDays} onChange={(e) => setAppForm({ ...appForm, noticeWaiverDays: e.target.value })} /></div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Exit Interview / Approval Notes</label><textarea className="erp-form-input" rows={3} value={appForm.exitInterviewNotes} onChange={(e) => setAppForm({ ...appForm, exitInterviewNotes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setApproveModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Approve Resignation</button></div>
            </form>
          </div>
        </div>
      )}

      {/* CLEARANCE MODAL */}
      {clearanceModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setClearanceModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Exit Clearance &amp; IT Revocation</h2><button type="button" className="erp-modal-close" onClick={() => setClearanceModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleSaveClearance} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 10 }}><label className="erp-form-label">Asset Return Status</label><select className="erp-form-input" value={clrForm.assetClearanceStatus} onChange={(e) => setClrForm({ ...clrForm, assetClearanceStatus: e.target.value })}><option value="PENDING">Pending</option><option value="CLEARED">Cleared (Laptop/ID/Badge Returned)</option></select></div>
              <div style={{ marginBottom: 10, fontSize: 13 }}><label><input type="checkbox" checked={clrForm.itAccessRevoked} onChange={(e) => setClrForm({ ...clrForm, itAccessRevoked: e.target.checked })} /> IT / Email / VPN / CRM Access Revoked</label></div>
              <div className="erp-form-group" style={{ marginBottom: 14 }}><label className="erp-form-label">Exit Interview Notes</label><textarea className="erp-form-input" rows={3} value={clrForm.exitInterviewNotes} onChange={(e) => setClrForm({ ...clrForm, exitInterviewNotes: e.target.value })} /></div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setClearanceModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Save Clearance</button></div>
            </form>
          </div>
        </div>
      )}

      {/* COMPUTE F&F INPUT MODAL */}
      {fnfModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setFnfModal(null); }}>
          <div className="erp-modal">
            <div className="erp-modal-header"><h2 className="erp-modal-title">Compute Full &amp; Final Settlement — {fnfModal.employee?.firstName}</h2><button type="button" className="erp-modal-close" onClick={() => setFnfModal(null)}><XIcon size={18} /></button></div>
            <form onSubmit={handleComputeFnf} className="erp-modal-body">
              <p style={{ fontSize: 12, color: '#475569', marginBottom: 10 }}>Automatically pulls active salary structure, EL/PL encashable leave balance, Code on Social Security 2020 Gratuity, active loans/advances, unpaid statutory bonus &amp; notice shortfall recovery.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div className="erp-form-group"><label className="erp-form-label">Worked Days Final Month (Optional)</label><input type="number" min="0" max="31" placeholder="Auto from LWD" className="erp-form-input" value={fnfInputs.workedDaysInFinalMonth} onChange={(e) => setFnfInputs({ ...fnfInputs, workedDaysInFinalMonth: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Reimbursements Payable (₹)</label><input type="number" min="0" className="erp-form-input" value={fnfInputs.reimbursementsPayable} onChange={(e) => setFnfInputs({ ...fnfInputs, reimbursementsPayable: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Other Earnings / Ex-Gratia (₹)</label><input type="number" min="0" className="erp-form-input" value={fnfInputs.otherEarnings} onChange={(e) => setFnfInputs({ ...fnfInputs, otherEarnings: e.target.value })} /></div>
                <div className="erp-form-group"><label className="erp-form-label">Other Asset Recovery / Ded. (₹)</label><input type="number" min="0" className="erp-form-input" value={fnfInputs.otherDeductions} onChange={(e) => setFnfInputs({ ...fnfInputs, otherDeductions: e.target.value })} /></div>
              </div>
              <div className="erp-modal-footer"><button type="button" className="erp-btn erp-btn-secondary" onClick={() => setFnfModal(null)}>Cancel</button><button type="submit" className="erp-btn erp-btn-primary">Compute F&amp;F Settlement</button></div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW & FINALIZE F&F MODAL */}
      {viewSettlement && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setViewSettlement(null); }}>
          <div className="erp-modal" style={{ maxWidth: 740, width: '96vw' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Full &amp; Final Settlement Statement — {viewSettlement.fnf.settlementNumber}</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print</button>
                <button type="button" className="erp-modal-close" onClick={() => setViewSettlement(null)}><XIcon size={18} /></button>
              </div>
            </div>
            <div className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: '#f8fafc', borderRadius: 10, marginBottom: 14, fontSize: 13 }}>
                <div>Employee: <strong>{viewSettlement.exit.employee?.firstName} {viewSettlement.exit.employee?.lastName} ({viewSettlement.exit.employee?.employeeNumber})</strong></div>
                <div>Last Working Day: <strong>{formatIndianDate(viewSettlement.exit.approvedLastDay || viewSettlement.exit.requestedLastDay)}</strong> · Worked Days: {viewSettlement.fnf.workedDaysInFinalMonth}</div>
              </div>

              <table className="hrm-data-table" style={{ marginBottom: 14 }}>
                <thead><tr><th>Earnings Component</th><th className="is-right">Amount (₹)</th></tr></thead>
                <tbody>
                  <tr><td>Pending Salary ({viewSettlement.fnf.workedDaysInFinalMonth} final month days)</td><td className="is-right">{formatInr(viewSettlement.fnf.pendingSalary)}</td></tr>
                  <tr><td>Leave Encashment ({viewSettlement.fnf.leaveEncashmentDays} EL/PL days)</td><td className="is-right">{formatInr(viewSettlement.fnf.leaveEncashmentAmount)}</td></tr>
                  <tr><td>Gratuity Payable (Code on Social Security, 2020)</td><td className="is-right">{formatInr(viewSettlement.fnf.gratuityPayable)}</td></tr>
                  <tr><td>Unpaid Statutory Bonus / Incentives</td><td className="is-right">{formatInr(viewSettlement.fnf.bonusPayable)}</td></tr>
                  <tr><td>Reimbursements &amp; Other Earnings</td><td className="is-right">{formatInr(viewSettlement.fnf.reimbursementsPayable + viewSettlement.fnf.otherEarnings)}</td></tr>
                  <tr><td><strong>Gross Payable Dues</strong></td><td className="is-right"><strong>{formatInr(viewSettlement.fnf.grossPayable)}</strong></td></tr>
                </tbody>
              </table>

              <table className="hrm-data-table" style={{ marginBottom: 14 }}>
                <thead><tr><th>Recoveries &amp; Deductions</th><th className="is-right">Amount (₹)</th></tr></thead>
                <tbody>
                  <tr><td>Notice Period Shortfall Recovery ({viewSettlement.exit.noticeShortfallDays} days)</td><td className="is-right">{formatInr(viewSettlement.fnf.noticeShortfallRecovery)}</td></tr>
                  <tr><td>Loan &amp; Salary Advance Recovery</td><td className="is-right">{formatInr(viewSettlement.fnf.loanAdvanceRecovery)}</td></tr>
                  <tr><td>Statutory Deductions (EPF / PT / Other)</td><td className="is-right">{formatInr(viewSettlement.fnf.statutoryDeductions + viewSettlement.fnf.otherDeductions)}</td></tr>
                  <tr><td><strong>Net Full &amp; Final Payable</strong></td><td className="is-right" style={{ color: '#059669', fontSize: 16 }}><strong>{formatInr(viewSettlement.fnf.netSettlementAmount)}</strong></td></tr>
                </tbody>
              </table>

              {viewSettlement.fnf.status !== 'PAID' ? (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>
                  <input className="erp-form-input" style={{ width: 220 }} placeholder="NEFT / UTR Payment Reference" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    onClick={async () => {
                      await hrmService.computeFnfSettlement(viewSettlement.exit.id, {});
                      loadData();
                      setViewSettlement(null);
                    }}
                  >Recompute</button>
                  <button
                    type="button"
                    className="erp-btn erp-btn-primary"
                    onClick={async () => {
                      await hrmService.finalizeFnfSettlement(viewSettlement.fnf.id, {
                        status: 'PAID',
                        paymentReference: payRef || `UTR-${Date.now()}`,
                      });
                      setSuccess('F&F Settlement marked PAID, active loans settled, and employee relieved!');
                      setViewSettlement(null);
                      loadData();
                    }}
                  ><CheckIcon size={14} /><span>Mark F&amp;F Paid &amp; Close Exit</span></button>
                </div>
              ) : (
                <div style={{ padding: 10, borderRadius: 8, background: '#f0fdf4', color: '#166534', fontSize: 13 }}>
                  Settled &amp; Paid on {viewSettlement.fnf.paymentDate ? formatIndianDate(viewSettlement.fnf.paymentDate) : 'Recorded'} · Ref: <strong>{viewSettlement.fnf.paymentReference}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE RELIEVING & EXPERIENCE CERTIFICATE */}
      {letterModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setLetterModal(null); }}>
          <div className="erp-modal" style={{ maxWidth: 660 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Relieving &amp; Experience Certificate Draft</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="erp-btn erp-btn-sm erp-btn-secondary" onClick={() => window.print()}>Print</button>
                <button type="button" className="erp-modal-close" onClick={() => setLetterModal(null)}><XIcon size={18} /></button>
              </div>
            </div>
            <div className="erp-modal-body" style={{ fontSize: 13, lineHeight: 1.7 }}>
              <p><strong>TO WHOMSOEVER IT MAY CONCERN</strong></p>
              <p>This is to certify that <strong>{letterModal.employee?.firstName} {letterModal.employee?.lastName}</strong> (Employee Code: <strong>{letterModal.employee?.employeeNumber}</strong>) was employed with our organization{letterModal.employee?.designation?.name ? ` as ${letterModal.employee.designation.name}` : ''}{letterModal.employee?.department?.name ? ` in the ${letterModal.employee.department.name} department` : ''}.</p>
              <p>Date of Joining: <strong>{letterModal.employee?.joiningDate ? formatIndianDate(letterModal.employee.joiningDate) : 'On Record'}</strong><br />
              Relieving / Last Working Date: <strong>{formatIndianDate(letterModal.approvedLastDay || letterModal.requestedLastDay)}</strong></p>
              <p>During their tenure, they discharged their responsibilities diligently and have been formally relieved of all duties effective close of business hours on their last working day, with all company assets and Full &amp; Final clearance recorded.</p>
            </div>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
