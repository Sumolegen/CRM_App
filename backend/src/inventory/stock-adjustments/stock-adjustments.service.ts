import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { InvStockHelper } from '../common/inv-stock.helper';
import { round3 } from '../common/gst.util';
import { CreateStockAdjustmentDto } from './dto/stock-adjustment.dto';

@Injectable()
export class InvStockAdjustmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(adj: any) {
    if (!adj) return adj;
    return {
      ...adj,
      items: Array.isArray(adj.items)
        ? adj.items.map((it: any) => ({
            ...it,
            systemQty: Number(it.systemQty || 0),
            countedQty: Number(it.countedQty || 0),
            varianceQty: Number(it.varianceQty || 0),
            unitCost: Number(it.unitCost || 0),
          }))
        : [],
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
    if (query?.adjustmentType && query.adjustmentType !== 'ALL') {
      where.adjustmentType = query.adjustmentType;
    }
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { adjustmentNumber: { contains: query.search, mode: 'insensitive' } },
            { reason: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invStockAdjustment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          warehouse: { select: { id: true, name: true, code: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invStockAdjustment.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async create(dto: CreateStockAdjustmentDto, user?: any) {
    const [wh, settings] = await Promise.all([
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!wh) throw new NotFoundException('Warehouse not found');

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more stock adjustment products are invalid');
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    const lineCreates = [];
    for (const item of dto.items) {
      const prod = productMap.get(item.productId)!;
      const bal = await this.prisma.invStockBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: item.productId,
            warehouseId: wh.id,
          },
        },
      });
      const systemQty = round3(Number(bal?.physicalQty || 0));

      let countedQty = systemQty;
      let varianceQty = 0;

      if (item.countedQty !== undefined && item.countedQty !== null) {
        countedQty = round3(Number(item.countedQty));
        varianceQty = round3(countedQty - systemQty);
      } else if (item.varianceQty !== undefined && item.varianceQty !== null) {
        varianceQty = round3(Number(item.varianceQty));
        countedQty = round3(Math.max(0, systemQty + varianceQty));
      } else {
        throw new BadRequestException(
          `Provide either countedQty or varianceQty for product '${prod.name}'`,
        );
      }

      const unitCost =
        item.unitCost !== undefined
          ? item.unitCost
          : Number(bal?.weightedAvgCost || prod.purchasePrice || 0);

      lineCreates.push({
        productId: item.productId,
        systemQty,
        countedQty,
        varianceQty,
        unitCost,
        batchNumber: item.batchNumber?.trim() || null,
        notes: item.notes?.trim() || null,
      });
    }

    const count = await this.prisma.invStockAdjustment.count();
    const prefix = settings?.adjustmentNumberPrefix || 'ADJ-';
    const adjustmentNumber = (
      dto.adjustmentNumber?.trim() ||
      `${prefix}${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invStockAdjustment.findUnique({
      where: { adjustmentNumber },
    });
    if (dup) throw new ConflictException(`Adjustment number '${adjustmentNumber}' already exists`);

    const created = await this.prisma.invStockAdjustment.create({
      data: {
        adjustmentNumber,
        warehouseId: wh.id,
        adjustmentDate: dto.adjustmentDate ? new Date(dto.adjustmentDate) : new Date(),
        adjustmentType: dto.adjustmentType,
        reason: dto.reason.trim(),
        status: 'PENDING_APPROVAL',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: { create: lineCreates },
      },
      include: { warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_ADJUSTMENT_CREATED',
      entityType: 'InvStockAdjustment',
      entityId: created.id,
      entityName: created.adjustmentNumber,
      user,
      details: { adjustmentType: dto.adjustmentType, reason: dto.reason },
    });

    return this.serialize(created);
  }

  async approveAndPost(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const adj = await tx.invStockAdjustment.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!adj) throw new NotFoundException('Stock adjustment not found');
      if (adj.status === 'APPROVED_POSTED') {
        throw new ConflictException(`Adjustment '${adj.adjustmentNumber}' has already been posted`);
      }
      if (!['DRAFT', 'PENDING_APPROVAL'].includes(adj.status)) {
        throw new ConflictException(`Cannot post adjustment in status '${adj.status}'`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: adj.workspaceId ?? null },
      });

      for (const item of adj.items) {
        const variance = round3(Number(item.varianceQty || 0));
        if (variance > 0) {
          await this.stockHelper.applyInward(tx, {
            productId: item.productId,
            warehouseId: adj.warehouseId,
            quantity: variance,
            unitCost: Number(item.unitCost || 0),
            transactionType: 'ADJUSTMENT_IN',
            referenceType: 'ADJUSTMENT',
            referenceId: adj.id,
            referenceNumber: adj.adjustmentNumber,
            remarks: `${adj.adjustmentType}: ${adj.reason}`,
            userId: adj.createdBy ?? user?.id ?? null,
            approvedBy: user?.id ?? user?.email ?? 'MANAGER',
            workspaceId: adj.workspaceId ?? null,
            batchNumber: item.batchNumber,
            valuationMethod: settings?.valuationMethod || 'FIFO',
          });
        } else if (variance < 0) {
          const outQty = Math.abs(variance);
          await this.stockHelper.applyOutward(tx, {
            productId: item.productId,
            warehouseId: adj.warehouseId,
            quantity: outQty,
            transactionType: 'ADJUSTMENT_OUT',
            referenceType: 'ADJUSTMENT',
            referenceId: adj.id,
            referenceNumber: adj.adjustmentNumber,
            remarks: `${adj.adjustmentType}: ${adj.reason}`,
            userId: adj.createdBy ?? user?.id ?? null,
            approvedBy: user?.id ?? user?.email ?? 'MANAGER',
            workspaceId: adj.workspaceId ?? null,
            batchNumber: item.batchNumber,
            allowNegativeStock: Boolean(settings?.allowNegativeStock),
            valuationMethod: settings?.valuationMethod || 'FIFO',
          });

          if (adj.adjustmentType === 'DAMAGED' || adj.adjustmentType === 'EXPIRED') {
            await tx.invStockBalance.update({
              where: {
                productId_warehouseId: {
                  productId: item.productId,
                  warehouseId: adj.warehouseId,
                },
              },
              data: {
                damagedQty: { increment: outQty },
              },
            });
          }
        }
      }

      return tx.invStockAdjustment.update({
        where: { id },
        data: {
          status: 'APPROVED_POSTED',
          approvedBy: user?.id ?? user?.email ?? 'MANAGER',
          approvedAt: new Date(),
        },
        include: { warehouse: true, items: { include: { product: true } } },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_ADJUSTMENT_POSTED',
      entityType: 'InvStockAdjustment',
      entityId: result.id,
      entityName: result.adjustmentNumber,
      user,
    });

    return this.serialize(result);
  }

  async reject(id: string, user?: any) {
    const adj = await this.prisma.invStockAdjustment.findUnique({ where: { id } });
    if (!adj) throw new NotFoundException('Stock adjustment not found');
    if (adj.status === 'APPROVED_POSTED') {
      throw new ConflictException('Cannot reject an already posted stock adjustment');
    }
    const updated = await this.prisma.invStockAdjustment.update({
      where: { id },
      data: {
        status: 'REJECTED',
        approvedBy: user?.id ?? user?.email ?? 'MANAGER',
        approvedAt: new Date(),
      },
    });
    return this.serialize(updated);
  }
}
