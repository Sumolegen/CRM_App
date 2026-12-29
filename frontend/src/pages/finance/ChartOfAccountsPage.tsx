import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { financeService } from '../../services/finance.service';
import {
  formatInr,
  type FinAccountGroup,
  type FinBalanceSide,
  type FinChartOfAccount,
  type FinClassification,
  type SharedLookups,
} from '../../types/finance.types';
import {
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  EyeIcon,
} from '../../components/common/Icons';

const CLASSIFICATIONS: FinClassification[] = ['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'];

export const ChartOfAccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<FinChartOfAccount[]>([]);
  const [groups, setGroups] = useState<FinAccountGroup[]>([]);
  const [lookups, setLookups] = useState<SharedLookups | null>(null);

  const [search, setSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showAccModal, setShowAccModal] = useState(false);
  const [editing, setEditing] = useState<FinChartOfAccount | null>(null);
  const [accForm, setAccForm] = useState({
    code: '',
    name: '',
    groupId: '',
    parentId: '',
    classification: 'EXPENSE' as FinClassification,
    accountSubType: 'GENERAL',
    normalBalance: 'DEBIT' as FinBalanceSide,
    openingBalance: '0',
    openingBalanceType: 'DEBIT' as FinBalanceSide,
    branchId: '',
    costCenterId: '',
    description: '',
    isPostable: true,
    isActive: true,
  });

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [grpForm, setGrpForm] = useState({
    code: '',
    name: '',
    classification: 'EXPENSE' as FinClassification,
    normalBalance: 'DEBIT' as FinBalanceSide,
    parentId: '',
    scheduleRef: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [accRes, grpRes, lkRes] = await Promise.all([
        financeService.getChartOfAccounts({
          search: search || undefined,
          classification: classificationFilter !== 'ALL' ? classificationFilter : undefined,
          branchId: branchFilter || undefined,
          isActive: activeFilter !== 'ALL' ? activeFilter : undefined,
        }),
        financeService.getAccountGroups(),
        financeService.getSharedLookups().catch(() => null),
      ]);
      setAccounts(accRes?.data || []);
      setGroups(grpRes?.data || []);
      setLookups(lkRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Chart of Accounts');
    } finally {
      setLoading(false);
    }
  }, [search, classificationFilter, branchFilter, activeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateAccount = () => {
    const firstGrp = groups[0];
    setEditing(null);
    setModalError(null);
    setAccForm({
      code: '',
      name: '',
      groupId: firstGrp?.id || '',
      parentId: '',
      classification: (firstGrp?.classification || 'EXPENSE') as FinClassification,
      accountSubType: 'GENERAL',
      normalBalance: (firstGrp?.normalBalance || 'DEBIT') as FinBalanceSide,
      openingBalance: '0',
      openingBalanceType: (firstGrp?.normalBalance || 'DEBIT') as FinBalanceSide,
      branchId: '',
      costCenterId: '',
      description: '',
      isPostable: true,
      isActive: true,
    });
    setShowAccModal(true);
  };

  const openEditAccount = (acc: FinChartOfAccount) => {
    setEditing(acc);
    setModalError(null);
    setAccForm({
      code: acc.code,
      name: acc.name,
      groupId: acc.groupId,
      parentId: acc.parentId || '',
      classification: acc.classification,
      accountSubType: acc.accountSubType || 'GENERAL',
      normalBalance: acc.normalBalance,
      openingBalance: String(acc.openingBalance ?? 0),
      openingBalanceType: acc.openingBalanceType,
      branchId: acc.branchId || '',
      costCenterId: acc.costCenterId || '',
      description: acc.description || '',
      isPostable: acc.isPostable,
      isActive: acc.isActive,
    });
    setShowAccModal(true);
  };

  const handleGroupChange = (groupId: string) => {
    const g = groups.find((x) => x.id === groupId);
    setAccForm((prev) => ({
      ...prev,
      groupId,
      classification: g ? g.classification : prev.classification,
      normalBalance: g ? g.normalBalance : prev.normalBalance,
      openingBalanceType: g ? g.normalBalance : prev.openingBalanceType,
    }));
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      if (editing) {
        await financeService.updateAccount(editing.id, {
          name: accForm.name.trim(),
          groupId: accForm.groupId,
          parentId: accForm.parentId || null,
          accountSubType: accForm.accountSubType,
          openingBalance: Number(accForm.openingBalance || 0),
          openingBalanceType: accForm.openingBalanceType,
          branchId: accForm.branchId || null,
          costCenterId: accForm.costCenterId || null,
          description: accForm.description || undefined,
          isPostable: accForm.isPostable,
          isActive: accForm.isActive,
        });
        setSuccess(`Updated ledger account '${accForm.code} - ${accForm.name}'`);
      } else {
        await financeService.createAccount({
          code: accForm.code.trim().toUpperCase(),
          name: accForm.name.trim(),
          groupId: accForm.groupId,
          parentId: accForm.parentId || null,
          classification: accForm.classification,
          accountSubType: accForm.accountSubType,
          normalBalance: accForm.normalBalance,
          openingBalance: Number(accForm.openingBalance || 0),
          openingBalanceType: accForm.openingBalanceType,
          branchId: accForm.branchId || null,
          costCenterId: accForm.costCenterId || null,
          description: accForm.description || undefined,
          isPostable: accForm.isPostable,
          isActive: accForm.isActive,
        });
        setSuccess(`Created ledger account '${accForm.code.toUpperCase()} - ${accForm.name}'`);
      }
      setShowAccModal(false);
      await loadData();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save ledger account');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setModalError(null);
      await financeService.createAccountGroup({
        code: grpForm.code.trim().toUpperCase(),
        name: grpForm.name.trim(),
        classification: grpForm.classification,
        normalBalance: grpForm.normalBalance,
        parentId: grpForm.parentId || null,
        scheduleRef: grpForm.scheduleRef || undefined,
      });
      setSuccess(`Created Account Group '${grpForm.name}'`);
      setShowGroupModal(false);
      await loadData();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create account group');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (acc: FinChartOfAccount) => {
    if (!window.confirm(`Archive unused ledger '${acc.code} - ${acc.name}'?`)) return;
    try {
      await financeService.deleteAccount(acc.id);
      setSuccess(`Archived account '${acc.code} - ${acc.name}'`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Unable to delete account');
    }
  };

  return (
    <FinanceLayout
      title="Chart of Accounts"
      subtitle="Hierarchical Indian Schedule III Account Groups, Ledgers, Branch & Cost Centre mapping"
      actions={
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => {
              setModalError(null);
              setShowGroupModal(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New Group</span>
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={openCreateAccount}>
            <PlusIcon size={15} />
            <span>New Account</span>
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="erp-card" style={{ padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <SearchIcon size={15} style={{ position: 'absolute', left: 12, top: 11, color: '#64748b' }} />
          <input
            className="hrm-form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search account code or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="hrm-form-control"
          style={{ width: 170 }}
          value={classificationFilter}
          onChange={(e) => setClassificationFilter(e.target.value)}
        >
          <option value="ALL">All Classifications</option>
          {CLASSIFICATIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          className="hrm-form-control"
          style={{ width: 200 }}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        >
          <option value="">All Branches</option>
          {(lookups?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} - {b.name}
            </option>
          ))}
        </select>

        <select
          className="hrm-form-control"
          style={{ width: 140 }}
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>

        <button type="button" className="erp-btn erp-btn-secondary" onClick={loadData}>
          <RefreshCwIcon size={14} className={loading ? 'erp-spin' : ''} />
        </button>
      </div>

      {/* Classification Pills Summary */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {CLASSIFICATIONS.map((c) => {
          const count = accounts.filter((a) => a.classification === c).length;
          return (
            <button
              key={c}
              type="button"
              className={`erp-btn ${classificationFilter === c ? 'erp-btn-primary' : 'erp-btn-secondary'}`}
              onClick={() => setClassificationFilter(classificationFilter === c ? 'ALL' : c)}
            >
              <span>
                {c} ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Accounts Table */}
      <div className="erp-card">
        <div className="erp-table-responsive">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Account Name</th>
                <th>Group</th>
                <th>Class</th>
                <th>Nature</th>
                <th>Branch / Cost Centre</th>
                <th style={{ textAlign: 'right' }}>Live Closing Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    {loading ? 'Loading Chart of Accounts...' : 'No ledger accounts matched filter.'}
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace' }}>{acc.code}</td>
                    <td>
                      <div style={{ fontWeight: acc.isPostable ? 600 : 800 }}>
                        {acc.parent ? `↳ ${acc.name}` : acc.name}
                      </div>
                      {!acc.isPostable && (
                        <span style={{ fontSize: 11, color: '#64748b' }}>Summary Group Header</span>
                      )}
                    </td>
                    <td>{acc.group?.name || '—'}</td>
                    <td>
                      <span className="erp-badge erp-badge-blue">{acc.classification}</span>
                    </td>
                    <td>{acc.normalBalance}</td>
                    <td>
                      {acc.branch?.code || 'All'} {acc.costCenter ? `/ ${acc.costCenter.code}` : ''}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatInr(acc.closingBalanceAbs)}{' '}
                      <span style={{ fontSize: 11, color: '#64748b' }}>
                        {acc.closingBalanceSide === 'DEBIT' ? 'Dr' : 'Cr'}
                      </span>
                    </td>
                    <td>
                      <span className={`erp-badge ${acc.isActive ? 'erp-badge-emerald' : 'erp-badge-amber'}`}>
                        {acc.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {acc.isPostable && (
                          <Link
                            to={`/finance/general-ledger?accountId=${acc.id}`}
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 10px' }}
                            title="View General Ledger"
                          >
                            <EyeIcon size={13} />
                          </Link>
                        )}
                        <button
                          type="button"
                          className="erp-btn erp-btn-secondary"
                          style={{ padding: '4px 10px' }}
                          onClick={() => openEditAccount(acc)}
                          title="Edit Account"
                        >
                          <EditIcon size={13} />
                        </button>
                        {!acc.isSystem && (
                          <button
                            type="button"
                            className="erp-btn erp-btn-secondary"
                            style={{ padding: '4px 10px', color: '#dc2626' }}
                            onClick={() => handleDelete(acc)}
                            title="Archive Unused Account"
                          >
                            <TrashIcon size={13} />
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

      {/* Account Create/Edit Modal */}
      {showAccModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>
                    {editing ? `Edit Account (${editing.code})` : 'Create Ledger Account'}
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                    Indian Schedule III Double-Entry Chart of Accounts
                  </p>
                </div>
                <button type="button" className="erp-modal-close" onClick={() => setShowAccModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveAccount} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Code *</label>
                        <input
                          className="hrm-form-control"
                          required
                          disabled={Boolean(editing)}
                          value={accForm.code}
                          onChange={(e) => setAccForm({ ...accForm, code: e.target.value })}
                          placeholder="e.g. 5360"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={accForm.name}
                          onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
                          placeholder="e.g. Cloud Hosting Expenses"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Account Group *</label>
                        <select
                          className="hrm-form-control"
                          required
                          value={accForm.groupId}
                          onChange={(e) => handleGroupChange(e.target.value)}
                        >
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.code} - {g.name} ({g.classification})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Parent Subaccount</label>
                        <select
                          className="hrm-form-control"
                          value={accForm.parentId}
                          onChange={(e) => setAccForm({ ...accForm, parentId: e.target.value })}
                        >
                          <option value="">Top-Level Account</option>
                          {accounts
                            .filter((a) => a.id !== editing?.id)
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.code} - {a.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Classification</label>
                        <input className="hrm-form-control" disabled value={accForm.classification} />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Debit / Credit Nature</label>
                        <select
                          className="hrm-form-control"
                          disabled={Boolean(editing)}
                          value={accForm.normalBalance}
                          onChange={(e) => setAccForm({ ...accForm, normalBalance: e.target.value as FinBalanceSide })}
                        >
                          <option value="DEBIT">DEBIT</option>
                          <option value="CREDIT">CREDIT</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Default Branch (Optional)</label>
                        <select
                          className="hrm-form-control"
                          value={accForm.branchId}
                          onChange={(e) => setAccForm({ ...accForm, branchId: e.target.value })}
                        >
                          <option value="">Shared Across Branches</option>
                          {(lookups?.branches || []).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.code} - {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Default Cost Centre</label>
                        <select
                          className="hrm-form-control"
                          value={accForm.costCenterId}
                          onChange={(e) => setAccForm({ ...accForm, costCenterId: e.target.value })}
                        >
                          <option value="">None</option>
                          {(lookups?.costCenters || []).map((cc) => (
                            <option key={cc.id} value={cc.id}>
                              {cc.code} - {cc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={accForm.isPostable}
                          onChange={(e) => setAccForm({ ...accForm, isPostable: e.target.checked })}
                        />
                        <span>Allow Direct Journal Postings (Leaf Account)</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={accForm.isActive}
                          onChange={(e) => setAccForm({ ...accForm, isActive: e.target.checked })}
                        />
                        <span>Active Status</span>
                      </label>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowAccModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Group Create Modal */}
      {showGroupModal &&
        createPortal(
          <div className="hrm-modal-overlay" role="dialog" aria-modal="true">
            <div className="hrm-modal">
              <div className="hrm-profile-header">
                <h2 style={{ margin: 0, fontSize: 18 }}>New Account Group</h2>
                <button type="button" className="erp-modal-close" onClick={() => setShowGroupModal(false)}>
                  <XIcon size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveGroup} className="hrm-edit-form">
                <div className="hrm-edit-body">
                  {modalError && <div className="hrm-modal-error">{modalError}</div>}
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Group Code *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={grpForm.code}
                          onChange={(e) => setGrpForm({ ...grpForm, code: e.target.value })}
                          placeholder="e.g. GRP-TECH-EXP"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Group Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={grpForm.name}
                          onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Classification *</label>
                        <select
                          className="hrm-form-control"
                          value={grpForm.classification}
                          onChange={(e) => {
                            const cls = e.target.value as FinClassification;
                            setGrpForm({
                              ...grpForm,
                              classification: cls,
                              normalBalance: cls === 'ASSET' || cls === 'EXPENSE' ? 'DEBIT' : 'CREDIT',
                            });
                          }}
                        >
                          {CLASSIFICATIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Schedule III Reference</label>
                        <input
                          className="hrm-form-control"
                          value={grpForm.scheduleRef}
                          onChange={(e) => setGrpForm({ ...grpForm, scheduleRef: e.target.value })}
                          placeholder="e.g. Schedule III - Other Expenses"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hrm-edit-footer">
                  <button type="button" className="erp-btn erp-btn-secondary" onClick={() => setShowGroupModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Create Group'}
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
                <button type="button" className="hrm-toast-close" onClick={() => setError(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
            {success && (
              <div className="hrm-toast is-success" role="status">
                <span>{success}</span>
                <button type="button" className="hrm-toast-close" onClick={() => setSuccess(null)}>
                  <XIcon size={14} />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </FinanceLayout>
  );
};
