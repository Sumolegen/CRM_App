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
    <InventoryLayout
      title={title}
      subtitle={`Scheduled for ${phase} — PostgreSQL tables & RBAC permissions are provisioned`}
    >
      <div className="erp-card" style={{ padding: 28, background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <span className="erp-badge erp-badge-emerald">{phase}</span>
          <span className="erp-badge erp-badge-blue" style={{ gap: 6 }}>
            <ClockIcon size={12} /> Schema Ready & Queued
          </span>
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: 20, color: '#062E03' }}>{title}</h2>
        <p style={{ margin: '0 0 18px', color: '#475569', fontSize: 14 }}>{description}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 22 }}>
          {capabilities.map((cap) => (
            <div
              key={cap}
              style={{
                padding: '10px 14px',
                background: '#F4FAF6',
                borderRadius: 10,
                border: '1px solid rgba(16,185,129,0.2)',
                fontSize: 13,
                fontWeight: 600,
                color: '#065F46',
              }}
            >
              {cap}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/inventory" className="erp-btn erp-btn-primary">
            Back to Inventory Dashboard <ArrowRightIcon size={14} />
          </Link>
          <Link to="/inventory/products" className="erp-btn erp-btn-secondary">
            Manage Products Catalog
          </Link>
        </div>
      </div>
    </InventoryLayout>
  );
};
