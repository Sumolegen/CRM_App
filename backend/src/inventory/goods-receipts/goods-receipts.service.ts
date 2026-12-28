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
import { CreateGrnDto, GrnItemDto, PostGrnDto, UpdateGrnDto } from './dto/grn.dto';

@Injectable()
export class InvGoodsReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(grn: any) {
    if (!grn) return grn;
    return {
      ...grn,
      items: Array.isArray(grn.items)
        ? grn.items.map((it: any) => ({
            ...it,
            orderedQty: Number(it.orderedQty || 0),
            receivedQty: Number(it.receivedQty || 0),
            acceptedQty: Number(it.acceptedQty || 0),
            rejectedQty: Number(it.rejectedQty || 0),
            unitCost: Number(it.unitCost || 0),
            serialNumbers: Array.isArray(it.serialNumbers) ? it.serialNumbers : [],
          }))
        : [],
    };
  }

  private validateGrnLines(items: GrnItemDto[]) {
    for (const it of items) {
      const rec = Number(it.receivedQty || 0);
      const acc = Number(it.acceptedQty || 0);
      const rej = Number(it.rejectedQty || 0);
      if (acc + rej > rec + 0.0005) {
        throw new BadRequestException(
          `Accepted (${acc}) + Rejected (${rej}) cannot exceed Received (${rec})`,
        );
      }
    }
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.purchaseOrderId) where.purchaseOrderId = query.purchaseOrderId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { grnNumber: { contains: query.search, mode: 'insensitive' } },
            { supplier: { supplierName: { contains: query.search, mode: 'insensitive' } } },
            { purchaseOrder: { poNumber: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invGoodsReceiptNote.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, supplierName: true, supplierCode: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          purchaseOrder: { select: { id: true, poNumber: true, status: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invGoodsReceiptNote.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const grn = await this.prisma.invGoodsReceiptNote.findFirst({
      where: { OR: [{ id }, { grnNumber: id }] },
      include: {
        supplier: true,
        warehouse: true,
        purchaseOrder: { include: { items: true } },
        items: { include: { product: { include: { unit: true } } } },
      },
    });
    if (!grn) throw new NotFoundException('Goods Receipt Note not found');
    return this.serialize(grn);
  }

  async create(dto: CreateGrnDto, user?: any) {
    this.validateGrnLines(dto.items);

    const [supplier, warehouse, settings] = await Promise.all([
      this.prisma.invSupplier.findFirst({ where: { id: dto.supplierId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!supplier) throw new NotFoundException('Supplier not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    if (dto.purchaseOrderId) {
      const po = await this.prisma.invPurchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
      });
      if (!po) throw new NotFoundException('Referenced Purchase Order not found');
      if (['CANCELLED', 'CLOSED', 'DRAFT'].includes(po.status)) {
        throw new BadRequestException(
          `Cannot create GRN against Purchase Order '${po.poNumber}' in status '${po.status}'`,
        );
      }
    }

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more GRN products are invalid');
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    const count = await this.prisma.invGoodsReceiptNote.count();
    const prefix = settings?.grnNumberPrefix || 'GRN-';
    const grnNumber = (
      dto.grnNumber?.trim() || `${prefix}${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invGoodsReceiptNote.findUnique({ where: { grnNumber } });
    if (dup) throw new ConflictException(`GRN number '${grnNumber}' already exists`);

    const created = await this.prisma.invGoodsReceiptNote.create({
      data: {
        grnNumber,
        purchaseOrderId: dto.purchaseOrderId || null,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        receiptDate: dto.receiptDate ? new Date(dto.receiptDate) : new Date(),
        qualityInspectionStatus: dto.qualityInspectionStatus || 'PASSED',
        status: 'DRAFT',
        remarks: dto.remarks?.trim() || null,
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: {
          create: dto.items.map((it) => {
            const p = productMap.get(it.productId)!;
            return {
              productId: it.productId,
              orderedQty: it.orderedQty ?? it.receivedQty,
              receivedQty: it.receivedQty,
              acceptedQty: it.acceptedQty,
              rejectedQty:
                it.rejectedQty !== undefined
                  ? it.rejectedQty
                  : Math.max(0, round3(it.receivedQty - it.acceptedQty)),
              unitCost: it.unitCost !== undefined ? it.unitCost : Number(p.purchasePrice || 0),
              batchNumber: it.batchNumber?.trim() || null,
              mfgDate: it.mfgDate ? new Date(it.mfgDate) : null,
              expiryDate: it.expiryDate ? new Date(it.expiryDate) : null,
              serialNumbers: it.serialNumbers ?? [],
              locationId: it.locationId || null,
              remarks: it.remarks?.trim() || null,
            };
          }),
        },
      },
      include: { supplier: true, warehouse: true, purchaseOrder: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_GRN_CREATED',
      entityType: 'InvGoodsReceiptNote',
      entityId: created.id,
      entityName: created.grnNumber,
      user,
    });

    return this.serialize(created);
  }

  async update(id: string, dto: UpdateGrnDto, user?: any) {
    const existing = await this.prisma.invGoodsReceiptNote.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('GRN not found');
    if (existing.status !== 'DRAFT') {
      throw new ConflictException(`Only DRAFT GRN can be modified (current: ${existing.status})`);
    }
    if (dto.items) this.validateGrnLines(dto.items);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.items && dto.items.length > 0) {
        await tx.invGrnItem.deleteMany({ where: { grnId: id } });
      }
      return tx.invGoodsReceiptNote.update({
        where: { id },
        data: {
          qualityInspectionStatus: dto.qualityInspectionStatus ?? existing.qualityInspectionStatus,
          remarks: dto.remarks !== undefined ? dto.remarks : existing.remarks,
          updatedBy: user?.id ?? null,
          ...(dto.items && dto.items.length > 0
            ? {
                items: {
                  create: dto.items.map((it) => ({
                    productId: it.productId,
                    orderedQty: it.orderedQty ?? it.receivedQty,
                    receivedQty: it.receivedQty,
                    acceptedQty: it.acceptedQty,
                    rejectedQty:
                      it.rejectedQty !== undefined
                        ? it.rejectedQty
                        : Math.max(0, round3(it.receivedQty - it.acceptedQty)),
                    unitCost: it.unitCost ?? 0,
                    batchNumber: it.batchNumber?.trim() || null,
                    mfgDate: it.mfgDate ? new Date(it.mfgDate) : null,
                    expiryDate: it.expiryDate ? new Date(it.expiryDate) : null,
                    serialNumbers: it.serialNumbers ?? [],
                    locationId: it.locationId || null,
                    remarks: it.remarks?.trim() || null,
                  })),
                },
              }
            : {}),
        },
        include: { supplier: true, warehouse: true, items: { include: { product: true } } },
      });
    });

    return this.serialize(updated);
  }

  async approveAndPost(id: string, dto: PostGrnDto = {}, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const grn = await tx.invGoodsReceiptNote.findUnique({
        where: { id },
        include: {
          items: { include: { product: true } },
        },
      });
      if (!grn) throw new NotFoundException('Goods Receipt Note not found');
      if (grn.status === 'APPROVED_POSTED') {
        throw new ConflictException(`GRN '${grn.grnNumber}' has already been posted to stock`);
      }
      if (grn.status !== 'DRAFT') {
        throw new ConflictException(`Cannot post GRN in status '${grn.status}'`);
      }

      const finalQcStatus = dto.qualityInspectionStatus || grn.qualityInspectionStatus || 'PASSED';
      if (finalQcStatus === 'REJECTED') {
        throw new BadRequestException(
          'GRN marked REJECTED cannot be posted to saleable stock; cancel the GRN instead',
        );
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: grn.workspaceId ?? null },
      });

      const acceptedItems = grn.items.filter((i) => Number(i.acceptedQty || 0) > 0);
      if (acceptedItems.length === 0) {
        throw new BadRequestException('At least one GRN item must have accepted quantity > 0');
      }

      for (const item of acceptedItems) {
        const prod = item.product;
        const accepted = Number(item.acceptedQty);

        if (prod?.trackBatch && !item.batchNumber?.trim()) {
          throw new BadRequestException(
            `Product '${prod.name}' requires a batch number before GRN posting`,
          );
        }
        if (prod?.trackExpiry && !item.expiryDate) {
          throw new BadRequestException(
            `Product '${prod.name}' requires an expiry date before GRN posting`,
          );
        }
        const serials = Array.isArray(item.serialNumbers)
          ? (item.serialNumbers as string[])
          : [];
        if (prod?.trackSerial) {
          if (serials.length !== Math.round(accepted)) {
            throw new BadRequestException(
              `Product '${prod.name}' tracks serial numbers: expected ${Math.round(accepted)} serial(s), got ${serials.length}`,
            );
          }
        }

        await this.stockHelper.applyInward(tx, {
          productId: item.productId,
          warehouseId: grn.warehouseId,
          quantity: accepted,
          unitCost: Number(item.unitCost || prod?.purchasePrice || 0),
          transactionType: 'GRN_IN',
          referenceType: 'GRN',
          referenceId: grn.id,
          referenceNumber: grn.grnNumber,
          remarks: item.remarks || grn.remarks || `Goods receipt ${grn.grnNumber}`,
          userId: grn.createdBy ?? user?.id ?? null,
          approvedBy: user?.id ?? user?.email ?? 'STOREKEEPER',
          workspaceId: grn.workspaceId ?? null,
          locationId: item.locationId,
          batchNumber: item.batchNumber,
          mfgDate: item.mfgDate,
          expiryDate: item.expiryDate,
          supplierId: grn.supplierId,
          grnId: grn.id,
          serialNumbers: serials,
          valuationMethod: settings?.valuationMethod || 'FIFO',
        });
      }

      if (grn.purchaseOrderId) {
        const po = await tx.invPurchaseOrder.findUnique({
          where: { id: grn.purchaseOrderId },
          include: { items: true },
        });
        if (po) {
          for (const poItem of po.items) {
            const matchedGrnLines = grn.items.filter(
              (gi) => gi.productId === poItem.productId,
            );
            const deltaAccepted = matchedGrnLines.reduce(
              (sum, gi) => sum + Number(gi.acceptedQty || 0),
              0,
            );
            if (deltaAccepted > 0) {
              const nextRec = round3(Number(poItem.receivedQty || 0) + deltaAccepted);
              await tx.invPurchaseOrderItem.update({
                where: { id: poItem.id },
                data: { receivedQty: nextRec },
              });
              poItem.receivedQty = nextRec as any;
            }
          }

          const allFullyReceived = po.items.every(
            (i) => Number(i.receivedQty || 0) >= Number(i.quantity || 0) - 0.0005,
          );
          const anyReceived = po.items.some((i) => Number(i.receivedQty || 0) > 0);
          const nextPoStatus = allFullyReceived
            ? 'FULLY_RECEIVED'
            : anyReceived
              ? 'PARTIALLY_RECEIVED'
              : po.status;

          await tx.invPurchaseOrder.update({
            where: { id: po.id },
            data: { status: nextPoStatus, updatedBy: user?.id ?? null },
          });
        }
      }

      const posted = await tx.invGoodsReceiptNote.update({
        where: { id },
        data: {
          status: 'APPROVED_POSTED',
          qualityInspectionStatus: finalQcStatus,
          remarks: dto.remarks ?? grn.remarks,
          postedAt: new Date(),
          postedBy: user?.id ?? user?.email ?? 'STOREKEEPER',
          updatedBy: user?.id ?? null,
        },
        include: {
          supplier: true,
          warehouse: true,
          purchaseOrder: true,
          items: { include: { product: true } },
        },
      });

      return posted;
    });

    await this.auditHelper.logAction({
      action: 'INV_GRN_POSTED',
      entityType: 'InvGoodsReceiptNote',
      entityId: result.id,
      entityName: result.grnNumber,
      user,
      details: { purchaseOrderId: result.purchaseOrderId, warehouseId: result.warehouseId },
    });

    return this.serialize(result);
  }

  async cancel(id: string, user?: any) {
    const grn = await this.prisma.invGoodsReceiptNote.findUnique({ where: { id } });
    if (!grn) throw new NotFoundException('GRN not found');
    if (grn.status === 'APPROVED_POSTED') {
      throw new ConflictException(
        'Cannot cancel an already posted GRN — use Purchase Return or Stock Adjustment to reverse stock',
      );
    }
    const updated = await this.prisma.invGoodsReceiptNote.update({
      where: { id },
      data: { status: 'CANCELLED', updatedBy: user?.id ?? null },
    });
    return this.serialize(updated);
  }
}
