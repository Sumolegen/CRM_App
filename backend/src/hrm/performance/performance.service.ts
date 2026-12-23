import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { isSelfServiceOnlyRole } from '../common/hrm-rbac';
import {
  CreateGoalDto,
  CreateReviewDto,
  SubmitSelfAssessmentDto,
  UpdateGoalProgressDto,
} from './dto/performance.dto';

@Injectable()
export class HrmPerformanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private async resolveEmployee(ref: string) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: [{ id: ref }, { employeeNumber: ref }] },
    });
    if (!emp) throw new NotFoundException(`Employee ${ref} not found`);
    return emp;
  }

  // ==================== GOALS & KPIs ====================

  async getGoals(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.cycleName) where.cycleName = query.cycleName;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { isDeleted: false, OR: orConds } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const goals = await this.prisma.hrmEmployeeGoal.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: [{ cycleName: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: goals.map((g) => ({
        ...g,
        employeeName: `${g.employee.firstName} ${g.employee.lastName}`.trim(),
        employeeNumber: g.employee.employeeNumber,
      })),
      meta: { total: goals.length },
    };
  }

  async createGoal(dto: CreateGoalDto, user?: any) {
    const emp = await this.resolveEmployee(dto.employeeId);
    const created = await this.prisma.hrmEmployeeGoal.create({
      data: {
        employeeId: emp.id,
        cycleName: dto.cycleName,
        title: dto.title,
        kpiMetric: dto.kpiMetric || null,
        targetValue: dto.targetValue || null,
        weightagePercent: dto.weightagePercent ?? 25,
        status: 'IN_PROGRESS',
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
    });
    await this.auditHelper.logAction({
      action: 'CREATE_GOAL',
      entityType: 'HrmEmployeeGoal',
      entityId: created.id,
      entityName: `${emp.employeeNumber} - ${created.title}`,
      user,
    });
    return created;
  }

  async updateGoalProgress(id: string, dto: UpdateGoalProgressDto, user?: any) {
    const existing = await this.prisma.hrmEmployeeGoal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Goal ${id} not found`);

    const progress = dto.progressPercent ?? existing.progressPercent;
    const status = dto.status || (progress >= 100 ? 'COMPLETED' : existing.status);

    const updated = await this.prisma.hrmEmployeeGoal.update({
      where: { id },
      data: {
        achievedValue: dto.achievedValue ?? existing.achievedValue,
        progressPercent: progress,
        status,
      },
    });
    await this.auditHelper.logAction({ action: 'UPDATE_GOAL', entityType: 'HrmEmployeeGoal', entityId: id, user });
    return updated;
  }

  // ==================== APPRAISAL REVIEWS & PIP ====================

  async getReviews(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.cycleName) where.cycleName = query.cycleName;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { isDeleted: false, OR: orConds } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const dbReviews = await this.prisma.hrmPerformanceReview.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: dbReviews.map((r) => ({
        ...r,
        reviewPeriod: r.cycleName,
        employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
        employeeNumber: r.employee.employeeNumber,
        departmentName: r.employee.department?.name || null,
        designationName: r.employee.designation?.title || null,
        feedback: r.reviewNotes,
      })),
      meta: { total: dbReviews.length },
    };
  }

  async getReview(id: string, currentUser?: any) {
    const r = await this.prisma.hrmPerformanceReview.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!r) throw new NotFoundException('Performance review not found');
    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      r.employee.userId !== currentUser.id &&
      r.employee.email !== currentUser.email
    ) {
      throw new ForbiddenException('Employees may access only their own performance reviews');
    }
    return {
      ...r,
      reviewPeriod: r.cycleName,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
      feedback: r.reviewNotes,
    };
  }

  async createReview(dto: CreateReviewDto, user?: any) {
    const emp = await this.resolveEmployee(dto.employeeId);
    const created = await this.prisma.hrmPerformanceReview.create({
      data: {
        employeeId: emp.id,
        reviewerId: user?.id ?? null,
        cycleName: dto.cycleName || dto.reviewPeriod || 'FY 2026-27 Appraisal',
        selfRating: dto.selfRating ?? null,
        selfAssessmentNotes: dto.selfAssessmentNotes || null,
        managerRating: dto.managerRating ?? null,
        rating: dto.rating ?? dto.managerRating ?? null,
        reviewNotes: dto.reviewNotes || dto.feedback || null,
        incrementRecommendPct: dto.incrementRecommendPct ?? 0,
        promotionRecommended: Boolean(dto.promotionRecommended),
        recommendedDesignation: dto.recommendedDesignation || null,
        isPipRecommended: Boolean(dto.isPipRecommended),
        pipDetails: dto.pipDetails ?? {},
        status: dto.status || (dto.rating ? 'COMPLETED' : 'DRAFT'),
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE_REVIEW',
      entityType: 'HrmPerformanceReview',
      entityId: created.id,
      entityName: `${emp.employeeNumber} ${created.cycleName}`,
      user,
    });

    return {
      ...created,
      reviewPeriod: created.cycleName,
      employeeName: `${created.employee.firstName} ${created.employee.lastName}`.trim(),
      employeeNumber: created.employee.employeeNumber,
      feedback: created.reviewNotes,
    };
  }

  async submitSelfAssessment(id: string, dto: SubmitSelfAssessmentDto, currentUser?: any) {
    const existing = await this.prisma.hrmPerformanceReview.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!existing) throw new NotFoundException(`Review ${id} not found`);

    const updated = await this.prisma.hrmPerformanceReview.update({
      where: { id },
      data: {
        selfRating: dto.selfRating,
        selfAssessmentNotes: dto.selfAssessmentNotes,
        status: 'SELF_SUBMITTED',
      },
    });
    await this.auditHelper.logAction({
      action: 'SELF_ASSESSMENT',
      entityType: 'HrmPerformanceReview',
      entityId: id,
      user: currentUser,
    });
    return updated;
  }

  async completeManagerAppraisal(id: string, dto: Partial<CreateReviewDto>, user?: any) {
    const existing = await this.prisma.hrmPerformanceReview.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Review ${id} not found`);

    const finalRating = dto.rating ?? dto.managerRating ?? existing.rating;
    const updated = await this.prisma.hrmPerformanceReview.update({
      where: { id },
      data: {
        managerRating: dto.managerRating ?? existing.managerRating,
        rating: finalRating,
        reviewNotes: dto.reviewNotes || dto.feedback || existing.reviewNotes,
        incrementRecommendPct: dto.incrementRecommendPct ?? existing.incrementRecommendPct,
        promotionRecommended: dto.promotionRecommended ?? existing.promotionRecommended,
        recommendedDesignation: dto.recommendedDesignation ?? existing.recommendedDesignation,
        isPipRecommended: dto.isPipRecommended ?? existing.isPipRecommended,
        pipDetails: dto.pipDetails ?? existing.pipDetails,
        reviewerId: user?.id ?? existing.reviewerId,
        status: dto.status || 'COMPLETED',
      },
    });

    await this.auditHelper.logAction({
      action: 'COMPLETE_APPRAISAL',
      entityType: 'HrmPerformanceReview',
      entityId: id,
      details: { finalRating, incrementRecommendPct: updated.incrementRecommendPct, isPip: updated.isPipRecommended },
      user,
    });
    return updated;
  }
}
