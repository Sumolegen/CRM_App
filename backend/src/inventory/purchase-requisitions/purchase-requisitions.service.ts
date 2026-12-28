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
  ConvertRequisitionToPoDto,
  CreatePurchaseRequisitionDto,
  DecideRequisitionDto,
  UpdatePurchaseRequisitionDto,
} from './dto/requisition.dto';

@Injectable()
export class InvPurchaseRequisitionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(req: any) {
    if (!req) return req;
    return {
      ...req,
      items: Array.isArray(req.items)
        ? req.items.map((it: any) => ({
            ...it,
            quantity: Number(it.quantity || 0),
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
    if (query?.approvalStatus && query.approvalStatus !== 'ALL') {
      where.approvalStatus = query.approvalStatus;
    }
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { requisitionNumber: { contains: query.search, mode: 'insensitive' } },
            { requestedBy: { contains: query.search, mode: 'insensitive' } },
            { reason: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invPurchaseRequisition.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          warehouse: { select: { id: true, name: true, code: true, state: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  purchasePrice: true,
                  gstRate: true,
                  unit: { select: { symbol: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.invPurchaseRequisition.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const req = await this.prisma.invPurchaseRequisition.findFirst({
      where: { OR: [{ id }, { requisitionNumber: id }] },
      include: {
        warehouse: true,
        items: {
          include: {
            product: { include: { unit: true } },
          },
        },
      },
    });
    if (!req) throw new NotFoundException('Purchase requisition not found');
    return this.serialize(req);
  }

  async create(dto: CreatePurchaseRequisitionDto, user?: any) {
    const wh = await this.prisma.invWarehouse.findFirst({
      where: { id: dto.warehouseId, isDeleted: false },
    });
    if (!wh) throw new BadRequestException('Selected warehouse not found');

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more requisition products are invalid');
    }

    const count = await this.prisma.invPurchaseRequisition.count();
    const requisitionNumber = (
      dto.requisitionNumber?.trim() || `PR-${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invPurchaseRequisition.findUnique({
      where: { requisitionNumber },
    });
    if (dup) {
      throw new ConflictException(`Requisition number '${requisitionNumber}' already exists`);
    }

    const created = await this.prisma.invPurchaseRequisition.create({
      data: {
        requisitionNumber,
        requisitionDate: dto.requisitionDate ? new Date(dto.requisitionDate) : new Date(),
        requestedBy: dto.requestedBy?.trim() || user?.name || user?.email || 'Store Team',
        warehouseId: wh.id,
        requiredDate: dto.requiredDate ? new Date(dto.requiredDate) : null,
        reason: dto.reason?.trim() || null,
        approvalStatus: 'PENDING',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: {
          create: dto.items.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
            remarks: it.remarks?.trim() || null,
          })),
        },
      },
      include: { warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_PR_CREATED',
      entityType: 'InvPurchaseRequisition',
      entityId: created.id,
      entityName: created.requisitionNumber,
      user,
    });

    return this.serialize(created);
  }

  async update(id: string, dto: UpdatePurchaseRequisitionDto, user?: any) {
    const existing = await this.prisma.invPurchaseRequisition.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Purchase requisition not found');
    if (existing.approvalStatus !== 'PENDING') {
      throw new ConflictException(
        `Only PENDING requisitions can be edited (current: ${existing.approvalStatus})`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.items && dto.items.length > 0) {
        await tx.invPurchaseRequisitionItem.deleteMany({ where: { requisitionId: id } });
      }
      return tx.invPurchaseRequisition.update({
        where: { id },
        data: {
          warehouseId: dto.warehouseId ?? existing.warehouseId,
          requestedBy: dto.requestedBy?.trim() || existing.requestedBy,
          requiredDate:
            dto.requiredDate !== undefined
              ? dto.requiredDate
                ? new Date(dto.requiredDate)
                : null
              : existing.requiredDate,
          reason: dto.reason !== undefined ? dto.reason : existing.reason,
          updatedBy: user?.id ?? null,
          ...(dto.items && dto.items.length > 0
            ? {
                items: {
                  create: dto.items.map((it) => ({
                    productId: it.productId,
                    quantity: it.quantity,
                    remarks: it.remarks?.trim() || null,
                  })),
                },
              }
            : {}),
        },
        include: { warehouse: true, items: { include: { product: true } } },
      });
    });

    return this.serialize(updated);
  }

  async decide(id: string, dto: DecideRequisitionDto, user?: any) {
    const existing = await this.prisma.invPurchaseRequisition.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Purchase requisition not found');
    if (existing.approvalStatus !== 'PENDING') {
      throw new ConflictException(`Requisition is already ${existing.approvalStatus}`);
    }

    const updated = await this.prisma.invPurchaseRequisition.update({
      where: { id },
      data: {
        approvalStatus: dto.decision,
        approvedBy: user?.id ?? user?.email ?? 'MANAGER',
        approvedAt: new Date(),
        reason: dto.reason ? `${existing.reason || ''} [${dto.decision}: ${dto.reason}]`.trim() : existing.reason,
        updatedBy: user?.id ?? null,
      },
      include: { warehouse: true, items: { include: { product: true } } },
    });

    await this.auditHelper.logAction({
      action: `INV_PR_${dto.decision}`,
      entityType: 'InvPurchaseRequisition',
      entityId: updated.id,
      entityName: updated.requisitionNumber,
      user,
    });

    return this.serialize(updated);
  }

  async convertToPurchaseOrder(id: string, dto: ConvertRequisitionToPoDto, user?: any) {
    const pr = await this.prisma.invPurchaseRequisition.findUnique({
      where: { id },
      include: { warehouse: true, items: { include: { product: true } } },
    });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    if (pr.approvalStatus !== 'APPROVED') {
      throw new BadRequestException(
        `Only APPROVED requisitions can be converted to a Purchase Order (current: ${pr.approvalStatus})`,
      );
    }

    const supplier = await this.prisma.invSupplier.findFirst({
      where: { id: dto.supplierId, isDeleted: false },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: user?.activeWorkspaceId ?? null },
    });
    const companyState = pr.warehouse?.state || settings?.defaultCompanyState || null;
    const prefix = settings?.poNumberPrefix || 'PO-';

    let taxableAmount = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;
    let discountAmount = 0;
    let totalAmount = 0;

    const lineCreates = pr.items.map((item) => {
      const unitPrice = Number(item.product?.purchasePrice || 0);
      const gstRate = Number(item.product?.gstRate ?? 18);
      const qty = Number(item.quantity || 0);
      const calc = computeGstLine({
        quantity: qty,
        unitPrice,
        gstRate,
        taxInclusive: Boolean(item.product?.taxInclusive),
        companyState,
        partyState: supplier.state,
      });
      taxableAmount = round2(taxableAmount + calc.taxableAmount);
      cgstAmount = round2(cgstAmount + calc.cgstAmount);
      sgstAmount = round2(sgstAmount + calc.sgstAmount);
      igstAmount = round2(igstAmount + calc.igstAmount);
      discountAmount = round2(discountAmount + calc.discountAmount);
      totalAmount = round2(totalAmount + calc.totalAmount);

      return {
        productId: item.productId,
        quantity: qty,
        receivedQty: 0,
        unitPrice,
        discountPercent: 0,
        gstRate,
        taxableAmount: calc.taxableAmount,
        gstAmount: calc.gstAmount,
        totalAmount: calc.totalAmount,
      };
    });

    const poCount = await this.prisma.invPurchaseOrder.count();
    const poNumber = `${prefix}${new Date().getUTCFullYear()}-${String(poCount + 1001).padStart(4, '0')}`;

    const po = await this.prisma.$transaction(async (tx) => {
      const createdPo = await tx.invPurchaseOrder.create({
        data: {
          poNumber,
          supplierId: supplier.id,
          warehouseId: pr.warehouseId,
          requisitionId: pr.id,
          expectedDeliveryDate: dto.expectedDeliveryDate
            ? new Date(dto.expectedDeliveryDate)
            : pr.requiredDate,
          taxableAmount,
          cgstAmount,
          sgstAmount,
          igstAmount,
          discountAmount,
          totalAmount,
          paymentTerms: dto.paymentTerms || supplier.paymentTerms || 'NET_30',
          notes: dto.notes || `Converted from ${pr.requisitionNumber}`,
          status: 'DRAFT',
          createdBy: user?.id ?? null,
          workspaceId: user?.activeWorkspaceId ?? null,
          items: { create: lineCreates },
        },
        include: { supplier: true, warehouse: true, items: { include: { product: true } } },
      });

      await tx.invPurchaseRequisition.update({
        where: { id: pr.id },
        data: { approvalStatus: 'CONVERTED', updatedBy: user?.id ?? null },
      });

      return createdPo;
    });

    await this.auditHelper.logAction({
      action: 'INV_PR_CONVERTED_TO_PO',
      entityType: 'InvPurchaseOrder',
      entityId: po.id,
      entityName: `${pr.requisitionNumber} -> ${po.poNumber}`,
      user,
    });

    return po;
  }
}
