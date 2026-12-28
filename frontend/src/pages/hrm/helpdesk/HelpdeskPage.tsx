import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmHelpdeskTicket } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  ClockIcon,
  AlertCircleIcon,
  LifeBuoyIcon,
  EyeIcon,
  XIcon,
} from '../../../components/common/Icons';

const getInitials = (name?: string | null) => {
  const parts = (name || 'Staff Member').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

const getStatusPillClass = (status: string) => {
  if (status === 'RESOLVED' || status === 'CLOSED') return 'is-active';
  return 'is-leave';
};

const getPriorityPillClass = (priority: string) => {
  if (priority === 'URGENT' || priority === 'HIGH') return 'is-terminated';
  if (priority === 'MEDIUM') return 'is-leave';
  return 'is-inactive';
};

const INITIAL_TICKET = {
  subject: '',
  category: 'IT Support',
  priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
  description: '',
};

export const HelpdeskPage: React.FC = () => {
  const [tickets, setTickets] = useState<HrmHelpdeskTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [viewTicket, setViewTicket] = useState<HrmHelpdeskTicket | null>(null);
  const [newTicket, setNewTicket] = useState(INITIAL_TICKET);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(async (opts?: { preserveMessages?: boolean }) => {
    try {
      setLoading(true);
      if (!opts?.preserveMessages) setError(null);
      const res = await hrmService.getHelpdeskTickets();
      const list = (res as any)?.data || (Array.isArray(res) ? res : []);
      setTickets(list);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load tickets'));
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
      setModalError(null);
      await hrmService.createHelpdeskTicket(newTicket);
      setSuccess('Helpdesk ticket logged successfully');
      setShowModal(false);
      setNewTicket(INITIAL_TICKET);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to submit ticket'));
    } finally {
      setSaving(false);
    }
  };

  const handleResolve = async (id: string) => {
    try {
      setResolvingId(id);
      setError(null);
      await hrmService.resolveHelpdeskTicket(id);
      setSuccess('Ticket marked as resolved');
      setViewTicket((prev) => (prev && prev.id === id ? { ...prev, status: 'RESOLVED' } : prev));
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to resolve ticket'));
    } finally {
      setResolvingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchSearch =
        !q ||
        (t.subject || '').toLowerCase().includes(q) ||
        (t.ticketNumber || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.employeeName || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [tickets, search, statusFilter]);

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter(
    (t) => t.status === 'RESOLVED' || t.status === 'CLOSED',
  ).length;
  const highPriorityCount = tickets.filter(
    (t) =>
      (t.priority === 'HIGH' || t.priority === 'URGENT') &&
      t.status !== 'RESOLVED' &&
      t.status !== 'CLOSED',
  ).length;

  return (
    <HrmLayout
      title="Employee HR Helpdesk & Support"
      activeTab="helpdesk"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setNewTicket(INITIAL_TICKET);
              setShowModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <PlusIcon size={15} />
            <span>Open Ticket</span>
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            className="erp-btn erp-btn-secondary"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Green KPI Summary Strip */}
      <div className="hrm-kpi-grid">
        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Total Tickets</span>
            <span className="hrm-kpi-icon-box">
              <LifeBuoyIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{tickets.length}</div>
          <div className="hrm-kpi-sub">All support requests</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Open / In Progress</span>
            <span className="hrm-kpi-icon-box">
              <ClockIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{openCount + inProgressCount}</div>
          <div className="hrm-kpi-sub">Active queue awaiting action</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#10b981',
            ['--kpi-accent-soft' as any]: 'rgba(16, 185, 129, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">High / Urgent Queue</span>
            <span className="hrm-kpi-icon-box">
              <AlertCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{highPriorityCount}</div>
          <div className="hrm-kpi-sub">Priority open tickets</div>
        </div>

        <div
          className="hrm-kpi-card"
          style={{
            ['--kpi-accent' as any]: '#059669',
            ['--kpi-accent-soft' as any]: 'rgba(5, 150, 105, 0.12)',
          }}
        >
          <div className="hrm-kpi-top">
            <span className="hrm-kpi-label">Resolved</span>
            <span className="hrm-kpi-icon-box">
              <CheckCircleIcon size={18} />
            </span>
          </div>
          <div className="hrm-kpi-value">{resolvedCount}</div>
          <div className="hrm-kpi-sub">Completed &amp; closed tickets</div>
        </div>
      </div>

      {/* Unified Search & Filter Toolbar */}
      <div className="hrm-toolbar-card">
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

      {/* Tickets Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Ticket #</th>
                <th>Subject</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Requester</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading helpdesk tickets...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No support tickets found matching your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const requester = t.employeeName || 'Staff Member';
                  const isOpen = t.status !== 'RESOLVED' && t.status !== 'CLOSED';
                  return (
                    <tr key={t.id}>
                      <td>
                        <span className="hrm-id-badge">{t.ticketNumber}</span>
                      </td>
                      <td>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{t.subject}</span>
                          {t.description && (
                            <span className="hrm-contact-phone">
                              {t.description.length > 90
                                ? `${t.description.slice(0, 90)}...`
                                : t.description}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="hrm-type-badge">{t.category}</span>
                      </td>
                      <td>
                        <span className={`hrm-status-pill ${getPriorityPillClass(t.priority)}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td>
                        <div className="hrm-emp-cell">
                          <span className="hrm-emp-avatar" aria-hidden="true">
                            {getInitials(requester)}
                          </span>
                          <span className="hrm-emp-name">{requester}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`hrm-status-pill ${getStatusPillClass(t.status)}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="is-right">
                        <div className="hrm-actions-group" style={{ justifyContent: 'flex-end' }}>
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => handleResolve(t.id)}
                              disabled={resolvingId === t.id}
                              className="erp-btn-icon erp-btn-icon-primary"
                              title={resolvingId === t.id ? 'Saving...' : 'Resolve Ticket'}
                              aria-label="Resolve ticket"
                              style={{ width: 30, height: 30 }}
                            >
                              <CheckCircleIcon size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="erp-btn-icon"
                            title="View Ticket Details"
                            aria-label="View ticket details"
                            style={{ width: 30, height: 30 }}
                            onClick={() => setViewTicket(t)}
                          >
                            <EyeIcon size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Feedback Toasts */}
      {(success || error) &&
        createPortal(
          <div className="hrm-toast-stack" aria-live="polite">
            {error && (
              <div className="hrm-toast is-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button
                  type="button"
                  className="hrm-toast-close"
                  onClick={() => setSuccess(null)}
                  aria-label="Dismiss notification"
                >
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}

      {/* Open Ticket Modal */}
      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-edit-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <LifeBuoyIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">Open HR Helpdesk Ticket</h2>
                    <div className="hrm-profile-meta">
                      <span>Log an internal HR, payroll, benefits, or IT request</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Subject *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. VPN Access Issue / Payroll TDS Query"
                        value={newTicket.subject}
                        onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                        className="hrm-form-control"
                      />
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category</label>
                        <select
                          value={newTicket.category}
                          onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                          className="hrm-form-control"
                        >
                          <option value="IT Support">IT Support</option>
                          <option value="Payroll">Payroll</option>
                          <option value="Benefits">Benefits</option>
                          <option value="HR Policy">HR Policy</option>
                          <option value="Facilities">Facilities</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Priority</label>
                        <select
                          value={newTicket.priority}
                          onChange={(e) =>
                            setNewTicket({ ...newTicket, priority: e.target.value as any })
                          }
                          className="hrm-form-control"
                        >
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                          <option value="URGENT">Urgent</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-field">
                      <label className="hrm-form-label">Description *</label>
                      <textarea
                        rows={4}
                        required
                        placeholder="Describe the request or issue..."
                        value={newTicket.description}
                        onChange={(e) =>
                          setNewTicket({ ...newTicket, description: e.target.value })
                        }
                        className="hrm-form-textarea"
                      />
                    </div>
                  </div>
                </div>

                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    disabled={saving}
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
          </div>,
          document.body,
        )}

      {/* Ticket Details Modal */}
      {viewTicket &&
        createPortal(
          <div
            className="erp-modal-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewTicket(null);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal" role="dialog" aria-modal="true">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    {getInitials(viewTicket.employeeName)}
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">{viewTicket.subject}</h2>
                    <div className="hrm-profile-meta">
                      <span>{viewTicket.ticketNumber}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="erp-modal-close"
                  onClick={() => setViewTicket(null)}
                  aria-label="Close modal"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <div className="hrm-edit-body">
                <div className="hrm-payroll-meta-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <div className="hrm-contact-phone">Requester</div>
                    <strong>{viewTicket.employeeName || 'Staff Member'}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Category</div>
                    <strong>{viewTicket.category}</strong>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Priority</div>
                    <div style={{ marginTop: 4 }}>
                      <span
                        className={`hrm-status-pill ${getPriorityPillClass(viewTicket.priority)}`}
                      >
                        {viewTicket.priority}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="hrm-contact-phone">Status</div>
                    <div style={{ marginTop: 4 }}>
                      <span className={`hrm-status-pill ${getStatusPillClass(viewTicket.status)}`}>
                        {viewTicket.status}
                      </span>
                    </div>
                  </div>
                  {viewTicket.assignedTo && (
                    <div>
                      <div className="hrm-contact-phone">Assigned To</div>
                      <strong>{viewTicket.assignedTo}</strong>
                    </div>
                  )}
                  {viewTicket.createdAt && (
                    <div>
                      <div className="hrm-contact-phone">Logged On</div>
                      <strong>{formatIndianDate(viewTicket.createdAt)}</strong>
                    </div>
                  )}
                </div>

                <div className="hrm-form-field">
                  <label className="hrm-form-label">Description</label>
                  <div
                    className="hrm-lifecycle-note"
                    style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}
                  >
                    {viewTicket.description || 'No description provided.'}
                  </div>
                </div>
              </div>

              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setViewTicket(null)}
                >
                  Close
                </button>
                {viewTicket.status !== 'RESOLVED' && viewTicket.status !== 'CLOSED' && (
                  <button
                    type="button"
                    className="erp-btn erp-btn-primary"
                    disabled={resolvingId === viewTicket.id}
                    onClick={() => handleResolve(viewTicket.id)}
                  >
                    <CheckCircleIcon size={14} />
                    <span>
                      {resolvingId === viewTicket.id ? 'Resolving...' : 'Mark Resolved'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </HrmLayout>
  );
};
