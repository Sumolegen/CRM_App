import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  INV_PERMISSION_DEFINITIONS,
  INV_ROLE_PERMISSION_MATRIX,
  InvRoleName,
} from './inv-rbac';

@Injectable()
export class InvRbacSeedService implements OnModuleInit {
  private readonly logger = new Logger(InvRbacSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    this.ensureRbacSeeded().catch((err) =>
      this.logger.warn(`Deferred Inventory RBAC seeding notice: ${err?.message}`),
    );
  }

  async ensureRbacSeeded() {
    const roleDescriptions: Record<string, string> = {
      [InvRoleName.INVENTORY_MANAGER]: 'Inventory Manager overseeing catalog, warehouses, stock approvals & valuation',
      [InvRoleName.STOREKEEPER]: 'Storekeeper managing inward GRNs, outward dispatch, transfers & physical stock counts',
      [InvRoleName.PURCHASE_MANAGER]: 'Purchase Manager handling suppliers, requisitions, POs, GRNs & purchase returns',
      [InvRoleName.SALES_MANAGER]: 'Sales Manager handling customers, sales orders, delivery challans & sales returns',
      [InvRoleName.ACCOUNTANT]: 'Accountant handling purchase/sales invoices, GST compliance & valuation reports',
      [InvRoleName.VIEWER]: 'Read-only Inventory viewer',
    };

    const permMap = new Map<string, string>();
    for (const def of INV_PERMISSION_DEFINITIONS) {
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

      const allowed = INV_ROLE_PERMISSION_MATRIX[roleName] || [];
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
