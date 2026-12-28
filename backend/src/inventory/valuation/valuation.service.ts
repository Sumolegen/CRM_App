import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { round2, round3 } from '../common/gst.util';

@Injectable()
export class InvValuationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  computeEan13WithCheckDigit(prefix: string, numericSeed: number | string): string {
    const cleanPrefix = (prefix || '890').replace(/[^0-9]/g, '').slice(0, 5) || '890';
    const seedStr = String(numericSeed).replace(/[^0-9]/g, '');
    const bodyNeeded = 12 - cleanPrefix.length;
    const body = seedStr.padStart(bodyNeeded, '0').slice(-bodyNeeded);
    const twelve = `${cleanPrefix}${body}`;

    let sumOdd = 0;
    let sumEven = 0;
    for (let i = 0; i < 12; i++) {
      const digit = Number(twelve[i] || 0);
      if (i % 2 === 0) sumOdd += digit;
      else sumEven += digit;
    }
    const checkDigit = (10 - ((sumOdd + sumEven * 3) % 10)) % 10;
    return `${twelve}${checkDigit}`;
  }

  async generateProductBarcodeAndQr(productId: string, user?: any) {
    const product = await this.prisma.invProduct.findFirst({
      where: { id: productId, isDeleted: false },
    });
    if (!product) throw new NotFoundException('Product not found');

    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: product.workspaceId ?? user?.activeWorkspaceId ?? null },
    });
    const prefix = settings?.barcodePrefix || '890';

    let candidate = product.barcode;
    if (!candidate) {
      const numericFromCode =
        product.productCode.replace(/[^0-9]/g, '') || String(Date.now()).slice(-9);
      candidate = this.computeEan13WithCheckDigit(prefix, numericFromCode);

      const dup = await this.prisma.invProduct.findUnique({ where: { barcode: candidate } });
      if (dup && dup.id !== product.id) {
        candidate = this.computeEan13WithCheckDigit(prefix, String(Date.now()).slice(-9));
      }
    }

    const qrCodeData = JSON.stringify({
      sku: product.sku,
      code: product.productCode,
      name: product.name,
      hsn: product.hsnCode || '',
      barcode: candidate,
    });

    const updated = await this.prisma.invProduct.update({
      where: { id: product.id },
      data: {
        barcode: candidate,
        qrCodeData,
        updatedBy: user?.id ?? null,
      },
      include: { category: true, brand: true, unit: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_BARCODE_QR_GENERATED',
      entityType: 'InvProduct',
      entityId: updated.id,
      entityName: `${updated.sku} -> ${candidate}`,
      user,
    });

    return {
      ...updated,
      gstRate: Number(updated.gstRate ?? 0),
      purchasePrice: Number(updated.purchasePrice ?? 0),
      sellingPrice: Number(updated.sellingPrice ?? 0),
      mrp: Number(updated.mrp ?? 0),
    };
  }

  async unifiedScan(code: string) {
    const raw = (code || '').trim();
    if (!raw) throw new BadRequestException('Scan code cannot be empty');

    // Handle QR JSON payload automatically
    let searchKey = raw;
    if (raw.startsWith('{') && raw.endsWith('}')) {
      try {
        const parsed = JSON.parse(raw);
        searchKey = parsed.sku || parsed.barcode || parsed.code || raw;
      } catch {
        searchKey = raw;
      }
    }

    const productMatch = await this.prisma.invProduct.findFirst({
      where: {
        isDeleted: false,
        OR: [
          { barcode: searchKey },
          { sku: { equals: searchKey, mode: 'insensitive' } },
          { productCode: { equals: searchKey, mode: 'insensitive' } },
        ],
      },
      include: {
        category: true,
        brand: true,
        unit: true,
        stockBalances: { include: { warehouse: true } },
      },
    });

    if (productMatch) {
      return {
        matchType: 'PRODUCT',
        query: searchKey,
        product: {
          ...productMatch,
          gstRate: Number(productMatch.gstRate ?? 0),
          purchasePrice: Number(productMatch.purchasePrice ?? 0),
          sellingPrice: Number(productMatch.sellingPrice ?? 0),
          mrp: Number(productMatch.mrp ?? 0),
        },
      };
    }

    const serialMatch = await this.prisma.invSerialNumber.findFirst({
      where: { serialNumber: { equals: searchKey, mode: 'insensitive' } },
      include: { product: true, warehouse: true, batch: true },
    });
    if (serialMatch) {
      return {
        matchType: 'SERIAL',
        query: searchKey,
        serial: serialMatch,
      };
    }

    const batchMatch = await this.prisma.invBatch.findFirst({
      where: { batchNumber: { equals: searchKey, mode: 'insensitive' } },
      include: { product: true, warehouse: true },
    });
    if (batchMatch) {
      return {
        matchType: 'BATCH',
        query: searchKey,
        batch: {
          ...batchMatch,
          receivedQty: Number(batchMatch.receivedQty || 0),
          availableQty: Number(batchMatch.availableQty || 0),
          unitCost: Number(batchMatch.unitCost || 0),
        },
      };
    }

    throw new NotFoundException(`No product barcode, SKU, serial number, or batch matched '${searchKey}'`);
  }

  async getValuationLayers(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 30));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;
    if (query?.openOnly === 'true') where.remainingQty = { gt: 0 };

    const [rows, total] = await Promise.all([
      this.prisma.invValuationLayer.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ receivedDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.invValuationLayer.count({ where }),
    ]);

    const mapped = rows.map((r) => {
      const rem = Number(r.remainingQty || 0);
      const cost = Number(r.unitCost || 0);
      return {
        ...r,
        initialQty: Number(r.initialQty || 0),
        remainingQty: rem,
        unitCost: cost,
        remainingValue: round2(rem * cost),
      };
    });

    return createPaginatedResponse(mapped, total, page, limit);
  }

  async getValuationSummary(query?: any, user?: any) {
    const [settings, balances, openLayers] = await Promise.all([
      this.prisma.invSettings.findFirst({
        where: { workspaceId: user?.activeWorkspaceId ?? null },
      }),
      this.prisma.invStockBalance.findMany({
        where: {
          physicalQty: { gt: 0 },
          ...(query?.warehouseId ? { warehouseId: query.warehouseId } : {}),
        },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: { select: { symbol: true } } } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.invValuationLayer.findMany({
        where: {
          remainingQty: { gt: 0 },
          ...(query?.warehouseId ? { warehouseId: query.warehouseId } : {}),
        },
      }),
    ]);

    const fifoMap = new Map<string, { qty: number; value: number; layers: number }>();
    for (const l of openLayers) {
      const key = `${l.productId}:${l.warehouseId}`;
      const cur = fifoMap.get(key) || { qty: 0, value: 0, layers: 0 };
      const rem = Number(l.remainingQty || 0);
      const cost = Number(l.unitCost || 0);
      cur.qty = round3(cur.qty + rem);
      cur.value = round2(cur.value + rem * cost);
      cur.layers += 1;
      fifoMap.set(key, cur);
    }

    const activeMethod = settings?.valuationMethod || 'FIFO';
    let totalFifoValue = 0;
    let totalWeightedValue = 0;

    const items = balances.map((b) => {
      const phys = Number(b.physicalQty || 0);
      const wac = Number(b.weightedAvgCost || 0);
      const weightedVal = round2(phys * wac);
      const fifo = fifoMap.get(`${b.productId}:${b.warehouseId}`);
      const fifoVal = fifo ? fifo.value : Number(b.totalValue || weightedVal);

      totalFifoValue = round2(totalFifoValue + fifoVal);
      totalWeightedValue = round2(totalWeightedValue + weightedVal);

      return {
        productId: b.productId,
        productName: b.product?.name,
        sku: b.product?.sku,
        unitSymbol: b.product?.unit?.symbol || '',
        warehouseId: b.warehouseId,
        warehouseName: b.warehouse?.name,
        warehouseCode: b.warehouse?.code,
        physicalQty: phys,
        weightedAvgCost: wac,
        weightedValue: weightedVal,
        fifoLayerCount: fifo?.layers || 0,
        fifoValue: fifoVal,
        effectiveValue: activeMethod === 'WEIGHTED_AVERAGE' ? weightedVal : fifoVal,
      };
    });

    return {
      configuredMethod: activeMethod,
      totalFifoValue,
      totalWeightedValue,
      effectiveTotalValue:
        activeMethod === 'WEIGHTED_AVERAGE' ? totalWeightedValue : totalFifoValue,
      items,
    };
  }
}
