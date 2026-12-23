import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmEmployeeSkillsService {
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

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmEmployeeSkill.findMany({
      where,
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    let result = dbItems.map((s) => ({
      ...s,
      proficiency: s.proficiencyLevel,
      employeeName: s.employee ? `${s.employee.firstName} ${s.employee.lastName}`.trim() : null,
      employeeNumber: s.employee?.employeeNumber || null,
    }));

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.skillName.toLowerCase().includes(q) ||
          (item.employeeName || '').toLowerCase().includes(q),
      );
    }
    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeSkill.findFirst({
      where: { id, isDeleted: false },
      include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
    });
    if (!item) throw new NotFoundException(`Skill with ID ${id} not found`);
    return {
      ...item,
      proficiency: item.proficiencyLevel,
      employeeName: item.employee ? `${item.employee.firstName} ${item.employee.lastName}`.trim() : null,
    };
  }

  async create(data: any, user?: any) {
    const emp = await this.resolveEmployee(data.employeeId);
    const created = await this.prisma.hrmEmployeeSkill.create({
      data: {
        employeeId: emp.id,
        skillName: data.skillName || data.name,
        proficiencyLevel: (data.proficiency || data.proficiencyLevel || 'INTERMEDIATE').toUpperCase(),
        yearsOfExperience: data.yearsOfExperience !== undefined ? Number(data.yearsOfExperience) : null,
        verified: Boolean(data.verified),
        workspaceId: emp.workspaceId || user?.activeWorkspaceId || null,
      },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeSkill', entityId: created.id, action: 'CREATE', details: created, user });
    return { ...created, proficiency: created.proficiencyLevel };
  }

  async update(id: string, data: any, user?: any) {
    const existing = await this.prisma.hrmEmployeeSkill.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Skill with ID ${id} not found`);
    const updated = await this.prisma.hrmEmployeeSkill.update({
      where: { id },
      data: {
        ...(data.skillName ? { skillName: data.skillName } : {}),
        ...(data.proficiency || data.proficiencyLevel
          ? { proficiencyLevel: String(data.proficiency || data.proficiencyLevel).toUpperCase() }
          : {}),
        ...(data.yearsOfExperience !== undefined ? { yearsOfExperience: Number(data.yearsOfExperience) } : {}),
        ...(data.verified !== undefined ? { verified: Boolean(data.verified) } : {}),
      },
    });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeSkill', entityId: id, action: 'UPDATE', details: { oldValues: existing, newValues: updated }, user });
    return { ...updated, proficiency: updated.proficiencyLevel };
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.hrmEmployeeSkill.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Skill with ID ${id} not found`);
    await this.prisma.hrmEmployeeSkill.update({ where: { id }, data: { isDeleted: true } });
    await this.auditHelper.logAction({ entityType: 'HrmEmployeeSkill', entityId: id, action: 'SOFT_DELETE', details: existing, user });
    return { message: 'Skill deleted', id };
  }
}
