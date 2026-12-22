export enum HrmRoleName {
  SUPER_ADMIN = 'SUPER_ADMIN',
  HR_ADMIN = 'HR_ADMIN',
  HR_EXECUTIVE = 'HR_EXECUTIVE',
  PAYROLL_ADMIN = 'PAYROLL_ADMIN',
  DEPARTMENT_MANAGER = 'DEPARTMENT_MANAGER',
  EMPLOYEE = 'EMPLOYEE',
  COMPLIANCE_OFFICER = 'COMPLIANCE_OFFICER',
}

export const HRM_PERMISSION_DEFINITIONS = [
  { name: 'hrm.dashboard:read', action: 'READ', resource: 'HRM_DASHBOARD', description: 'View HR dashboard and workforce metrics' },
  { name: 'hrm.employees:read', action: 'READ', resource: 'HRM_EMPLOYEES', description: 'View employee profiles' },
  { name: 'hrm.employees:write', action: 'UPDATE', resource: 'HRM_EMPLOYEES', description: 'Create and update employees' },
  { name: 'hrm.employees:delete', action: 'DELETE', resource: 'HRM_EMPLOYEES', description: 'Soft-delete or terminate employees' },
  { name: 'hrm.statutory_pii:read', action: 'READ', resource: 'HRM_PII', description: 'Access masked/authorized statutory identifiers (PAN/Aadhaar/Bank)' },
  { name: 'hrm.statutory_pii:write', action: 'UPDATE', resource: 'HRM_PII', description: 'Update employee statutory KYC details' },
  { name: 'hrm.org:manage', action: 'MANAGE', resource: 'HRM_ORG', description: 'Manage branches, departments, designations, locations, cost centers' },
  { name: 'hrm.attendance:read', action: 'READ', resource: 'HRM_ATTENDANCE', description: 'View attendance and shift rosters' },
  { name: 'hrm.attendance:manage', action: 'MANAGE', resource: 'HRM_ATTENDANCE', description: 'Manage attendance, biometric logs and overtime' },
  { name: 'hrm.attendance:approve', action: 'UPDATE', resource: 'HRM_ATTENDANCE', description: 'Approve regularization and overtime' },
  { name: 'hrm.leave:read', action: 'READ', resource: 'HRM_LEAVE', description: 'View leave requests and balances' },
  { name: 'hrm.leave:apply', action: 'CREATE', resource: 'HRM_LEAVE', description: 'Apply or cancel leave requests' },
  { name: 'hrm.leave:approve', action: 'UPDATE', resource: 'HRM_LEAVE', description: 'Approve or reject leave requests' },
  { name: 'hrm.payroll:read', action: 'READ', resource: 'HRM_PAYROLL', description: 'View payroll runs and payslips' },
  { name: 'hrm.payroll:process', action: 'CREATE', resource: 'HRM_PAYROLL', description: 'Process payroll and salary structures' },
  { name: 'hrm.payroll:approve', action: 'UPDATE', resource: 'HRM_PAYROLL', description: 'Approve, lock, and release payroll payments' },
  { name: 'hrm.statutory_rules:read', action: 'READ', resource: 'HRM_STATUTORY_RULES', description: 'Read Central Statutory Rule Engine rules' },
  { name: 'hrm.statutory_rules:manage', action: 'MANAGE', resource: 'HRM_STATUTORY_RULES', description: 'Create, version, and approve statutory rules' },
  { name: 'hrm.compliance:read', action: 'READ', resource: 'HRM_COMPLIANCE', description: 'View PF/ESI/PT/LWF/Compliance dashboard and challans' },
  { name: 'hrm.compliance:manage', action: 'MANAGE', resource: 'HRM_COMPLIANCE', description: 'Record statutory challans, returns, and filings' },
  { name: 'hrm.tax:read', action: 'READ', resource: 'HRM_TAX', description: 'View TDS declarations and Form 16 calculations' },
  { name: 'hrm.tax:manage', action: 'MANAGE', resource: 'HRM_TAX', description: 'Verify tax declarations and compute monthly TDS' },
  { name: 'hrm.gratuity:manage', action: 'MANAGE', resource: 'HRM_GRATUITY', description: 'Manage gratuity and bonus calculations' },
  { name: 'hrm.min_wages:manage', action: 'MANAGE', resource: 'HRM_MIN_WAGES', description: 'Audit and manage minimum wage compliance' },
  { name: 'hrm.maternity:read', action: 'READ', resource: 'HRM_MATERNITY', description: 'Access restricted maternity benefit cases' },
  { name: 'hrm.maternity:manage', action: 'MANAGE', resource: 'HRM_MATERNITY', description: 'Manage maternity applications and payouts' },
  { name: 'hrm.posh:ic_access', action: 'MANAGE', resource: 'HRM_POSH', description: 'Restricted POSH Internal Committee access' },
  { name: 'hrm.exit:manage', action: 'MANAGE', resource: 'HRM_EXIT', description: 'Manage resignations and Full & Final Settlements' },
  { name: 'hrm.recruitment:manage', action: 'MANAGE', resource: 'HRM_RECRUITMENT', description: 'Manage jobs, candidates, interviews, offers, onboarding' },
  { name: 'hrm.performance:manage', action: 'MANAGE', resource: 'HRM_PERFORMANCE', description: 'Manage goals, KPIs, appraisals and training' },
  { name: 'hrm.reports:export', action: 'READ', resource: 'HRM_REPORTS', description: 'Export HR, payroll, and statutory reports' },
] as const;

export type HrmPermissionName = (typeof HRM_PERMISSION_DEFINITIONS)[number]['name'];

/**
 * Maps both the 7 Indian HRMS roles and existing CRM roles (ADMIN, MANAGER, SALES_REP)
 * so existing CRM logins work seamlessly without breaking anything.
 */
export const ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  // System Super Admins (full access)
  ADMIN: ['*'],
  SUPER_ADMIN: ['*'],

  HR_ADMIN: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.employees:write',
    'hrm.employees:delete',
    'hrm.statutory_pii:read',
    'hrm.statutory_pii:write',
    'hrm.org:manage',
    'hrm.attendance:read',
    'hrm.attendance:manage',
    'hrm.attendance:approve',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.leave:approve',
    'hrm.payroll:read',
    'hrm.statutory_rules:read',
    'hrm.compliance:read',
    'hrm.tax:read',
    'hrm.gratuity:manage',
    'hrm.min_wages:manage',
    'hrm.maternity:read',
    'hrm.maternity:manage',
    'hrm.exit:manage',
    'hrm.recruitment:manage',
    'hrm.performance:manage',
    'hrm.reports:export',
  ],

  HR_EXECUTIVE: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.employees:write',
    'hrm.attendance:read',
    'hrm.attendance:manage',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.leave:approve',
    'hrm.recruitment:manage',
    'hrm.performance:manage',
    'hrm.exit:manage',
    'hrm.reports:export',
  ],

  PAYROLL_ADMIN: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.statutory_pii:read',
    'hrm.statutory_pii:write',
    'hrm.attendance:read',
    'hrm.leave:read',
    'hrm.payroll:read',
    'hrm.payroll:process',
    'hrm.payroll:approve',
    'hrm.statutory_rules:read',
    'hrm.statutory_rules:manage',
    'hrm.compliance:read',
    'hrm.compliance:manage',
    'hrm.tax:read',
    'hrm.tax:manage',
    'hrm.gratuity:manage',
    'hrm.min_wages:manage',
    'hrm.exit:manage',
    'hrm.reports:export',
  ],

  COMPLIANCE_OFFICER: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.statutory_pii:read',
    'hrm.attendance:read',
    'hrm.payroll:read',
    'hrm.statutory_rules:read',
    'hrm.statutory_rules:manage',
    'hrm.compliance:read',
    'hrm.compliance:manage',
    'hrm.tax:read',
    'hrm.gratuity:manage',
    'hrm.min_wages:manage',
    'hrm.maternity:read',
    'hrm.posh:ic_access',
    'hrm.reports:export',
  ],

  DEPARTMENT_MANAGER: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.attendance:read',
    'hrm.attendance:approve',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.leave:approve',
    'hrm.payroll:read',
    'hrm.performance:manage',
    'hrm.recruitment:manage',
  ],

  // Existing CRM Manager maps to Department Manager level in HRM
  MANAGER: [
    'hrm.dashboard:read',
    'hrm.employees:read',
    'hrm.attendance:read',
    'hrm.attendance:approve',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.leave:approve',
    'hrm.performance:manage',
  ],

  EMPLOYEE: [
    'hrm.employees:read',
    'hrm.attendance:read',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.payroll:read',
    'hrm.tax:read',
  ],

  // Existing CRM Rep maps to Employee self-service level in HRM
  SALES_REP: [
    'hrm.employees:read',
    'hrm.attendance:read',
    'hrm.leave:read',
    'hrm.leave:apply',
    'hrm.payroll:read',
    'hrm.tax:read',
  ],
};

export function hasHrmPermission(user: any, permission: string): boolean {
  if (!user) return false;
  const roleName: string = String(user.role?.name || user.role || 'EMPLOYEE').toUpperCase();
  if (roleName === 'ADMIN' || roleName === 'SUPER_ADMIN') return true;

  // 1. Check DB-persisted RolePermission grants loaded by JwtStrategy
  const dbPermissions: string[] = Array.isArray(user.role?.permissions)
    ? user.role.permissions.map((rp: any) => rp?.permission?.name).filter(Boolean)
    : [];
  if (dbPermissions.includes('*') || dbPermissions.includes(permission)) {
    return true;
  }

  // 2. Fallback to built-in matrix for default role mapping
  const matrixPerms = ROLE_PERMISSION_MATRIX[roleName] || ROLE_PERMISSION_MATRIX.EMPLOYEE;
  return matrixPerms.includes('*') || matrixPerms.includes(permission);
}

export function isSelfServiceOnlyRole(user: any): boolean {
  const roleName = String(user?.role?.name || user?.role || 'EMPLOYEE').toUpperCase();
  return roleName === 'EMPLOYEE' || roleName === 'SALES_REP';
}

export function isManagerScopedRole(user: any): boolean {
  const roleName = String(user?.role?.name || user?.role || '').toUpperCase();
  return roleName === 'DEPARTMENT_MANAGER' || roleName === 'MANAGER';
}
