import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { hasHrmPermission } from '../common/hrm-rbac';
import { roundRupees } from '../common/indian-payroll-calculator';
import {
  CreateMaternityCaseDto,
  UpdateMaternityStatusDto,
} from './dto/operations.dto';

const ENTITLEMENT_WEEKS_MAP: Record<string, number> = {
  FIRST_TWO_CHILDREN: 26,
  THIRD_OR_SUBSEQUENT: 12,
  ADOPTING_MOTHER: 12,
  COMMISSIONING_MOTHER: 12,
  MISCARRIAGE: 6,
};

@Injectable()
export class HrmMaternityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private resolveActorUserId(user: any): string | null {
    return user?.userId || user?.id || null;
  }

  private async resolveOwnEmployee(user: any) {
    const uid = this.resolveActorUserId(user);
    const orFilters: any[] = [];
    if (uid) orFilters.push({ userId: uid });
    if (user?.email) orFilters.push({ email: user.email });
    if (orFilters.length === 0) return null;
    return this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: orFilters },
      select: { id: true },
    });
  }

  private hasOfficerReadAccess(user: any): boolean {
    return (
      hasHrmPermission(user, 'hrm.maternity:read') ||
      hasHrmPermission(user, 'hrm.maternity:manage')
    );
  }

  async listCases(query: any, currentUser: any) {
    const canViewAll = this.hasOfficerReadAccess(currentUser);
    const where: any = {};
    if (query?.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (!canViewAll) {
      // Strictly self-service only: general managers, HR executives without maternity permission,
      // and unrelated employees cannot inspect other employees' maternity records.
      const ownEmp = await this.resolveOwnEmployee(currentUser);
      if (!ownEmp) {
        throw new ForbiddenException(
          'Restricted: Maternity Benefit Act records are accessible only to authorised HR/Compliance Officers or the applicant employee.',
        );
      }
      where.employeeId = ownEmp.id;
    } else if (query?.employeeId) {
      where.employeeId = query.employeeId;
    }

    const cases = await this.prisma.hrmMaternityCase.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            department: { select: { id: true, name: true } },
            designation: { select: { id: true, title: true } },
            branch: { select: { id: true, name: true, state: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: cases,
      restrictedScope: !canViewAll ? 'SELF_ONLY' : 'OFFICER',
      summary: {
        total: cases.length,
        eligibleCount: cases.filter((c) => c.isEligible).length,
        activeOnLeave: cases.filter((c) => c.status === 'ON_LEAVE' || c.status === 'APPROVED').length,
        returnedToWork: cases.filter((c) => c.status === 'RETURNED').length,
      },
    };
  }

  async applyCase(dto: CreateMaternityCaseDto, currentUser: any) {
    const canManage = hasHrmPermission(currentUser, 'hrm.maternity:manage');
    let targetEmployeeId = dto.employeeId;

    if (!canManage || !targetEmployeeId) {
      const ownEmp = await this.resolveOwnEmployee(currentUser);
      if (!targetEmployeeId && ownEmp) {
        targetEmployeeId = ownEmp.id;
      } else if (targetEmployeeId && (!ownEmp || ownEmp.id !== targetEmployeeId) && !canManage) {
        throw new ForbiddenException(
          'Only authorised Maternity Benefit Officers can submit claims on behalf of another employee.',
        );
      }
    }

    if (!targetEmployeeId) {
      throw new BadRequestException('Employee ID is required to apply for Maternity Benefit.');
    }

    const employee = await this.prisma.hrmEmployee.findUnique({
      where: { id: targetEmployeeId },
      include: {
        salaryStructures: {
          where: { isActive: true },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    // Calculate days worked in preceding 12 months (Maternity Benefit Act Sec 5(2): >= 80 days)
    let daysWorkedLast12M = dto.daysWorkedLast12M;
    if (daysWorkedLast12M === undefined) {
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      const attendanceCount = await this.prisma.hrmAttendance.count({
        where: {
          employeeId: employee.id,
          date: { gte: oneYearAgo },
          status: { in: ['PRESENT', 'HALF_DAY', 'LATE', 'HOLIDAY', 'WORK_FROM_HOME'] },
        },
      });
      if (attendanceCount > 0) {
        daysWorkedLast12M = attendanceCount;
      } else if (employee.joiningDate) {
        const diffDays = Math.floor(
          (Date.now() - new Date(employee.joiningDate).getTime()) / (1000 * 60 * 60 * 24),
        );
        daysWorkedLast12M = Math.max(0, Math.min(260, Math.floor((diffDays * 5) / 7)));
      } else {
        daysWorkedLast12M = 0;
      }
    }

    const isEligible = daysWorkedLast12M >= 80;
    const category = ENTITLEMENT_WEEKS_MAP[dto.claimCategory] ? dto.claimCategory : 'FIRST_TWO_CHILDREN';
    const entitlementWeeks = ENTITLEMENT_WEEKS_MAP[category];
    const startDate = new Date(dto.leaveStartDate);
    const leaveEndDate = new Date(startDate);
    leaveEndDate.setDate(leaveEndDate.getDate() + entitlementWeeks * 7 - 1);

    const monthlyGross =
      employee.salaryStructures?.[0]?.grossSalary ||
      roundRupees((employee.salary || 0) / 12);
    const medicalBonusAmount = isEligible
      ? Number(dto.medicalBonusAmount ?? 3500)
      : 0;
    const benefitAmountEstimate = isEligible
      ? roundRupees((monthlyGross / 30) * (entitlementWeeks * 7) + medicalBonusAmount)
      : 0;

    const record = await this.prisma.hrmMaternityCase.create({
      data: {
        employeeId: employee.id,
        daysWorkedLast12M,
        isEligible,
        claimCategory: category,
        entitlementWeeks,
        expectedDeliveryDate: dto.expectedDeliveryDate ? new Date(dto.expectedDeliveryDate) : null,
        leaveStartDate: startDate,
        leaveEndDate,
        medicalBonusAmount,
        benefitAmountEstimate,
        supportingDocuments: dto.supportingDocuments ?? [],
        status: 'APPLIED',
        notes: dto.notes ?? null,
        workspaceId: employee.workspaceId || currentUser?.activeWorkspaceId || null,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    await this.auditHelper.logAction({
      action: 'MATERNITY_CASE_APPLIED',
      entityType: 'HrmMaternityCase',
      entityId: record.id,
      entityName: employee.employeeNumber,
      user: currentUser,
      workspaceId: record.workspaceId ?? undefined,
      details: {
        claimCategory: category,
        entitlementWeeks,
        isEligible,
        daysWorkedLast12M,
      },
    });

    return record;
  }

  async updateStatus(id: string, dto: UpdateMaternityStatusDto, currentUser: any) {
    if (!hasHrmPermission(currentUser, 'hrm.maternity:manage')) {
      throw new ForbiddenException(
        'Only HR Admin / Super Admin can approve or update Maternity Benefit claims.',
      );
    }

    const existing = await this.prisma.hrmMaternityCase.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Maternity case not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.hrmMaternityCase.update({
        where: { id },
        data: {
          status: dto.status,
          actualDeliveryDate: dto.actualDeliveryDate
            ? new Date(dto.actualDeliveryDate)
            : existing.actualDeliveryDate,
          leaveEndDate: dto.leaveEndDate ? new Date(dto.leaveEndDate) : existing.leaveEndDate,
          actualReturnDate: dto.actualReturnDate
            ? new Date(dto.actualReturnDate)
            : dto.status === 'RETURNED' && !existing.actualReturnDate
              ? new Date()
              : existing.actualReturnDate,
          notes: dto.notes ?? existing.notes,
          approvedByUserId: this.resolveActorUserId(currentUser) || existing.approvedByUserId,
          approvedAt: dto.status === 'APPROVED' ? new Date() : existing.approvedAt,
        },
        include: {
          employee: {
            select: { id: true, employeeNumber: true, firstName: true, lastName: true },
          },
        },
      });

      if (dto.status === 'ON_LEAVE') {
        await tx.hrmEmployee.update({
          where: { id: existing.employeeId },
          data: { status: 'ON_LEAVE' },
        });
      } else if (dto.status === 'RETURNED') {
        await tx.hrmEmployee.update({
          where: { id: existing.employeeId },
          data: { status: 'ACTIVE' },
        });
      }
      return saved;
    });

    await this.auditHelper.logAction({
      action: 'MATERNITY_CASE_STATUS_UPDATED',
      entityType: 'HrmMaternityCase',
      entityId: updated.id,
      user: currentUser,
      workspaceId: updated.workspaceId ?? undefined,
      details: { newStatus: dto.status },
    });

    return updated;
  }
}
