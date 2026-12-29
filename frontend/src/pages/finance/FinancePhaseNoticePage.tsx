import React from 'react';
import { Link } from 'react-router-dom';
import { FinanceLayout } from './FinanceLayout';
import { ArrowRightIcon } from '../../components/common/Icons';

export const FinancePhaseNoticePage: React.FC<{
  title: string;
  phaseLabel: string;
  description: string;
}> = ({ title, phaseLabel, description }) => {
  return (
    <FinanceLayout title={title} subtitle={`Finance & Accounting • ${phaseLabel}`}>
      <div className="erp-card" style={{ padding: 32 }}>
        <span className="erp-badge erp-badge-blue" style={{ marginBottom: 12, display: 'inline-block' }}>
          {phaseLabel}
        </span>
        <h2 style={{ margin: '6px 0 10px', fontSize: 20 }}>{title}</h2>
        <p style={{ margin: '0 0 20px', color: '#475569', maxWidth: 680 }}>{description}</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/finance" className="erp-btn erp-btn-primary">
            <span>Go to Finance Dashboard</span>
            <ArrowRightIcon size={14} />
          </Link>
          <Link to="/finance/journals" className="erp-btn erp-btn-secondary">
            <span>Double-Entry Journals</span>
          </Link>
          <Link to="/finance/trial-balance" className="erp-btn erp-btn-secondary">
            <span>Trial Balance</span>
          </Link>
        </div>
      </div>
    </FinanceLayout>
  );
};
