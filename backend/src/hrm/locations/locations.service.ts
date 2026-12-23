import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmLocationsService {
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

    let result = await this.prisma.hrmLocation.findMany({
      where,
      include: { branch: true, _count: { select: { employees: true } } },
      orderBy: [{ isHeadquarters: 'desc' }, { createdAt: 'desc' }],
    });

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.name?.toLowerCase().includes(q) ||
          item.city?.toLowerCase().includes(q) ||
          item.state?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q),
      );
    }

    return {
      data: result.map((l) => ({
        ...l,
        branchName: l.branch?.name || null,
        employeeCount: l._count?.employees ?? 0,
      })),
      meta: { total: result.length },
    };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmLocation.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
      include: { branch: true },
    });
    if (!item) throw new NotFoundException(`Location with ID ${id} not found`);
    return item;
  }

  async create(data: any, user?: any) {
    const name = String(data.name || '').trim();
    if (!name) throw new BadRequestException('Location name is required');
    const code = (data.code || name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6)).toUpperCase();

    const created = await this.prisma.hrmLocation.create({
      data: {
        name,
        code,
        branchId: data.branchId || null,
        address: data.address || null,
        city: data.city || null,
        state: data.state || null,
        pinCode: data.pinCode || null,
        country: data.country || 'India',
        timezone: data.timezone || 'Asia/Kolkata',
        isHeadquarters: Boolean(data.isHeadquarters),
        status: data.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { branch: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_LOCATION',
      entityId: created.id,
      entityName: created.name,
      user,
    });

    return created;
  }

  async update(id: string, data: any, user?: any) {
    await this.findOne(id);
    const updated = await this.prisma.hrmLocation.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: String(data.name).trim() } : {}),
        ...(data.code !== undefined ? { code: String(data.code).toUpperCase() } : {}),
        ...(data.branchId !== undefined ? { branchId: data.branchId || null } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.pinCode !== undefined ? { pinCode: data.pinCode } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
        ...(data.isHeadquarters !== undefined ? { isHeadquarters: Boolean(data.isHeadquarters) } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: { branch: true },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_LOCATION',
      entityId: updated.id,
      entityName: updated.name,
      user,
    });

    return updated;
  }

  async remove(id: string, user?: any) {
    const loc = await this.findOne(id);
    const updated = await this.prisma.hrmLocation.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_LOCATION',
      entityId: loc.id,
      entityName: loc.name,
      user,
    });
    return { message: 'Location archived', item: updated };
  }
}
