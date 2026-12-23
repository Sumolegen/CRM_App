import { Injectable, NotFoundException, BadRequestException, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HrmEmploymentTypesService implements OnModuleInit {
  private readonly logger = new Logger(HrmEmploymentTypesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.ensureIndianCategories().catch((err) =>
      this.logger.warn(`Deferred employment types check: ${err?.message}`),
    );
  }

  async ensureIndianCategories() {
    const count = await this.prisma.hrmEmploymentType.count({ where: { isDeleted: false } });
    if (count === 0) {
      await this.prisma.hrmEmploymentType.createMany({
        data: [
          {
            name: 'Permanent Full-Time',
            code: 'PERMANENT_FT',
            category: 'PERMANENT',
            isPermanent: true,
            defaultNoticePeriodDays: 60,
            defaultProbationMonths: 6,
            gratuityEligibleRule: '5_YEARS',
            description: 'Regular permanent payroll employee (5-year continuous gratuity rule)',
          },
          {
            name: 'Fixed-Term Employee (FTE)',
            code: 'FIXED_TERM',
            category: 'FIXED_TERM',
            isPermanent: false,
            defaultNoticePeriodDays: 30,
            defaultProbationMonths: 0,
            gratuityEligibleRule: '1_YEAR_FTE',
            description: 'Direct fixed-term payroll employee (Code on Social Security 2020: 1-year pro-rata gratuity)',
          },
          {
            name: 'Probationer',
            code: 'PROBATIONER',
            category: 'PROBATIONER',
            isPermanent: true,
            defaultNoticePeriodDays: 15,
            defaultProbationMonths: 6,
            gratuityEligibleRule: '5_YEARS',
            description: 'New joiner currently under probation evaluation period',
          },
          {
            name: 'Contractual / Consultant',
            code: 'CONTRACT',
            category: 'CONTRACT',
            isPermanent: false,
            defaultNoticePeriodDays: 30,
            defaultProbationMonths: 0,
            gratuityEligibleRule: 'NOT_APPLICABLE',
            description: 'Fixed-duration contractual specialist',
          },
          {
            name: 'Intern / Apprentice',
            code: 'INTERN',
            category: 'INTERN',
            isPermanent: false,
            defaultNoticePeriodDays: 7,
            defaultProbationMonths: 0,
            gratuityEligibleRule: 'NOT_APPLICABLE',
            description: 'Trainee, intern, or apprentice under Apprentices Act / stipend policy',
          },
        ],
      });
    }
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    let result = await this.prisma.hrmEmploymentType.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.name?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q) ||
          item.category?.toLowerCase().includes(q),
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmploymentType.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
    });
    if (!item) throw new NotFoundException(`Employment Type with ID ${id} not found`);
    return item;
  }

  async create(data: any, user?: any) {
    const name = String(data.name || '').trim();
    if (!name) throw new BadRequestException('Employment type name is required');
    const code = (data.code || name.replace(/[^a-zA-Z0-9]/g, '_')).toUpperCase();
    const category = data.category || 'PERMANENT';

    return this.prisma.hrmEmploymentType.create({
      data: {
        name,
        code,
        category,
        description: data.description || null,
        isPermanent: data.isPermanent !== undefined ? Boolean(data.isPermanent) : category === 'PERMANENT',
        defaultNoticePeriodDays: data.defaultNoticePeriodDays ? Number(data.defaultNoticePeriodDays) : 30,
        defaultProbationMonths: data.defaultProbationMonths !== undefined ? Number(data.defaultProbationMonths) : 6,
        gratuityEligibleRule:
          data.gratuityEligibleRule ||
          (category === 'FIXED_TERM' ? '1_YEAR_FTE' : category === 'PERMANENT' ? '5_YEARS' : 'NOT_APPLICABLE'),
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
  }

  async update(id: string, data: any) {
    await this.findOne(id);
    return this.prisma.hrmEmploymentType.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.category ? { category: data.category } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.isPermanent !== undefined ? { isPermanent: Boolean(data.isPermanent) } : {}),
        ...(data.defaultNoticePeriodDays !== undefined ? { defaultNoticePeriodDays: Number(data.defaultNoticePeriodDays) } : {}),
        ...(data.defaultProbationMonths !== undefined ? { defaultProbationMonths: Number(data.defaultProbationMonths) } : {}),
        ...(data.gratuityEligibleRule !== undefined ? { gratuityEligibleRule: data.gratuityEligibleRule } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    const updated = await this.prisma.hrmEmploymentType.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });
    return { message: 'Employment Type archived', item: updated };
  }
}
