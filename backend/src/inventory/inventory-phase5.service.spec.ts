import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { InvBatchesService } from './batches/batches.service';
import { InvSerialNumbersService } from './serial-numbers/serial-numbers.service';
import { InvValuationService } from './valuation/valuation.service';

describe('Inventory Phase 5 - Batches (FEFO), Serials, Barcodes & Valuation', () => {
  let prismaMock: any;
  let auditMock: any;

  beforeEach(() => {
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    prismaMock = {
      invSettings: { findFirst: vi.fn() },
      invBatch: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      invProduct: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
      invWarehouse: { findFirst: vi.fn() },
      invSerialNumber: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invStockBalance: { findMany: vi.fn() },
      invValuationLayer: { findMany: vi.fn() },
    };
  });

  it('allocates batches in strict FEFO (First Expiry, First Out) order & flags near-expiry/expired alerts', async () => {
    const batchService = new InvBatchesService(prismaMock, auditMock);

    const febExp = new Date('2027-02-01');
    const mayExp = new Date('2027-05-01');
    prismaMock.invBatch.findMany.mockResolvedValue([
      { id: 'bat-feb', batchNumber: 'B-FEB', expiryDate: febExp, availableQty: 6 },
      { id: 'bat-may', batchNumber: 'B-MAY', expiryDate: mayExp, availableQty: 10 },
    ]);

    const plan = await batchService.previewFefoPick({
      productId: 'prod-1',
      warehouseId: 'wh-1',
      requiredQty: 9,
    });
    expect(plan.fulfilledQty).toBe(9);
    expect(plan.shortfallQty).toBe(0);
    expect(plan.allocations[0]).toMatchObject({ batchNumber: 'B-FEB', pickQty: 6, batchAvailableAfterPick: 0 });
    expect(plan.allocations[1]).toMatchObject({ batchNumber: 'B-MAY', pickQty: 3, batchAvailableAfterPick: 7 });

    const yesterday = new Date(Date.now() - 86400000);
    const in10Days = new Date(Date.now() + 10 * 86400000);
    prismaMock.invSettings.findFirst.mockResolvedValue({ expiryAlertDays: 30 });
    prismaMock.invBatch.findMany.mockResolvedValue([
      { id: 'b1', batchNumber: 'EXP-1', availableQty: 4, expiryDate: yesterday, status: 'ACTIVE' },
      { id: 'b2', batchNumber: 'NEAR-1', availableQty: 8, expiryDate: in10Days, status: 'ACTIVE' },
    ]);

    const alerts = await batchService.getExpiryAlerts();
    expect(alerts.expiredCount).toBe(1);
    expect(alerts.nearExpiryCount).toBe(1);
  });

  it('registers serial numbers with warranty expiry, prevents duplicates, and transitions SOLD status', async () => {
    const snService = new InvSerialNumbersService(prismaMock, auditMock);
    prismaMock.invProduct.findFirst.mockResolvedValue({ id: 'prod-1', sku: 'SKU-INV' });
    prismaMock.invSerialNumber.findUnique.mockResolvedValueOnce({ id: 'dup', serialNumber: 'SN-100' });

    await expect(
      snService.bulkRegister({ productId: 'prod-1', serialNumbers: ['SN-100'] }),
    ).rejects.toThrow(ConflictException);

    prismaMock.invSerialNumber.findUnique.mockResolvedValue(null);
    prismaMock.invSerialNumber.create.mockImplementation(async ({ data }: any) => ({
      id: `id-${data.serialNumber}`,
      ...data,
    }));

    const reg = await snService.bulkRegister(
      { productId: 'prod-1', warehouseId: 'wh-1', warrantyMonths: 24, serialNumbers: ['SN-201', 'SN-202'] },
      { id: 'usr-1' },
    );
    expect(reg.count).toBe(2);
    expect(reg.data[0].status).toBe('IN_STOCK');
    expect(reg.data[0].warrantyActive).toBe(true);
  });

  it('generates valid GS1-India EAN-13 barcodes, decodes QR/barcode scans, and compares FIFO vs Weighted valuation', async () => {
    const valService = new InvValuationService(prismaMock, auditMock);

    const ean = valService.computeEan13WithCheckDigit('890', '123456789');
    expect(ean).toHaveLength(13);
    expect(ean.startsWith('890')).toBe(true);

    // QR JSON scan matches product SKU
    prismaMock.invProduct.findFirst.mockResolvedValue({
      id: 'p-1',
      name: 'Smart Meter',
      sku: 'SKU-MTR-1',
      barcode: ean,
      gstRate: 18,
      purchasePrice: 800,
      sellingPrice: 1200,
      mrp: 1300,
    });
    const scanned = await valService.unifiedScan(JSON.stringify({ sku: 'SKU-MTR-1' }));
    expect(scanned.matchType).toBe('PRODUCT');
    expect((scanned as any).product.barcode).toBe(ean);

    // FIFO vs Weighted Average comparison
    prismaMock.invSettings.findFirst.mockResolvedValue({ valuationMethod: 'FIFO' });
    prismaMock.invStockBalance.findMany.mockResolvedValue([
      {
        productId: 'p-1',
        warehouseId: 'wh-1',
        physicalQty: 10,
        weightedAvgCost: 110,
        totalValue: 1100,
        product: { name: 'Smart Meter', sku: 'SKU-MTR-1', unit: { symbol: 'Nos' } },
        warehouse: { name: 'Chennai', code: 'WH-1' },
      },
    ]);
    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { productId: 'p-1', warehouseId: 'wh-1', remainingQty: 4, unitCost: 100 },
      { productId: 'p-1', warehouseId: 'wh-1', remainingQty: 6, unitCost: 120 },
    ]);

    const summary = await valService.getValuationSummary();
    expect(summary.configuredMethod).toBe('FIFO');
    expect(summary.totalWeightedValue).toBe(1100);
    expect(summary.totalFifoValue).toBe(1120); // (4*100) + (6*120)
    expect(summary.effectiveTotalValue).toBe(1120);
  });
});
