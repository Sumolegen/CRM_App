import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmDesignationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.status) where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmDesignation.findMany({
      where,
      include: { department: true, jobRole: true, _count: { select: { employees: true } } },
      orderBy: [{ rank: 'asc' }, { createdAt: 'desc' }],
    });

    let result = dbItems.map((d) => ({
      ...d,
      department: d.department?.name || null,
      jobRoleTitle: d.jobRole?.title || null,
      employeeCount: d._count?.employees ?? 0,
    }));

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.title?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q) ||
          item.department?.toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmDesignation.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
      include: { department: true, jobRole: true },
    });
    if (!item) throw new NotFoundException(`Designation with ID ${id} not found`);
    return { ...item, department: item.department?.name || null };
  }

  async create(data: any, user?: any) {
    const title = String(data.title || data.name || '').trim();
    if (!title) throw new BadRequestException('Designation title is required');
    const code = (data.code || title.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6)).toUpperCase();

    let departmentId: string | null = data.departmentId || null;
    if (!departmentId && data.department) {
      const d = await this.prisma.hrmDepartment.findFirst({
        where: { OR: [{ name: { equals: data.department, mode: 'insensitive' } }, { code: { equals: data.department, mode: 'insensitive' } }], isDeleted: false },
      });
      if (d) departmentId = d.id;
    }

    const created = await this.prisma.hrmDesignation.create({
      data: {
        title,
        code,
        departmentId,
        jobRoleId: data.jobRoleId || null,
        jobGrade: data.jobGrade || null,
        rank: data.rank ? Number(data.rank) : 1,
        description: data.description || null,
        status: data.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { department: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_DESIGNATION',
      entityId: created.id,
      entityName: created.title,
      user,
    });

    return { ...created, department: created.department?.name || null };
  }

  async update(id: string, data: any, user?: any) {
    await this.findOne(id);
    const updated = await this.prisma.hrmDesignation.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: String(data.title).trim() } : {}),
        ...(data.code !== undefined ? { code: String(data.code).toUpperCase() } : {}),
        ...(data.departmentId !== undefined ? { departmentId: data.departmentId || null } : {}),
        ...(data.jobRoleId !== undefined ? { jobRoleId: data.jobRoleId || null } : {}),
        ...(data.jobGrade !== undefined ? { jobGrade: data.jobGrade } : {}),
        ...(data.rank !== undefined ? { rank: Number(data.rank) || 1 } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: { department: true },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_DESIGNATION',
      entityId: updated.id,
      entityName: updated.title,
      user,
    });

    return { ...updated, department: updated.department?.name || null };
  }

  async remove(id: string, user?: any) {
    const des = await this.findOne(id);
    const updated = await this.prisma.hrmDesignation.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_DESIGNATION',
      entityId: des.id,
      entityName: des.title,
      user,
    });
    return { message: 'Designation archived', item: updated };
  }
}
