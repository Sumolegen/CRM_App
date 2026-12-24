import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { CreateInvCategoryDto, UpdateInvCategoryDto } from './dto/category.dto';

@Injectable()
export class InvCategoriesService {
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

    const categories = await this.prisma.invCategory.findMany({
      where,
      include: {
        parent: { select: { id: true, name: true, code: true } },
        _count: { select: { children: true, products: true } },
      },
      orderBy: [{ name: 'asc' }],
    });

    return {
      data: categories,
      meta: { total: categories.length },
    };
  }

  async create(dto: CreateInvCategoryDto, user?: any) {
    const code = (
      dto.code ||
      `CAT-${dto.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`
    )
      .trim()
      .toUpperCase();

    const dup = await this.prisma.invCategory.findUnique({ where: { code } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Category code '${code}' already exists`);
    }

    if (dto.parentId) {
      const parent = await this.prisma.invCategory.findFirst({
        where: { id: dto.parentId, isDeleted: false },
      });
      if (!parent) throw new NotFoundException('Parent category not found');
    }

    const created = await this.prisma.invCategory.create({
      data: {
        name: dto.name.trim(),
        code,
        parentId: dto.parentId || null,
        description: dto.description || null,
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { parent: { select: { id: true, name: true, code: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_CATEGORY_CREATED',
      entityType: 'InvCategory',
      entityId: created.id,
      entityName: `${created.code} - ${created.name}`,
      user,
      details: { newValues: created },
    });

    return created;
  }

  async update(id: string, dto: UpdateInvCategoryDto, user?: any) {
    const existing = await this.prisma.invCategory.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Category not found');

    if (dto.parentId === id) {
      throw new BadRequestException('A category cannot be its own parent');
    }
    if (dto.code && dto.code.trim().toUpperCase() !== existing.code) {
      const dup = await this.prisma.invCategory.findUnique({
        where: { code: dto.code.trim().toUpperCase() },
      });
      if (dup && !dup.isDeleted) {
        throw new ConflictException(`Category code '${dto.code}' already exists`);
      }
    }

    const updated = await this.prisma.invCategory.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : existing.name,
        code: dto.code !== undefined ? dto.code.trim().toUpperCase() : existing.code,
        parentId: dto.parentId !== undefined ? dto.parentId || null : existing.parentId,
        description: dto.description !== undefined ? dto.description : existing.description,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
      include: { parent: { select: { id: true, name: true, code: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_CATEGORY_UPDATED',
      entityType: 'InvCategory',
      entityId: updated.id,
      entityName: updated.name,
      user,
      details: { previousValues: existing, newValues: updated },
    });

    return updated;
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invCategory.findFirst({
      where: { id, isDeleted: false },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!existing) throw new NotFoundException('Category not found');

    if (existing._count.products > 0 || existing._count.children > 0) {
      throw new BadRequestException(
        'Cannot delete category while active subcategories or products reference it',
      );
    }

    await this.prisma.invCategory.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });

    await this.auditHelper.logAction({
      action: 'INV_CATEGORY_DELETED',
      entityType: 'InvCategory',
      entityId: id,
      entityName: existing.name,
      user,
    });

    return { message: 'Category deleted cleanly' };
  }
}
