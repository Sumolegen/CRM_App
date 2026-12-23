import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  CreateStatutoryRuleDto,
  CreateStatutoryRuleVersionDto,
  ResolveStatutoryRuleDto,
  StatutoryRuleQueryDto,
} from './dto/statutory-rule.dto';
import { INITIAL_INDIAN_STATUTORY_RULES } from './statutory-rules.seed';

@Injectable()
export class HrmStatutoryRulesService implements OnModuleInit {
  private readonly logger = new Logger(HrmStatutoryRulesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    this.seedDefaultRules().catch((err) =>
      this.logger.warn(`Deferred statutory rule seed notice: ${err?.message}`),
    );
  }

  async seedDefaultRules(workspaceId?: string) {
    let createdCount = 0;
    for (const seed of INITIAL_INDIAN_STATUTORY_RULES) {
      const existing = await this.prisma.hrmStatutoryRule.findUnique({
        where: {
          ruleCode_version: {
            ruleCode: seed.ruleCode,
            version: seed.version,
          },
        },
      });
      if (!existing) {
        await this.prisma.hrmStatutoryRule.create({
          data: {
            ...seed,
            workspaceId: workspaceId ?? null,
            approvedAt: new Date(),
          },
        });
        createdCount++;
      }
    }
    return {
      totalConfiguredDefaults: INITIAL_INDIAN_STATUTORY_RULES.length,
      newlySeeded: createdCount,
    };
  }

  async findAll(query?: StatutoryRuleQueryDto, currentUser?: any) {
    const where: any = {};
    if (query?.statutoryCategory) where.statutoryCategory = query.statutoryCategory;
    if (query?.state) where.state = query.state;
    if (query?.financialYear) where.financialYear = query.financialYear;
    if (query?.approvalStatus) where.approvalStatus = query.approvalStatus;
    if (query?.activeOnly === 'true') where.isActive = true;

    if (currentUser?.activeWorkspaceId) {
      where.OR = [
        { workspaceId: null },
        { workspaceId: currentUser.activeWorkspaceId },
      ];
    }

    const rules = await this.prisma.hrmStatutoryRule.findMany({
      where,
      orderBy: [
        { statutoryCategory: 'asc' },
        { state: 'asc' },
        { effectiveFrom: 'desc' },
        { version: 'desc' },
      ],
    });
    return { data: rules, meta: { total: rules.length } };
  }

  async findOne(id: string) {
    const rule = await this.prisma.hrmStatutoryRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException(`Statutory rule ${id} not found`);
    return rule;
  }

  /**
   * Resolves the highest-specificity, approved, active rule effective on `asOfDate`
   * for a statutory category, state, establishment type, employee category, or FY.
   * Never picks rules whose effectiveFrom > asOfDate or effectiveUntil < asOfDate,
   * guaranteeing historical payroll periods use historical rules!
   */
  async resolveRule(dto: ResolveStatutoryRuleDto, workspaceId?: string) {
    const targetDate = dto.asOfDate ? new Date(dto.asOfDate) : new Date();
    const candidates = await this.prisma.hrmStatutoryRule.findMany({
      where: {
        statutoryCategory: dto.statutoryCategory,
        approvalStatus: 'APPROVED',
        isActive: true,
        effectiveFrom: { lte: targetDate },
        AND: [
          {
            OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: targetDate } }],
          },
          ...(workspaceId
            ? [{ OR: [{ workspaceId: null }, { workspaceId }] }]
            : []),
        ],
      },
      orderBy: [{ version: 'desc' }, { effectiveFrom: 'desc' }],
    });

    if (!candidates.length) {
      return null;
    }

    const reqState = (dto.state || 'ALL').trim().toLowerCase();
    const reqEst = (dto.establishmentType || 'ALL').trim().toLowerCase();
    const reqEmpCat = (dto.employeeCategory || 'ALL').trim().toLowerCase();
    const reqSkill = (dto.skillCategory || '').trim().toLowerCase();
    const reqFy = (dto.financialYear || '').trim();

    const scored = candidates
      .filter((r) => {
        const rs = (r.state || 'ALL').toLowerCase();
        const re = (r.establishmentType || 'ALL').toLowerCase();
        const rc = (r.employeeCategory || 'ALL').toLowerCase();
        if (rs !== 'all' && rs !== reqState) return false;
        if (re !== 'all' && re !== reqEst) return false;
        if (rc !== 'all' && rc !== reqEmpCat) return false;
        if (reqFy && r.financialYear && r.financialYear !== reqFy) return false;
        if (
          reqSkill &&
          r.skillCategory &&
          r.skillCategory.toLowerCase() !== reqSkill
        ) {
          return false;
        }
        return true;
      })
      .map((r) => {
        let score = 0;
        if ((r.state || 'ALL').toLowerCase() === reqState && reqState !== 'all') score += 40;
        if ((r.establishmentType || 'ALL').toLowerCase() === reqEst && reqEst !== 'all') score += 20;
        if ((r.employeeCategory || 'ALL').toLowerCase() === reqEmpCat && reqEmpCat !== 'all') score += 15;
        if (reqSkill && r.skillCategory?.toLowerCase() === reqSkill) score += 15;
        if (reqFy && r.financialYear === reqFy) score += 10;
        if (r.workspaceId && workspaceId && r.workspaceId === workspaceId) score += 5;
        return { rule: r, score };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const fromDiff =
          new Date(b.rule.effectiveFrom).getTime() -
          new Date(a.rule.effectiveFrom).getTime();
        if (fromDiff !== 0) return fromDiff;
        return b.rule.version - a.rule.version;
      });

    return scored[0]?.rule || null;
  }

  /**
   * Resolves all Indian statutory rules needed for a payroll period at once
   * so the PayrollRun can freeze a deterministic snapshot JSON.
   */
  async resolvePayrollRuleBundle(params: {
    asOfDate: Date;
    state: string;
    financialYear: string;
    establishmentType?: string;
    workspaceId?: string;
  }) {
    const asOfDate = params.asOfDate.toISOString();
    const [epf, esi, pt, lwf, tdsNew, tdsOld, gratuity, bonus, overtime] =
      await Promise.all([
        this.resolveRule(
          { statutoryCategory: 'EPF', asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'ESI', asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'PT', state: params.state, asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'LWF', state: params.state, asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          {
            statutoryCategory: 'TDS_SLAB',
            employeeCategory: 'NEW_REGIME',
            financialYear: params.financialYear,
            asOfDate,
          },
          params.workspaceId,
        ),
        this.resolveRule(
          {
            statutoryCategory: 'TDS_SLAB',
            employeeCategory: 'OLD_REGIME',
            financialYear: params.financialYear,
            asOfDate,
          },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'GRATUITY', asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'BONUS', asOfDate },
          params.workspaceId,
        ),
        this.resolveRule(
          { statutoryCategory: 'OVERTIME', asOfDate },
          params.workspaceId,
        ),
      ]);

    return { epf, esi, pt, lwf, tdsNew, tdsOld, gratuity, bonus, overtime };
  }

  async create(dto: CreateStatutoryRuleDto, user?: any) {
    const latest = await this.prisma.hrmStatutoryRule.findFirst({
      where: { ruleCode: dto.ruleCode },
      orderBy: { version: 'desc' },
    });

    const nextVersion = latest ? latest.version + 1 : 1;

    const created = await this.prisma.hrmStatutoryRule.create({
      data: {
        ruleCode: dto.ruleCode.trim().toUpperCase(),
        ruleName: dto.ruleName,
        statutoryCategory: dto.statutoryCategory,
        state: dto.state || 'ALL',
        establishmentType: dto.establishmentType || 'ALL',
        employeeCategory: dto.employeeCategory || 'ALL',
        industry: dto.industry ?? null,
        skillCategory: dto.skillCategory ?? null,
        financialYear: dto.financialYear ?? null,
        contributionRateEmployee: dto.contributionRateEmployee ?? null,
        contributionRateEmployer: dto.contributionRateEmployer ?? null,
        epsRate: dto.epsRate ?? null,
        edliRate: dto.edliRate ?? null,
        adminChargeRate: dto.adminChargeRate ?? null,
        wageCeiling: dto.wageCeiling ?? null,
        minimumLimit: dto.minimumLimit ?? null,
        maximumLimit: dto.maximumLimit ?? null,
        slabs: dto.slabs ?? [],
        eligibilityConditions: dto.eligibilityConditions ?? {},
        formulaConfig: dto.formulaConfig ?? {},
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveUntil: dto.effectiveUntil ? new Date(dto.effectiveUntil) : null,
        governmentNotificationRef: dto.governmentNotificationRef ?? null,
        sourceUrl: dto.sourceUrl ?? null,
        notes: dto.notes ?? null,
        version: nextVersion,
        parentRuleId: latest?.id ?? null,
        approvalStatus: 'DRAFT',
        isActive: true,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_STATUTORY_RULE',
      entityId: created.id,
      entityName: `${created.ruleCode} v${created.version}`,
      user,
      details: { category: created.statutoryCategory, state: created.state },
    });

    return created;
  }

  /**
   * Creates a new rule version while keeping historical rule versions untouched
   * so historical payroll runs remain legally immutable.
   */
  async createNewVersion(
    id: string,
    dto: CreateStatutoryRuleVersionDto,
    user?: any,
  ) {
    const existing = await this.findOne(id);
    const newFrom = new Date(dto.effectiveFrom);

    if (
      existing.effectiveFrom &&
      newFrom.getTime() <= new Date(existing.effectiveFrom).getTime()
    ) {
      throw new BadRequestException(
        'New rule version effectiveFrom date must be after the prior version effectiveFrom date',
      );
    }

    const maxVer = await this.prisma.hrmStatutoryRule.findFirst({
      where: { ruleCode: existing.ruleCode },
      orderBy: { version: 'desc' },
    });

    const nextVersion = (maxVer?.version || existing.version) + 1;

    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.closePreviousVersion !== false && !existing.effectiveUntil) {
        const dayBefore = new Date(newFrom.getTime() - 1000);
        await tx.hrmStatutoryRule.update({
          where: { id: existing.id },
          data: { effectiveUntil: dayBefore },
        });
      }

      return tx.hrmStatutoryRule.create({
        data: {
          ruleCode: existing.ruleCode,
          ruleName: dto.ruleName ?? existing.ruleName,
          statutoryCategory: existing.statutoryCategory,
          state: existing.state,
          establishmentType: existing.establishmentType,
          employeeCategory: existing.employeeCategory,
          industry: existing.industry,
          skillCategory: existing.skillCategory,
          financialYear: existing.financialYear,
          contributionRateEmployee:
            dto.contributionRateEmployee ?? existing.contributionRateEmployee,
          contributionRateEmployer:
            dto.contributionRateEmployer ?? existing.contributionRateEmployer,
          epsRate: dto.epsRate ?? existing.epsRate,
          edliRate: dto.edliRate ?? existing.edliRate,
          adminChargeRate: dto.adminChargeRate ?? existing.adminChargeRate,
          wageCeiling: dto.wageCeiling ?? existing.wageCeiling,
          minimumLimit: dto.minimumLimit ?? existing.minimumLimit,
          maximumLimit: dto.maximumLimit ?? existing.maximumLimit,
          slabs: dto.slabs ?? existing.slabs ?? [],
          eligibilityConditions:
            dto.eligibilityConditions ?? existing.eligibilityConditions ?? {},
          formulaConfig: dto.formulaConfig ?? existing.formulaConfig ?? {},
          effectiveFrom: newFrom,
          effectiveUntil: dto.effectiveUntil ? new Date(dto.effectiveUntil) : null,
          governmentNotificationRef:
            dto.governmentNotificationRef ?? existing.governmentNotificationRef,
          sourceUrl: dto.sourceUrl ?? existing.sourceUrl,
          notes: dto.notes ?? existing.notes,
          version: nextVersion,
          parentRuleId: existing.id,
          approvalStatus: 'DRAFT',
          isActive: true,
          workspaceId: existing.workspaceId,
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_STATUTORY_RULE',
      entityId: result.id,
      entityName: `${result.ruleCode} v${result.version}`,
      user,
      details: { previousRuleId: existing.id, effectiveFrom: dto.effectiveFrom },
    });

    return result;
  }

  async approve(id: string, user?: any) {
    const rule = await this.findOne(id);
    const updated = await this.prisma.hrmStatutoryRule.update({
      where: { id: rule.id },
      data: {
        approvalStatus: 'APPROVED',
        approvedByUserId: user?.id ?? null,
        approvedAt: new Date(),
        isActive: true,
      },
    });

    await this.auditHelper.logAction({
      action: 'STATUS_CHANGE',
      entityType: 'HRM_STATUTORY_RULE',
      entityId: updated.id,
      entityName: `${updated.ruleCode} v${updated.version}`,
      user,
      details: { approvalStatus: 'APPROVED' },
    });

    return updated;
  }

  async archiveRule(id: string, user?: any) {
    const rule = await this.findOne(id);
    const updated = await this.prisma.hrmStatutoryRule.update({
      where: { id: rule.id },
      data: {
        isActive: false,
        approvalStatus: 'ARCHIVED',
      },
    });

    await this.auditHelper.logAction({
      action: 'STATUS_CHANGE',
      entityType: 'HRM_STATUTORY_RULE',
      entityId: updated.id,
      entityName: `${updated.ruleCode} v${updated.version}`,
      user,
      details: { approvalStatus: 'ARCHIVED' },
    });

    return updated;
  }
}
