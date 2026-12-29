export enum FinRoleName {
  SUPER_ADMIN = 'SUPER_ADMIN',
  FINANCE_MANAGER = 'FINANCE_MANAGER',
  ACCOUNTANT = 'ACCOUNTANT',
  AP_EXECUTIVE = 'ACCOUNTS_PAYABLE_EXECUTIVE',
  AR_EXECUTIVE = 'ACCOUNTS_RECEIVABLE_EXECUTIVE',
  TAX_EXECUTIVE = 'TAX_EXECUTIVE',
  PAYROLL_ACCOUNTANT = 'PAYROLL_ACCOUNTANT',
  AUDITOR = 'AUDITOR',
  MANAGEMENT = 'MANAGEMENT',
}

export const FIN_PERMISSION_DEFINITIONS = [
  { name: 'fin.dashboard:read', action: 'READ', resource: 'FIN_DASHBOARD', description: 'View Finance & Accounting dashboard and analytics' },
  { name: 'fin.coa:read', action: 'READ', resource: 'FIN_COA', description: 'View Chart of Accounts, account groups & cost centres' },
  { name: 'fin.coa:write', action: 'MANAGE', resource: 'FIN_COA', description: 'Create/edit Chart of Accounts and opening balances' },
  { name: 'fin.fiscal:read', action: 'READ', resource: 'FIN_FISCAL', description: 'View fiscal years and accounting periods' },
  { name: 'fin.fiscal:manage', action: 'MANAGE', resource: 'FIN_FISCAL', description: 'Create FYs, lock accounting periods & run year-end close' },
  { name: 'fin.fiscal:reopen', action: 'MANAGE', resource: 'FIN_FISCAL', description: 'Reopen locked accounting periods with audit reason' },
  { name: 'fin.journal:read', action: 'READ', resource: 'FIN_JOURNAL', description: 'View General Ledger and Journal Entries' },
  { name: 'fin.journal:create', action: 'CREATE', resource: 'FIN_JOURNAL', description: 'Create and edit draft Journal Entries' },
  { name: 'fin.journal:approve', action: 'UPDATE', resource: 'FIN_JOURNAL', description: 'Approve/reject pending Journal Entries (maker-checker)' },
  { name: 'fin.journal:post', action: 'MANAGE', resource: 'FIN_JOURNAL', description: 'Post balanced Journal Entries to the General Ledger' },
  { name: 'fin.journal:reverse', action: 'MANAGE', resource: 'FIN_JOURNAL', description: 'Create reversal entries for posted journals' },
  { name: 'fin.voucher:read', action: 'READ', resource: 'FIN_VOUCHER', description: 'View Payment, Receipt, Contra, Debit & Credit Vouchers' },
  { name: 'fin.voucher:create', action: 'CREATE', resource: 'FIN_VOUCHER', description: 'Create accounting voucher drafts' },
  { name: 'fin.voucher:approve', action: 'UPDATE', resource: 'FIN_VOUCHER', description: 'Approve pending accounting vouchers' },
  { name: 'fin.voucher:post', action: 'MANAGE', resource: 'FIN_VOUCHER', description: 'Post accounting vouchers to General Ledger' },
  { name: 'fin.voucher:reverse', action: 'MANAGE', resource: 'FIN_VOUCHER', description: 'Reverse posted vouchers' },
  { name: 'fin.ap:read', action: 'READ', resource: 'FIN_AP', description: 'View Accounts Payable, supplier ageing & payments' },
  { name: 'fin.ap:write', action: 'CREATE', resource: 'FIN_AP', description: 'Record supplier payments, advances & allocations' },
  { name: 'fin.ap:approve', action: 'UPDATE', resource: 'FIN_AP', description: 'Approve supplier payments & AP settlements' },
  { name: 'fin.ap:post', action: 'MANAGE', resource: 'FIN_AP', description: 'Post AP invoices & payments to General Ledger' },
  { name: 'fin.ar:read', action: 'READ', resource: 'FIN_AR', description: 'View Accounts Receivable, customer ageing & receipts' },
  { name: 'fin.ar:write', action: 'CREATE', resource: 'FIN_AR', description: 'Record customer receipts, advances & allocations' },
  { name: 'fin.ar:approve', action: 'UPDATE', resource: 'FIN_AR', description: 'Approve AR credit adjustments' },
  { name: 'fin.ar:post', action: 'MANAGE', resource: 'FIN_AR', description: 'Post AR invoices & receipts to General Ledger' },
  { name: 'fin.banking:read', action: 'READ', resource: 'FIN_BANKING', description: 'View masked bank accounts, cash accounts & transactions' },
  { name: 'fin.banking:write', action: 'CREATE', resource: 'FIN_BANKING', description: 'Manage bank/cash accounts, deposits, withdrawals & cheques' },
  { name: 'fin.banking:reconcile', action: 'MANAGE', resource: 'FIN_BANKING', description: 'Perform Bank Reconciliation Statement (BRS) matching' },
  { name: 'fin.banking:unmask', action: 'MANAGE', resource: 'FIN_BANKING', description: 'Reveal full decrypted bank account numbers' },
  { name: 'fin.tax:read', action: 'READ', resource: 'FIN_TAX', description: 'View GST, TDS, TCS transactions, GSTR & challan records' },
  { name: 'fin.tax:manage', action: 'MANAGE', resource: 'FIN_TAX', description: 'Record GST ITC/reconciliations, TDS deductions, challans & returns' },
  { name: 'fin.tax:configure', action: 'MANAGE', resource: 'FIN_TAX', description: 'Configure GST rates and effective-dated TDS/TCS rules' },
  { name: 'fin.expense:read', action: 'READ', resource: 'FIN_EXPENSE', description: 'View expenses and employee reimbursement claims' },
  { name: 'fin.expense:create', action: 'CREATE', resource: 'FIN_EXPENSE', description: 'Create expense entries and employee claims' },
  { name: 'fin.expense:approve', action: 'UPDATE', resource: 'FIN_EXPENSE', description: 'Approve employee claims and expense bills' },
  { name: 'fin.expense:post', action: 'MANAGE', resource: 'FIN_EXPENSE', description: 'Post approved expenses to General Ledger' },
  { name: 'fin.assets:read', action: 'READ', resource: 'FIN_ASSETS', description: 'View fixed assets register and depreciation schedules' },
  { name: 'fin.assets:manage', action: 'MANAGE', resource: 'FIN_ASSETS', description: 'Acquire, allocate, transfer and depreciate fixed assets' },
  { name: 'fin.assets:dispose', action: 'MANAGE', resource: 'FIN_ASSETS', description: 'Approve and post asset disposals / write-offs' },
  { name: 'fin.budget:read', action: 'READ', resource: 'FIN_BUDGET', description: 'View budgets and Budget vs Actual reports' },
  { name: 'fin.budget:write', action: 'CREATE', resource: 'FIN_BUDGET', description: 'Create and revise annual/department/branch budgets' },
  { name: 'fin.budget:approve', action: 'UPDATE', resource: 'FIN_BUDGET', description: 'Approve budgets' },
  { name: 'fin.integration:read', action: 'READ', resource: 'FIN_INTEGRATION', description: 'View pending HRM payroll & Inventory financial postings' },
  { name: 'fin.integration:post', action: 'MANAGE', resource: 'FIN_INTEGRATION', description: 'Post HRM payroll & Inventory valuation/invoices to GL' },
  { name: 'fin.reports:read', action: 'READ', resource: 'FIN_REPORTS', description: 'View Trial Balance, P&L, Balance Sheet & statutory reports' },
  { name: 'fin.reports:export', action: 'READ', resource: 'FIN_REPORTS', description: 'Export financial statements to CSV/Excel' },
  { name: 'fin.reports:print', action: 'READ', resource: 'FIN_REPORTS', description: 'Print financial statements & vouchers' },
  { name: 'fin.audit:read', action: 'READ', resource: 'FIN_AUDIT', description: 'View immutable financial audit trail' },
  { name: 'fin.settings:configure', action: 'MANAGE', resource: 'FIN_SETTINGS', description: 'Configure company tax IDs, control accounts, prefixes & workflows' },
] as const;

export const FIN_ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  ADMIN: ['*'],
  SUPER_ADMIN: ['*'],

  FINANCE_MANAGER: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.coa:write',
    'fin.fiscal:read', 'fin.fiscal:manage', 'fin.fiscal:reopen',
    'fin.journal:read', 'fin.journal:create', 'fin.journal:approve', 'fin.journal:post', 'fin.journal:reverse',
    'fin.voucher:read', 'fin.voucher:create', 'fin.voucher:approve', 'fin.voucher:post', 'fin.voucher:reverse',
    'fin.ap:read', 'fin.ap:write', 'fin.ap:approve', 'fin.ap:post',
    'fin.ar:read', 'fin.ar:write', 'fin.ar:approve', 'fin.ar:post',
    'fin.banking:read', 'fin.banking:write', 'fin.banking:reconcile', 'fin.banking:unmask',
    'fin.tax:read', 'fin.tax:manage', 'fin.tax:configure',
    'fin.expense:read', 'fin.expense:create', 'fin.expense:approve', 'fin.expense:post',
    'fin.assets:read', 'fin.assets:manage', 'fin.assets:dispose',
    'fin.budget:read', 'fin.budget:write', 'fin.budget:approve',
    'fin.integration:read', 'fin.integration:post',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
    'fin.audit:read',
    'fin.settings:configure',
  ],

  ACCOUNTANT: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.coa:write',
    'fin.fiscal:read',
    'fin.journal:read', 'fin.journal:create', 'fin.journal:post', 'fin.journal:reverse',
    'fin.voucher:read', 'fin.voucher:create', 'fin.voucher:post',
    'fin.ap:read', 'fin.ar:read',
    'fin.banking:read', 'fin.banking:write', 'fin.banking:reconcile',
    'fin.tax:read',
    'fin.expense:read', 'fin.expense:create', 'fin.expense:post',
    'fin.assets:read', 'fin.assets:manage',
    'fin.budget:read', 'fin.budget:write',
    'fin.integration:read', 'fin.integration:post',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
    'fin.audit:read',
  ],

  [FinRoleName.AP_EXECUTIVE]: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.fiscal:read',
    'fin.voucher:read', 'fin.voucher:create',
    'fin.ap:read', 'fin.ap:write', 'fin.ap:post',
    'fin.banking:read',
    'fin.expense:read', 'fin.expense:create',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
  ],

  [FinRoleName.AR_EXECUTIVE]: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.fiscal:read',
    'fin.voucher:read', 'fin.voucher:create',
    'fin.ar:read', 'fin.ar:write', 'fin.ar:post',
    'fin.banking:read',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
  ],

  [FinRoleName.TAX_EXECUTIVE]: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.fiscal:read',
    'fin.journal:read',
    'fin.tax:read', 'fin.tax:manage', 'fin.tax:configure',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
  ],

  [FinRoleName.PAYROLL_ACCOUNTANT]: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.fiscal:read',
    'fin.journal:read', 'fin.journal:create',
    'fin.expense:read', 'fin.expense:approve',
    'fin.integration:read', 'fin.integration:post',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
  ],

  [FinRoleName.AUDITOR]: [
    'fin.dashboard:read',
    'fin.coa:read',
    'fin.fiscal:read',
    'fin.journal:read',
    'fin.voucher:read',
    'fin.ap:read', 'fin.ar:read',
    'fin.banking:read',
    'fin.tax:read',
    'fin.expense:read',
    'fin.assets:read',
    'fin.budget:read',
    'fin.integration:read',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
    'fin.audit:read',
  ],

  [FinRoleName.MANAGEMENT]: [
    'fin.dashboard:read',
    'fin.coa:read',
    'fin.fiscal:read',
    'fin.journal:read',
    'fin.voucher:read',
    'fin.ap:read', 'fin.ar:read',
    'fin.banking:read',
    'fin.tax:read',
    'fin.expense:read', 'fin.expense:approve',
    'fin.assets:read',
    'fin.budget:read', 'fin.budget:approve',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
    'fin.audit:read',
  ],

  // Existing CRM Manager gets oversight & reporting read + budget/expense visibility
  MANAGER: [
    'fin.dashboard:read',
    'fin.coa:read', 'fin.fiscal:read',
    'fin.journal:read', 'fin.voucher:read',
    'fin.ap:read', 'fin.ar:read',
    'fin.banking:read', 'fin.tax:read',
    'fin.expense:read', 'fin.expense:approve',
    'fin.assets:read',
    'fin.budget:read', 'fin.budget:approve',
    'fin.reports:read', 'fin.reports:export', 'fin.reports:print',
  ],

  VIEWER: [
    'fin.dashboard:read',
    'fin.coa:read',
    'fin.fiscal:read',
    'fin.journal:read',
    'fin.voucher:read',
    'fin.reports:read',
  ],
};

export function hasFinPermission(user: any, permission: string): boolean {
  if (!user) return false;
  const roleName: string = String(user.role?.name || user.role || 'VIEWER').toUpperCase();
  if (roleName === 'ADMIN' || roleName === 'SUPER_ADMIN') return true;

  const dbPermissions: string[] = Array.isArray(user.role?.permissions)
    ? user.role.permissions.map((rp: any) => rp?.permission?.name).filter(Boolean)
    : [];
  if (dbPermissions.includes('*') || dbPermissions.includes(permission)) {
    return true;
  }

  const matrixPerms = FIN_ROLE_PERMISSION_MATRIX[roleName] || FIN_ROLE_PERMISSION_MATRIX.VIEWER;
  return matrixPerms.includes('*') || matrixPerms.includes(permission);
}
