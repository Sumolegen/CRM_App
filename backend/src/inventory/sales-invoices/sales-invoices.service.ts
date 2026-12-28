import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { computeGstLine, round2 } from '../common/gst.util';
import { CreateSalesInvoiceDto } from './dto/sales-invoice.dto';

@Injectable()
export class InvSalesInvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(inv: any) {
    if (!inv) return inv;
    const customerName =
      inv.customer?.organization?.name ||
      `${inv.customer?.contact?.firstName || ''} ${inv.customer?.contact?.lastName || ''}`.trim() ||
      inv.customer?.customerCode;
    return {
      ...inv,
      customerName,
      taxableAmount: Number(inv.taxableAmount || 0),
      cgstAmount: Number(inv.cgstAmount || 0),
      sgstAmount: Number(inv.sgstAmount || 0),
      igstAmount: Number(inv.igstAmount || 0),
      discountAmount: Number(inv.discountAmount || 0),
      totalAmount: Number(inv.totalAmount || 0),
      lineItemsJson: Array.isArray(inv.lineItemsJson) ? inv.lineItemsJson : [],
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
    if (query?.paymentStatus && query.paymentStatus !== 'ALL') {
      where.paymentStatus = query.paymentStatus;
    }
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
            { ewayBillRef: { contains: query.search, mode: 'insensitive' } },
            { customer: { customerCode: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invSalesInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { invoiceDate: 'desc' },
        include: {
          customer: { include: { contact: true, organization: true } },
          salesOrder: { select: { id: true, salesOrderNumber: true } },
          deliveryChallan: { select: { id: true, challanNumber: true, ewayBillRef: true } },
        },
      }),
      this.prisma.invSalesInvoice.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const inv = await this.prisma.invSalesInvoice.findFirst({
      where: { OR: [{ id }, { invoiceNumber: id }] },
      include: {
        customer: { include: { contact: true, organization: true } },
        salesOrder: true,
        deliveryChallan: true,
        salesReturns: true,
      },
    });
    if (!inv) throw new NotFoundException('Sales Invoice not found');
    return this.serialize(inv);
  }

  async create(dto: CreateSalesInvoiceDto, user?: any) {
    const [customer, settings] = await Promise.all([
      this.prisma.invCustomerProfile.findFirst({
        where: { id: dto.customerId, isDeleted: false },
        include: { contact: true, organization: true },
      }),
      this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
    ]);
    if (!customer) throw new NotFoundException('Customer not found');

    let companyState = settings?.defaultCompanyState || null;
    if (dto.warehouseId) {
      const wh = await this.prisma.invWarehouse.findUnique({ where: { id: dto.warehouseId } });
      if (wh?.state) companyState = wh.state;
    }

    let linkedSo: any = null;
    if (dto.salesOrderId) {
      linkedSo = await this.prisma.invSalesOrder.findUnique({
        where: { id: dto.salesOrderId },
        include: { warehouse: true, items: { include: { product: true } } },
      });
      if (!linkedSo) throw new NotFoundException('Referenced Sales Order not found');
      if (linkedSo.warehouse?.state) companyState = linkedSo.warehouse.state;
    }

    let linkedDc: any = null;
    if (dto.deliveryChallanId) {
      linkedDc = await this.prisma.invDeliveryChallan.findUnique({
        where: { id: dto.deliveryChallanId },
        include: { warehouse: true },
      });
      if (!linkedDc) throw new NotFoundException('Referenced Delivery Challan not found');
      if (linkedDc.warehouse?.state) companyState = linkedDc.warehouse.state;
    }

    let taxableAmount = round2(dto.taxableAmount ?? 0);
    let cgstAmount = round2(dto.cgstAmount ?? 0);
    let sgstAmount = round2(dto.sgstAmount ?? 0);
    let igstAmount = round2(dto.igstAmount ?? 0);
    let discountAmount = round2(dto.discountAmount ?? 0);
    let totalAmount = round2(dto.totalAmount ?? 0);
    let lineItemsJson: any[] = [];

    if (Array.isArray(dto.items) && dto.items.length > 0) {
      taxableAmount = 0;
      cgstAmount = 0;
      sgstAmount = 0;
      igstAmount = 0;
      discountAmount = 0;
      totalAmount = 0;

      const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
      const prods = await this.prisma.invProduct.findMany({ where: { id: { in: productIds } } });
      const prodMap = new Map(prods.map((p) => [p.id, p]));

      lineItemsJson = dto.items.map((it) => {
        const prod = prodMap.get(it.productId);
        const gstRate = it.gstRate !== undefined ? Number(it.gstRate) : Number(prod?.gstRate ?? 18);
        const calc = computeGstLine({
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercent: it.discountPercent ?? 0,
          gstRate,
          taxInclusive: Boolean(prod?.taxInclusive),
          companyState,
          partyState: customer.state,
        });
        taxableAmount = round2(taxableAmount + calc.taxableAmount);
        cgstAmount = round2(cgstAmount + calc.cgstAmount);
        sgstAmount = round2(sgstAmount + calc.sgstAmount);
        igstAmount = round2(igstAmount + calc.igstAmount);
        discountAmount = round2(discountAmount + calc.discountAmount);
        totalAmount = round2(totalAmount + calc.totalAmount);

        return {
          productId: it.productId,
          productName: it.productName || prod?.name || 'Item',
          hsnCode: prod?.hsnCode || null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          gstRate,
          ...calc,
        };
      });
    } else if (linkedSo && taxableAmount === 0 && totalAmount === 0) {
      taxableAmount = Number(linkedSo.taxableAmount || 0);
      cgstAmount = Number(linkedSo.cgstAmount || 0);
      sgstAmount = Number(linkedSo.sgstAmount || 0);
      igstAmount = Number(linkedSo.igstAmount || 0);
      discountAmount = Number(linkedSo.discountAmount || 0);
      totalAmount = Number(linkedSo.totalAmount || 0);
      lineItemsJson = (linkedSo.items || []).map((i: any) => ({
        productId: i.productId,
        productName: i.product?.name || 'Item',
        quantity: Number(i.quantity || 0),
        unitPrice: Number(i.unitPrice || 0),
        gstRate: Number(i.gstRate || 0),
        taxableAmount: Number(i.taxableAmount || 0),
        gstAmount: Number(i.gstAmount || 0),
        totalAmount: Number(i.totalAmount || 0),
      }));
    } else if (totalAmount === 0) {
      totalAmount = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount - discountAmount);
    }

    const count = await this.prisma.invSalesInvoice.count();
    const invoiceNumber = (
      dto.invoiceNumber?.trim() ||
      `SINV-${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invSalesInvoice.findUnique({ where: { invoiceNumber } });
    if (dup) throw new ConflictException(`Sales Invoice '${invoiceNumber}' already exists`);

    const created = await this.prisma.invSalesInvoice.create({
      data: {
        invoiceNumber,
        customerId: customer.id,
        salesOrderId: dto.salesOrderId || linkedDc?.salesOrderId || null,
        deliveryChallanId: dto.deliveryChallanId || null,
        invoiceDate: dto.invoiceDate ? new Date(dto.invoiceDate) : new Date(),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        taxableAmount,
        cgstAmount,
        sgstAmount,
        igstAmount,
        discountAmount,
        totalAmount,
        paymentStatus: dto.paymentStatus || 'UNPAID',
        ewayBillRef: dto.ewayBillRef?.trim() || linkedDc?.ewayBillRef || null,
        lineItemsJson,
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: {
        customer: { include: { contact: true, organization: true } },
        salesOrder: true,
        deliveryChallan: true,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_SALES_INVOICE_CREATED',
      entityType: 'InvSalesInvoice',
      entityId: created.id,
      entityName: created.invoiceNumber,
      user,
      details: { totalAmount, deliveryChallanId: created.deliveryChallanId },
    });

    return this.serialize(created);
  }

  async updatePaymentStatus(
    id: string,
    paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID',
    user?: any,
  ) {
    const existing = await this.prisma.invSalesInvoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Sales Invoice not found');

    const updated = await this.prisma.invSalesInvoice.update({
      where: { id },
      data: { paymentStatus, updatedBy: user?.id ?? null },
      include: { customer: { include: { contact: true, organization: true } } },
    });

    await this.auditHelper.logAction({
      action: 'INV_SALES_INVOICE_PAYMENT_UPDATED',
      entityType: 'InvSalesInvoice',
      entityId: updated.id,
      entityName: updated.invoiceNumber,
      user,
      details: { from: existing.paymentStatus, to: paymentStatus },
    });

    return this.serialize(updated);
  }
}
