import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { computeOvertimePay } from '../common/indian-payroll-calculator';
import { CreateOvertimeDto } from '../attendance/dto/attendance.dto';

@Injectable()
export class HrmOvertimeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async findAll(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const items = await this.prisma.hrmOvertimeRecord.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: items.map((o) => ({
        ...o,
        employeeName: o.employee ? `${o.employee.firstName} ${o.employee.lastName}`.trim() : null,
        employeeNumber: o.employee?.employeeNumber || null,
      })),
      meta: { total: items.length },
    };
  }

  async create(dto: CreateOvertimeDto, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }], isDeleted: false },
      include: { salaryStructures: { where: { isActive: true }, take: 1 } },
    });
    if (!emp) throw new NotFoundException(`Employee ${dto.employeeId} not found`);
    if (dto.overtimeHours <= 0) throw new BadRequestException('overtimeHours must be > 0');

    const date = new Date(dto.date);
    const otRule = await this.statutoryRules.resolveRule(
      { statutoryCategory: 'OVERTIME', asOfDate: date.toISOString() },
      emp.workspaceId || undefined,
    );

    const activeStructure = emp.salaryStructures?.[0];
    const monthlyWageBase = activeStructure
      ? activeStructure.basicPay + activeStructure.daPay
      : (emp.salary || 300000) / 12 * 0.5;

    const otType = dto.overtimeType || 'WEEKDAY';
    const calc = computeOvertimePay(monthlyWageBase, dto.overtimeHours, otType, otRule);

    const created = await this.prisma.$transaction(async (tx) => {
      const rec = await tx.hrmOvertimeRecord.create({
        data: {
          employeeId: emp.id,
          date,
          regularHours: Number(otRule?.formulaConfig?.['dailyHours'] ?? 8),
          overtimeHours: dto.overtimeHours,
          overtimeType: otType,
          multiplier: calc.multiplier,
          hourlyRate: calc.hourlyRate,
          overtimeAmount: calc.overtimeAmount,
          status: 'PENDING',
          notes: dto.notes || null,
          workspaceId: currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null,
        },
        include: { employee: true },
      });

      await tx.hrmApprovalRequest.create({
        data: {
          module: 'OVERTIME',
          entityId: rec.id,
          employeeId: emp.id,
          title: `Overtime Claim (${dto.overtimeHours}h ${otType}) - ${emp.firstName} ${emp.lastName}`,
          requesterName: `${emp.firstName} ${emp.lastName}`,
          requestedByUserId: currentUser?.id ?? null,
          approverRole: 'DEPARTMENT_MANAGER',
          status: 'PENDING',
          workspaceId: rec.workspaceId,
        },
      });

      return rec;
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_OVERTIME',
      entityId: created.id,
      entityName: `${emp.employeeNumber}: ${dto.overtimeHours}h`,
      user: currentUser,
    });

    return {
      ...created,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
    };
  }

  async approve(id: string, user?: any) {
    const rec = await this.prisma.hrmOvertimeRecord.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException(`Overtime record ${id} not found`);

    const updated = await this.prisma.hrmOvertimeRecord.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedBy: user?.id || user?.name || 'Manager',
        approvedAt: new Date(),
      },
    });

    await this.prisma.hrmApprovalRequest.updateMany({
      where: { module: 'OVERTIME', entityId: id },
      data: { status: 'APPROVED', approverUserId: user?.id ?? null, decidedAt: new Date() },
    });

    return updated;
  }

  async reject(id: string, user?: any) {
    const rec = await this.prisma.hrmOvertimeRecord.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException(`Overtime record ${id} not found`);

    const updated = await this.prisma.hrmOvertimeRecord.update({
      where: { id },
      data: { status: 'REJECTED' },
    });

    await this.prisma.hrmApprovalRequest.updateMany({
      where: { module: 'OVERTIME', entityId: id },
      data: { status: 'REJECTED', approverUserId: user?.id ?? null, decidedAt: new Date() },
    });

    return updated;
  }
}
