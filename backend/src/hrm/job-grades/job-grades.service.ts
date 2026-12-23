import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HrmJobGradesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    let result = await this.prisma.hrmJobGrade.findMany({
      where,
      orderBy: [{ minSalary: 'asc' }, { createdAt: 'desc' }],
    });

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.gradeName?.toLowerCase().includes(q) ||
          item.gradeLevel?.toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmJobGrade.findFirst({
      where: { OR: [{ id }, { gradeLevel: id }], isDeleted: false },
    });
    if (!item) throw new NotFoundException(`Job Grade with ID ${id} not found`);
    return item;
  }

  async create(data: any, user?: any) {
    const gradeName = String(data.gradeName || data.name || '').trim();
    if (!gradeName) throw new BadRequestException('Job grade name is required');

    return this.prisma.hrmJobGrade.create({
      data: {
        gradeName,
        gradeLevel: data.gradeLevel || data.gradeCode || null,
        minSalary: data.minSalary !== undefined ? Number(data.minSalary) : null,
        maxSalary: data.maxSalary !== undefined ? Number(data.maxSalary) : null,
        currency: data.currency || 'INR',
        description: data.description || null,
        status: data.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
  }

  async update(id: string, data: any) {
    await this.findOne(id);
    return this.prisma.hrmJobGrade.update({
      where: { id },
      data: {
        ...(data.gradeName ? { gradeName: data.gradeName } : {}),
        ...(data.gradeLevel !== undefined ? { gradeLevel: data.gradeLevel } : {}),
        ...(data.minSalary !== undefined ? { minSalary: Number(data.minSalary) } : {}),
        ...(data.maxSalary !== undefined ? { maxSalary: Number(data.maxSalary) } : {}),
        ...(data.currency ? { currency: data.currency } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status ? { status: data.status } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    const updated = await this.prisma.hrmJobGrade.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    return { message: 'Job Grade archived', item: updated };
  }
}
