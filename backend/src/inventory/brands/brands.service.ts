import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { CreateInvBrandDto, UpdateInvBrandDto } from './dto/brand.dto';

@Injectable()
export class InvBrandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private wsWhere(user?: any) {
    if (!user?.activeWorkspaceId) return {};
    return { OR: [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }] };
  }

  async findAll(query?: any, user?: any) {
    const where: any = { isDeleted: false, ...this.wsWhere(user) };
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const brands = await this.prisma.invBrand.findMany({
      where,
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' },
    });

    return { data: brands, meta: { total: brands.length } };
  }

  async create(dto: CreateInvBrandDto, user?: any) {
    const code = (
      dto.code ||
      `BRD-${dto.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`
    )
      .trim()
      .toUpperCase();

    const dup = await this.prisma.invBrand.findUnique({ where: { code } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Brand code '${code}' already exists`);
    }

    const created = await this.prisma.invBrand.create({
      data: {
        name: dto.name.trim(),
        code,
        description: dto.description || null,
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_BRAND_CREATED',
      entityType: 'InvBrand',
      entityId: created.id,
      entityName: `${created.code} - ${created.name}`,
      user,
      details: { newValues: created },
    });

    return created;
  }

  async update(id: string, dto: UpdateInvBrandDto, user?: any) {
    const existing = await this.prisma.invBrand.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException('Brand not found');

    if (dto.code && dto.code.trim().toUpperCase() !== existing.code) {
      const dup = await this.prisma.invBrand.findUnique({
        where: { code: dto.code.trim().toUpperCase() },
      });
      if (dup && !dup.isDeleted) {
        throw new ConflictException(`Brand code '${dto.code}' already exists`);
      }
    }

    const updated = await this.prisma.invBrand.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : existing.name,
        code: dto.code !== undefined ? dto.code.trim().toUpperCase() : existing.code,
        description: dto.description !== undefined ? dto.description : existing.description,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_BRAND_UPDATED',
      entityType: 'InvBrand',
      entityId: updated.id,
      entityName: updated.name,
      user,
      details: { previousValues: existing, newValues: updated },
    });

    return updated;
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invBrand.findFirst({
      where: { id, isDeleted: false },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException('Brand not found');
    if (existing._count.products > 0) {
      throw new BadRequestException('Cannot delete brand while linked products exist');
    }

    await this.prisma.invBrand.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });

    await this.auditHelper.logAction({
      action: 'INV_BRAND_DELETED',
      entityType: 'InvBrand',
      entityId: id,
      entityName: existing.name,
      user,
    });

    return { message: 'Brand deleted cleanly' };
  }
}
