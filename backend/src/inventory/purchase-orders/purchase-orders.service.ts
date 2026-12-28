import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { computeGstLine, round2 } from '../common/gst.util';
import {
  CreatePurchaseOrderDto,
  PurchaseOrderItemDto,
  UpdatePurchaseOrderDto,
} from './dto/purchase-order.dto';

@Injectable()
export class InvPurchaseOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(po: any) {
    if (!po) return po;
    return {
      ...po,
      taxableAmount: Number(po.taxableAmount || 0),
      cgstAmount: Number(po.cgstAmount || 0),
      sgstAmount: Number(po.sgstAmount || 0),
      igstAmount: Number(po.igstAmount || 0),
      discountAmount: Number(po.discountAmount || 0),
      totalAmount: Number(po.totalAmount || 0),
      items: Array.isArray(po.items)
        ? po.items.map((it: any) => ({
            ...it,
            quantity: Number(it.quantity || 0),
            receivedQty: Number(it.receivedQty || 0),
            unitPrice: Number(it.unitPrice || 0),
            discountPercent: Number(it.discountPercent || 0),
            gstRate: Number(it.gstRate || 0),
            taxableAmount: Number(it.taxableAmount || 0),
            gstAmount: Number(it.gstAmount || 0),
            totalAmount: Number(it.totalAmount || 0),
          }))
        : [],
    };
  }

  private async calculateHeaderAndItems(
    items: PurchaseOrderItemDto[],
    companyState: string | null,
    supplierState: string | null,
  ) {
    const productIds = Array.from(new Set(items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more purchase order products are invalid');
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    let taxableAmount = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;
    let discountAmount = 0;
    let totalAmount = 0;

    const lineCreates = items.map((item) => {
      const prod = productMap.get(item.productId)!;
      const gstRate = item.gstRate !== undefined ? Number(item.gstRate) : Number(prod.gstRate ?? 18);
      const calc = computeGstLine({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent ?? 0,
        gstRate,
        taxInclusive: item.taxInclusive ?? Boolean(prod.taxInclusive),
        companyState,
        partyState: supplierState,
      });

      taxableAmount = round2(taxableAmount + calc.taxableAmount);
      cgstAmount = round2(cgstAmount + calc.cgstAmount);
      sgstAmount = round2(sgstAmount + calc.sgstAmount);
      igstAmount = round2(igstAmount + calc.igstAmount);
      discountAmount = round2(discountAmount + calc.discountAmount);
      totalAmount = round2(totalAmount + calc.totalAmount);

      return {
        productId: item.productId,
        quantity: item.quantity,
        receivedQty: 0,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent ?? 0,
        gstRate,
        taxableAmount: calc.taxableAmount,
        gstAmount: calc.gstAmount,
        totalAmount: calc.totalAmount,
      };
    });

    return {
      taxableAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      discountAmount,
      totalAmount,
      lineCreates,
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
            { poNumber: { contains: query.search, mode: 'insensitive' } },
            { supplier: { supplierName: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invPurchaseOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: {
            select: { id: true, supplierName: true, supplierCode: true, gstin: true, state: true },
          },
          warehouse: { select: { id: true, name: true, code: true, state: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, hsnCode: true, unit: { select: { symbol: true } } } },
            },
          },
          _count: { select: { goodsReceipts: true, invoices: true } },
        },
      }),
      this.prisma.invPurchaseOrder.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const po = await this.prisma.invPurchaseOrder.findFirst({
      where: { OR: [{ id }, { poNumber: id }] },
      include: {
        supplier: true,
        warehouse: true,
        items: { include: { product: { include: { unit: true } } } },
        goodsReceipts: { orderBy: { receiptDate: 'desc' } },
        invoices: { orderBy: { invoiceDate: 'desc' } },
      },
    });
    if (!po) throw new NotFoundException('Purchase Order not found');
    return this.serialize(po);
  }

  async create(dto: CreatePurchaseOrderDto, user?: any) {
    const [supplier, warehouse, settings] = await Promise.all([
      this.prisma.invSupplier.findFirst({ where: { id: dto.supplierId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!supplier) throw new NotFoundException('Supplier not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const count = await this.prisma.invPurchaseOrder.count();
    const prefix = settings?.poNumberPrefix || 'PO-';
    const poNumber = (
      dto.poNumber?.trim() || `${prefix}${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invPurchaseOrder.findUnique({ where: { poNumber } });
    if (dup) throw new ConflictException(`PO number '${poNumber}' already exists`);

    const companyState = warehouse.state || settings?.defaultCompanyState || null;
    const calc = await this.calculateHeaderAndItems(dto.items, companyState, supplier.state);

    let initialStatus = 'DRAFT';
    if (dto.submitForApproval) {
      initialStatus = settings?.requirePurchaseApproval === false ? 'APPROVED' : 'PENDING_APPROVAL';
    }

    const created = await this.prisma.invPurchaseOrder.create({
      data: {
        poNumber,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        requisitionId: dto.requisitionId || null,
        poDate: dto.poDate ? new Date(dto.poDate) : new Date(),
        expectedDeliveryDate: dto.expectedDeliveryDate ? new Date(dto.expectedDeliveryDate) : null,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        discountAmount: calc.discountAmount,
        totalAmount: calc.totalAmount,
        paymentTerms: dto.paymentTerms?.trim() || supplier.paymentTerms || 'NET_30',
        notes: dto.notes?.trim() || null,
        status: initialStatus,
        approvedBy: initialStatus === 'APPROVED' ? user?.id ?? 'AUTO' : null,
        approvedAt: initialStatus === 'APPROVED' ? new Date() : null,
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: { create: calc.lineCreates },
      },
      include: { supplier: true, warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_PO_CREATED',
      entityType: 'InvPurchaseOrder',
      entityId: created.id,
      entityName: created.poNumber,
      user,
      details: { totalAmount: calc.totalAmount, status: initialStatus },
    });

    return this.serialize(created);
  }

  async update(id: string, dto: UpdatePurchaseOrderDto, user?: any) {
    const existing = await this.prisma.invPurchaseOrder.findUnique({
      where: { id },
      include: { supplier: true, warehouse: true },
    });
    if (!existing) throw new NotFoundException('Purchase Order not found');
    if (!['DRAFT', 'PENDING_APPROVAL'].includes(existing.status)) {
      throw new ConflictException(
        `Cannot modify Purchase Order in status '${existing.status}'`,
      );
    }

    const supplierId = dto.supplierId || existing.supplierId;
    const warehouseId = dto.warehouseId || existing.warehouseId;
    const [supplier, warehouse, settings] = await Promise.all([
      this.prisma.invSupplier.findFirst({ where: { id: supplierId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!supplier || !warehouse) throw new BadRequestException('Invalid supplier or warehouse');

    let headerTotals: any = null;
    if (dto.items && dto.items.length > 0) {
      const companyState = warehouse.state || settings?.defaultCompanyState || null;
      headerTotals = await this.calculateHeaderAndItems(dto.items, companyState, supplier.state);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (headerTotals) {
        await tx.invPurchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
      }
      return tx.invPurchaseOrder.update({
        where: { id },
        data: {
          supplierId,
          warehouseId,
          expectedDeliveryDate:
            dto.expectedDeliveryDate !== undefined
              ? dto.expectedDeliveryDate
                ? new Date(dto.expectedDeliveryDate)
                : null
              : existing.expectedDeliveryDate,
          paymentTerms: dto.paymentTerms ?? existing.paymentTerms,
          notes: dto.notes !== undefined ? dto.notes : existing.notes,
          updatedBy: user?.id ?? null,
          ...(headerTotals
            ? {
                taxableAmount: headerTotals.taxableAmount,
                cgstAmount: headerTotals.cgstAmount,
                sgstAmount: headerTotals.sgstAmount,
                igstAmount: headerTotals.igstAmount,
                discountAmount: headerTotals.discountAmount,
                totalAmount: headerTotals.totalAmount,
                items: { create: headerTotals.lineCreates },
              }
            : {}),
        },
        include: { supplier: true, warehouse: true, items: { include: { product: true } } },
      });
    });

    return this.serialize(updated);
  }

  async submitForApproval(id: string, user?: any) {
    const po = await this.prisma.invPurchaseOrder.findUnique({ where: { id } });
    if (!po) throw new NotFoundException('Purchase Order not found');
    if (po.status !== 'DRAFT') {
      throw new ConflictException(`Only DRAFT PO can be submitted (current: ${po.status})`);
    }
    const updated = await this.prisma.invPurchaseOrder.update({
      where: { id },
      data: { status: 'PENDING_APPROVAL', updatedBy: user?.id ?? null },
    });
    return this.serialize(updated);
  }

  async approve(id: string, user?: any) {
    const po = await this.prisma.invPurchaseOrder.findUnique({ where: { id } });
    if (!po) throw new NotFoundException('Purchase Order not found');
    if (!['DRAFT', 'PENDING_APPROVAL'].includes(po.status)) {
      throw new ConflictException(`PO '${po.poNumber}' cannot be approved from status '${po.status}'`);
    }

    const updated = await this.prisma.invPurchaseOrder.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedBy: user?.id ?? user?.email ?? 'APPROVER',
        approvedAt: new Date(),
        updatedBy: user?.id ?? null,
      },
      include: { supplier: true, warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_PO_APPROVED',
      entityType: 'InvPurchaseOrder',
      entityId: updated.id,
      entityName: updated.poNumber,
      user,
    });

    return this.serialize(updated);
  }

  async cancel(id: string, user?: any) {
    const po = await this.prisma.invPurchaseOrder.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!po) throw new NotFoundException('Purchase Order not found');
    if (['PARTIALLY_RECEIVED', 'FULLY_RECEIVED', 'CLOSED'].includes(po.status)) {
      throw new ConflictException(`Cannot cancel PO '${po.poNumber}' after receipts or closure`);
    }
    const hasReceived = po.items.some((it) => Number(it.receivedQty || 0) > 0);
    if (hasReceived) {
      throw new ConflictException('Cannot cancel PO that already has received goods');
    }

    const updated = await this.prisma.invPurchaseOrder.update({
      where: { id },
      data: { status: 'CANCELLED', updatedBy: user?.id ?? null },
    });

    await this.auditHelper.logAction({
      action: 'INV_PO_CANCELLED',
      entityType: 'InvPurchaseOrder',
      entityId: updated.id,
      entityName: updated.poNumber,
      user,
    });

    return this.serialize(updated);
  }

  async close(id: string, user?: any) {
    const po = await this.prisma.invPurchaseOrder.findUnique({ where: { id } });
    if (!po) throw new NotFoundException('Purchase Order not found');
    if (!['APPROVED', 'PARTIALLY_RECEIVED', 'FULLY_RECEIVED'].includes(po.status)) {
      throw new ConflictException(`Cannot close PO in status '${po.status}'`);
    }

    const updated = await this.prisma.invPurchaseOrder.update({
      where: { id },
      data: { status: 'CLOSED', updatedBy: user?.id ?? null },
    });
    return this.serialize(updated);
  }
}
