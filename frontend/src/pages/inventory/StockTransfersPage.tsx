import React, { useCallback, useEffect, useState } from 'react';
import { InventoryLayout } from './InventoryLayout';
import { inventoryService } from '../../services/inventory.service';
import {
  formatQty,
  type InvProduct,
  type InvStockTransfer,
  type InvWarehouse,
} from '../../types/inventory.types';
import { PlusIcon, RefreshCwIcon, SearchIcon, CheckIcon, XIcon } from '../../components/common/Icons';

export const StockTransfersPage: React.FC = () => {
  const [transfers, setTransfers] = useState<InvStockTransfer[]>([]);
  const [warehouses, setWarehouses] = useState<InvWarehouse[]>([]);
  const [products, setProducts] = useState<InvProduct[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    expectedArrivalDate: '',
    notes: '',
    items: [{ productId: '', quantity: '5', batchNumber: '' }],
  });

  const loadMaster = useCallback(async () => {
    const [whRes, pRes] = await Promise.all([
      inventoryService.getWarehouses({ status: 'ACTIVE' }),
      inventoryService.getProducts({ status: 'ACTIVE', limit: 200 }),
    ]);
    setWarehouses(whRes?.data || []);
    setProducts(pRes?.data || []);
  }, []);

  const loadTransfers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryService.getStockTransfers({
        search: search || undefined,
        status: statusFilter,
      });
      setTransfers(res?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock transfers');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMaster().catch(() => {});
  }, [loadMaster]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const created = await inventoryService.createStockTransfer({
        sourceWarehouseId: form.sourceWarehouseId,
        destinationWarehouseId: form.destinationWarehouseId,
        expectedArrivalDate: form.expectedArrivalDate || undefined,
        notes: form.notes.trim() || undefined,
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          batchNumber: it.batchNumber.trim() || undefined,
        })),
      });
      setSuccess(`Created transfer ${created.transferNumber} (${created.status})`);
      setShowModal(false);
      await loadTransfers();
    } catch (err: any) {
      setError(err?.message || 'Failed to create stock transfer');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    tr: InvStockTransfer,
    action: 'submit' | 'approve' | 'dispatch' | 'receive' | 'cancel',
  ) => {
    try {
      setError(null);
      if (action === 'submit') await inventoryService.submitStockTransfer(tr.id);
      if (action === 'approve') await inventoryService.approveStockTransfer(tr.id);
      if (action === 'dispatch') await inventoryService.dispatchStockTransfer(tr.id);
      if (action === 'receive') await inventoryService.receiveStockTransfer(tr.id);
      if (action === 'cancel') {
        if (!window.confirm(`Cancel stock transfer ${tr.transferNumber}?`)) return;
        await inventoryService.cancelStockTransfer(tr.id);
      }
      setSuccess(`Updated ${tr.transferNumber} -> ${action.toUpperCase()}`);
      loadTransfers();
    } catch (err: any) {
      setError(err?.message || `Failed to ${action} transfer`);
    }
  };

  const statusBadge = (s: string) => {
    if (s === 'RECEIVED' || s === 'APPROVED') return 'erp-badge-emerald';
    if (s === 'IN_TRANSIT') return 'erp-badge-cyan';
    if (s === 'PENDING_APPROVAL') return 'erp-badge-amber';
    if (s === 'CANCELLED') return 'erp-badge-rose';
    return 'erp-badge-blue';
  };

  return (
    <InventoryLayout
      title="Warehouse Stock Transfers"
      subtitle="Multi-step inter-warehouse transfers (Request -> Approve -> Dispatch -> In-Transit -> Receive)"
      actions={
        <button
          type="button"
          className="erp-btn erp-btn-primary"
          onClick={() => {
            setForm({
              sourceWarehouseId: warehouses[0]?.id || '',
              destinationWarehouseId: warehouses[1]?.id || '',
              expectedArrivalDate: '',
              notes: '',
              items: [{ productId: products[0]?.id || '', quantity: '5', batchNumber: '' }],
            });
            setShowModal(true);
          }}
        >
          <PlusIcon size={15} /> New Stock Transfer
        </button>
      }
    >
      {error && <div style={{ padding: 12, borderRadius: 10, background: '#ffe4e6', color: '#be123c' }}>{error}</div>}
      {success && <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', color: '#047857' }}>{success}</div>}

      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search transfer # or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="IN_TRANSIT">IN TRANSIT</option>
            <option value="RECEIVED">RECEIVED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={loadTransfers}>
            <RefreshCwIcon size={15} />
          </button>
        </div>
      </div>

      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>Transfer #</th>
                <th>Source → Destination</th>
                <th>Items</th>
                <th>Timeline</th>
                <th>Status</th>
                <th className="is-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Loading transfers...</td></tr>
              ) : transfers.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No warehouse stock transfers recorded yet.</td></tr>
              ) : (
                transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td>
                      <strong>{tr.transferNumber}</strong>
                      {tr.notes && <div style={{ fontSize: 11.5, color: '#64748b' }}>{tr.notes}</div>}
                    </td>
                    <td>
                      <strong>{tr.sourceWarehouse?.name}</strong> → <strong>{tr.destinationWarehouse?.name}</strong>
                    </td>
                    <td>
                      {tr.items.map((it, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {it.product?.name}: <strong>{formatQty(it.quantity)}</strong> {it.product?.unit?.symbol || ''}
                        </div>
                      ))}
                    </td>
                    <td style={{ fontSize: 12, color: '#475569' }}>
                      <div>Created: {new Date(tr.transferDate).toLocaleDateString('en-IN')}</div>
                      {tr.dispatchedAt && <div>Dispatched: {new Date(tr.dispatchedAt).toLocaleDateString('en-IN')}</div>}
                      {tr.receivedAt && <div>Received: {new Date(tr.receivedAt).toLocaleDateString('en-IN')}</div>}
                    </td>
                    <td><span className={`erp-badge ${statusBadge(tr.status)}`}>{tr.status.replace(/_/g, ' ')}</span></td>
                    <td className="is-right">
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                        {tr.status === 'DRAFT' && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleAction(tr, 'submit')}>
                            Submit
                          </button>
                        )}
                        {(tr.status === 'DRAFT' || tr.status === 'PENDING_APPROVAL') && (
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleAction(tr, 'approve')}>
                            <CheckIcon size={14} /> Approve
                          </button>
                        )}
                        {tr.status === 'APPROVED' && (
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleAction(tr, 'dispatch')}>
                            Dispatch Stock
                          </button>
                        )}
                        {tr.status === 'IN_TRANSIT' && (
                          <button type="button" className="erp-btn erp-btn-primary" onClick={() => handleAction(tr, 'receive')}>
                            Receive at Destination
                          </button>
                        )}
                        {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(tr.status) && (
                          <button type="button" className="erp-btn erp-btn-secondary" onClick={() => handleAction(tr, 'cancel')}>
                            Cancel
                          </button>
                        )}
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
          <div className="erp-modal" style={{ maxWidth: 740, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="erp-modal-header">
              <h2 className="erp-modal-title">Create Inter-Warehouse Transfer</h2>
              <button type="button" className="erp-modal-close" onClick={() => setShowModal(false)}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="erp-modal-body">
                <div className="erp-form-row">
                  <div className="erp-form-group">
                    <label className="erp-label">Source Warehouse *</label>
                    <select className="erp-select" required value={form.sourceWarehouseId} onChange={(e) => setForm({ ...form, sourceWarehouseId: e.target.value })}>
                      <option value="">Select Source...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Destination Warehouse *</label>
                    <select className="erp-select" required value={form.destinationWarehouseId} onChange={(e) => setForm({ ...form, destinationWarehouseId: e.target.value })}>
                      <option value="">Select Destination...</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="erp-form-group">
                    <label className="erp-label">Expected Arrival</label>
                    <input type="date" className="erp-input" value={form.expectedArrivalDate} onChange={(e) => setForm({ ...form, expectedArrivalDate: e.target.value })} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Items to Transfer *</strong>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary"
                      onClick={() =>
                        setForm({
                          ...form,
                          items: [...form.items, { productId: products[0]?.id || '', quantity: '1', batchNumber: '' }],
                        })
                      }
                    >
                      <PlusIcon size={14} /> Add Line
                    </button>
                  </div>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="erp-form-row" style={{ marginBottom: 8 }}>
                      <select
                        className="erp-select"
                        required
                        value={it.productId}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].productId = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      >
                        <option value="">Select Product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        className="erp-input"
                        required
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].quantity = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <input
                        className="erp-input"
                        placeholder="Batch # (Optional)"
                        value={it.batchNumber}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].batchNumber = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="erp-form-group">
                  <label className="erp-label">Transfer Notes</label>
                  <input className="erp-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Branch stock balancing" />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Transfer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InventoryLayout>
  );
};
