import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmEmployee, HrmEmployeeHistoryItem } from '../../../types/hrm.types';
import { formatIndianDate } from '../../../types/indian-hrms.constants';
import { PlusIcon, SearchIcon, RefreshCwIcon, XIcon } from '../../../components/common/Icons';

export const EmployeeHistoryPage: React.FC = () => {
  const [events, setEvents] = useState<HrmEmployeeHistoryItem[]>([]);
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ employeeId: '', eventType: 'PROMOTED', description: '', previousValue: '', newValue: '', effectiveDate: new Date().toISOString().split('T')[0] });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [hRes, eRes] = await Promise.all([
        hrmService.getHistory(),
        hrmService.getEmployees().catch(() => ({ data: [] })),
      ]);
      setEvents(hRes?.data || []);
      setEmployees((eRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employment history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrmService.createHistoryEvent(form);
      setSuccess('Lifecycle event recorded immutably');
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to record lifecycle event');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const mQ =
        !q ||
        (ev.employeeName || '').toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.eventType.toLowerCase().includes(q);
      const mE = eventFilter === 'ALL' || ev.eventType === eventFilter;
      return mQ && mE;
    });
  }, [events, search, eventFilter]);

  return (
    <HrmLayout
      title="Immutable Employment Lifecycle Timeline"
      subtitle="Chronological record of joinings, confirmations, transfers, promotions, CTC revisions & exits"
      activeTab="employee-history"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={() => { setForm({ ...form, employeeId: employees[0]?.id || '' }); setShowModal(true); }} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Log Lifecycle Note</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} /><span>Refresh</span>
          </button>
        </>
      }
    >
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input className="hrm-search-field-input" placeholder="Search lifecycle event, employee, or change description..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="ALL">All Events</option>
            <option value="JOINED">Joined</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="TRANSFER">Transfer</option>
            <option value="PROMOTED">Promoted</option>
            <option value="SALARY_REVISION">Salary Revision</option>
            <option value="MANAGER_CHANGE">Manager Change</option>
            <option value="RESIGNED">Resigned</option>
          </select>
          <span className="hrm-count-pill">{filtered.length} Events</span>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead><tr><th>Effective Date</th><th>Employee</th><th>Event</th><th>Details</th><th>Transition</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="hrm-table-empty">Loading lifecycle timeline...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="hrm-table-empty">No lifecycle events recorded yet.</td></tr>
              ) : (
                filtered.map((ev) => (
                  <tr key={ev.id}>
                    <td>{formatIndianDate(ev.effectiveDate)}</td>
                    <td className="hrm-emp-name">{ev.employeeName || ev.employeeId}</td>
                    <td><span className="hrm-id-badge">{ev.eventType}</span></td>
                    <td>{ev.description}</td>
                    <td>{ev.previousValue ? `${ev.previousValue} → ` : ''}{ev.newValue || '—'}</td>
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
              <h2 className="erp-modal-title">Record Employment Lifecycle Event</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleAdd} className="erp-modal-body">
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Employee *</label>
                <select className="erp-form-select" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNumber})</option>)}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Event Type *</label>
                  <select className="erp-form-select" value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })}>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="PROMOTED">Promoted</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="SALARY_REVISION">Salary Revision</option>
                    <option value="AWARD">Award / Appreciation</option>
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Effective Date *</label>
                  <input type="date" className="erp-form-input" required value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} />
                </div>
              </div>
              <div className="erp-form-group" style={{ marginBottom: 12 }}>
                <label className="erp-form-label">Description *</label>
                <textarea className="erp-form-textarea" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Previous Value</label>
                  <input className="erp-form-input" value={form.previousValue} onChange={(e) => setForm({ ...form, previousValue: e.target.value })} />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">New Value</label>
                  <input className="erp-form-input" value={form.newValue} onChange={(e) => setForm({ ...form, newValue: e.target.value })} />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary">Save Timeline Event</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
