import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { validateIndianGstin, validatePinCode } from '../common/gst.util';
import {
  CreateInvLocationDto,
  CreateInvWarehouseDto,
  UpdateInvLocationDto,
  UpdateInvWarehouseDto,
} from './dto/warehouse.dto';

@Injectable()
export class InvWarehousesService {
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
    if (query?.branchId) where.branchId = query.branchId;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { city: { contains: query.search, mode: 'insensitive' } },
            { state: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const warehouses = await this.prisma.invWarehouse.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true, state: true, gstin: true } },
        _count: { select: { locations: true, stockBalances: true } },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    return { data: warehouses, meta: { total: warehouses.length } };
  }

  async findOne(id: string) {
    const wh = await this.prisma.invWarehouse.findFirst({
      where: { id, isDeleted: false },
      include: {
        branch: { select: { id: true, name: true, code: true, state: true, gstin: true } },
        locations: { where: { isDeleted: false }, orderBy: { locationCode: 'asc' } },
      },
    });
    if (!wh) throw new NotFoundException('Warehouse not found');
    return wh;
  }

  async create(dto: CreateInvWarehouseDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const dup = await this.prisma.invWarehouse.findUnique({ where: { code } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Warehouse code '${code}' already exists`);
    }

    let branch: any = null;
    if (dto.branchId) {
      branch = await this.prisma.hrmBranch.findFirst({
        where: { id: dto.branchId, isDeleted: false },
      });
      if (!branch) throw new NotFoundException('Linked CRM Branch not found');
    }

    const gstin = validateIndianGstin(dto.gstin ?? branch?.gstin);
    const pinCode = validatePinCode(dto.pinCode ?? branch?.pinCode);

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.invWarehouse.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.invWarehouse.create({
        data: {
          name: dto.name.trim(),
          code,
          branchId: branch?.id ?? null,
          address: dto.address ?? branch?.address ?? null,
          city: dto.city ?? branch?.city ?? null,
          state: dto.state ?? branch?.state ?? null,
          pinCode,
          gstin,
          contactPerson: dto.contactPerson ?? null,
          contactNumber: dto.contactNumber ?? null,
          email: dto.email ?? null,
          isDefault: Boolean(dto.isDefault),
          status: dto.status || 'ACTIVE',
          createdBy: user?.id ?? null,
          workspaceId: user?.activeWorkspaceId ?? null,
        },
        include: {
          branch: { select: { id: true, name: true, code: true, state: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_WAREHOUSE_CREATED',
      entityType: 'InvWarehouse',
      entityId: created.id,
      entityName: `${created.code} - ${created.name}`,
      user,
      details: { newValues: created },
    });

    return created;
  }

  async update(id: string, dto: UpdateInvWarehouseDto, user?: any) {
    const existing = await this.prisma.invWarehouse.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Warehouse not found');

    const gstin = dto.gstin !== undefined ? validateIndianGstin(dto.gstin) : existing.gstin;
    const pinCode = dto.pinCode !== undefined ? validatePinCode(dto.pinCode) : existing.pinCode;

    if (dto.code && dto.code.trim().toUpperCase() !== existing.code) {
      const dup = await this.prisma.invWarehouse.findUnique({
        where: { code: dto.code.trim().toUpperCase() },
      });
      if (dup && !dup.isDeleted) {
        throw new ConflictException(`Warehouse code '${dto.code}' already exists`);
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.invWarehouse.updateMany({
          where: { id: { not: id }, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.invWarehouse.update({
        where: { id },
        data: {
          name: dto.name !== undefined ? dto.name.trim() : existing.name,
          code: dto.code !== undefined ? dto.code.trim().toUpperCase() : existing.code,
          branchId: dto.branchId !== undefined ? dto.branchId || null : existing.branchId,
          address: dto.address !== undefined ? dto.address : existing.address,
          city: dto.city !== undefined ? dto.city : existing.city,
          state: dto.state !== undefined ? dto.state : existing.state,
          pinCode,
          gstin,
          contactPerson: dto.contactPerson !== undefined ? dto.contactPerson : existing.contactPerson,
          contactNumber: dto.contactNumber !== undefined ? dto.contactNumber : existing.contactNumber,
          email: dto.email !== undefined ? dto.email : existing.email,
          isDefault: dto.isDefault !== undefined ? dto.isDefault : existing.isDefault,
          status: dto.status ?? existing.status,
          updatedBy: user?.id ?? null,
        },
        include: { branch: { select: { id: true, name: true, code: true, state: true } } },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_WAREHOUSE_UPDATED',
      entityType: 'InvWarehouse',
      entityId: updated.id,
      entityName: updated.name,
      user,
      details: { previousValues: existing, newValues: updated },
    });

    return updated;
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invWarehouse.findFirst({
      where: { id, isDeleted: false },
      include: { stockBalances: { where: { physicalQty: { gt: 0 } }, take: 1 } },
    });
    if (!existing) throw new NotFoundException('Warehouse not found');
    if (existing.stockBalances.length > 0) {
      throw new BadRequestException('Cannot delete warehouse with positive physical stock on hand');
    }

    await this.prisma.invWarehouse.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });

    return { message: 'Warehouse deactivated cleanly' };
  }

  // ==================== WAREHOUSE LOCATIONS (ZONE / RACK / SHELF / BIN) ====================

  async listLocations(query?: any, user?: any) {
    const where: any = { isDeleted: false, ...this.wsWhere(user) };
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.zone) where.zone = { contains: query.zone, mode: 'insensitive' };
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { locationCode: { contains: query.search, mode: 'insensitive' } },
            { zone: { contains: query.search, mode: 'insensitive' } },
            { rack: { contains: query.search, mode: 'insensitive' } },
            { bin: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const locations = await this.prisma.invWarehouseLocation.findMany({
      where,
      include: {
        warehouse: { select: { id: true, name: true, code: true, state: true } },
        _count: { select: { locationBalances: true } },
      },
      orderBy: { locationCode: 'asc' },
    });

    return { data: locations, meta: { total: locations.length } };
  }

  async createLocation(dto: CreateInvLocationDto, user?: any) {
    const wh = await this.prisma.invWarehouse.findFirst({
      where: { id: dto.warehouseId, isDeleted: false },
    });
    if (!wh) throw new NotFoundException('Warehouse not found');

    const locationCode = (
      dto.locationCode?.trim() ||
      `${wh.code}-${dto.zone.trim()}-${dto.rack.trim()}-${dto.shelf.trim()}-${dto.bin.trim()}`
    ).toUpperCase();

    const dup = await this.prisma.invWarehouseLocation.findUnique({ where: { locationCode } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Location code '${locationCode}' already exists`);
    }

    return this.prisma.invWarehouseLocation.create({
      data: {
        warehouseId: wh.id,
        zone: dto.zone.trim(),
        rack: dto.rack.trim(),
        shelf: dto.shelf.trim(),
        bin: dto.bin.trim(),
        locationCode,
        description: dto.description || null,
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? wh.workspaceId ?? null,
      },
      include: { warehouse: { select: { id: true, name: true, code: true } } },
    });
  }

  async updateLocation(id: string, dto: UpdateInvLocationDto, user?: any) {
    const existing = await this.prisma.invWarehouseLocation.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Warehouse location not found');

    return this.prisma.invWarehouseLocation.update({
      where: { id },
      data: {
        zone: dto.zone?.trim() ?? existing.zone,
        rack: dto.rack?.trim() ?? existing.rack,
        shelf: dto.shelf?.trim() ?? existing.shelf,
        bin: dto.bin?.trim() ?? existing.bin,
        locationCode: dto.locationCode?.trim().toUpperCase() ?? existing.locationCode,
        description: dto.description !== undefined ? dto.description : existing.description,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
      include: { warehouse: { select: { id: true, name: true, code: true } } },
    });
  }

  async removeLocation(id: string, user?: any) {
    const existing = await this.prisma.invWarehouseLocation.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Warehouse location not found');

    await this.prisma.invWarehouseLocation.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });
    return { message: 'Warehouse location removed' };
  }
}
