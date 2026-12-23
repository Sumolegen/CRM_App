import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmEmployeeCertificationsService {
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

  private formatRecord(c: any) {
    return {
      ...c,
      employeeName: c.employee ? `${c.employee.firstName} ${c.employee.lastName}`.trim() : null,
      employeeNumber: c.employee?.employeeNumber || null,
    };
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmEmployeeCertification.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    let result = dbItems.map((c) => this.formatRecord(c));
    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.certificationName.toLowerCase().includes(q) ||
          item.issuingOrganization.toLowerCase().includes(q) ||
          (item.employeeName || '').toLowerCase().includes(q),
      );
    }
    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeCertification.findFirst({
      where: { id, isDeleted: false },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    if (!item) throw new NotFoundException(`Certification with ID ${id} not found`);
    return this.formatRecord(item);
  }

  async create(data: any, user?: any) {
    const emp = await this.resolveEmployee(data.employeeId);
    const created = await this.prisma.hrmEmployeeCertification.create({
      data: {
        employeeId: emp.id,
        certificationName: data.certificationName,
        issuingOrganization: data.issuingOrganization,
        issueDate: data.issueDate ? new Date(data.issueDate) : null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        credentialId: data.credentialId || null,
        credentialUrl: data.credentialUrl || null,
        workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeCertification', entityId: created.id, action: 'CREATE', details: created, user });
    return this.formatRecord(created);
  }

  async update(id: string, data: any, user?: any) {
    const existing = await this.prisma.hrmEmployeeCertification.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Certification with ID ${id} not found`);
    const updated = await this.prisma.hrmEmployeeCertification.update({
      where: { id },
      data: {
        ...(data.certificationName ? { certificationName: data.certificationName } : {}),
        ...(data.issuingOrganization ? { issuingOrganization: data.issuingOrganization } : {}),
        ...(data.issueDate !== undefined ? { issueDate: data.issueDate ? new Date(data.issueDate) : null } : {}),
        ...(data.expiryDate !== undefined ? { expiryDate: data.expiryDate ? new Date(data.expiryDate) : null } : {}),
        ...(data.credentialId !== undefined ? { credentialId: data.credentialId } : {}),
        ...(data.credentialUrl !== undefined ? { credentialUrl: data.credentialUrl } : {}),
      },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeCertification', entityId: id, action: 'UPDATE', details: { oldValues: existing, newValues: updated }, user });
    return this.formatRecord(updated);
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.hrmEmployeeCertification.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Certification with ID ${id} not found`);
    await this.prisma.hrmEmployeeCertification.update({ where: { id }, data: { isDeleted: true } });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeCertification', entityId: id, action: 'SOFT_DELETE', details: existing, user });
    return { message: 'Certification deleted', id };
  }
}
