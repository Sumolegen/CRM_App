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
import { CreateDeliveryChallanDto } from './dto/delivery-challan.dto';

@Injectable()
export class InvDeliveryChallansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serialize(dc: any) {
    if (!dc) return dc;
    const customerName =
      dc.customer?.organization?.name ||
      `${dc.customer?.contact?.firstName || ''} ${dc.customer?.contact?.lastName || ''}`.trim() ||
      dc.customer?.customerCode;
    return {
      ...dc,
      customerName,
      items: Array.isArray(dc.items)
        ? dc.items.map((it: any) => ({
            ...it,
            quantity: Number(it.quantity || 0),
            serialNumbers: Array.isArray(it.serialNumbers) ? it.serialNumbers : [],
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
    if (query?.salesOrderId) where.salesOrderId = query.salesOrderId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { challanNumber: { contains: query.search, mode: 'insensitive' } },
            { ewayBillRef: { contains: query.search, mode: 'insensitive' } },
            { vehicleNumber: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invDeliveryChallan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          salesOrder: { select: { id: true, salesOrderNumber: true, status: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      this.prisma.invDeliveryChallan.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async create(dto: CreateDeliveryChallanDto, user?: any) {
    const [customer, warehouse] = await Promise.all([
      this.prisma.invCustomerProfile.findFirst({ where: { id: dto.customerId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!customer) throw new NotFoundException('Customer not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    if (dto.salesOrderId) {
      const so = await this.prisma.invSalesOrder.findUnique({ where: { id: dto.salesOrderId } });
      if (!so) throw new NotFoundException('Referenced Sales Order not found');
      if (['CANCELLED', 'CLOSED', 'DRAFT'].includes(so.status)) {
        throw new BadRequestException(
          `Cannot dispatch against Sales Order '${so.salesOrderNumber}' in status '${so.status}'`,
        );
      }
    }

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.invProduct.findMany({
      where: { id: { in: productIds }, isDeleted: false },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more challan products are invalid');
    }

    const count = await this.prisma.invDeliveryChallan.count();
    const challanNumber = (
      dto.challanNumber?.trim() ||
      `DC-${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invDeliveryChallan.findUnique({ where: { challanNumber } });
    if (dup) throw new ConflictException(`Delivery Challan '${challanNumber}' already exists`);

    const created = await this.prisma.invDeliveryChallan.create({
      data: {
        challanNumber,
        customerId: customer.id,
        salesOrderId: dto.salesOrderId || null,
        warehouseId: warehouse.id,
        dispatchDate: dto.dispatchDate ? new Date(dto.dispatchDate) : new Date(),
        transportDetails: dto.transportDetails?.trim() || null,
        vehicleNumber: dto.vehicleNumber?.trim() || null,
        ewayBillRef: dto.ewayBillRef?.trim() || null,
        remarks: dto.remarks?.trim() || null,
        status: 'DRAFT',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
        items: {
          create: dto.items.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
            batchNumber: it.batchNumber?.trim() || null,
            serialNumbers: it.serialNumbers ?? [],
            locationId: it.locationId || null,
          })),
        },
      },
      include: {
        customer: { include: { contact: true, organization: true } },
        warehouse: true,
        salesOrder: true,
        items: { include: { product: true } },
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_DC_CREATED',
      entityType: 'InvDeliveryChallan',
      entityId: created.id,
      entityName: created.challanNumber,
      user,
    });

    return this.serialize(created);
  }

  async dispatch(id: string, user?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const dc = await tx.invDeliveryChallan.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
      if (!dc) throw new NotFoundException('Delivery Challan not found');
      if (dc.status === 'DISPATCHED' || dc.status === 'DELIVERED') {
        throw new ConflictException(`Delivery Challan '${dc.challanNumber}' is already dispatched`);
      }
      if (dc.status !== 'DRAFT') {
        throw new ConflictException(`Cannot dispatch challan in status '${dc.status}'`);
      }

      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: dc.workspaceId ?? null },
      });

      for (const item of dc.items) {
        const qty = round3(Number(item.quantity || 0));
        const prod = item.product;

        // Release/fulfill matching SO reservation BEFORE checking/deducting outward stock
        if (dc.salesOrderId) {
          const activeRes = await tx.invStockReservation.findFirst({
            where: {
              referenceType: 'SALES_ORDER',
              referenceId: dc.salesOrderId,
              productId: item.productId,
              warehouseId: dc.warehouseId,
              status: { in: ['ACTIVE', 'PARTIALLY_FULFILLED'] },
            },
          });
          if (activeRes) {
            const remRes = round3(Number(activeRes.reservedQty) - Number(activeRes.releasedQty || 0));
            const consume = Math.min(remRes, qty);
            if (consume > 0) {
              const bal = await tx.invStockBalance.findUnique({
                where: {
                  productId_warehouseId: {
                    productId: item.productId,
                    warehouseId: dc.warehouseId,
                  },
                },
              });
              if (bal) {
                const phys = Number(bal.physicalQty || 0);
                const nextResv = Math.max(0, round3(Number(bal.reservedQty || 0) - consume));
                await tx.invStockBalance.update({
                  where: { id: bal.id },
                  data: { reservedQty: nextResv, availableQty: round3(phys - nextResv) },
                });
              }
              const nextReleased = round3(Number(activeRes.releasedQty || 0) + consume);
              await tx.invStockReservation.update({
                where: { id: activeRes.id },
                data: {
                  releasedQty: nextReleased,
                  status: nextReleased >= Number(activeRes.reservedQty) - 0.0005 ? 'FULFILLED' : 'PARTIALLY_FULFILLED',
                },
              });
            }
          }
        }

        // FEFO selection when expiry-tracked and batch omitted
        let chosenBatchNumber = item.batchNumber?.trim() || null;
        if (!chosenBatchNumber && prod?.trackExpiry && tx.invBatch?.findFirst) {
          const fefoBatch = await tx.invBatch.findFirst({
            where: {
              productId: item.productId,
              warehouseId: dc.warehouseId,
              status: 'ACTIVE',
              availableQty: { gte: qty },
            },
            orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
          });
          if (fefoBatch) {
            chosenBatchNumber = fefoBatch.batchNumber;
          }
        }

        const serials = Array.isArray(item.serialNumbers)
          ? (item.serialNumbers as string[])
          : [];
        if (serials.length > 0 && tx.invSerialNumber?.findUnique) {
          for (const sn of serials) {
            const serialRec = await tx.invSerialNumber.findUnique({
              where: {
                productId_serialNumber: {
                  productId: item.productId,
                  serialNumber: sn,
                },
              },
            });
            if (!serialRec || !['IN_STOCK', 'RESERVED'].includes(serialRec.status)) {
              throw new BadRequestException(
                `Serial '${sn}' for '${prod?.name}' is not available in stock`,
              );
            }
            await tx.invSerialNumber.update({
              where: { id: serialRec.id },
              data: { status: 'SOLD', saleRef: dc.challanNumber },
            });
          }
        }

        await this.stockHelper.applyOutward(tx, {
          productId: item.productId,
          warehouseId: dc.warehouseId,
          quantity: qty,
          transactionType: 'SALES_DISPATCH_OUT',
          referenceType: 'DELIVERY_CHALLAN',
          referenceId: dc.id,
          referenceNumber: dc.challanNumber,
          remarks: dc.remarks || `Sales dispatch ${dc.challanNumber}`,
          userId: dc.createdBy ?? user?.id ?? null,
          approvedBy: user?.id ?? user?.email ?? 'SALES_MANAGER',
          workspaceId: dc.workspaceId ?? null,
          locationId: item.locationId,
          batchNumber: chosenBatchNumber,
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
          valuationMethod: settings?.valuationMethod || 'FIFO',
        });
      }

      if (dc.salesOrderId) {
        const so = await tx.invSalesOrder.findUnique({
          where: { id: dc.salesOrderId },
          include: { items: true },
        });
        if (so) {
          for (const soItem of so.items) {
            const matchedDc = dc.items.filter((d) => d.productId === soItem.productId);
            const delta = matchedDc.reduce((s, d) => s + Number(d.quantity || 0), 0);
            if (delta > 0) {
              const nextDisp = round3(Number(soItem.dispatchedQty || 0) + delta);
              await tx.invSalesOrderItem.update({
                where: { id: soItem.id },
                data: { dispatchedQty: nextDisp },
              });
              soItem.dispatchedQty = nextDisp as any;
            }
          }
          const allDone = so.items.every(
            (i) => Number(i.dispatchedQty || 0) >= Number(i.quantity || 0) - 0.0005,
          );
          const anyDone = so.items.some((i) => Number(i.dispatchedQty || 0) > 0);
          await tx.invSalesOrder.update({
            where: { id: so.id },
            data: {
              status: allDone
                ? 'FULLY_DISPATCHED'
                : anyDone
                  ? 'PARTIALLY_DISPATCHED'
                  : so.status,
            },
          });
        }
      }

      return tx.invDeliveryChallan.update({
        where: { id },
        data: {
          status: 'DISPATCHED',
          dispatchedAt: new Date(),
          dispatchedBy: user?.id ?? user?.email ?? 'DISPATCHER',
        },
        include: {
          customer: { include: { contact: true, organization: true } },
          warehouse: true,
          salesOrder: true,
          items: { include: { product: true } },
        },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_DC_DISPATCHED',
      entityType: 'InvDeliveryChallan',
      entityId: result.id,
      entityName: result.challanNumber,
      user,
      details: { ewayBillRef: result.ewayBillRef, salesOrderId: result.salesOrderId },
    });

    return this.serialize(result);
  }

  async markDelivered(id: string) {
    const dc = await this.prisma.invDeliveryChallan.findUnique({ where: { id } });
    if (!dc) throw new NotFoundException('Delivery Challan not found');
    if (dc.status !== 'DISPATCHED') {
      throw new ConflictException('Only DISPATCHED challans can be marked DELIVERED');
    }
    const updated = await this.prisma.invDeliveryChallan.update({
      where: { id },
      data: { status: 'DELIVERED' },
    });
    return this.serialize(updated);
  }

  async cancel(id: string) {
    const dc = await this.prisma.invDeliveryChallan.findUnique({ where: { id } });
    if (!dc) throw new NotFoundException('Delivery Challan not found');
    if (dc.status === 'DISPATCHED' || dc.status === 'DELIVERED') {
      throw new ConflictException('Cannot cancel a dispatched Delivery Challan');
    }
    const updated = await this.prisma.invDeliveryChallan.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    return this.serialize(updated);
  }
}
