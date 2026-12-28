import React from 'react';
import { Link } from 'react-router-dom';
import { InventoryLayout } from './InventoryLayout';
import { ArrowRightIcon, ClockIcon } from '../../components/common/Icons';

interface InventoryPhaseNoticePageProps {
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
}

export const InventoryPhaseNoticePage: React.FC<InventoryPhaseNoticePageProps> = ({
  title,
  phase,
  description,
  capabilities,
}) => {
  return (
    <InventoryLayout title={title}>
      <div className="hrm-table-card">
        <div className="hrm-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="hrm-status-pill is-active">{phase}</span>
            <span className="hrm-type-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ClockIcon size={12} /> Schema Ready &amp; Queued
            </span>
          </div>
        </div>
        <div style={{ padding: 24 }}>
          <p className="hrm-lifecycle-note" style={{ marginTop: 0, marginBottom: 18 }}>
            {description}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 10,
              marginBottom: 22,
            }}
          >
            {capabilities.map((cap) => (
              <div
                key={cap}
                style={{
                  padding: '10px 14px',
                  background: '#f0fdf4',
                  borderRadius: 10,
                  border: '1px solid rgba(16, 185, 129, 0.22)',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#065f46',
                }}
              >
                {cap}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/inventory" className="erp-btn erp-btn-primary">
              <span>Back to Inventory Dashboard</span>
              <ArrowRightIcon size={14} />
            </Link>
            <Link to="/inventory/products" className="erp-btn erp-btn-secondary">
              <span>Manage Products Catalog</span>
            </Link>
          </div>
        </div>
      </div>
    </InventoryLayout>
  );
};
