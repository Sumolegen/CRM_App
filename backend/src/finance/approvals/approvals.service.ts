import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FinAuditHelper, FinBootstrapService } from '../common';
import { UpsertApprovalRuleDto } from './dto/approvals.dto';

const DEFAULT_WORKFLOW_RULES = [
  { entityType: 'JOURNAL', requireApproval: true, thresholdAmount: 50000, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'SUPPLIER_PAYMENT', requireApproval: true, thresholdAmount: 100000, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'EXPENSE', requireApproval: true, thresholdAmount: 0, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'EXPENSE_CLAIM', requireApproval: true, thresholdAmount: 0, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'ASSET_DISPOSAL', requireApproval: true, thresholdAmount: 0, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'BUDGET', requireApproval: true, thresholdAmount: 0, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
  { entityType: 'PERIOD_REOPEN', requireApproval: true, thresholdAmount: 0, enforceMakerCheck: true, approverRoleName: 'FINANCE_MANAGER' },
];

@Injectable()
export class FinApprovalsService {
  private seeded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
  ) {}

  private async ensureDefaultRules(workspaceId?: string | null) {
    if (this.seeded) return;
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    const count = await this.prisma.finApprovalWorkflowRule.count();
    if (count === 0) {
      for (const r of DEFAULT_WORKFLOW_RULES) {
        await this.prisma.finApprovalWorkflowRule.upsert({
          where: { entityType: r.entityType },
          update: {},
          create: { ...r, workspaceId: workspaceId ?? null },
        });
      }
    }
    this.seeded = true;
  }

  async listRules(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRules(ws);
    const data = await this.prisma.finApprovalWorkflowRule.findMany({
      orderBy: { entityType: 'asc' },
    });
    return { data };
  }

  async upsertRule(dto: UpsertApprovalRuleDto, user?: any) {
    const saved = await this.prisma.finApprovalWorkflowRule.upsert({
      where: { entityType: dto.entityType },
      update: {
        requireApproval: dto.requireApproval ?? true,
        thresholdAmount: dto.thresholdAmount ?? 0,
        enforceMakerCheck: dto.enforceMakerCheck ?? true,
        approverRoleName: dto.approverRoleName || 'FINANCE_MANAGER',
        isActive: dto.isActive ?? true,
      },
      create: {
        entityType: dto.entityType,
        requireApproval: dto.requireApproval ?? true,
        thresholdAmount: dto.thresholdAmount ?? 0,
        enforceMakerCheck: dto.enforceMakerCheck ?? true,
        approverRoleName: dto.approverRoleName || 'FINANCE_MANAGER',
        isActive: dto.isActive ?? true,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'UPSERT_APPROVAL_RULE',
      transactionType: 'APPROVAL_RULE',
      transactionNumber: saved.entityType,
      entityId: saved.id,
      user,
      updatedValues: {
        requireApproval: saved.requireApproval,
        thresholdAmount: saved.thresholdAmount,
        enforceMakerCheck: saved.enforceMakerCheck,
      },
    });

    return saved;
  }

  async listRequests(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.entityType && query.entityType !== 'ALL') where.entityType = query.entityType;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const data = await this.prisma.finApprovalRequest.findMany({
      where,
      orderBy: { requestedAt: 'desc' },
      take: 250,
    });
    return { data };
  }
}
