import React, { useEffect, useState, useCallback } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee } from '../../../types/hrm.types';
import { RefreshCwIcon, UsersIcon, UserIcon, XIcon, CheckIcon } from '../../../components/common/Icons';

interface OrgNode {
  id: string;
  employeeNumber: string;
  name: string;
  designation?: string | null;
  department?: string | null;
  branch?: string | null;
  reportingManagerId?: string | null;
  directReports?: OrgNode[];
  children?: OrgNode[];
}

export const ReportingPage: React.FC = () => {
  const [tree, setTree] = useState<OrgNode[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ employeeId: '', managerId: '' });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [chartRes, empRes] = await Promise.all([
        hrmService.getReportingHierarchy(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setTree(chartRes?.tree || chartRes?.roots || chartRes?.data || []);
      setEmployees((empRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load reporting hierarchy');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.employeeId) return;
    try {
      setError(null);
      await hrmService.assignManager(assignForm.employeeId, assignForm.managerId || null);
      setSuccess('Reporting manager updated and logged to Employee History');
      setShowAssignModal(false);
      setAssignForm({ employeeId: '', managerId: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to assign manager');
    }
  };

  const renderNode = (node: OrgNode, depth = 0) => (
    <div key={node.id} style={{ marginLeft: depth * 24, marginBottom: 10 }}>
      <div
        className="hrm-toolbar-card"
        style={{
          padding: '12px 16px',
          borderLeft: depth === 0 ? '4px solid #059669' : '3px solid #10b981',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="hrm-emp-avatar"><UserIcon size={16} /></span>
          <div>
            <div className="hrm-emp-name">
              {node.name} <span className="hrm-id-badge" style={{ marginLeft: 6 }}>{node.employeeNumber}</span>
            </div>
            <div className="hrm-cell-muted" style={{ fontSize: 12 }}>
              {node.designation || 'Team Member'} • {node.department || 'General'}{node.branch ? ` • ${node.branch}` : ''}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="erp-btn erp-btn-sm erp-btn-secondary"
          onClick={() => {
            setAssignForm({ employeeId: node.id, managerId: node.reportingManagerId || '' });
            setShowAssignModal(true);
          }}
        >
          Change Manager
        </button>
      </div>
      {((node.directReports && node.directReports.length > 0) || (node.children && node.children.length > 0)) && (
        <div style={{ marginTop: 8 }}>{(node.directReports || node.children || []).map((c) => renderNode(c, depth + 1))}</div>
      )}
    </div>
  );

  return (
    <HrmLayout
      title="Reporting Structure & Org Chart"
      subtitle="Live PostgreSQL reporting lines, span of control, and manager assignments"
      activeTab="reporting"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setAssignForm({ employeeId: employees[0]?.id || '', managerId: '' });
              setShowAssignModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <UsersIcon size={15} /><span>Assign Manager</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      {loading ? (
        <div className="hrm-empty-card">Building organization chart...</div>
      ) : tree.length === 0 ? (
        <div className="hrm-empty-card">
          <div className="hrm-empty-title">No employees onboarded yet</div>
          <p className="hrm-empty-sub">Onboard employees and assign reporting managers to build the hierarchy.</p>
        </div>
      ) : (
        <div>{tree.map((root) => renderNode(root, 0))}</div>
      )}

      {showAssignModal && (
        <div className="erp-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowAssignModal(false); }}>
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Assign Reporting Manager</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowAssignModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleAssignManager} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={assignForm.employeeId} onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Reporting Manager (leave empty for top-level)</label>
                <select className="erp-form-select" value={assignForm.managerId} onChange={(e) => setAssignForm({ ...assignForm, managerId: e.target.value })}>
                  <option value="">None (Top-level Executive)</option>
                  {employees.filter((m) => m.id !== assignForm.employeeId).map((m) => (
                    <option key={m.id} value={m.id}>{m.firstName} {m.lastName} ({m.employeeNumber})</option>
                  ))}
                </select>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowAssignModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary"><CheckIcon size={14} /><span>Update Hierarchy</span></button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
