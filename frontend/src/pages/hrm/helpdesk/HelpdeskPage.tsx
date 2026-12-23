import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmHelpdeskTicket } from '../../../types/hrm.types';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  XIcon,
} from '../../../components/common/Icons';

export const HelpdeskPage: React.FC = () => {
  const [tickets, setTickets] = useState<HrmHelpdeskTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [newTicket, setNewTicket] = useState({
    subject: '',
    category: 'IT Support',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
    description: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await hrmService.getHelpdeskTickets();
      const list = (res as any)?.data || (Array.isArray(res) ? res : []);
      setTickets(list);
    } catch (err: any) {
      setError(err?.message || 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await hrmService.createHelpdeskTicket(newTicket);
      setSuccess('Helpdesk ticket logged successfully');
      setShowModal(false);
      setNewTicket({ subject: '', category: 'IT Support', priority: 'MEDIUM', description: '' });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit ticket');
    } finally {
      setSaving(false);
    }
  };

  const handleResolve = async (id: string) => {
    try {
      setError(null);
      await hrmService.resolveHelpdeskTicket(id);
      setSuccess('Ticket marked as resolved');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to resolve ticket');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchSearch =
        !q ||
        t.subject.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.employeeName || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [tickets, search, statusFilter]);

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const highPriorityCount = tickets.filter(
    (t) => (t.priority === 'HIGH' || t.priority === 'URGENT') && t.status !== 'RESOLVED' && t.status !== 'CLOSED',
  ).length;

  return (
    <HrmLayout
      title="Employee HR Helpdesk & Support"
      subtitle="Internal queries, IT requests, workplace grievances, and resolution tracking"
      activeTab="helpdesk"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Open Ticket</span>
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
      {/* KPI Strip */}
      <div className="erp-stats-grid" style={{ marginBottom: 16 }}>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Total Tickets</div>
          <div className="erp-stat-value">{tickets.length}</div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Open / In Progress</div>
          <div className="erp-stat-value" style={{ color: '#d97706' }}>
            {openCount + inProgressCount}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">High / Urgent Queue</div>
          <div className="erp-stat-value" style={{ color: highPriorityCount > 0 ? '#dc2626' : '#0f172a' }}>
            {highPriorityCount}
          </div>
        </div>
        <div className="erp-stat-card">
          <div className="erp-stat-header">Resolved</div>
          <div className="erp-stat-value" style={{ color: '#059669' }}>
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* Unified Search & Filter Toolbar */}
      <div className="hrm-toolbar-card" style={{ marginBottom: 16 }}>
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search tickets by subject, number, category, or requester..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search helpdesk tickets"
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="hrm-filter-select"
            aria-label="Filter by ticket status"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>

          <span className="hrm-count-pill">
            {filtered.length} {filtered.length === 1 ? 'ticket' : 'tickets'}
          </span>
        </div>
      </div>

      {/* Aligned Tickets Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th style={{ width: 130 }}>Ticket #</th>
                <th>Subject</th>
                <th style={{ width: 140 }}>Category</th>
                <th style={{ width: 110 }}>Priority</th>
                <th style={{ width: 160 }}>Requester</th>
                <th style={{ width: 130 }}>Status</th>
                <th style={{ width: 120, textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    Loading helpdesk tickets...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    No support tickets found matching your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <span className="hrm-id-badge">{t.ticketNumber}</span>
                    </td>
                    <td>
                      <strong>{t.subject}</strong>
                      {t.description && (
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {t.description.length > 90 ? `${t.description.slice(0, 90)}...` : t.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="erp-badge erp-badge-secondary">{t.category}</span>
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          t.priority === 'URGENT' || t.priority === 'HIGH'
                            ? 'erp-badge-danger'
                            : t.priority === 'MEDIUM'
                              ? 'erp-badge-warning'
                              : 'erp-badge-secondary'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td>{t.employeeName || 'Staff Member'}</td>
                    <td>
                      <span
                        className={`erp-badge ${
                          t.status === 'RESOLVED' || t.status === 'CLOSED'
                            ? 'erp-badge-success'
                            : 'erp-badge-warning'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {t.status !== 'RESOLVED' && t.status !== 'CLOSED' ? (
                        <button
                          type="button"
                          onClick={() => handleResolve(t.id)}
                          className="erp-btn erp-btn-sm erp-btn-primary"
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          <CheckCircleIcon size={13} />
                          <span>Resolve</span>
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: '#94a3b8' }}>Completed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="erp-modal">
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Open HR Helpdesk Ticket</h2>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Subject *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VPN Access Issue / Payroll TDS Query"
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  className="erp-form-input"
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <div className="erp-form-group">
                  <label className="erp-form-label">Category</label>
                  <select
                    value={newTicket.category}
                    onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                    className="erp-form-select"
                  >
                    <option value="IT Support">IT Support</option>
                    <option value="Payroll">Payroll</option>
                    <option value="Benefits">Benefits</option>
                    <option value="HR Policy">HR Policy</option>
                    <option value="Facilities">Facilities</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Priority</label>
                  <select
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as any })}
                    className="erp-form-select"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="erp-form-group" style={{ marginBottom: 16 }}>
                <label className="erp-form-label">Description *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the request or issue..."
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  className="erp-form-input"
                />
              </div>

              <div className="erp-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="erp-btn erp-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
