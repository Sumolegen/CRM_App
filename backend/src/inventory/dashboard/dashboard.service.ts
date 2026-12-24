import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { round2, round3 } from '../common/gst.util';

@Injectable()
export class InvDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private buildMonthBuckets(fromDate: Date, toDate: Date): string[] {
    const keys: string[] = [];
    const cursor = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), 1));
    const end = new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), 1));
    let guard = 0;
    while (cursor <= end && guard < 24) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      keys.push(`${y}-${m}`);
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      guard += 1;
    }
    return keys;
  }

  private toMonthKey(d: Date): string {
    const dt = new Date(d);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  async getSummary(query?: {
    warehouseId?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const warehouseId = query?.warehouseId?.trim() || undefined;
    const now = new Date();
    const toDate = query?.toDate ? new Date(query.toDate) : now;
    if (query?.toDate) toDate.setHours(23, 59, 59, 999);

    const fromDate = query?.fromDate
      ? new Date(query.fromDate)
      : new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth() - 5, 1));

    const [
      totalProducts,
      totalCategories,
      totalWarehouses,
      totalSuppliers,
      totalCustomers,
      warehouses,
      products,
      balances,
      purchaseOrders,
      salesOrders,
      ledgerEntries,
      recentPurchaseOrders,
      recentSalesOrders,
      recentLedgerEntries,
    ] = await Promise.all([
      this.prisma.invProduct.count({ where: { isDeleted: false } }),
      this.prisma.invCategory.count({ where: { isDeleted: false } }),
      this.prisma.invWarehouse.count({ where: { isDeleted: false } }),
      this.prisma.invSupplier.count({ where: { isDeleted: false } }),
      this.prisma.invCustomerProfile.count({ where: { status: 'ACTIVE' } }),
      this.prisma.invWarehouse.findMany({
        where: { isDeleted: false, ...(warehouseId ? { id: warehouseId } : {}) },
        select: { id: true, name: true, code: true, state: true, status: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.invProduct.findMany({
        where: { isDeleted: false, status: 'ACTIVE' },
        select: {
          id: true,
          name: true,
          sku: true,
          productCode: true,
          minStockLevel: true,
          reorderLevel: true,
          sellingPrice: true,
          purchasePrice: true,
          unit: { select: { symbol: true, name: true } },
          category: { select: { name: true } },
        },
      }),
      this.prisma.invStockBalance.findMany({
        where: warehouseId ? { warehouseId } : undefined,
        select: {
          productId: true,
          warehouseId: true,
          physicalQty: true,
          reservedQty: true,
          availableQty: true,
          totalValue: true,
        },
      }),
      this.prisma.invPurchaseOrder.findMany({
        where: {
          poDate: { gte: fromDate, lte: toDate },
          status: { not: 'CANCELLED' },
          ...(warehouseId ? { warehouseId } : {}),
        },
        select: { id: true, poDate: true, totalAmount: true, status: true },
      }),
      this.prisma.invSalesOrder.findMany({
        where: {
          orderDate: { gte: fromDate, lte: toDate },
          status: { not: 'CANCELLED' },
          ...(warehouseId ? { warehouseId } : {}),
        },
        select: { id: true, orderDate: true, totalAmount: true, status: true },
      }),
      this.prisma.invStockLedger.findMany({
        where: {
          transactionDate: { gte: fromDate, lte: toDate },
          ...(warehouseId ? { warehouseId } : {}),
        },
        select: {
          productId: true,
          transactionDate: true,
          inwardQty: true,
          outwardQty: true,
        },
      }),
      this.prisma.invPurchaseOrder.findMany({
        where: warehouseId ? { warehouseId } : undefined,
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, supplierName: true, supplierCode: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.invSalesOrder.findMany({
        where: warehouseId ? { warehouseId } : undefined,
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              customerCode: true,
              contact: { select: { firstName: true, lastName: true, email: true } },
            },
          },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.invStockLedger.findMany({
        where: warehouseId ? { warehouseId } : undefined,
        take: 10,
        orderBy: { transactionDate: 'desc' },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      }),
    ]);

    let totalStockQuantity = 0;
    let totalInventoryValuation = 0;
    const productQtyMap = new Map<string, number>();
    const whStatsMap = new Map<
      string,
      { totalQty: number; totalValue: number; productIds: Set<string> }
    >();

    for (const b of balances) {
      const phys = Number(b.physicalQty || 0);
      const val = Number(b.totalValue || 0);
      totalStockQuantity += phys;
      totalInventoryValuation += val;

      productQtyMap.set(b.productId, (productQtyMap.get(b.productId) || 0) + phys);

      const whStat = whStatsMap.get(b.warehouseId) || {
        totalQty: 0,
        totalValue: 0,
        productIds: new Set<string>(),
      };
      whStat.totalQty += phys;
      whStat.totalValue += val;
      if (phys > 0) whStat.productIds.add(b.productId);
      whStatsMap.set(b.warehouseId, whStat);
    }

    let lowStockProducts = 0;
    let outOfStockProducts = 0;
    const lowStockAlerts: any[] = [];

    for (const p of products) {
      const qty = round3(productQtyMap.get(p.id) || 0);
      const reorder = Number(p.reorderLevel || 0);
      const minLvl = Number(p.minStockLevel || 0);

      if (qty <= 0) {
        outOfStockProducts += 1;
        lowStockAlerts.push({
          productId: p.id,
          name: p.name,
          sku: p.sku,
          categoryName: p.category?.name || null,
          unitSymbol: p.unit?.symbol || '',
          currentStock: qty,
          reorderLevel: reorder,
          minStockLevel: minLvl,
          stockStatus: 'OUT_OF_STOCK',
        });
      } else if (qty <= reorder) {
        lowStockProducts += 1;
        lowStockAlerts.push({
          productId: p.id,
          name: p.name,
          sku: p.sku,
          categoryName: p.category?.name || null,
          unitSymbol: p.unit?.symbol || '',
          currentStock: qty,
          reorderLevel: reorder,
          minStockLevel: minLvl,
          stockStatus: 'LOW_STOCK',
        });
      }
    }

    lowStockAlerts.sort((a, b) => a.currentStock - b.currentStock);

    const monthKeys = this.buildMonthBuckets(fromDate, toDate);
    const poMonthlyMap = new Map<string, { month: string; count: number; totalAmount: number }>();
    const soMonthlyMap = new Map<string, { month: string; count: number; totalAmount: number }>();
    const movementMonthlyMap = new Map<
      string,
      { month: string; inwardQty: number; outwardQty: number }
    >();

    for (const m of monthKeys) {
      poMonthlyMap.set(m, { month: m, count: 0, totalAmount: 0 });
      soMonthlyMap.set(m, { month: m, count: 0, totalAmount: 0 });
      movementMonthlyMap.set(m, { month: m, inwardQty: 0, outwardQty: 0 });
    }

    for (const po of purchaseOrders) {
      const m = this.toMonthKey(po.poDate);
      const entry = poMonthlyMap.get(m);
      if (entry) {
        entry.count += 1;
        entry.totalAmount = round2(entry.totalAmount + Number(po.totalAmount || 0));
      }
    }

    for (const so of salesOrders) {
      const m = this.toMonthKey(so.orderDate);
      const entry = soMonthlyMap.get(m);
      if (entry) {
        entry.count += 1;
        entry.totalAmount = round2(entry.totalAmount + Number(so.totalAmount || 0));
      }
    }

    const productVelocityMap = new Map<
      string,
      { inwardQty: number; outwardQty: number }
    >();
    for (const le of ledgerEntries) {
      const inq = Number(le.inwardQty || 0);
      const outq = Number(le.outwardQty || 0);
      const m = this.toMonthKey(le.transactionDate);
      const mEntry = movementMonthlyMap.get(m);
      if (mEntry) {
        mEntry.inwardQty = round3(mEntry.inwardQty + inq);
        mEntry.outwardQty = round3(mEntry.outwardQty + outq);
      }

      const vel = productVelocityMap.get(le.productId) || {
        inwardQty: 0,
        outwardQty: 0,
      };
      vel.inwardQty = round3(vel.inwardQty + inq);
      vel.outwardQty = round3(vel.outwardQty + outq);
      productVelocityMap.set(le.productId, vel);
    }

    const warehouseDistribution = warehouses.map((wh) => {
      const stat = whStatsMap.get(wh.id);
      return {
        warehouseId: wh.id,
        name: wh.name,
        code: wh.code,
        state: wh.state,
        status: wh.status,
        totalQty: round3(stat?.totalQty || 0),
        totalValue: round2(stat?.totalValue || 0),
        productCount: stat?.productIds.size || 0,
      };
    });

    const productVelocities = products.map((p) => {
      const vel = productVelocityMap.get(p.id) || { inwardQty: 0, outwardQty: 0 };
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unitSymbol: p.unit?.symbol || '',
        currentStock: round3(productQtyMap.get(p.id) || 0),
        inwardQty: vel.inwardQty,
        outwardQty: vel.outwardQty,
      };
    });

    const topMovingProducts = [...productVelocities]
      .filter((x) => x.outwardQty > 0)
      .sort((a, b) => b.outwardQty - a.outwardQty)
      .slice(0, 5);

    const slowMovingProducts = [...productVelocities]
      .filter((x) => x.currentStock > 0)
      .sort((a, b) => a.outwardQty - b.outwardQty)
      .slice(0, 5);

    return {
      filters: {
        warehouseId: warehouseId || null,
        fromDate: fromDate.toISOString(),
        toDate: toDate.toISOString(),
      },
      summaryCards: {
        totalProducts,
        totalCategories,
        totalWarehouses,
        totalSuppliers,
        totalCustomers,
        totalStockQuantity: round3(totalStockQuantity),
        totalInventoryValuation: round2(totalInventoryValuation),
        lowStockProducts,
        outOfStockProducts,
      },
      monthlyPurchaseSummary: Array.from(poMonthlyMap.values()),
      monthlySalesSummary: Array.from(soMonthlyMap.values()),
      stockInwardVsOutward: Array.from(movementMonthlyMap.values()),
      warehouseDistribution,
      topMovingProducts,
      slowMovingProducts,
      lowStockAlerts: lowStockAlerts.slice(0, 15),
      recentTransactions: recentLedgerEntries.map((r) => ({
        ...r,
        inwardQty: Number(r.inwardQty || 0),
        outwardQty: Number(r.outwardQty || 0),
        runningBalance: Number(r.runningBalance || 0),
        unitCost: Number(r.unitCost || 0),
        totalValue: Number(r.totalValue || 0),
      })),
      recentPurchaseOrders: recentPurchaseOrders.map((po) => ({
        ...po,
        totalAmount: Number(po.totalAmount || 0),
      })),
      recentSalesOrders: recentSalesOrders.map((so) => ({
        ...so,
        totalAmount: Number(so.totalAmount || 0),
      })),
    };
  }
}
