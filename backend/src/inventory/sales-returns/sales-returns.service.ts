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
import { round2, round3 } from '../common/gst.util';
import { CreateSalesReturnDto } from './dto/sales-return.dto';

@Injectable()
export class InvSalesReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(ret: any) {
    if (!ret) return ret;
    const customerName =
      ret.customer?.organization?.name ||
      `${ret.customer?.contact?.firstName || ''} ${ret.customer?.contact?.lastName || ''}`.trim() ||
      ret.customer?.customerCode;
    return {
      ...ret,
      customerName,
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
    if (query?.customerId) where.customerId = query.customerId;
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { returnNumber: { contains: query.search, mode: 'insensitive' } },
            { creditNoteNumber: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invSalesReturn.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          salesInvoice: { select: { id: true, invoiceNumber: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invSalesReturn.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async create(dto: CreateSalesReturnDto, user?: any) {
    const [customer, warehouse] = await Promise.all([
      this.prisma.invCustomerProfile.findFirst({ where: { id: dto.customerId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!customer) throw new NotFoundException('Customer not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more sales return products are invalid');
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

    const count = await this.prisma.invSalesReturn.count();
    const year = new Date().getUTCFullYear();
    const returnNumber = (
      dto.returnNumber?.trim() || `SRTN-${year}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invSalesReturn.findUnique({ where: { returnNumber } });
    if (dup) throw new ConflictException(`Return number '${returnNumber}' already exists`);

    const creditNoteNumber =
      dto.creditNoteNumber?.trim().toUpperCase() ||
      `CN-${year}-${String(count + 1001).padStart(4, '0')}`;

    const created = await this.prisma.invSalesReturn.create({
      data: {
        returnNumber,
        customerId: customer.id,
        salesInvoiceId: dto.salesInvoiceId || null,
        warehouseId: warehouse.id,
        returnDate: dto.returnDate ? new Date(dto.returnDate) : new Date(),
        reason: dto.reason?.trim() || null,
        condition: dto.condition || 'GOOD',
        restockDecision: dto.restockDecision || 'RESTOCK',
        taxAdjustmentAmt,
        totalReturnAmount,
        creditNoteNumber,
        status: 'DRAFT',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: { create: lineCreates },
      },
      include: {
        customer: { include: { contact: true, organization: true } },
        warehouse: true,
        items: { include: { product: true } },
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_SALES_RETURN_CREATED',
      entityType: 'InvSalesReturn',
      entityId: created.id,
      entityName: created.returnNumber,
      user,
    });

    return this.serialize(created);
  }

  async approveAndPost(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const ret = await tx.invSalesReturn.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
      if (!ret) throw new NotFoundException('Sales Return not found');
      if (ret.status === 'ACCEPTED_POSTED') {
        throw new ConflictException(`Sales Return '${ret.returnNumber}' is already posted`);
      }
      if (ret.status !== 'DRAFT') {
        throw new ConflictException(`Cannot post Sales Return in status '${ret.status}'`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: ret.workspaceId ?? null },
      });

      for (const item of ret.items) {
        const qty = round3(Number(item.returnQty || 0));
        const unitCost = Number(item.product?.purchasePrice || item.unitPrice || 0);

        if (ret.restockDecision === 'RESTOCK') {
          await this.stockHelper.applyInward(tx, {
            productId: item.productId,
            warehouseId: ret.warehouseId,
            quantity: qty,
            unitCost,
            transactionType: 'SALES_RETURN_IN',
            referenceType: 'SALES_RETURN',
            referenceId: ret.id,
            referenceNumber: ret.returnNumber,
            remarks: `Customer return restocked (${ret.creditNoteNumber || ret.returnNumber})`,
            userId: ret.createdBy ?? user?.id ?? null,
            approvedBy: user?.id ?? user?.email ?? 'SALES_MANAGER',
            workspaceId: ret.workspaceId ?? null,
            batchNumber: item.batchNumber,
            valuationMethod: settings?.valuationMethod || 'FIFO',
          });
        } else if (ret.restockDecision === 'QUARANTINE_DAMAGED') {
          const existingBal = await tx.invStockBalance.findUnique({
            where: {
              productId_warehouseId: {
                productId: item.productId,
                warehouseId: ret.warehouseId,
              },
            },
          });
          if (existingBal) {
            await tx.invStockBalance.update({
              where: { id: existingBal.id },
              data: {
                damagedQty: round3(Number(existingBal.damagedQty || 0) + qty),
              },
            });
          } else {
            await tx.invStockBalance.create({
              data: {
                productId: item.productId,
                warehouseId: ret.warehouseId,
                damagedQty: qty,
                workspaceId: ret.workspaceId ?? null,
              },
            });
          }
        }
      }

      return tx.invSalesReturn.update({
        where: { id },
        data: {
          status: 'ACCEPTED_POSTED',
          postedAt: new Date(),
          postedBy: user?.id ?? user?.email ?? 'SALES_MANAGER',
        },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: true,
          items: { include: { product: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_SALES_RETURN_POSTED',
      entityType: 'InvSalesReturn',
      entityId: result.id,
      entityName: `${result.returnNumber} (${result.creditNoteNumber || ''})`,
      user,
      details: {
        restockDecision: result.restockDecision,
        totalReturnAmount: Number(result.totalReturnAmount || 0),
      },
    });

    return this.serialize(result);
  }

  async reject(id: string) {
    const ret = await this.prisma.invSalesReturn.findUnique({ where: { id } });
    if (!ret) throw new NotFoundException('Sales Return not found');
    if (ret.status === 'ACCEPTED_POSTED') {
      throw new ConflictException('Cannot reject an already posted Sales Return');
    }
    const updated = await this.prisma.invSalesReturn.update({
      where: { id },
      data: { status: 'REJECTED' },
    });
    return this.serialize(updated);
  }
}
