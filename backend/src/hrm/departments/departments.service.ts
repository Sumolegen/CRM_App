import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmDepartmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.status) where.status = query.status;
    if (query?.branchId) where.branchId = query.branchId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmDepartment.findMany({
      where,
      include: {
        branch: true,
        employees: { where: { isDeleted: false }, select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let result = dbItems.map((d) => ({
      ...d,
      branchName: d.branch?.name || null,
      employeeCount: d.employees?.length || 0,
    }));

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.name?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q) ||
          item.costCenterCode?.toLowerCase().includes(q) ||
          item.headOfDepartment?.toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmDepartment.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
      include: {
        branch: true,
        employees: { where: { isDeleted: false } },
      },
    });
    if (!item) throw new NotFoundException(`Department with ID ${id} not found`);
    return {
      ...item,
      branchName: item.branch?.name || null,
      employeeCount: item.employees?.length || 0,
    };
  }

  async create(data: any, user?: any) {
    const name = String(data.name || data.title || '').trim();
    if (!name) throw new NotFoundException('Department name is required');
    const code = (data.code || name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6)).toUpperCase();

    const created = await this.prisma.hrmDepartment.create({
      data: {
        name,
        code,
        headOfDepartment: data.headOfDepartment || null,
        parentDepartmentId: data.parentDepartmentId || null,
        branchId: data.branchId || null,
        costCenterCode: data.costCenterCode || null,
        costCenterName: data.costCenterName || null,
        annualBudget: data.annualBudget ? Number(data.annualBudget) : 0,
        description: data.description || null,
        status: data.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { branch: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_DEPARTMENT',
      entityId: created.id,
      entityName: created.name,
      user,
    });

    return { ...created, branchName: created.branch?.name || null, employeeCount: 0 };
  }

  async update(id: string, data: any, user?: any) {
    await this.findOne(id);
    const updated = await this.prisma.hrmDepartment.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: String(data.name).trim() } : {}),
        ...(data.code !== undefined ? { code: String(data.code).toUpperCase() } : {}),
        ...(data.headOfDepartment !== undefined ? { headOfDepartment: data.headOfDepartment } : {}),
        ...(data.parentDepartmentId !== undefined ? { parentDepartmentId: data.parentDepartmentId || null } : {}),
        ...(data.branchId !== undefined ? { branchId: data.branchId || null } : {}),
        ...(data.costCenterCode !== undefined ? { costCenterCode: data.costCenterCode } : {}),
        ...(data.costCenterName !== undefined ? { costCenterName: data.costCenterName } : {}),
        ...(data.annualBudget !== undefined ? { annualBudget: Number(data.annualBudget) || 0 } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: { branch: true, employees: { where: { isDeleted: false }, select: { id: true } } },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_DEPARTMENT',
      entityId: updated.id,
      entityName: updated.name,
      user,
    });

    return {
      ...updated,
      branchName: updated.branch?.name || null,
      employeeCount: updated.employees?.length || 0,
    };
  }

  async remove(id: string, user?: any) {
    const dept = await this.findOne(id);
    const updated = await this.prisma.hrmDepartment.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });

    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_DEPARTMENT',
      entityId: dept.id,
      entityName: dept.name,
      user,
    });

    return { message: 'Department successfully archived', item: updated };
  }
}
