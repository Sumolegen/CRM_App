import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  HRM_PERMISSION_DEFINITIONS,
  HrmRoleName,
  ROLE_PERMISSION_MATRIX,
} from './hrm-rbac';

@Injectable()
export class HrmRbacSeedService implements OnModuleInit {
  private readonly logger = new Logger(HrmRbacSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    // Non-blocking seed on startup so DB pool startup stays resilient
    this.ensureRbacSeeded().catch((err) =>
      this.logger.warn(`Deferred HRM RBAC seeding warning: ${err?.message}`),
    );
  }

  async ensureRbacSeeded() {
    const roleDescriptions: Record<string, string> = {
      [HrmRoleName.SUPER_ADMIN]: 'Super Administrator with full CRM & Indian HRMS configuration control',
      [HrmRoleName.HR_ADMIN]: 'HR Administrator managing full employee lifecycle, onboarding, exit, leave & attendance',
      [HrmRoleName.HR_EXECUTIVE]: 'HR Executive managing recruitment, onboarding, attendance & operations',
      [HrmRoleName.PAYROLL_ADMIN]: 'Payroll Administrator managing CTC structures, monthly payroll, TDS, and challans',
      [HrmRoleName.DEPARTMENT_MANAGER]: 'Department Manager with team attendance, leave, and appraisal oversight',
      [HrmRoleName.EMPLOYEE]: 'Employee Self-Service role restricted to own profile, leave, attendance, tax & payslips',
      [HrmRoleName.COMPLIANCE_OFFICER]: 'Statutory Compliance Officer managing EPF, ESI, PT, LWF, POSH, Min Wages & filings',
    };

    const permMap = new Map<string, string>();
    for (const def of HRM_PERMISSION_DEFINITIONS) {
      const p = await this.prisma.permission.upsert({
        where: { name: def.name },
        update: {
          action: def.action,
          resource: def.resource,
          description: def.description,
        },
        create: def,
      });
      permMap.set(def.name, p.id);
    }

    for (const [roleName, description] of Object.entries(roleDescriptions)) {
      const role = await this.prisma.role.upsert({
        where: { name: roleName },
        update: { description },
        create: {
          name: roleName,
          description,
          isSystem: true,
        },
      });

      const allowed = ROLE_PERMISSION_MATRIX[roleName] || [];
      const targetPermNames = allowed.includes('*')
        ? Array.from(permMap.keys())
        : allowed;

      for (const permName of targetPermNames) {
        const permissionId = permMap.get(permName);
        if (!permissionId) continue;
        await this.prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId,
          },
        });
      }
    }

    return {
      rolesSeeded: Object.keys(roleDescriptions).length,
      permissionsSeeded: permMap.size,
    };
  }
}
