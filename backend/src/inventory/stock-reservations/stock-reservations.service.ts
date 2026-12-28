import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { round3 } from '../common/gst.util';
import {
  CreateStockReservationDto,
  ReleaseStockReservationDto,
} from './dto/stock-reservation.dto';

@Injectable()
export class InvStockReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(r: any) {
    if (!r) return r;
    const reservedQty = Number(r.reservedQty || 0);
    const releasedQty = Number(r.releasedQty || 0);
    return {
      ...r,
      reservedQty,
      releasedQty,
      remainingReservedQty: round3(Math.max(0, reservedQty - releasedQty)),
    };
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { referenceId: { contains: query.search, mode: 'insensitive' } },
            { referenceType: { contains: query.search, mode: 'insensitive' } },
            { product: { name: { contains: query.search, mode: 'insensitive' } } },
            { product: { sku: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invStockReservation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.invStockReservation.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async reserve(dto: CreateStockReservationDto, user?: any) {
    const qty = round3(dto.reservedQty);

    const created = await this.prisma.$transaction(async (tx) => {
      const [product, warehouse] = await Promise.all([
        tx.invProduct.findFirst({ where: { id: dto.productId, isDeleted: false } }),
        tx.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
      ]);
      if (!product) throw new NotFoundException('Product not found');
      if (!warehouse) throw new NotFoundException('Warehouse not found');

      const bal = await tx.invStockBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        },
      });

      const phys = Number(bal?.physicalQty || 0);
      const resv = Number(bal?.reservedQty || 0);
      const avail = round3(phys - resv);

      if (avail < qty) {
        throw new BadRequestException(
          `Cannot reserve ${qty} units of '${product.name}' — only ${avail} available (Physical: ${phys}, Already Reserved: ${resv})`,
        );
      }

      const nextResv = round3(resv + qty);
      const nextAvail = round3(phys - nextResv);

      await tx.invStockBalance.update({
        where: { id: bal!.id },
        data: { reservedQty: nextResv, availableQty: nextAvail },
      });

      return tx.invStockReservation.create({
        data: {
          productId: product.id,
          warehouseId: warehouse.id,
          referenceType: dto.referenceType?.trim() || 'SALES_ORDER',
          referenceId: dto.referenceId.trim(),
          reservedQty: qty,
          releasedQty: 0,
          status: 'ACTIVE',
          reservedBy: user?.id ?? user?.email ?? null,
          workspaceId: user?.activeWorkspaceId ?? null,
        },
        include: { product: true, warehouse: true },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_STOCK_RESERVED',
      entityType: 'InvStockReservation',
      entityId: created.id,
      entityName: `${created.referenceType}:${created.referenceId}`,
      user,
      details: { productId: dto.productId, warehouseId: dto.warehouseId, reservedQty: qty },
    });

    return this.serialize(created);
  }

  async release(id: string, dto: ReleaseStockReservationDto = {}, user?: any) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.invStockReservation.findUnique({ where: { id } });
      if (!res) throw new NotFoundException('Stock reservation not found');
      if (res.status === 'RELEASED' || res.status === 'FULFILLED') {
        throw new ConflictException(`Reservation is already '${res.status}'`);
      }

      const totalReserved = Number(res.reservedQty || 0);
      const alreadyReleased = Number(res.releasedQty || 0);
      const activeRemaining = round3(totalReserved - alreadyReleased);
      if (activeRemaining <= 0) {
        throw new ConflictException('No remaining reserved stock to release');
      }

      const releaseQty =
        dto.releaseQty !== undefined ? round3(dto.releaseQty) : activeRemaining;
      if (releaseQty > activeRemaining + 0.0005) {
        throw new BadRequestException(
          `Release quantity (${releaseQty}) exceeds active reserved balance (${activeRemaining})`,
        );
      }

      const bal = await tx.invStockBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: res.productId,
            warehouseId: res.warehouseId,
          },
        },
      });
      if (bal) {
        const phys = Number(bal.physicalQty || 0);
        const nextReserved = Math.max(0, round3(Number(bal.reservedQty || 0) - releaseQty));
        const nextAvail = round3(phys - nextReserved);
        await tx.invStockBalance.update({
          where: { id: bal.id },
          data: { reservedQty: nextReserved, availableQty: nextAvail },
        });
      }

      const nextReleasedTotal = round3(alreadyReleased + releaseQty);
      const nextStatus = nextReleasedTotal >= totalReserved - 0.0005 ? 'RELEASED' : 'ACTIVE';

      return tx.invStockReservation.update({
        where: { id },
        data: { releasedQty: nextReleasedTotal, status: nextStatus },
        include: { product: true, warehouse: true },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_STOCK_RESERVATION_RELEASED',
      entityType: 'InvStockReservation',
      entityId: updated.id,
      entityName: `${updated.referenceType}:${updated.referenceId}`,
      user,
    });

    return this.serialize(updated);
  }
}
