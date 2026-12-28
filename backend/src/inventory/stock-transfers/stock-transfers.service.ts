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
import { CreateStockTransferDto } from './dto/stock-transfer.dto';

@Injectable()
export class InvStockTransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(tr: any) {
    if (!tr) return tr;
    return {
      ...tr,
      items: Array.isArray(tr.items)
        ? tr.items.map((it: any) => ({
            ...it,
            quantity: Number(it.quantity || 0),
            dispatchedQty: Number(it.dispatchedQty || 0),
            receivedQty: Number(it.receivedQty || 0),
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
    if (query?.sourceWarehouseId) where.sourceWarehouseId = query.sourceWarehouseId;
    if (query?.destinationWarehouseId) where.destinationWarehouseId = query.destinationWarehouseId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { transferNumber: { contains: query.search, mode: 'insensitive' } },
            { notes: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invStockTransfer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          sourceWarehouse: { select: { id: true, name: true, code: true } },
          destinationWarehouse: { select: { id: true, name: true, code: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invStockTransfer.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async create(dto: CreateStockTransferDto, user?: any) {
    if (dto.sourceWarehouseId === dto.destinationWarehouseId) {
      throw new BadRequestException('Source warehouse and destination warehouse must be different');
    }

    const [src, dest, settings] = await Promise.all([
      this.prisma.invWarehouse.findFirst({ where: { id: dto.sourceWarehouseId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.destinationWarehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!src || !dest) {
      throw new NotFoundException('Source or destination warehouse not found');
    }

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more transfer products are invalid');
    }

    const count = await this.prisma.invStockTransfer.count();
    const prefix = settings?.transferNumberPrefix || 'STR-';
    const transferNumber = (
      dto.transferNumber?.trim() || `${prefix}${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invStockTransfer.findUnique({ where: { transferNumber } });
    if (dup) throw new ConflictException(`Transfer number '${transferNumber}' already exists`);

    const created = await this.prisma.invStockTransfer.create({
      data: {
        transferNumber,
        sourceWarehouseId: src.id,
        destinationWarehouseId: dest.id,
        transferDate: dto.transferDate ? new Date(dto.transferDate) : new Date(),
        expectedArrivalDate: dto.expectedArrivalDate ? new Date(dto.expectedArrivalDate) : null,
        notes: dto.notes?.trim() || null,
        status: 'DRAFT',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: {
          create: dto.items.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
            batchNumber: it.batchNumber?.trim() || null,
          })),
        },
      },
      include: {
        sourceWarehouse: true,
        destinationWarehouse: true,
        items: { include: { product: true } },
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_TRANSFER_CREATED',
      entityType: 'InvStockTransfer',
      entityId: created.id,
      entityName: created.transferNumber,
      user,
    });

    return this.serialize(created);
  }

  async submitForApproval(id: string, user?: any) {
    const tr = await this.prisma.invStockTransfer.findUnique({ where: { id } });
    if (!tr) throw new NotFoundException('Stock transfer not found');
    if (tr.status !== 'DRAFT') {
      throw new ConflictException(`Transfer is already '${tr.status}'`);
    }

    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: tr.workspaceId ?? null },
    });
    const nextStatus =
      settings?.requireTransferApproval === false ? 'APPROVED' : 'PENDING_APPROVAL';

    const updated = await this.prisma.invStockTransfer.update({
      where: { id },
      data: {
        status: nextStatus,
        approvedBy: nextStatus === 'APPROVED' ? user?.id ?? 'AUTO' : null,
      },
    });
    return this.serialize(updated);
  }

  async approve(id: string, user?: any) {
    const tr = await this.prisma.invStockTransfer.findUnique({ where: { id } });
    if (!tr) throw new NotFoundException('Stock transfer not found');
    if (!['DRAFT', 'PENDING_APPROVAL'].includes(tr.status)) {
      throw new ConflictException(`Cannot approve transfer in status '${tr.status}'`);
    }
    const updated = await this.prisma.invStockTransfer.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedBy: user?.id ?? user?.email ?? 'MANAGER',
      },
    });
    return this.serialize(updated);
  }

  async dispatch(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const tr = await tx.invStockTransfer.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!tr) throw new NotFoundException('Stock transfer not found');
      if (tr.status === 'IN_TRANSIT' || tr.status === 'RECEIVED') {
        throw new ConflictException(`Transfer '${tr.transferNumber}' has already been dispatched`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: tr.workspaceId ?? null },
      });

      if (settings?.requireTransferApproval !== false && tr.status !== 'APPROVED') {
        throw new BadRequestException('Stock transfer must be APPROVED before dispatch');
      }

      for (const item of tr.items) {
        const qty = Number(item.quantity);
        await this.stockHelper.applyOutward(tx, {
          productId: item.productId,
          warehouseId: tr.sourceWarehouseId,
          quantity: qty,
          transactionType: 'TRANSFER_OUT',
          referenceType: 'TRANSFER',
          referenceId: tr.id,
          referenceNumber: tr.transferNumber,
          remarks: tr.notes || `Inter-warehouse dispatch ${tr.transferNumber}`,
          userId: tr.createdBy ?? user?.id ?? null,
          approvedBy: tr.approvedBy ?? user?.id ?? null,
          workspaceId: tr.workspaceId ?? null,
          batchNumber: item.batchNumber,
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
          valuationMethod: settings?.valuationMethod || 'FIFO',
        });

        await tx.invStockTransferItem.update({
          where: { id: item.id },
          data: { dispatchedQty: qty },
        });

        // Track in-transit quantity on destination warehouse balance
        const destBal = await tx.invStockBalance.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: tr.destinationWarehouseId,
            },
          },
        });
        if (destBal) {
          await tx.invStockBalance.update({
            where: { id: destBal.id },
            data: { inTransitQty: round3(Number(destBal.inTransitQty || 0) + qty) },
          });
        } else {
          await tx.invStockBalance.create({
            data: {
              productId: item.productId,
              warehouseId: tr.destinationWarehouseId,
              inTransitQty: qty,
              workspaceId: tr.workspaceId ?? null,
            },
          });
        }
      }

      return tx.invStockTransfer.update({
        where: { id },
        data: { status: 'IN_TRANSIT', dispatchedAt: new Date() },
        include: {
          sourceWarehouse: true,
          destinationWarehouse: true,
          items: { include: { product: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_TRANSFER_DISPATCHED',
      entityType: 'InvStockTransfer',
      entityId: result.id,
      entityName: result.transferNumber,
      user,
    });

    return this.serialize(result);
  }

  async receive(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const tr = await tx.invStockTransfer.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
      if (!tr) throw new NotFoundException('Stock transfer not found');
      if (tr.status === 'RECEIVED') {
        throw new ConflictException(`Transfer '${tr.transferNumber}' has already been received`);
      }
      if (tr.status !== 'IN_TRANSIT') {
        throw new BadRequestException('Only IN_TRANSIT transfers can be received');
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: tr.workspaceId ?? null },
      });

      for (const item of tr.items) {
        const qty = Number(item.dispatchedQty || item.quantity || 0);
        const srcBal = await tx.invStockBalance.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: tr.sourceWarehouseId,
            },
          },
        });
        const transferUnitCost = Number(
          srcBal?.weightedAvgCost || item.product?.purchasePrice || 0,
        );

        const destBal = await tx.invStockBalance.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: tr.destinationWarehouseId,
            },
          },
        });
        if (destBal) {
          await tx.invStockBalance.update({
            where: { id: destBal.id },
            data: {
              inTransitQty: Math.max(0, round3(Number(destBal.inTransitQty || 0) - qty)),
            },
          });
        }

        await this.stockHelper.applyInward(tx, {
          productId: item.productId,
          warehouseId: tr.destinationWarehouseId,
          quantity: qty,
          unitCost: transferUnitCost,
          transactionType: 'TRANSFER_IN',
          referenceType: 'TRANSFER',
          referenceId: tr.id,
          referenceNumber: tr.transferNumber,
          remarks: tr.notes || `Transfer received ${tr.transferNumber}`,
          userId: user?.id ?? tr.createdBy ?? null,
          approvedBy: user?.id ?? tr.approvedBy ?? null,
          workspaceId: tr.workspaceId ?? null,
          batchNumber: item.batchNumber,
          valuationMethod: settings?.valuationMethod || 'FIFO',
        });

        await tx.invStockTransferItem.update({
          where: { id: item.id },
          data: { receivedQty: qty },
        });
      }

      return tx.invStockTransfer.update({
        where: { id },
        data: { status: 'RECEIVED', receivedAt: new Date() },
        include: {
          sourceWarehouse: true,
          destinationWarehouse: true,
          items: { include: { product: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_TRANSFER_RECEIVED',
      entityType: 'InvStockTransfer',
      entityId: result.id,
      entityName: result.transferNumber,
      user,
    });

    return this.serialize(result);
  }

  async cancel(id: string) {
    const tr = await this.prisma.invStockTransfer.findUnique({ where: { id } });
    if (!tr) throw new NotFoundException('Stock transfer not found');
    if (['IN_TRANSIT', 'RECEIVED'].includes(tr.status)) {
      throw new ConflictException(
        `Cannot cancel stock transfer in status '${tr.status}'`,
      );
    }
    const updated = await this.prisma.invStockTransfer.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    return this.serialize(updated);
  }
}
