import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class InvAuditHelper {
  private readonly logger = new Logger(InvAuditHelper.name);

  constructor(private readonly prisma: PrismaService) {}

  async logAction(params: {
    action: string;
    entityType: string;
    entityId?: string | null;
    entityName?: string | null;
    user?: any;
    workspaceId?: string | null;
    details?: Record<string, any>;
    status?: 'SUCCESS' | 'FAILURE' | 'WARNING';
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId ?? null,
          entityName: params.entityName ?? null,
          userId: params.user?.id ?? params.user?.userId ?? null,
          userEmail: params.user?.email ?? null,
          userName: params.user?.name ?? null,
          workspaceId:
            params.workspaceId ?? params.user?.activeWorkspaceId ?? null,
          details: params.details ?? {},
          status: params.status ?? 'SUCCESS',
        },
      });
    } catch (err: any) {
      this.logger.warn(
        `Non-blocking audit log warning (${params.action} ${params.entityType}): ${err?.message}`,
      );
    }
  }
}
