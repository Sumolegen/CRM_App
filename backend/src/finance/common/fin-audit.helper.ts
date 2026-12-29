import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class FinAuditHelper {
  private readonly logger = new Logger(FinAuditHelper.name);

  constructor(private readonly prisma: PrismaService) {}

  async logFinancialEvent(params: {
    action: string;
    transactionType: string;
    transactionNumber?: string | null;
    entityId?: string | null;
    user?: any;
    workspaceId?: string | null;
    previousValues?: Record<string, any> | null;
    updatedValues?: Record<string, any> | null;
    approvalInfo?: Record<string, any> | null;
    reversalReference?: string | null;
    ipAddress?: string | null;
    tx?: any;
  }) {
    const db = params.tx || this.prisma;
    const userId = params.user?.id ?? params.user?.userId ?? null;
    const userEmail = params.user?.email ?? null;
    const userName = params.user?.name ?? null;
    const workspaceId =
      params.workspaceId ?? params.user?.activeWorkspaceId ?? null;

    try {
      await db.finAuditLog.create({
        data: {
          userId,
          userEmail,
          userName,
          action: params.action,
          transactionType: params.transactionType,
          transactionNumber: params.transactionNumber ?? null,
          entityId: params.entityId ?? null,
          previousValues: params.previousValues ?? {},
          updatedValues: params.updatedValues ?? {},
          ipAddress: params.ipAddress ?? null,
          approvalInfo: params.approvalInfo ?? {},
          reversalReference: params.reversalReference ?? null,
          workspaceId,
        },
      });
    } catch (err: any) {
      this.logger.warn(
        `Non-blocking FinAuditLog warning (${params.action} ${params.transactionType}): ${err?.message}`,
      );
    }

    if (!params.tx) {
      try {
        await this.prisma.auditLog.create({
          data: {
            action: params.action,
            entityType: `FIN_${params.transactionType}`,
            entityId: params.entityId ?? null,
            entityName: params.transactionNumber ?? null,
            userId,
            userEmail,
            userName,
            workspaceId,
            details: params.updatedValues ?? {},
            ipAddress: params.ipAddress ?? null,
            status: 'SUCCESS',
          },
        });
      } catch {
        // Do not block primary accounting commit on secondary mirror log
      }
    }
  }
}
