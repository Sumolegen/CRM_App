import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type { HrmLocation, HrmBranch } from '../../../types/hrm.types';
import { INDIAN_STATES } from '../../../types/indian-hrms.constants';
import { PlusIcon, SearchIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../../components/common/Icons';

export const LocationsPage: React.FC = () => {
  const [locations, setLocations] = useState<HrmLocation[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HrmLocation | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    branchId: '',
    address: '',
    city: '',
    state: 'Tamil Nadu',
    pinCode: '',
    country: 'India',
    timezone: 'Asia/Kolkata',
    isHeadquarters: false,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [locRes, brRes] = await Promise.all([
        hrmService.getLocations(),
        hrmService.getBranches().catch(() => ({ data: [] })),
      ]);
      setLocations(locRes?.data || []);
      setBranches((brRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load work locations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      branchId: branches[0]?.id || '',
      address: '',
      city: '',
      state: 'Tamil Nadu',
      pinCode: '',
      country: 'India',
      timezone: 'Asia/Kolkata',
      isHeadquarters: false,
    });
    setShowModal(true);
  };

  const openEdit = (loc: HrmLocation) => {
    setEditing(loc);
    setForm({
      name: loc.name || '',
      code: loc.code || '',
      branchId: loc.branchId || '',
      address: loc.address || '',
      city: loc.city || '',
      state: loc.state || 'Tamil Nadu',
      pinCode: loc.pinCode || '',
      country: loc.country || 'India',
      timezone: loc.timezone || 'Asia/Kolkata',
      isHeadquarters: Boolean(loc.isHeadquarters),
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await hrmService.updateLocation(editing.id, form);
        setSuccess('Work location updated');
      } else {
        await hrmService.createLocation(form);
        setSuccess('Work location created');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save work location');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter(
      (l) => !q || l.name.toLowerCase().includes(q) || (l.city || '').toLowerCase().includes(q) || (l.state || '').toLowerCase().includes(q),
    );
  }, [locations, search]);

  return (
    <HrmLayout
      title="Work Locations & Offices"
      subtitle="Manage Indian office sites, PIN codes, IST timezone, and branch affiliations"
      activeTab="locations"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={openCreate} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} /><span>Add Location</span>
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
          <input className="hrm-search-field-input" placeholder="Search locations by site, city, or state..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="hrm-count-pill">{filtered.length} Locations</span>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Location Name</th>
                <th>Linked Branch</th>
                <th>City &amp; State</th>
                <th>PIN / Timezone</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="hrm-table-empty">Loading locations...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="hrm-table-empty">No office locations configured.</td></tr>
              ) : (
                filtered.map((loc) => (
                  <tr key={loc.id}>
                    <td><span className="hrm-id-badge">{loc.code || 'LOC'}</span></td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-emp-name">{loc.name}</span>
                        {loc.isHeadquarters && <span style={{ fontSize: 11, color: '#059669', fontWeight: 700 }}>Headquarters</span>}
                      </div>
                    </td>
                    <td>{loc.branchName || '—'}</td>
                    <td>{[loc.city, loc.state].filter(Boolean).join(', ') || '—'}</td>
                    <td>{[loc.pinCode, loc.timezone || 'Asia/Kolkata'].filter(Boolean).join(' • ')}</td>
                    <td><span className={`hrm-status-pill ${loc.status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{loc.status}</span></td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button type="button" className="erp-btn-icon erp-btn-icon-edit" onClick={() => openEdit(loc)}><EditIcon size={14} /></button>
                        <button type="button" className="erp-btn-icon erp-btn-icon-danger" onClick={async () => {
                          if (!window.confirm(`Archive location "${loc.name}"?`)) return;
                          await hrmService.deleteLocation(loc.id);
                          setSuccess('Location archived');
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
              <h2 className="erp-modal-title">{editing ? 'Edit Work Location' : 'Add Work Location'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="erp-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Location Name *</label>
                  <input className="erp-form-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tidel Park Chennai ODC" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Code</label>
                  <input className="erp-form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="MAA-TP1" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">Legal Branch</label>
                  <select className="erp-form-select" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                    <option value="">Independent</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.state})</option>)}
                  </select>
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Indian State</label>
                  <select className="erp-form-select" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                    {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div className="erp-form-group">
                  <label className="erp-form-label">City</label>
                  <input className="erp-form-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Chennai" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">PIN Code</label>
                  <input className="erp-form-input" value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} placeholder="600113" />
                </div>
                <div className="erp-form-group">
                  <label className="erp-form-label">Timezone</label>
                  <input className="erp-form-input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13 }}>
                <input type="checkbox" checked={form.isHeadquarters} onChange={(e) => setForm({ ...form, isHeadquarters: e.target.checked })} />
                <span>Headquarters Facility</span>
              </label>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Location'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
