import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmEmployeeHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async findAll(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.eventType) where.eventType = query.eventType;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const items = await this.prisma.hrmEmployeeHistory.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
    });

    let result = items.map((h) => ({
      ...h,
      employeeName: h.employee ? `${h.employee.firstName} ${h.employee.lastName}`.trim() : null,
      employeeNumber: h.employee?.employeeNumber || null,
    }));

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.eventType.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.employeeName || '').toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeHistory.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!item) throw new NotFoundException(`Employee history record ${id} not found`);
    return {
      ...item,
      employeeName: item.employee ? `${item.employee.firstName} ${item.employee.lastName}`.trim() : null,
    };
  }

  async create(data: any, user?: any) {
    if (!data.employeeId) throw new BadRequestException('employeeId is required');
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id: data.employeeId }, { employeeNumber: data.employeeId }], isDeleted: false },
    });
    if (!emp) throw new NotFoundException(`Employee ${data.employeeId} not found`);

    const created = await this.prisma.hrmEmployeeHistory.create({
      data: {
        employeeId: emp.id,
        eventType: data.eventType || 'NOTE',
        description: data.description || 'Employment event logged',
        previousValue: data.previousValue ?? null,
        newValue: data.newValue ?? null,
        effectiveDate: data.effectiveDate ? new Date(data.effectiveDate) : new Date(),
        metadata: data.metadata ?? {},
        changedByUserId: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_EMPLOYEE_HISTORY',
      entityId: created.id,
      entityName: `${emp.employeeNumber}: ${created.eventType}`,
      user,
    });

    return {
      ...created,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
    };
  }

  async remove(id: string) {
    await this.findOne(id);
    throw new BadRequestException(
      'Employment history audit records are immutable and cannot be deleted',
    );
  }
}
