import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { InvStockHelper } from './common/inv-stock.helper';
import { InvSalesOrdersService } from './sales-orders/sales-orders.service';
import { InvDeliveryChallansService } from './delivery-challans/delivery-challans.service';
import { InvSalesInvoicesService } from './sales-invoices/sales-invoices.service';
import { InvSalesReturnsService } from './sales-returns/sales-returns.service';

describe('Inventory Phase 4 - Sales Management Services', () => {
  let prismaMock: any;
  let auditMock: any;
  let stockHelper: InvStockHelper;

  beforeEach(() => {
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    stockHelper = new InvStockHelper();

    prismaMock = {
      invCustomerProfile: { findFirst: vi.fn() },
      invWarehouse: { findFirst: vi.fn(), findUnique: vi.fn() },
      invProduct: { findMany: vi.fn() },
      invSettings: { findFirst: vi.fn() },
      invSalesOrder: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invSalesOrderItem: { deleteMany: vi.fn(), update: vi.fn() },
      invDeliveryChallan: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invSalesInvoice: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invSalesReturn: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invStockBalance: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invLocationStockBalance: { upsert: vi.fn() },
      invStockReservation: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invBatch: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      invSerialNumber: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
      invValuationLayer: { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      invStockLedger: { create: vi.fn() },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
  });

  it('creates GST Sales Order, automatically reserves stock on approval, and releases reservation on cancel', async () => {
    const soService = new InvSalesOrdersService(prismaMock, auditMock);
    prismaMock.invCustomerProfile.findFirst.mockResolvedValue({
      id: 'cust-1',
      customerCode: 'CUST-1001',
      state: 'Tamil Nadu',
      paymentTerms: 'NET_15',
    });
    prismaMock.invWarehouse.findFirst.mockResolvedValue({ id: 'wh-1', state: 'Tamil Nadu' });
    prismaMock.invSettings.findFirst.mockResolvedValue({ soNumberPrefix: 'SO-', allowNegativeStock: false });
    prismaMock.invProduct.findMany.mockResolvedValue([{ id: 'prod-1', name: 'Pump', gstRate: 18, taxInclusive: false }]);
    prismaMock.invSalesOrder.count.mockResolvedValue(0);
    prismaMock.invSalesOrder.findUnique.mockResolvedValue(null);
    prismaMock.invSalesOrder.create.mockImplementation(async ({ data }: any) => ({ id: 'so-1', ...data }));

    const so = await soService.create({
      customerId: 'cust-1',
      warehouseId: 'wh-1',
      items: [{ productId: 'prod-1', quantity: 4, unitPrice: 2500, gstRate: 18 }],
    });
    expect(so.taxableAmount).toBe(10000);
    expect(so.cgstAmount).toBe(900);
    expect(so.sgstAmount).toBe(900);
    expect(so.totalAmount).toBe(11800);

    // Approve fails when available stock < ordered quantity
    prismaMock.invSalesOrder.findUnique.mockResolvedValue({
      id: 'so-1',
      salesOrderNumber: 'SO-2026-1001',
      warehouseId: 'wh-1',
      status: 'DRAFT',
      items: [{ productId: 'prod-1', quantity: 4, product: { name: 'Pump' } }],
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValueOnce({
      id: 'sb-1',
      physicalQty: 2,
      reservedQty: 0,
      availableQty: 2,
    });
    await expect(soService.approveAndReserve('so-1', { id: 'mgr-1' })).rejects.toThrow(
      BadRequestException,
    );

    // Approve & Reserve -> Physical 10, Reserved 0 -> Reserved becomes 4, Available becomes 6
    prismaMock.invSalesOrder.findUnique.mockResolvedValue({
      id: 'so-1',
      salesOrderNumber: 'SO-2026-1001',
      warehouseId: 'wh-1',
      status: 'DRAFT',
      items: [{ productId: 'prod-1', quantity: 4, product: { name: 'Pump' } }],
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 10,
      reservedQty: 0,
      availableQty: 10,
    });
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invStockReservation.create.mockResolvedValue({ id: 'res-1' });
    prismaMock.invSalesOrder.update.mockImplementation(async ({ data }: any) => ({
      id: 'so-1',
      salesOrderNumber: 'SO-2026-1001',
      ...data,
    }));

    const approved = await soService.approveAndReserve('so-1', { id: 'mgr-1' });
    expect(approved.status).toBe('APPROVED');
    expect(prismaMock.invStockReservation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referenceType: 'SALES_ORDER',
          referenceId: 'so-1',
          reservedQty: 4,
          status: 'ACTIVE',
        }),
      }),
    );

    // Cancel SO -> releases 4 units back from reservedQty -> availableQty
    prismaMock.invSalesOrder.findUnique.mockResolvedValue({
      id: 'so-1',
      salesOrderNumber: 'SO-2026-1001',
      status: 'APPROVED',
      items: [{ dispatchedQty: 0 }],
    });
    prismaMock.invStockReservation.findMany.mockResolvedValue([
      { id: 'res-1', productId: 'prod-1', warehouseId: 'wh-1', reservedQty: 4, releasedQty: 0 },
    ]);
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 10,
      reservedQty: 4,
      availableQty: 6,
    });
    prismaMock.invStockReservation.update.mockResolvedValue({});

    const cancelled = await soService.cancel('so-1', { id: 'mgr-1' });
    expect(cancelled.status).toBe('CANCELLED');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith({
      where: { id: 'sb-1' },
      data: { reservedQty: 0, availableQty: 10 },
    });
  });

  it('dispatches Delivery Challan: fulfills SO reservation, auto-picks FEFO batch, marks serials SOLD, deducts stock & completes SO; blocks double dispatch', async () => {
    const dcService = new InvDeliveryChallansService(prismaMock, auditMock, stockHelper);

    prismaMock.invDeliveryChallan.findUnique.mockResolvedValue({
      id: 'dc-1',
      challanNumber: 'DC-2026-1001',
      salesOrderId: 'so-1',
      warehouseId: 'wh-1',
      status: 'DRAFT',
      ewayBillRef: 'EWB-331001',
      items: [
        {
          id: 'dci-1',
          productId: 'prod-1',
          quantity: 4,
          batchNumber: null,
          serialNumbers: ['SN-01', 'SN-02', 'SN-03', 'SN-04'],
          product: { id: 'prod-1', name: 'Pharma Sensor', trackExpiry: true },
        },
      ],
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      allowNegativeStock: false,
      valuationMethod: 'FIFO',
    });
    prismaMock.invStockReservation.findFirst.mockResolvedValue({
      id: 'res-1',
      reservedQty: 4,
      releasedQty: 0,
    });
    prismaMock.invStockBalance.findUnique
      .mockResolvedValueOnce({ id: 'sb-1', physicalQty: 10, reservedQty: 4, availableQty: 6 }) // release reservation
      .mockResolvedValueOnce({
        id: 'sb-1',
        physicalQty: 10,
        reservedQty: 0,
        availableQty: 10,
        totalOutward: 0,
        weightedAvgCost: 500,
        totalValue: 5000,
      }); // applyOutward read
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invStockReservation.update.mockResolvedValue({});
    prismaMock.invBatch.findFirst.mockResolvedValue({
      id: 'bat-fefo',
      batchNumber: 'BATCH-FEFO-EARLY',
      availableQty: 10,
    });
    prismaMock.invBatch.findUnique.mockResolvedValue({
      id: 'bat-fefo',
      batchNumber: 'BATCH-FEFO-EARLY',
      availableQty: 10,
    });
    prismaMock.invBatch.update.mockResolvedValue({ id: 'bat-fefo', availableQty: 6 });
    prismaMock.invSerialNumber.findUnique.mockResolvedValue({
      id: 'sn-id',
      status: 'IN_STOCK',
    });
    prismaMock.invSerialNumber.update.mockResolvedValue({});
    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { id: 'vl-1', remainingQty: 10, unitCost: 500 },
    ]);
    prismaMock.invValuationLayer.update.mockResolvedValue({});
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invSalesOrder.findUnique.mockResolvedValue({
      id: 'so-1',
      status: 'APPROVED',
      items: [{ id: 'soi-1', productId: 'prod-1', quantity: 4, dispatchedQty: 0 }],
    });
    prismaMock.invSalesOrderItem.update.mockResolvedValue({});
    prismaMock.invSalesOrder.update.mockResolvedValue({});
    prismaMock.invDeliveryChallan.update.mockImplementation(async ({ data }: any) => ({
      id: 'dc-1',
      challanNumber: 'DC-2026-1001',
      salesOrderId: 'so-1',
      ...data,
      items: [],
    }));

    const dispatched = await dcService.dispatch('dc-1', { id: 'dispatch-user' });
    expect(dispatched.status).toBe('DISPATCHED');
    expect(prismaMock.invSerialNumber.update).toHaveBeenCalledTimes(4);
    expect(prismaMock.invStockLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          transactionType: 'SALES_DISPATCH_OUT',
          outwardQty: 4,
          runningBalance: 6,
          batchId: 'bat-fefo',
        }),
      }),
    );
    expect(prismaMock.invSalesOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FULLY_DISPATCHED' }),
      }),
    );

    prismaMock.invDeliveryChallan.findUnique.mockResolvedValue({
      id: 'dc-1',
      challanNumber: 'DC-2026-1001',
      status: 'DISPATCHED',
    });
    await expect(dcService.dispatch('dc-1')).rejects.toThrow(ConflictException);
  });

  it('generates Sales Invoice linked to SO/Challan with IGST inter-state split and zero stock deduction', async () => {
    const sinvService = new InvSalesInvoicesService(prismaMock, auditMock);
    prismaMock.invCustomerProfile.findFirst.mockResolvedValue({
      id: 'cust-ka',
      customerCode: 'CUST-KA',
      state: 'Karnataka',
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({ defaultCompanyState: 'Tamil Nadu' });
    prismaMock.invWarehouse.findUnique.mockResolvedValue({ id: 'wh-tn', state: 'Tamil Nadu' });
    prismaMock.invProduct.findMany.mockResolvedValue([
      { id: 'prod-1', name: 'Controller', hsnCode: '8537', gstRate: 18, taxInclusive: false },
    ]);
    prismaMock.invSalesInvoice.count.mockResolvedValue(0);
    prismaMock.invSalesInvoice.findUnique.mockResolvedValue(null);
    prismaMock.invSalesInvoice.create.mockImplementation(async ({ data }: any) => ({
      id: 'sinv-1',
      ...data,
    }));

    const inv = await sinvService.create({
      customerId: 'cust-ka',
      warehouseId: 'wh-tn',
      ewayBillRef: 'EWB-9988',
      items: [{ productId: 'prod-1', quantity: 2, unitPrice: 5000, gstRate: 18 }],
    });

    expect(inv.taxableAmount).toBe(10000);
    expect(inv.igstAmount).toBe(1800);
    expect(inv.cgstAmount).toBe(0);
    expect(inv.totalAmount).toBe(11800);
    expect(prismaMock.invStockLedger.create).not.toHaveBeenCalled();
  });

  it('restocks saleable Sales Returns cleanly and quarantines DAMAGED returns without corrupting available stock', async () => {
    const srtnService = new InvSalesReturnsService(prismaMock, auditMock, stockHelper);

    // 1. RESTOCK return -> increases available stock & adds SALES_RETURN_IN ledger
    prismaMock.invSalesReturn.findUnique.mockResolvedValue({
      id: 'sr-1',
      returnNumber: 'SRTN-2026-1001',
      creditNoteNumber: 'CN-2026-1001',
      warehouseId: 'wh-1',
      condition: 'GOOD',
      restockDecision: 'RESTOCK',
      status: 'DRAFT',
      totalReturnAmount: 1180,
      items: [
        {
          productId: 'prod-1',
          returnQty: 2,
          unitPrice: 500,
          product: { purchasePrice: 400 },
        },
      ],
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({ valuationMethod: 'FIFO' });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 6,
      reservedQty: 0,
      totalInward: 10,
      weightedAvgCost: 400,
    });
    prismaMock.invStockBalance.update.mockResolvedValue({});
    prismaMock.invValuationLayer.create.mockResolvedValue({});
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invSalesReturn.update.mockImplementation(async ({ data }: any) => ({
      id: 'sr-1',
      returnNumber: 'SRTN-2026-1001',
      restockDecision: 'RESTOCK',
      ...data,
      items: [],
    }));

    const restocked = await srtnService.approveAndPost('sr-1', { id: 'mgr-1' });
    expect(restocked.status).toBe('ACCEPTED_POSTED');
    expect(prismaMock.invStockLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          transactionType: 'SALES_RETURN_IN',
          inwardQty: 2,
          runningBalance: 8,
        }),
      }),
    );

    // 2. QUARANTINE_DAMAGED -> updates damagedQty only, NO SALES_RETURN_IN ledger inflation
    prismaMock.invStockLedger.create.mockClear();
    prismaMock.invSalesReturn.findUnique.mockResolvedValue({
      id: 'sr-2',
      returnNumber: 'SRTN-2026-1002',
      creditNoteNumber: 'CN-2026-1002',
      warehouseId: 'wh-1',
      condition: 'DAMAGED',
      restockDecision: 'QUARANTINE_DAMAGED',
      status: 'DRAFT',
      totalReturnAmount: 590,
      items: [{ productId: 'prod-1', returnQty: 1, unitPrice: 500, product: { purchasePrice: 400 } }],
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 8,
      damagedQty: 0,
    });

    await srtnService.approveAndPost('sr-2', { id: 'mgr-1' });
    expect(prismaMock.invStockLedger.create).not.toHaveBeenCalled();
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith({
      where: { id: 'sb-1' },
      data: { damagedQty: 1 },
    });
  });
});
