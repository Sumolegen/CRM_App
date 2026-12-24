import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import type { InvUnit } from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, EditIcon, TrashIcon, XIcon } from '../../components/common/Icons';

export const UnitsPage: React.FC = () => {
  const [units, setUnits] = useState<InvUnit[]>([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getUnits({ unitType: typeFilter });
      const list = res?.data || [];
      setUnits(list);
      if (list.length >= 2 && !convFromId) {
        setConvFromId(list[0].id);
        setConvToId(list[1].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load units of measurement');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, convFromId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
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
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save unit');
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
      setError(err?.message || 'Unit conversion rejected');
    }
  };

  const handleDelete = async (u: InvUnit) => {
    if (!window.confirm(`Delete unit '${u.name} (${u.symbol})'?`)) return;
    try {
      await inventoryService.deleteUnit(u.id);
      setSuccess(`Removed unit '${u.symbol}'`);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete unit');
    }
  };

  return (
    <InventoryLayout
      title="Units of Measurement (UOM)"
      subtitle="Indian standard units (Nos, Kg, Gm, L, Ml, M, Box, Carton) with strict unit-type conversion checks"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setEditing(null);
            setForm({ name: '', symbol: '', unitType: 'COUNT', baseUnitId: '', conversionFactor: '1', status: 'ACTIVE' });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> Add Unit
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      {/* Conversion Calculator Card */}
      <div className="hrm-table-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <strong style={{ fontSize: 13.5, color: '#062E03' }}>Unit Conversion Check:</strong>
          <input
            type="number"
            step="0.001"
            className="erp-input"
            style={{ width: 100 }}
            value={convQty}
            onChange={(e) => setConvQty(e.target.value)}
          />
          <select className="hrm-filter-select" value={convFromId} onChange={(e) => setConvFromId(e.target.value)}>
            {units.map((u) => (
              <option key={u.id} value={u.id}>{u.name} ({u.symbol}) [{u.unitType}]</option>
            ))}
          </select>
          <span>→</span>
          <select className="hrm-filter-select" value={convToId} onChange={(e) => setConvToId(e.target.value)}>
            {units.map((u) => (
              <option key={u.id} value={u.id}>{u.name} ({u.symbol}) [{u.unitType}]</option>
            ))}
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={handleConvert}>
            Convert
          </button>
          {convOutput && <span className="erp-badge erp-badge-emerald">{convOutput}</span>}
        </div>
      </div>

      <div className="hrm-toolbar-card">
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="ALL">All Unit Types</option>
            <option value="COUNT">COUNT (Nos/Pcs/Set)</option>
            <option value="WEIGHT">WEIGHT (Kg/Gm)</option>
            <option value="VOLUME">VOLUME (L/Ml)</option>
            <option value="LENGTH">LENGTH (M/Cm)</option>
            <option value="PACK">PACK (Box/Carton/Pack)</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
            <RefreshCwIcon size={15} /> Refresh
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
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Loading units...</td></tr>
              ) : (
                units.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td><code>{u.symbol}</code></td>
                    <td><span className="erp-badge erp-badge-blue">{u.unitType}</span></td>
                    <td>{u.baseUnit ? `${u.baseUnit.name} (${u.baseUnit.symbol})` : 'Base Standard'}</td>
                    <td className="is-right">{Number(u.conversionFactor)}</td>
                    <td>
                      <span className={`erp-badge ${u.status === 'ACTIVE' ? 'erp-badge-emerald' : 'erp-badge-rose'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          onClick={() => {
                            setEditing(u);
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
                        <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleDelete(u)}>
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

      {showModal && (
        <div className="erp-modal-overlay" role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: 520 }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">{editing ? 'Edit Unit of Measurement' : 'Add Unit of Measurement'}</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Unit Name *</label>
                    <input className="erp-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Symbol *</label>
                    <input className="erp-input" required value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} placeholder="e.g. Ton, Dz" />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Unit Type *</label>
                    <select className="erp-select" value={form.unitType} onChange={(e) => setForm({ ...form, unitType: e.target.value as any })}>
                      <option value="COUNT">COUNT</option>
                      <option value="WEIGHT">WEIGHT</option>
                      <option value="VOLUME">VOLUME</option>
                      <option value="LENGTH">LENGTH</option>
                      <option value="PACK">PACK</option>
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Conversion Factor *</label>
                    <input type="number" step="0.0001" min="0.0001" className="erp-input" required value={form.conversionFactor} onChange={(e) => setForm({ ...form, conversionFactor: e.target.value })} />
                  </div>
                </div>
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Base Unit (same Unit Type only)</label>
                    <select className="erp-select" value={form.baseUnitId} onChange={(e) => setForm({ ...form, baseUnitId: e.target.value })}>
                      <option value="">None (Base Unit)</option>
                      {units.filter((u) => u.unitType === form.unitType && u.id !== editing?.id).map((u) => (
                        <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Status</label>
                    <select className="erp-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Unit'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
