import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { InvStockHelper } from '../common/inv-stock.helper';
import { RecordStockInwardDto, RecordStockOutwardDto } from './dto/stock.dto';

@Injectable()
export class InvStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
    private readonly stockHelper: InvStockHelper,
  ) {}

  private serializeBalance(b: any) {
    const physicalQty = Number(b.physicalQty || 0);
    const reservedQty = Number(b.reservedQty || 0);
    const availableQty = Number(b.availableQty ?? physicalQty - reservedQty);
    const reorderLevel = Number(b.product?.reorderLevel || 0);
    const stockStatus =
      availableQty <= 0
        ? 'OUT_OF_STOCK'
        : availableQty <= reorderLevel
          ? 'LOW_STOCK'
          : 'IN_STOCK';

    return {
      ...b,
      openingStock: Number(b.openingStock || 0),
      totalInward: Number(b.totalInward || 0),
      totalOutward: Number(b.totalOutward || 0),
      physicalQty,
      reservedQty,
      damagedQty: Number(b.damagedQty || 0),
      inTransitQty: Number(b.inTransitQty || 0),
      availableQty,
      weightedAvgCost: Number(b.weightedAvgCost || 0),
      totalValue: Number(b.totalValue || 0),
      reorderLevel,
      stockStatus,
    };
  }

  async getBalances(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;
    if (query?.categoryId) where.product = { categoryId: query.categoryId };
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { product: { name: { contains: query.search, mode: 'insensitive' } } },
            { product: { sku: { contains: query.search, mode: 'insensitive' } } },
            { warehouse: { name: { contains: query.search, mode: 'insensitive' } } },
            { warehouse: { code: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const allRows = await this.prisma.invStockBalance.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            productCode: true,
            reorderLevel: true,
            minStockLevel: true,
            unit: { select: { symbol: true, name: true } },
            category: { select: { id: true, name: true } },
          },
        },
        warehouse: {
          select: { id: true, name: true, code: true, state: true },
        },
      },
    });

    let serialized = allRows.map((r) => this.serializeBalance(r));
    if (query?.stockStatus && query.stockStatus !== 'ALL') {
      serialized = serialized.filter((r) => r.stockStatus === query.stockStatus);
    }

    const paged = serialized.slice(skip, skip + limit);
    return createPaginatedResponse(paged, serialized.length, page, limit);
  }

  async getLocationBalances(query?: any) {
    const where: any = {};
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;

    const rows = await this.prisma.invLocationStockBalance.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        location: { select: { id: true, locationCode: true, zone: true, rack: true, shelf: true, bin: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      data: rows.map((r) => ({ ...r, quantity: Number(r.quantity || 0) })),
      meta: { total: rows.length },
    };
  }

  async recordInward(dto: RecordStockInwardDto, user?: any) {
    const [product, warehouse] = await Promise.all([
      this.prisma.invProduct.findFirst({ where: { id: dto.productId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!product) throw new NotFoundException('Product not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    if (product.trackBatch && !dto.batchNumber?.trim()) {
      throw new BadRequestException(`Product '${product.name}' requires a batch number`);
    }
    if (product.trackExpiry && !dto.expiryDate) {
      throw new BadRequestException(`Product '${product.name}' requires an expiry date`);
    }
    if (
      product.trackSerial &&
      (!dto.serialNumbers || dto.serialNumbers.length !== Math.round(dto.quantity))
    ) {
      throw new BadRequestException(
        `Product '${product.name}' requires exactly ${Math.round(dto.quantity)} serial number(s)`,
      );
    }

    const txType = dto.transactionType || 'MANUAL_IN';
    const refType = txType === 'OPENING' ? 'OPENING' : 'MANUAL';
    const unitCost =
      dto.unitCost !== undefined ? dto.unitCost : Number(product.purchasePrice || 0);
    const refNumber =
      dto.referenceNumber?.trim() || `${txType === 'OPENING' ? 'OPN' : 'INW'}-${Date.now().toString().slice(-6)}`;

    const res = await this.prisma.$transaction(async (tx) => {
      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: user?.activeWorkspaceId ?? null },
      });

      return this.stockHelper.applyInward(tx, {
        productId: product.id,
        warehouseId: warehouse.id,
        locationId: dto.locationId || null,
        quantity: dto.quantity,
        unitCost,
        transactionType: txType,
        referenceType: refType,
        referenceId: `${product.id}:${warehouse.id}`,
        referenceNumber: refNumber,
        remarks: dto.remarks?.trim() || (txType === 'OPENING' ? 'Opening stock upload' : 'Manual inward'),
        userId: user?.id ?? null,
        approvedBy: user?.id ?? user?.email ?? 'SYSTEM',
        workspaceId: user?.activeWorkspaceId ?? null,
        batchNumber: dto.batchNumber,
        mfgDate: dto.mfgDate ? new Date(dto.mfgDate) : null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        serialNumbers: dto.serialNumbers,
        valuationMethod: settings?.valuationMethod || 'FIFO',
      });
    });

    await this.auditHelper.logAction({
      action: `INV_STOCK_${txType}`,
      entityType: 'InvStockLedger',
      entityId: res.ledger.id,
      entityName: `${res.ledger.transactionNumber} (${product.sku})`,
      user,
      details: { warehouseId: warehouse.id, quantity: dto.quantity, unitCost },
    });

    return res;
  }

  async recordOutward(dto: RecordStockOutwardDto, user?: any) {
    const [product, warehouse] = await Promise.all([
      this.prisma.invProduct.findFirst({ where: { id: dto.productId, isDeleted: false } }),
      this.prisma.invWarehouse.findFirst({ where: { id: dto.warehouseId, isDeleted: false } }),
    ]);
    if (!product) throw new NotFoundException('Product not found');
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const refNumber = dto.referenceNumber?.trim() || `OUT-${Date.now().toString().slice(-6)}`;

    const res = await this.prisma.$transaction(async (tx) => {
      const settings = await tx.invSettings.findFirst({
        where: { workspaceId: user?.activeWorkspaceId ?? null },
      });

      return this.stockHelper.applyOutward(tx, {
        productId: product.id,
        warehouseId: warehouse.id,
        locationId: dto.locationId || null,
        quantity: dto.quantity,
        transactionType: 'MANUAL_OUT',
        referenceType: 'MANUAL',
        referenceId: `${product.id}:${warehouse.id}`,
        referenceNumber: refNumber,
        remarks: dto.remarks?.trim() || 'Authorized manual stock outward issue',
        userId: user?.id ?? null,
        approvedBy: user?.id ?? user?.email ?? 'SYSTEM',
        workspaceId: user?.activeWorkspaceId ?? null,
        batchNumber: dto.batchNumber,
        allowNegativeStock: Boolean(settings?.allowNegativeStock),
        valuationMethod: settings?.valuationMethod || 'FIFO',
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_STOCK_MANUAL_OUT',
      entityType: 'InvStockLedger',
      entityId: res.ledger.id,
      entityName: `${res.ledger.transactionNumber} (${product.sku})`,
      user,
      details: { warehouseId: warehouse.id, quantity: dto.quantity },
    });

    return res;
  }

  async getLedger(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 30));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;
    if (query?.transactionType && query.transactionType !== 'ALL') {
      where.transactionType = query.transactionType;
    }
    if (query?.fromDate || query?.toDate) {
      where.transactionDate = {};
      if (query.fromDate) where.transactionDate.gte = new Date(query.fromDate);
      if (query.toDate) {
        const end = new Date(query.toDate);
        end.setHours(23, 59, 59, 999);
        where.transactionDate.lte = end;
      }
    }
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { transactionNumber: { contains: query.search, mode: 'insensitive' } },
            { referenceNumber: { contains: query.search, mode: 'insensitive' } },
            { product: { name: { contains: query.search, mode: 'insensitive' } } },
            { product: { sku: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invStockLedger.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
          warehouse: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, batchNumber: true } },
        },
      }),
      this.prisma.invStockLedger.count({ where }),
    ]);

    const serialized = rows.map((r) => ({
      ...r,
      inwardQty: Number(r.inwardQty || 0),
      outwardQty: Number(r.outwardQty || 0),
      runningBalance: Number(r.runningBalance || 0),
      unitCost: Number(r.unitCost || 0),
      totalValue: Number(r.totalValue || 0),
    }));

    return createPaginatedResponse(serialized, total, page, limit);
  }

  async exportLedgerCsv(query?: any, user?: any) {
    const res = await this.getLedger({ ...query, page: 1, limit: 200 }, user);
    const headers = [
      'Transaction Date',
      'Transaction Number',
      'Type',
      'Product',
      'SKU',
      'Warehouse',
      'Inward Qty',
      'Outward Qty',
      'Running Balance',
      'Unit Cost',
      'Total Value',
      'Reference Doc',
      'Remarks',
    ];
    const esc = (v: any) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(',')];
    for (const r of res.data) {
      lines.push(
        [
          new Date(r.transactionDate).toISOString(),
          r.transactionNumber,
          r.transactionType,
          r.product?.name || '',
          r.product?.sku || '',
          r.warehouse ? `${r.warehouse.name} (${r.warehouse.code})` : '',
          r.inwardQty,
          r.outwardQty,
          r.runningBalance,
          r.unitCost,
          r.totalValue,
          r.referenceNumber || `${r.referenceType}:${r.referenceId}`,
          r.remarks || '',
        ]
          .map(esc)
          .join(','),
      );
    }
    return {
      filename: 'inventory-stock-ledger.csv',
      contentType: 'text/csv; charset=utf-8',
      content: lines.join('\r\n'),
    };
  }
}
