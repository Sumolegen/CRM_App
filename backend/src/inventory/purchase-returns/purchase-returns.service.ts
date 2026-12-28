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
import { round2 } from '../common/gst.util';
import { CreatePurchaseReturnDto } from './dto/purchase-return.dto';

@Injectable()
export class InvPurchaseReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(ret: any) {
    if (!ret) return ret;
    return {
      ...ret,
      taxAdjustmentAmt: Number(ret.taxAdjustmentAmt || 0),
      totalReturnAmount: Number(ret.totalReturnAmount || 0),
      items: Array.isArray(ret.items)
        ? ret.items.map((it: any) => ({
            ...it,
            returnQty: Number(it.returnQty || 0),
            unitPrice: Number(it.unitPrice || 0),
            taxAmount: Number(it.taxAmount || 0),
            totalAmount: Number(it.totalAmount || 0),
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
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { returnNumber: { contains: query.search, mode: 'insensitive' } },
            { debitNoteNumber: { contains: query.search, mode: 'insensitive' } },
            { supplier: { supplierName: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invPurchaseReturn.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, supplierName: true, supplierCode: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          grn: { select: { id: true, grnNumber: true } },
          purchaseInvoice: { select: { id: true, invoiceNumber: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invPurchaseReturn.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const ret = await this.prisma.invPurchaseReturn.findFirst({
      where: { OR: [{ id }, { returnNumber: id }] },
      include: {
        supplier: true,
        warehouse: true,
        grn: true,
        purchaseInvoice: true,
        items: { include: { product: { include: { unit: true } } } },
      },
    });
    if (!ret) throw new NotFoundException('Purchase Return not found');
    return this.serialize(ret);
  }

  async create(dto: CreatePurchaseReturnDto, user?: any) {
    const [supplier, warehouse] = await Promise.all([
      this.prisma.invSupplier.findFirst({ where: { id: dto.supplierId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!supplier) throw new NotFoundException('Supplier not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more purchase return products are invalid');
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    let taxAdjustmentAmt = 0;
    let totalReturnAmount = 0;

    const lineCreates = dto.items.map((it) => {
      const prod = productMap.get(it.productId)!;
      const baseAmt = round2(Number(it.returnQty) * Number(it.unitPrice));
      const gstRate = Number(prod.gstRate ?? 18);
      const taxAmt =
        it.taxAmount !== undefined ? round2(it.taxAmount) : round2((baseAmt * gstRate) / 100);
      const lineTotal = round2(baseAmt + taxAmt);
      taxAdjustmentAmt = round2(taxAdjustmentAmt + taxAmt);
      totalReturnAmount = round2(totalReturnAmount + lineTotal);

      return {
        productId: it.productId,
        returnQty: it.returnQty,
        unitPrice: it.unitPrice,
        taxAmount: taxAmt,
        totalAmount: lineTotal,
        batchNumber: it.batchNumber?.trim() || null,
      };
    });

    const count = await this.prisma.invPurchaseReturn.count();
    const year = new Date().getUTCFullYear();
    const returnNumber = (
      dto.returnNumber?.trim() || `PRTN-${year}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invPurchaseReturn.findUnique({ where: { returnNumber } });
    if (dup) throw new ConflictException(`Return number '${returnNumber}' already exists`);

    const debitNoteNumber =
      dto.debitNoteNumber?.trim().toUpperCase() ||
      `DN-${year}-${String(count + 1001).padStart(4, '0')}`;

    const created = await this.prisma.invPurchaseReturn.create({
      data: {
        returnNumber,
        supplierId: supplier.id,
        grnId: dto.grnId || null,
        purchaseInvoiceId: dto.purchaseInvoiceId || null,
        warehouseId: warehouse.id,
        returnDate: dto.returnDate ? new Date(dto.returnDate) : new Date(),
        reason: dto.reason?.trim() || null,
        taxAdjustmentAmt,
        totalReturnAmount,
        debitNoteNumber,
        status: 'DRAFT',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: { create: lineCreates },
      },
      include: { supplier: true, warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_PURCHASE_RETURN_CREATED',
      entityType: 'InvPurchaseReturn',
      entityId: created.id,
      entityName: created.returnNumber,
      user,
    });

    return this.serialize(created);
  }

  async approveAndPost(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const ret = await tx.invPurchaseReturn.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!ret) throw new NotFoundException('Purchase Return not found');
      if (ret.status === 'APPROVED_POSTED') {
        throw new ConflictException(`Purchase Return '${ret.returnNumber}' is already posted`);
      }
      if (ret.status !== 'DRAFT') {
        throw new ConflictException(`Cannot post Purchase Return in status '${ret.status}'`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: ret.workspaceId ?? null },
      });

      for (const item of ret.items) {
        await this.stockHelper.applyOutward(tx, {
          productId: item.productId,
          warehouseId: ret.warehouseId,
          quantity: Number(item.returnQty),
          transactionType: 'PURCHASE_RETURN_OUT',
          referenceType: 'PURCHASE_RETURN',
          referenceId: ret.id,
          referenceNumber: ret.returnNumber,
          remarks: ret.reason || `Debit Note ${ret.debitNoteNumber || ret.returnNumber}`,
          userId: ret.createdBy ?? user?.id ?? null,
          approvedBy: user?.id ?? user?.email ?? 'PURCHASE_MANAGER',
          workspaceId: ret.workspaceId ?? null,
          batchNumber: item.batchNumber,
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
          valuationMethod: settings?.valuationMethod || 'FIFO',
        });
      }

      return tx.invPurchaseReturn.update({
        where: { id },
        data: {
          status: 'APPROVED_POSTED',
          postedAt: new Date(),
          postedBy: user?.id ?? user?.email ?? 'PURCHASE_MANAGER',
        },
        include: { supplier: true, warehouse: true, items: { include: { product: true } } },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_PURCHASE_RETURN_POSTED',
      entityType: 'InvPurchaseReturn',
      entityId: result.id,
      entityName: `${result.returnNumber} (${result.debitNoteNumber || ''})`,
      user,
      details: { totalReturnAmount: Number(result.totalReturnAmount || 0) },
    });

    return this.serialize(result);
  }

  async cancel(id: string) {
    const ret = await this.prisma.invPurchaseReturn.findUnique({ where: { id } });
    if (!ret) throw new NotFoundException('Purchase Return not found');
    if (ret.status === 'APPROVED_POSTED') {
      throw new ConflictException('Cannot cancel an already posted Purchase Return');
    }
    const updated = await this.prisma.invPurchaseReturn.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    return this.serialize(updated);
  }
}
