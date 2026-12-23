import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmEmployeeExperienceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private async resolveEmployee(employeeId: string) {
    if (!employeeId) throw new BadRequestException('employeeId is required');
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: [{ id: employeeId }, { employeeNumber: employeeId }] },
    });
    if (!emp) throw new NotFoundException(`Employee ${employeeId} not found`);
    return emp;
  }

  private formatRecord(e: any) {
    return {
      ...e,
      designation: e.jobTitle,
      employeeName: e.employee ? `${e.employee.firstName} ${e.employee.lastName}`.trim() : null,
      employeeNumber: e.employee?.employeeNumber || null,
    };
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmEmployeeExperience.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { startDate: 'desc' },
    });

    let result = dbItems.map((e) => this.formatRecord(e));
    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.companyName.toLowerCase().includes(q) ||
          item.jobTitle.toLowerCase().includes(q) ||
          (item.employeeName || '').toLowerCase().includes(q),
      );
    }
    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeExperience.findFirst({
      where: { id, isDeleted: false },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    if (!item) throw new NotFoundException(`Experience record with ID ${id} not found`);
    return this.formatRecord(item);
  }

  async create(data: any, user?: any) {
    const emp = await this.resolveEmployee(data.employeeId);
    const created = await this.prisma.hrmEmployeeExperience.create({
      data: {
        employeeId: emp.id,
        companyName: data.companyName,
        jobTitle: data.jobTitle || data.designation,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        isCurrent: Boolean(data.isCurrent),
        description: data.description || null,
        workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeExperience', entityId: created.id, action: 'CREATE', details: created, user });
    return this.formatRecord(created);
  }

  async update(id: string, data: any, user?: any) {
    const existing = await this.prisma.hrmEmployeeExperience.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Experience record with ID ${id} not found`);
    const updated = await this.prisma.hrmEmployeeExperience.update({
      where: { id },
      data: {
        ...(data.companyName ? { companyName: data.companyName } : {}),
        ...(data.jobTitle || data.designation ? { jobTitle: data.jobTitle || data.designation } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate ? new Date(data.startDate) : null } : {}),
        ...(data.endDate !== undefined ? { endDate: data.endDate ? new Date(data.endDate) : null } : {}),
        ...(data.isCurrent !== undefined ? { isCurrent: Boolean(data.isCurrent) } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeExperience', entityId: id, action: 'UPDATE', details: { oldValues: existing, newValues: updated }, user });
    return this.formatRecord(updated);
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.hrmEmployeeExperience.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Experience record with ID ${id} not found`);
    await this.prisma.hrmEmployeeExperience.update({ where: { id }, data: { isDeleted: true } });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeExperience', entityId: id, action: 'SOFT_DELETE', details: existing, user });
    return { message: 'Experience record deleted', id };
  }
}
