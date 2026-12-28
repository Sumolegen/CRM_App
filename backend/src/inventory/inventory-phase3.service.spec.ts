import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { InvStockHelper } from './common/inv-stock.helper';
import { InvStockService } from './stock/stock.service';
import { InvStockTransfersService } from './stock-transfers/stock-transfers.service';
import { InvStockAdjustmentsService } from './stock-adjustments/stock-adjustments.service';
import { InvStockReservationsService } from './stock-reservations/stock-reservations.service';

describe('Inventory Phase 3 - Core Stock Management Services', () => {
  let prismaMock: any;
  let auditMock: any;
  let stockHelper: InvStockHelper;

  beforeEach(() => {
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    stockHelper = new InvStockHelper();

    prismaMock = {
      invProduct: { findFirst: vi.fn(), findMany: vi.fn() },
      invWarehouse: { findFirst: vi.fn() },
      invSettings: { findFirst: vi.fn() },
      invStockBalance: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invLocationStockBalance: { findMany: vi.fn(), upsert: vi.fn() },
      invStockLedger: { findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
      invStockTransfer: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invStockTransferItem: { update: vi.fn() },
      invStockAdjustment: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invStockReservation: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invBatch: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      invSerialNumber: { findUnique: vi.fn(), create: vi.fn() },
      invValuationLayer: { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
  });

  it('records Opening Stock Inward and prevents negative stock on Outward', async () => {
    const stockService = new InvStockService(prismaMock, auditMock, stockHelper);
    prismaMock.invProduct.findFirst.mockResolvedValue({
      id: 'prod-1',
      name: 'Brass Valve',
      sku: 'SKU-VLV',
      purchasePrice: 250,
      trackBatch: false,
      trackSerial: false,
      trackExpiry: false,
    });
    prismaMock.invWarehouse.findFirst.mockResolvedValue({ id: 'wh-1', name: 'Chennai' });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      valuationMethod: 'FIFO',
      allowNegativeStock: false,
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue(null);
    prismaMock.invStockBalance.create.mockImplementation(async ({ data }: any) => ({
      id: 'sb-1',
      ...data,
    }));
    prismaMock.invValuationLayer.create.mockResolvedValue({});
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => ({
      id: 'led-1',
      ...data,
    }));

    const inward = await stockService.recordInward(
      {
        productId: 'prod-1',
        warehouseId: 'wh-1',
        quantity: 20,
        unitCost: 250,
        transactionType: 'OPENING',
      },
      { id: 'usr-1' },
    );
    expect(inward.balance.openingStock).toBe(20);
    expect(inward.ledger.transactionType).toBe('OPENING');

    // Outward exceeding available stock (20 vs 30 requested) must fail cleanly
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 20,
      reservedQty: 5,
      availableQty: 15,
      weightedAvgCost: 250,
      totalValue: 5000,
    });
    await expect(
      stockService.recordOutward({
        productId: 'prod-1',
        warehouseId: 'wh-1',
        quantity: 18, // available is only 15 (20 - 5 reserved)
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('tracks warehouse-to-warehouse transfer with In-Transit state on dispatch & clears it on receive', async () => {
    const trService = new InvStockTransfersService(prismaMock, auditMock, stockHelper);

    prismaMock.invWarehouse.findFirst
      .mockResolvedValueOnce({ id: 'wh-src', name: 'Chennai' })
      .mockResolvedValueOnce({ id: 'wh-dest', name: 'Madurai' });

    await expect(
      trService.create({
        sourceWarehouseId: 'wh-same',
        destinationWarehouseId: 'wh-same',
        items: [{ productId: 'prod-1', quantity: 5 }],
      }),
    ).rejects.toThrow(BadRequestException);

    // Dispatch from source -> sets IN_TRANSIT + updates destination inTransitQty
    prismaMock.invStockTransfer.findUnique.mockResolvedValue({
      id: 'tr-1',
      transferNumber: 'STR-2026-1001',
      sourceWarehouseId: 'wh-src',
      destinationWarehouseId: 'wh-dest',
      status: 'APPROVED',
      approvedBy: 'mgr-1',
      items: [{ id: 'tri-1', productId: 'prod-1', quantity: 10, batchNumber: null }],
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      requireTransferApproval: true,
      allowNegativeStock: false,
      valuationMethod: 'FIFO',
    });
    prismaMock.invStockBalance.findUnique
      .mockResolvedValueOnce({
        id: 'sb-src',
        physicalQty: 50,
        reservedQty: 0,
        availableQty: 50,
        totalOutward: 0,
        weightedAvgCost: 100,
        totalValue: 5000,
      })
      .mockResolvedValueOnce({
        id: 'sb-dest',
        physicalQty: 5,
        reservedQty: 0,
        availableQty: 5,
        inTransitQty: 0,
      });
    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { id: 'vl-1', remainingQty: 50, unitCost: 100 },
    ]);
    prismaMock.invValuationLayer.update.mockResolvedValue({});
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invStockTransferItem.update.mockResolvedValue({});
    prismaMock.invStockTransfer.update.mockImplementation(async ({ data }: any) => ({
      id: 'tr-1',
      transferNumber: 'STR-2026-1001',
      ...data,
      items: [],
    }));

    const dispatched = await trService.dispatch('tr-1', { id: 'storekeeper-1' });
    expect(dispatched.status).toBe('IN_TRANSIT');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sb-dest' },
        data: { inTransitQty: 10 },
      }),
    );

    // Receive at destination -> clears inTransitQty and adds physical stock
    prismaMock.invStockTransfer.findUnique.mockResolvedValue({
      id: 'tr-1',
      transferNumber: 'STR-2026-1001',
      sourceWarehouseId: 'wh-src',
      destinationWarehouseId: 'wh-dest',
      status: 'IN_TRANSIT',
      items: [
        {
          id: 'tri-1',
          productId: 'prod-1',
          quantity: 10,
          dispatchedQty: 10,
          product: { purchasePrice: 100 },
        },
      ],
    });
    prismaMock.invStockBalance.findUnique
      .mockResolvedValueOnce({ id: 'sb-src', weightedAvgCost: 100 }) // source avg cost lookup
      .mockResolvedValueOnce({ id: 'sb-dest', physicalQty: 5, inTransitQty: 10 }) // clear inTransitQty
      .mockResolvedValueOnce({
        id: 'sb-dest',
        physicalQty: 5,
        reservedQty: 0,
        totalInward: 5,
        weightedAvgCost: 100,
      }); // applyInward balance read
    prismaMock.invValuationLayer.create.mockResolvedValue({});

    const received = await trService.receive('tr-1', { id: 'dest-keeper' });
    expect(received.status).toBe('RECEIVED');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sb-dest' },
        data: { inTransitQty: 0 },
      }),
    );
  });

  it('creates Physical Count / Damaged Stock Adjustments, posts variance to ledger & tracks damagedQty', async () => {
    const adjService = new InvStockAdjustmentsService(prismaMock, auditMock, stockHelper);

    prismaMock.invWarehouse.findFirst.mockResolvedValue({ id: 'wh-1' });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      adjustmentNumberPrefix: 'ADJ-',
      allowNegativeStock: false,
      valuationMethod: 'FIFO',
    });
    prismaMock.invProduct.findMany.mockResolvedValue([{ id: 'prod-1', name: 'Cable', purchasePrice: 50 }]);
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 25,
      weightedAvgCost: 50,
    });
    prismaMock.invStockAdjustment.count.mockResolvedValue(0);
    prismaMock.invStockAdjustment.findUnique.mockResolvedValue(null);
    prismaMock.invStockAdjustment.create.mockImplementation(async ({ data }: any) => ({
      id: 'adj-1',
      ...data,
      items: data.items.create,
    }));

    const created = await adjService.create({
      warehouseId: 'wh-1',
      adjustmentType: 'DAMAGED',
      reason: 'Water leakage in Zone B',
      items: [{ productId: 'prod-1', countedQty: 20 }], // -5 variance
    });
    expect(created.items[0].systemQty).toBe(25);
    expect(created.items[0].varianceQty).toBe(-5);

    // Approve and post DAMAGED adjustment -> outward 5 + increment damagedQty by 5
    prismaMock.invStockAdjustment.findUnique.mockResolvedValue({
      id: 'adj-1',
      adjustmentNumber: 'ADJ-2026-1001',
      warehouseId: 'wh-1',
      adjustmentType: 'DAMAGED',
      reason: 'Water leakage in Zone B',
      status: 'PENDING_APPROVAL',
      items: [{ productId: 'prod-1', varianceQty: -5, unitCost: 50 }],
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 25,
      reservedQty: 0,
      availableQty: 25,
      totalOutward: 0,
      weightedAvgCost: 50,
      totalValue: 1250,
    });
    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { id: 'vl-1', remainingQty: 25, unitCost: 50 },
    ]);
    prismaMock.invValuationLayer.update.mockResolvedValue({});
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invStockAdjustment.update.mockImplementation(async ({ data }: any) => ({
      id: 'adj-1',
      adjustmentNumber: 'ADJ-2026-1001',
      ...data,
      items: [],
    }));

    const posted = await adjService.approveAndPost('adj-1', { id: 'mgr-1' });
    expect(posted.status).toBe('APPROVED_POSTED');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { damagedQty: { increment: 5 } },
      }),
    );
  });

  it('reserves Available Stock accurately (Physical - Reserved), prevents over-reservation, and releases cleanly', async () => {
    const resService = new InvStockReservationsService(prismaMock, auditMock);
    prismaMock.invProduct.findFirst.mockResolvedValue({ id: 'prod-1', name: 'Bearing' });
    prismaMock.invWarehouse.findFirst.mockResolvedValue({ id: 'wh-1' });

    // Physical=10, Reserved=6 -> Available=4. Reserving 5 must fail!
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 10,
      reservedQty: 6,
      availableQty: 4,
    });
    await expect(
      resService.reserve({
        productId: 'prod-1',
        warehouseId: 'wh-1',
        referenceId: 'SO-1001',
        reservedQty: 5,
      }),
    ).rejects.toThrow(BadRequestException);

    // Reserving 4 succeeds -> reserved=10, available=0
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invStockReservation.create.mockImplementation(async ({ data }: any) => ({
      id: 'res-1',
      ...data,
    }));
    const created = await resService.reserve(
      {
        productId: 'prod-1',
        warehouseId: 'wh-1',
        referenceId: 'SO-1001',
        reservedQty: 4,
      },
      { id: 'sales-1' },
    );
    expect(created.reservedQty).toBe(4);
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith({
      where: { id: 'sb-1' },
      data: { reservedQty: 10, availableQty: 0 },
    });

    // Release 4 -> status RELEASED, available restored from 0 -> 4
    prismaMock.invStockReservation.findUnique.mockResolvedValue({
      id: 'res-1',
      productId: 'prod-1',
      warehouseId: 'wh-1',
      referenceType: 'SALES_ORDER',
      referenceId: 'SO-1001',
      reservedQty: 4,
      releasedQty: 0,
      status: 'ACTIVE',
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 10,
      reservedQty: 10,
      availableQty: 0,
    });
    prismaMock.invStockReservation.update.mockImplementation(async ({ data }: any) => ({
      id: 'res-1',
      reservedQty: 4,
      ...data,
    }));

    const released = await resService.release('res-1', {}, { id: 'sales-1' });
    expect(released.status).toBe('RELEASED');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith({
      where: { id: 'sb-1' },
      data: { reservedQty: 6, availableQty: 4 },
    });

    prismaMock.invStockReservation.findUnique.mockResolvedValue({
      id: 'res-1',
      status: 'RELEASED',
    });
    await expect(resService.release('res-1')).rejects.toThrow(ConflictException);
  });
});
