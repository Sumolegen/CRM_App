import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FIN_PERMISSION_DEFINITIONS,
  FIN_ROLE_PERMISSION_MATRIX,
  FinRoleName,
} from './fin-rbac';

@Injectable()
export class FinRbacSeedService implements OnModuleInit {
  private readonly logger = new Logger(FinRbacSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    this.ensureRbacSeeded().catch((err) =>
      this.logger.warn(`Deferred Finance RBAC seeding notice: ${err?.message}`),
    );
  }

  async ensureRbacSeeded() {
    const roleDescriptions: Record<string, string> = {
      [FinRoleName.FINANCE_MANAGER]: 'Finance Manager: approvals, period controls, treasury, reporting & configuration',
      [FinRoleName.ACCOUNTANT]: 'Accountant: General Ledger, Chart of Accounts, Journal Entries, Vouchers & Statements',
      [FinRoleName.AP_EXECUTIVE]: 'Accounts Payable Executive: supplier invoices, payments, advances & payable ageing',
      [FinRoleName.AR_EXECUTIVE]: 'Accounts Receivable Executive: customer invoices, receipts & receivable ageing',
      [FinRoleName.TAX_EXECUTIVE]: 'Tax Executive: Indian GST, GSTR preparation, TDS/TCS rules, challans & returns',
      [FinRoleName.PAYROLL_ACCOUNTANT]: 'Payroll Accountant: HRM payroll accounting integration & statutory liability posting',
      [FinRoleName.AUDITOR]: 'Auditor: read-only access to all financial books, statements, vouchers & audit trail',
      [FinRoleName.MANAGEMENT]: 'Management: executive financial dashboards, budgets & financial statements',
    };

    const permMap = new Map<string, string>();
    for (const def of FIN_PERMISSION_DEFINITIONS) {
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

      const allowed = FIN_ROLE_PERMISSION_MATRIX[roleName] || [];
      for (const permName of allowed) {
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
  }
}
