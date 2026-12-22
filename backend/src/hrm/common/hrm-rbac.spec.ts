import { describe, it, expect } from 'vitest';
import { hasHrmPermission, isSelfServiceOnlyRole, isManagerScopedRole } from './hrm-rbac';

describe('HRMS Role-Based Access Control (Module 25)', () => {
  it('grants SUPER_ADMIN and existing CRM ADMIN full HRMS permissions', () => {
    expect(hasHrmPermission({ role: { name: 'SUPER_ADMIN' } }, 'hrm.payroll:approve')).toBe(true);
    expect(hasHrmPermission({ role: { name: 'ADMIN' } }, 'hrm.posh:ic_access')).toBe(true);
  });

  it('enforces separation of duties across HR_ADMIN, PAYROLL_ADMIN, COMPLIANCE_OFFICER, and EMPLOYEE', () => {
    const hrAdmin = { role: { name: 'HR_ADMIN' } };
    const payrollAdmin = { role: { name: 'PAYROLL_ADMIN' } };
    const complianceOfficer = { role: { name: 'COMPLIANCE_OFFICER' } };
    const employee = { role: { name: 'EMPLOYEE' } };

    expect(hasHrmPermission(hrAdmin, 'hrm.employees:write')).toBe(true);
    expect(hasHrmPermission(hrAdmin, 'hrm.payroll:approve')).toBe(false);

    expect(hasHrmPermission(payrollAdmin, 'hrm.payroll:approve')).toBe(true);
    expect(hasHrmPermission(payrollAdmin, 'hrm.maternity:manage')).toBe(false);

    expect(hasHrmPermission(complianceOfficer, 'hrm.compliance:manage')).toBe(true);
    expect(hasHrmPermission(complianceOfficer, 'hrm.posh:ic_access')).toBe(true);
    expect(hasHrmPermission(complianceOfficer, 'hrm.payroll:process')).toBe(false);

    expect(hasHrmPermission(employee, 'hrm.leave:apply')).toBe(true);
    expect(hasHrmPermission(employee, 'hrm.employees:write')).toBe(false);
    expect(hasHrmPermission(employee, 'hrm.posh:ic_access')).toBe(false);
  });

  it('identifies self-service and manager-scoped roles accurately', () => {
    expect(isSelfServiceOnlyRole({ role: { name: 'EMPLOYEE' } })).toBe(true);
    expect(isSelfServiceOnlyRole({ role: { name: 'SALES_REP' } })).toBe(true);
    expect(isManagerScopedRole({ role: { name: 'DEPARTMENT_MANAGER' } })).toBe(true);
    expect(isManagerScopedRole({ role: { name: 'MANAGER' } })).toBe(true);
  });
});
