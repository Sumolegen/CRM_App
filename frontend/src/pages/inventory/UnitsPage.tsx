import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvUnit } from '../../types/inventory.types';
import {
  PlusIcon,
  RefreshCwIcon,
  EditIcon,
  TrashIcon,
  SlidersIcon,
  XIcon,
} from '../../components/common/Icons';

const getErrorMessage = (err: any, fallback: string) => {
  if (Array.isArray(err?.validationErrors) && err.validationErrors.length > 0) {
    return err.validationErrors.join(', ');
  }
  return err?.message || fallback;
};

export const UnitsPage: React.FC = () => {
  const [units, setUnits] = useState<InvUnit[]>([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InvUnit | null>(null);
  const [form, setForm] = useState({
    name: '',
    symbol: '',
    unitType: 'COUNT' as InvUnit['unitType'],
    baseUnitId: '',
    conversionFactor: '1',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  // Unit Converter Tester State
  const [convFromId, setConvFromId] = useState('');
  const [convToId, setConvToId] = useState('');
  const [convQty, setConvQty] = useState('1');
  const [convOutput, setConvOutput] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const loadData = useCallback(
    async (opts?: { preserveMessages?: boolean }) => {
      try {
        setLoading(true);
        if (!opts?.preserveMessages) setError(null);
        const res = await inventoryService.getUnits({ unitType: typeFilter });
        const list = res?.data || [];
        setUnits(list);
        if (list.length >= 2 && !convFromId) {
          setConvFromId(list[0].id);
          setConvToId(list[1].id);
        }
      } catch (err: any) {
        setError(getErrorMessage(err, 'Failed to load units of measurement'));
      } finally {
        setLoading(false);
      }
    },
    [typeFilter, convFromId],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      const payload = {
        name: form.name.trim(),
        symbol: form.symbol.trim(),
        unitType: form.unitType,
        baseUnitId: form.baseUnitId || null,
        conversionFactor: Number(form.conversionFactor || 1),
        status: form.status,
      };
      if (editing) {
        await inventoryService.updateUnit(editing.id, payload);
        setSuccess(`Updated unit '${payload.name}'`);
      } else {
        await inventoryService.createUnit(payload);
        setSuccess(`Created unit '${payload.name}'`);
      }
      setShowModal(false);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setModalError(getErrorMessage(err, 'Failed to save unit'));
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    try {
      setError(null);
      const res = await inventoryService.convertUnitQuantity({
        fromUnitId: convFromId,
        toUnitId: convToId,
        quantity: Number(convQty || 0),
      });
      setConvOutput(
        `${res.inputQuantity} ${res.fromUnit.symbol} = ${res.convertedQuantity} ${res.toUnit.symbol}`,
      );
    } catch (err: any) {
      setConvOutput(null);
      setError(getErrorMessage(err, 'Unit conversion rejected'));
    }
  };

  const handleDelete = async (u: InvUnit) => {
    if (!window.confirm(`Delete unit '${u.name} (${u.symbol})'?`)) return;
    try {
      await inventoryService.deleteUnit(u.id);
      setSuccess(`Removed unit '${u.symbol}'`);
      await loadData({ preserveMessages: true });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to delete unit'));
    }
  };

  return (
    <InventoryLayout
      title="Units of Measurement (UOM)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setModalError(null);
            setForm({
              name: '',
              symbol: '',
              unitType: 'COUNT',
              baseUnitId: '',
              conversionFactor: '1',
              status: 'ACTIVE',
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} />
          <span>Add Unit</span>
        </button>
      }
    >
      {/* Unit Conversion Check Card */}
      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <span>Unit Conversion Check</span>
          {convOutput && <span className="hrm-status-pill is-active">{convOutput}</span>}
        </div>
        <div
          style={{
            padding: 16,
            display: 'grid',
            gridTemplateColumns: '110px 1fr auto 1fr auto',
            gap: 10,
            alignItems: 'end',
          }}
        >
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              Qty
            </label>
            <input
              type="number"
              step="0.001"
              className="hrm-form-control"
              style={{ height: 38 }}
              value={convQty}
              onChange={(e) => setConvQty(e.target.value)}
            />
          </div>
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              From Unit
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={convFromId}
              onChange={(e) => setConvFromId(e.target.value)}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol}) [{u.unitType}]
                </option>
              ))}
            </select>
          </div>
          <span style={{ paddingBottom: 10, color: '#059669', fontWeight: 700 }}>→</span>
          <div className="hrm-form-field">
            <label className="hrm-form-label" style={{ fontSize: 11 }}>
              To Unit
            </label>
            <select
              className="hrm-form-control"
              style={{ height: 38 }}
              value={convToId}
              onChange={(e) => setConvToId(e.target.value)}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol}) [{u.unitType}]
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            style={{ height: 38 }}
            onClick={handleConvert}
          >
            Convert
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="hrm-toolbar-card">
        <div className="hrm-toolbar-controls">
          <select
            className="hrm-filter-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by unit type"
          >
            <option value="ALL">All Unit Types</option>
            <option value="COUNT">COUNT (Nos/Pcs/Set)</option>
            <option value="WEIGHT">WEIGHT (Kg/Gm)</option>
            <option value="VOLUME">VOLUME (L/Ml)</option>
            <option value="LENGTH">LENGTH (M/Cm)</option>
            <option value="PACK">PACK (Box/Carton/Pack)</option>
          </select>
        </div>
        <div className="hrm-toolbar-controls">
          <span className="hrm-count-pill">
            {units.length} {units.length === 1 ? 'unit' : 'units'}
          </span>
          <button
            type="button"
            className="erp-btn-icon"
            style={{ width: 38, height: 38 }}
            onClick={() => loadData()}
            title="Refresh"
            aria-label="Refresh units"
            disabled={loading}
          >
            <RefreshCwIcon size={15} className={loading ? 'icon-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Unit Name</th>
                <th>Symbol</th>
                <th>Unit Type</th>
                <th>Base Unit</th>
                <th className="is-right">Conversion Factor</th>
                <th>Status</th>
                <th className="is-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    Loading units...
                  </td>
                </tr>
              ) : units.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hrm-table-empty">
                    No units configured yet.
                  </td>
                </tr>
              ) : (
                units.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="hrm-emp-name">{u.name}</span>
                    </td>
                    <td>
                      <span className="hrm-id-badge">{u.symbol}</span>
                    </td>
                    <td>
                      <span className="hrm-type-badge">{u.unitType}</span>
                    </td>
                    <td>
                      {u.baseUnit ? (
                        `${u.baseUnit.name} (${u.baseUnit.symbol})`
                      ) : (
                        <span className="hrm-contact-phone">Base Standard</span>
                      )}
                    </td>
                    <td className="is-right">{Number(u.conversionFactor)}</td>
                    <td>
                      <span
                        className={`hrm-status-pill ${
                          u.status === 'ACTIVE' ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="hrm-actions-group">
                        <button
                          type="button"
                          className="erp-btn-icon"
                          style={{ width: 30, height: 30 }}
                          title="Edit Unit"
                          aria-label="Edit unit"
                          onClick={() => {
                            setEditing(u);
                            setModalError(null);
                            setForm({
                              name: u.name,
                              symbol: u.symbol,
                              unitType: u.unitType,
                              baseUnitId: u.baseUnitId || '',
                              conversionFactor: String(u.conversionFactor),
                              status: u.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="erp-btn-icon erp-btn-icon-danger"
                          style={{ width: 30, height: 30 }}
                          title="Delete Unit"
                          aria-label="Delete unit"
                          onClick={() => handleDelete(u)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal &&
        createPortal(
          <div
            className="erp-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div className="erp-modal hrm-lifecycle-modal">
              <div className="hrm-profile-header">
                <div className="hrm-profile-identity">
                  <span className="hrm-profile-avatar" aria-hidden="true">
                    <SlidersIcon size={18} />
                  </span>
                  <div className="hrm-profile-heading-group">
                    <h2 className="hrm-profile-name">
                      {editing ? 'Edit Unit of Measurement' : 'Add Unit of Measurement'}
                    </h2>
                    <div className="hrm-profile-meta">
                      <span>Standard units &amp; conversion factors</span>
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
              <form onSubmit={handleSave} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && (
                    <div className="hrm-modal-error" role="alert">
                      <span>{modalError}</span>
                    </div>
                  )}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Unit Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Symbol *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.symbol}
                          onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                          placeholder="e.g. Ton, Dz"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Unit Type *</label>
                        <select
                          className="hrm-form-control"
                          value={form.unitType}
                          onChange={(e) => setForm({ ...form, unitType: e.target.value as any })}
                        >
                          <option value="COUNT">COUNT</option>
                          <option value="WEIGHT">WEIGHT</option>
                          <option value="VOLUME">VOLUME</option>
                          <option value="LENGTH">LENGTH</option>
                          <option value="PACK">PACK</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Conversion Factor *</label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0.0001"
                          className="hrm-form-control"
                          required
                          value={form.conversionFactor}
                          onChange={(e) => setForm({ ...form, conversionFactor: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Base Unit</label>
                        <select
                          className="hrm-form-control"
                          value={form.baseUnitId}
                          onChange={(e) => setForm({ ...form, baseUnitId: e.target.value })}
                        >
                          <option value="">None (Base Unit)</option>
                          {units
                            .filter((u) => u.unitType === form.unitType && u.id !== editing?.id)
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.symbol})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.status}
                          onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-secondary"
                    disabled={saving}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Unit'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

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
    </InventoryLayout>
  );
};
