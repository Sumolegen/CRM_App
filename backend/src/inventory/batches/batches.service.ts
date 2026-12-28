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
import { CreateBatchDto, UpdateBatchStatusDto } from './dto/batch.dto';

@Injectable()
export class InvBatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(b: any, alertDays: number) {
    const now = Date.now();
    const expMs = b.expiryDate ? new Date(b.expiryDate).getTime() : null;
    const daysToExpiry =
      expMs !== null ? Math.ceil((expMs - now) / (1000 * 60 * 60 * 24)) : null;

    let expiryAlertLevel: 'EXPIRED' | 'NEAR_EXPIRY' | 'OK' | 'NO_EXPIRY' = 'NO_EXPIRY';
    if (daysToExpiry !== null) {
      if (daysToExpiry <= 0) expiryAlertLevel = 'EXPIRED';
      else if (daysToExpiry <= alertDays) expiryAlertLevel = 'NEAR_EXPIRY';
      else expiryAlertLevel = 'OK';
    }

    return {
      ...b,
      receivedQty: Number(b.receivedQty || 0),
      availableQty: Number(b.availableQty || 0),
      unitCost: Number(b.unitCost || 0),
      daysToExpiry,
      expiryAlertLevel,
    };
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 30));
    const skip = (page - 1) * limit;

    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: user?.activeWorkspaceId ?? null },
    });
    const alertDays = Number(settings?.expiryAlertDays ?? 30);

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
            { batchNumber: { contains: query.search, mode: 'insensitive' } },
            { product: { name: { contains: query.search, mode: 'insensitive' } } },
            { product: { sku: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const orderBy: any =
      query?.fefoOrder === 'true'
        ? [{ expiryDate: 'asc' }, { createdAt: 'asc' }]
        : [{ createdAt: 'desc' }];

    const rows = await this.prisma.invBatch.findMany({
      where,
      orderBy,
      include: {
        product: { select: { id: true, name: true, sku: true, trackExpiry: true, unit: { select: { symbol: true } } } },
        warehouse: { select: { id: true, name: true, code: true } },
        supplier: { select: { id: true, supplierName: true } },
        grn: { select: { id: true, grnNumber: true } },
      },
    });

    let mapped = rows.map((r) => this.serialize(r, alertDays));
    if (query?.expiryWindow === 'EXPIRED') {
      mapped = mapped.filter((r) => r.expiryAlertLevel === 'EXPIRED' && r.availableQty > 0);
    } else if (query?.expiryWindow === 'NEAR_EXPIRY') {
      mapped = mapped.filter((r) => r.expiryAlertLevel === 'NEAR_EXPIRY' && r.availableQty > 0);
    }

    return createPaginatedResponse(mapped.slice(skip, skip + limit), mapped.length, page, limit);
  }

  async getExpiryAlerts(user?: any) {
    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: user?.activeWorkspaceId ?? null },
    });
    const alertDays = Number(settings?.expiryAlertDays ?? 30);
    const now = new Date();
    const cutoff = new Date(now.getTime() + alertDays * 24 * 60 * 60 * 1000);

    const rows = await this.prisma.invBatch.findMany({
      where: {
        availableQty: { gt: 0 },
        expiryDate: { lte: cutoff },
        status: { in: ['ACTIVE', 'EXPIRED', 'QUARANTINE'] },
      },
      orderBy: { expiryDate: 'asc' },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    });

    const items = rows.map((r) => this.serialize(r, alertDays));
    return {
      expiryAlertDays: alertDays,
      expiredCount: items.filter((i) => i.expiryAlertLevel === 'EXPIRED').length,
      nearExpiryCount: items.filter((i) => i.expiryAlertLevel === 'NEAR_EXPIRY').length,
      items,
    };
  }

  async previewFefoPick(query: { productId: string; warehouseId: string; requiredQty: number }) {
    const reqQty = round3(Number(query.requiredQty || 0));
    if (!query.productId || !query.warehouseId || reqQty <= 0) {
      throw new BadRequestException('productId, warehouseId, and positive requiredQty are required');
    }

    const activeBatches = await this.prisma.invBatch.findMany({
      where: {
        productId: query.productId,
        warehouseId: query.warehouseId,
        status: 'ACTIVE',
        availableQty: { gt: 0 },
      },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
    });

    let remaining = reqQty;
    const allocations: Array<{
      batchId: string;
      batchNumber: string;
      expiryDate: Date | null;
      pickQty: number;
      batchAvailableAfterPick: number;
    }> = [];

    for (const batch of activeBatches) {
      if (remaining <= 0) break;
      const avail = Number(batch.availableQty || 0);
      const take = round3(Math.min(avail, remaining));
      allocations.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        pickQty: take,
        batchAvailableAfterPick: round3(avail - take),
      });
      remaining = round3(remaining - take);
    }

    return {
      productId: query.productId,
      warehouseId: query.warehouseId,
      requestedQty: reqQty,
      fulfilledQty: round3(reqQty - remaining),
      shortfallQty: remaining,
      allocations,
    };
  }

  async create(dto: CreateBatchDto, user?: any) {
    const [product, warehouse] = await Promise.all([
      this.prisma.invProduct.findFirst({ where: { id: dto.productId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!product || !warehouse) {
      throw new NotFoundException('Product or warehouse not found');
    }

    const cleanBatch = dto.batchNumber.trim();
    const dup = await this.prisma.invBatch.findUnique({
      where: {
        productId_warehouseId_batchNumber: {
          productId: product.id,
          warehouseId: warehouse.id,
          batchNumber: cleanBatch,
        },
      },
    });
    if (dup) {
      throw new ConflictException(`Batch '${cleanBatch}' already exists in this warehouse`);
    }

    const created = await this.prisma.invBatch.create({
      data: {
        batchNumber: cleanBatch,
        productId: product.id,
        warehouseId: warehouse.id,
        supplierId: dto.supplierId || null,
        mfgDate: dto.mfgDate ? new Date(dto.mfgDate) : null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        receivedQty: dto.receivedQty,
        availableQty: dto.receivedQty,
        unitCost: dto.unitCost !== undefined ? dto.unitCost : Number(product.purchasePrice || 0),
        status: 'ACTIVE',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { product: true, warehouse: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_BATCH_CREATED',
      entityType: 'InvBatch',
      entityId: created.id,
      entityName: `${created.batchNumber} (${product.sku})`,
      user,
    });

    return this.serialize(created, 30);
  }

  async updateStatus(id: string, dto: UpdateBatchStatusDto, user?: any) {
    const existing = await this.prisma.invBatch.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Batch not found');

    const updated = await this.prisma.invBatch.update({
      where: { id },
      data: { status: dto.status },
      include: { product: true, warehouse: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_BATCH_STATUS_UPDATED',
      entityType: 'InvBatch',
      entityId: updated.id,
      entityName: updated.batchNumber,
      user,
      details: { from: existing.status, to: dto.status },
    });

    return this.serialize(updated, 30);
  }

  async markExpiredBatches(user?: any) {
    const now = new Date();
    const res = await this.prisma.invBatch.updateMany({
      where: {
        status: 'ACTIVE',
        expiryDate: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });

    if (res.count > 0) {
      await this.auditHelper.logAction({
        action: 'INV_BATCHES_MARKED_EXPIRED',
        entityType: 'InvBatch',
        entityName: `Marked ${res.count} batch(es) EXPIRED`,
        user,
        details: { markedCount: res.count },
      });
    }

    return { markedExpiredCount: res.count };
  }
}
