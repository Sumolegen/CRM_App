import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmEmployeeEducationService {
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
      institution: e.institutionName,
      graduationYear: e.endDate ? new Date(e.endDate).getFullYear() : null,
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

    const dbItems = await this.prisma.hrmEmployeeEducation.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    let result = dbItems.map((e) => this.formatRecord(e));
    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.institutionName.toLowerCase().includes(q) ||
          item.degree.toLowerCase().includes(q) ||
          (item.fieldOfStudy || '').toLowerCase().includes(q) ||
          (item.employeeName || '').toLowerCase().includes(q),
      );
    }
    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeEducation.findFirst({
      where: { id, isDeleted: false },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    if (!item) throw new NotFoundException(`Education record with ID ${id} not found`);
    return this.formatRecord(item);
  }

  async create(data: any, user?: any) {
    const emp = await this.resolveEmployee(data.employeeId);
    const endDate = data.endDate
      ? new Date(data.endDate)
      : data.graduationYear
        ? new Date(`${data.graduationYear}-06-01`)
        : null;

    const created = await this.prisma.hrmEmployeeEducation.create({
      data: {
        employeeId: emp.id,
        institutionName: data.institutionName || data.institution,
        degree: data.degree,
        fieldOfStudy: data.fieldOfStudy || null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate,
        grade: data.grade || null,
        workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeEducation', entityId: created.id, action: 'CREATE', details: created, user });
    return this.formatRecord(created);
  }

  async update(id: string, data: any, user?: any) {
    const existing = await this.prisma.hrmEmployeeEducation.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Education record with ID ${id} not found`);
    const endDate =
      data.endDate !== undefined
        ? data.endDate
          ? new Date(data.endDate)
          : null
        : data.graduationYear
          ? new Date(`${data.graduationYear}-06-01`)
          : undefined;

    const updated = await this.prisma.hrmEmployeeEducation.update({
      where: { id },
      data: {
        ...(data.institutionName || data.institution
          ? { institutionName: data.institutionName || data.institution }
          : {}),
        ...(data.degree ? { degree: data.degree } : {}),
        ...(data.fieldOfStudy !== undefined ? { fieldOfStudy: data.fieldOfStudy } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate ? new Date(data.startDate) : null } : {}),
        ...(endDate !== undefined ? { endDate } : {}),
        ...(data.grade !== undefined ? { grade: data.grade } : {}),
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeEducation', entityId: id, action: 'UPDATE', details: { oldValues: existing, newValues: updated }, user });
    return this.formatRecord(updated);
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.hrmEmployeeEducation.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Education record with ID ${id} not found`);
    await this.prisma.hrmEmployeeEducation.update({ where: { id }, data: { isDeleted: true } });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeEducation', entityId: id, action: 'SOFT_DELETE', details: existing, user });
    return { message: 'Education record deleted', id };
  }
}
