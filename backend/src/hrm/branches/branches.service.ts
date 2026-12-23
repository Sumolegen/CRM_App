import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  CreateBranchDto,
  CreateCostCenterDto,
  CreateJobRoleDto,
} from './dto/branch.dto';

@Injectable()
export class HrmBranchesService implements OnModuleInit {
  private readonly logger = new Logger(HrmBranchesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async onModuleInit() {
    this.ensureDefaultIndianBranch().catch((err) =>
      this.logger.warn(`Deferred default branch check: ${err?.message}`),
    );
  }

  async ensureDefaultIndianBranch() {
    const count = await this.prisma.hrmBranch.count({ where: { isDeleted: false } });
    if (count === 0) {
      await this.prisma.hrmBranch.create({
        data: {
          name: 'Chennai Corporate HQ',
          code: 'TN-CHE-HQ',
          state: 'Tamil Nadu',
          city: 'Chennai',
          address: 'Tidel Park, Taramani, Chennai',
          pinCode: '600113',
          establishmentType: 'SHOPS_AND_ESTABLISHMENT',
          industry: 'Shops & Establishments / IT',
          isHeadquarters: true,
          standardWorkHours: 8,
          workingDaysPerWeek: 5,
          weeklyOffPattern: { sunday: true, alternateSaturday: false, saturday: true },
          status: 'ACTIVE',
        },
      });
    }
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.state) where.state = query.state;
    if (query?.status) where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    let branches = await this.prisma.hrmBranch.findMany({
      where,
      include: {
        _count: { select: { employees: true, locations: true, departments: true } },
      },
      orderBy: [{ isHeadquarters: 'desc' }, { createdAt: 'desc' }],
    });

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      branches = branches.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.state.toLowerCase().includes(q) ||
          (b.city || '').toLowerCase().includes(q),
      );
    }

    return {
      data: branches.map((b) => ({
        ...b,
        employeeCount: b._count?.employees ?? 0,
      })),
      meta: { total: branches.length },
    };
  }

  async findOne(id: string) {
    const branch = await this.prisma.hrmBranch.findFirst({
      where: { OR: [{ id }, { code: id }], isDeleted: false },
      include: {
        locations: { where: { isDeleted: false } },
        costCenters: { where: { isDeleted: false } },
        _count: { select: { employees: true } },
      },
    });
    if (!branch) throw new NotFoundException(`Branch ${id} not found`);
    return branch;
  }

  async create(dto: CreateBranchDto, user?: any) {
    const code =
      (dto.code || `${dto.state.slice(0, 2)}-${dto.name.slice(0, 4)}-${Date.now().toString().slice(-3)}`)
        .replace(/\s+/g, '-')
        .toUpperCase();

    const created = await this.prisma.hrmBranch.create({
      data: {
        name: dto.name.trim(),
        code,
        state: dto.state.trim(),
        city: dto.city?.trim() || null,
        address: dto.address?.trim() || null,
        pinCode: dto.pinCode?.trim() || null,
        establishmentType: dto.establishmentType || 'SHOPS_AND_ESTABLISHMENT',
        industry: dto.industry || 'Shops & Establishments / IT',
        tanNumber: dto.tanNumber?.toUpperCase() || null,
        panNumber: dto.panNumber?.toUpperCase() || null,
        gstin: dto.gstin?.toUpperCase() || null,
        epfEstablishmentCode: dto.epfEstablishmentCode || null,
        esicEmployerCode: dto.esicEmployerCode || null,
        ptRegistrationNumber: dto.ptRegistrationNumber || null,
        lwfRegistrationNumber: dto.lwfRegistrationNumber || null,
        linNumber: dto.linNumber || null,
        weeklyOffPattern: dto.weeklyOffPattern ?? { sunday: true, alternateSaturday: false },
        standardWorkHours: dto.standardWorkHours ?? 8.0,
        workingDaysPerWeek: dto.workingDaysPerWeek ?? 5,
        isHeadquarters: Boolean(dto.isHeadquarters),
        status: dto.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_BRANCH',
      entityId: created.id,
      entityName: created.name,
      user,
      details: { state: created.state, code: created.code },
    });

    return created;
  }

  async update(id: string, dto: Partial<CreateBranchDto>, user?: any) {
    await this.findOne(id);
    const updated = await this.prisma.hrmBranch.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.pinCode !== undefined ? { pinCode: dto.pinCode } : {}),
        ...(dto.establishmentType !== undefined ? { establishmentType: dto.establishmentType } : {}),
        ...(dto.industry !== undefined ? { industry: dto.industry } : {}),
        ...(dto.tanNumber !== undefined ? { tanNumber: dto.tanNumber?.toUpperCase() || null } : {}),
        ...(dto.panNumber !== undefined ? { panNumber: dto.panNumber?.toUpperCase() || null } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin?.toUpperCase() || null } : {}),
        ...(dto.epfEstablishmentCode !== undefined ? { epfEstablishmentCode: dto.epfEstablishmentCode } : {}),
        ...(dto.esicEmployerCode !== undefined ? { esicEmployerCode: dto.esicEmployerCode } : {}),
        ...(dto.ptRegistrationNumber !== undefined ? { ptRegistrationNumber: dto.ptRegistrationNumber } : {}),
        ...(dto.lwfRegistrationNumber !== undefined ? { lwfRegistrationNumber: dto.lwfRegistrationNumber } : {}),
        ...(dto.linNumber !== undefined ? { linNumber: dto.linNumber } : {}),
        ...(dto.weeklyOffPattern !== undefined ? { weeklyOffPattern: dto.weeklyOffPattern } : {}),
        ...(dto.standardWorkHours !== undefined ? { standardWorkHours: dto.standardWorkHours } : {}),
        ...(dto.workingDaysPerWeek !== undefined ? { workingDaysPerWeek: dto.workingDaysPerWeek } : {}),
        ...(dto.isHeadquarters !== undefined ? { isHeadquarters: dto.isHeadquarters } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_BRANCH',
      entityId: updated.id,
      entityName: updated.name,
      user,
    });

    return updated;
  }

  async remove(id: string, user?: any) {
    const branch = await this.findOne(id);
    const updated = await this.prisma.hrmBranch.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });

    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_BRANCH',
      entityId: branch.id,
      entityName: branch.name,
      user,
    });

    return { message: 'Branch soft-deleted successfully', item: updated };
  }

  // Cost Centres
  async listCostCenters(currentUser?: any) {
    const where: any = { isDeleted: false };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }
    const items = await this.prisma.hrmCostCenter.findMany({
      where,
      include: { branch: true, department: true, _count: { select: { employees: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { data: items, meta: { total: items.length } };
  }

  async createCostCenter(dto: CreateCostCenterDto, user?: any) {
    const created = await this.prisma.hrmCostCenter.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        branchId: dto.branchId || null,
        departmentId: dto.departmentId || null,
        budgetAmount: dto.budgetAmount ?? 0,
        status: dto.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { branch: true, department: true },
    });
    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_COST_CENTER',
      entityId: created.id,
      entityName: `${created.code} - ${created.name}`,
      user,
    });
    return created;
  }

  async removeCostCenter(id: string) {
    const cc = await this.prisma.hrmCostCenter.findUnique({ where: { id } });
    if (!cc) throw new NotFoundException(`Cost Center ${id} not found`);
    await this.prisma.hrmCostCenter.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    return { message: 'Cost Center archived' };
  }

  // Job Roles
  async listJobRoles(currentUser?: any) {
    const where: any = { isDeleted: false };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }
    const items = await this.prisma.hrmJobRole.findMany({
      where,
      include: { department: true, _count: { select: { employees: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { data: items, meta: { total: items.length } };
  }

  async createJobRole(dto: CreateJobRoleDto, user?: any) {
    const created = await this.prisma.hrmJobRole.create({
      data: {
        code: (dto.code || dto.title.slice(0, 6)).toUpperCase(),
        title: dto.title.trim(),
        departmentId: dto.departmentId || null,
        description: dto.description || null,
        status: dto.status || 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { department: true },
    });
    return created;
  }

  async removeJobRole(id: string) {
    const jr = await this.prisma.hrmJobRole.findUnique({ where: { id } });
    if (!jr) throw new NotFoundException(`Job Role ${id} not found`);
    await this.prisma.hrmJobRole.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    });
    return { message: 'Job Role archived' };
  }
}
