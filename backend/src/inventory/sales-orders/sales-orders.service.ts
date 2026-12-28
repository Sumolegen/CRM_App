import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { computeGstLine, round2, round3 } from '../common/gst.util';
import {
  CreateSalesOrderDto,
  SalesOrderItemDto,
  UpdateSalesOrderDto,
} from './dto/sales-order.dto';

@Injectable()
export class InvSalesOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(so: any) {
    if (!so) return so;
    const customerName =
      so.customer?.organization?.name ||
      `${so.customer?.contact?.firstName || ''} ${so.customer?.contact?.lastName || ''}`.trim() ||
      so.customer?.customerCode;
    return {
      ...so,
      customerName,
      taxableAmount: Number(so.taxableAmount || 0),
      cgstAmount: Number(so.cgstAmount || 0),
      sgstAmount: Number(so.sgstAmount || 0),
      igstAmount: Number(so.igstAmount || 0),
      discountAmount: Number(so.discountAmount || 0),
      totalAmount: Number(so.totalAmount || 0),
      items: Array.isArray(so.items)
        ? so.items.map((it: any) => ({
            ...it,
            quantity: Number(it.quantity || 0),
            dispatchedQty: Number(it.dispatchedQty || 0),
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
    items: SalesOrderItemDto[],
    companyState: string | null,
    customerState: string | null,
  ) {
    const productIds = Array.from(new Set(items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more sales order products are invalid');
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
        partyState: customerState,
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
        dispatchedQty: 0,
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
    if (query?.customerId) where.customerId = query.customerId;
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { salesOrderNumber: { contains: query.search, mode: 'insensitive' } },
            { customer: { customerCode: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invSalesOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: { select: { id: true, name: true, code: true, state: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, hsnCode: true, unit: { select: { symbol: true } } } },
            },
          },
          _count: { select: { deliveryChallans: true, invoices: true } },
        },
      }),
      this.prisma.invSalesOrder.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const so = await this.prisma.invSalesOrder.findFirst({
      where: { OR: [{ id }, { salesOrderNumber: id }] },
      include: {
        customer: { include: { contact: true, organization: true } },
        warehouse: true,
        items: { include: { product: { include: { unit: true } } } },
        deliveryChallans: true,
        invoices: true,
      },
    });
    if (!so) throw new NotFoundException('Sales Order not found');
    return this.serialize(so);
  }

  async create(dto: CreateSalesOrderDto, user?: any) {
    const [customer, warehouse, settings] = await Promise.all([
      this.prisma.invCustomerProfile.findFirst({
        where: { id: dto.customerId, isDeleted: false },
        include: { contact: true, organization: true },
      }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!customer) throw new NotFoundException('Customer not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const count = await this.prisma.invSalesOrder.count();
    const prefix = settings?.soNumberPrefix || 'SO-';
    const salesOrderNumber = (
      dto.salesOrderNumber?.trim() ||
      `${prefix}${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invSalesOrder.findUnique({ where: { salesOrderNumber } });
    if (dup) throw new ConflictException(`Sales Order '${salesOrderNumber}' already exists`);

    const companyState = warehouse.state || settings?.defaultCompanyState || null;
    const calc = await this.calculateHeaderAndItems(dto.items, companyState, customer.state);

    const created = await this.prisma.invSalesOrder.create({
      data: {
        salesOrderNumber,
        customerId: customer.id,
        warehouseId: warehouse.id,
        orderDate: dto.orderDate ? new Date(dto.orderDate) : new Date(),
        expectedDeliveryDate: dto.expectedDeliveryDate ? new Date(dto.expectedDeliveryDate) : null,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        discountAmount: calc.discountAmount,
        totalAmount: calc.totalAmount,
        paymentTerms: dto.paymentTerms?.trim() || customer.paymentTerms || 'NET_15',
        notes: dto.notes?.trim() || null,
        status: dto.submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: { create: calc.lineCreates },
      },
      include: {
        customer: { include: { contact: true, organization: true } },
        warehouse: true,
        items: { include: { product: true } },
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_SO_CREATED',
      entityType: 'InvSalesOrder',
      entityId: created.id,
      entityName: created.salesOrderNumber,
      user,
      details: { totalAmount: calc.totalAmount },
    });

    return this.serialize(created);
  }

  async update(id: string, dto: UpdateSalesOrderDto, user?: any) {
    const existing = await this.prisma.invSalesOrder.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Sales Order not found');
    if (!['DRAFT', 'PENDING_APPROVAL'].includes(existing.status)) {
      throw new ConflictException(`Cannot modify Sales Order in status '${existing.status}'`);
    }

    const customerId = dto.customerId || existing.customerId;
    const warehouseId = dto.warehouseId || existing.warehouseId;
    const [customer, warehouse, settings] = await Promise.all([
      this.prisma.invCustomerProfile.findFirst({ where: { id: customerId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: warehouseId, isDeleted: false } }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!customer || !warehouse) throw new BadRequestException('Invalid customer or warehouse');

    let headerTotals: any = null;
    if (dto.items && dto.items.length > 0) {
      const companyState = warehouse.state || settings?.defaultCompanyState || null;
      headerTotals = await this.calculateHeaderAndItems(dto.items, companyState, customer.state);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (headerTotals) {
        await tx.invSalesOrderItem.deleteMany({ where: { salesOrderId: id } });
      }
      return tx.invSalesOrder.update({
        where: { id },
        data: {
          customerId,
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
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: true,
          items: { include: { product: true } },
        },
      });
    });

    return this.serialize(updated);
  }

  async submitForApproval(id: string, user?: any) {
    const so = await this.prisma.invSalesOrder.findUnique({ where: { id } });
    if (!so) throw new NotFoundException('Sales Order not found');
    if (so.status !== 'DRAFT') {
      throw new ConflictException(`Only DRAFT Sales Order can be submitted (current: ${so.status})`);
    }
    const updated = await this.prisma.invSalesOrder.update({
      where: { id },
      data: { status: 'PENDING_APPROVAL', updatedBy: user?.id ?? null },
    });
    return this.serialize(updated);
  }

  async approveAndReserve(id: string, user?: any) {
    const approved = await this.prisma.$transaction(async (tx) => {
      const so = await tx.invSalesOrder.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
      if (!so) throw new NotFoundException('Sales Order not found');
      if (!['DRAFT', 'PENDING_APPROVAL'].includes(so.status)) {
        throw new ConflictException(`Sales Order '${so.salesOrderNumber}' is already '${so.status}'`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: so.workspaceId ?? null },
      });

      // Automatically reserve warehouse stock on Sales Order approval
      for (const item of so.items) {
        const qty = round3(Number(item.quantity || 0));
        if (qty <= 0) continue;

        const bal = await tx.invStockBalance.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: so.warehouseId,
            },
          },
        });
        const phys = Number(bal?.physicalQty || 0);
        const resv = Number(bal?.reservedQty || 0);
        const avail = round3(phys - resv);

        if (!settings?.allowNegativeStock && avail < qty) {
          throw new BadRequestException(
            `Insufficient available stock for '${item.product?.name || item.productId}' (Available: ${avail}, Required: ${qty})`,
          );
        }

        if (bal) {
          const nextResv = round3(resv + qty);
          await tx.invStockBalance.update({
            where: { id: bal.id },
            data: { reservedQty: nextResv, availableQty: round3(phys - nextResv) },
          });
        }

        await tx.invStockReservation.create({
          data: {
            productId: item.productId,
            warehouseId: so.warehouseId,
            referenceType: 'SALES_ORDER',
            referenceId: so.id,
            reservedQty: qty,
            releasedQty: 0,
            status: 'ACTIVE',
            reservedBy: user?.id ?? user?.email ?? 'SALES_MANAGER',
            workspaceId: so.workspaceId ?? null,
          },
        });
      }

      return tx.invSalesOrder.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedBy: user?.id ?? user?.email ?? 'SALES_MANAGER',
          approvedAt: new Date(),
          updatedBy: user?.id ?? null,
        },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: true,
          items: { include: { product: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_SO_APPROVED_RESERVED',
      entityType: 'InvSalesOrder',
      entityId: approved.id,
      entityName: approved.salesOrderNumber,
      user,
    });

    return this.serialize(approved);
  }

  async cancel(id: string, user?: any) {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const so = await tx.invSalesOrder.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!so) throw new NotFoundException('Sales Order not found');
      if (['PARTIALLY_DISPATCHED', 'FULLY_DISPATCHED', 'CLOSED'].includes(so.status)) {
        throw new ConflictException(
          `Cannot cancel Sales Order '${so.salesOrderNumber}' after dispatch or closure`,
        );
      }
      if (so.items.some((i) => Number(i.dispatchedQty || 0) > 0)) {
        throw new ConflictException('Cannot cancel Sales Order that already has dispatched goods');
      }

      // Release all active stock reservations linked to this Sales Order
      const activeReservations = await tx.invStockReservation.findMany({
        where: {
          referenceType: 'SALES_ORDER',
          referenceId: so.id,
          status: { in: ['ACTIVE', 'PARTIALLY_FULFILLED'] },
        },
      });

      for (const r of activeReservations) {
        const rem = round3(Number(r.reservedQty || 0) - Number(r.releasedQty || 0));
        if (rem > 0) {
          const bal = await tx.invStockBalance.findUnique({
            where: {
              productId_warehouseId: {
                productId: r.productId,
                warehouseId: r.warehouseId,
              },
            },
          });
          if (bal) {
            const phys = Number(bal.physicalQty || 0);
            const nextResv = Math.max(0, round3(Number(bal.reservedQty || 0) - rem));
            await tx.invStockBalance.update({
              where: { id: bal.id },
              data: { reservedQty: nextResv, availableQty: round3(phys - nextResv) },
            });
          }
        }
        await tx.invStockReservation.update({
          where: { id: r.id },
          data: { releasedQty: r.reservedQty, status: 'RELEASED' },
        });
      }

      return tx.invSalesOrder.update({
        where: { id },
        data: { status: 'CANCELLED', updatedBy: user?.id ?? null },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_SO_CANCELLED_RELEASED',
      entityType: 'InvSalesOrder',
      entityId: cancelled.id,
      entityName: cancelled.salesOrderNumber,
      user,
    });

    return this.serialize(cancelled);
  }

  async close(id: string, user?: any) {
    const so = await this.prisma.invSalesOrder.findUnique({ where: { id } });
    if (!so) throw new NotFoundException('Sales Order not found');
    const updated = await this.prisma.invSalesOrder.update({
      where: { id },
      data: { status: 'CLOSED', updatedBy: user?.id ?? null },
    });
    return this.serialize(updated);
  }
}
