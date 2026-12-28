import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { InvStockHelper } from './common/inv-stock.helper';
import { InvPurchaseRequisitionsService } from './purchase-requisitions/purchase-requisitions.service';
import { InvPurchaseOrdersService } from './purchase-orders/purchase-orders.service';
import { InvGoodsReceiptsService } from './goods-receipts/goods-receipts.service';
import { InvPurchaseInvoicesService } from './purchase-invoices/purchase-invoices.service';
import { InvPurchaseReturnsService } from './purchase-returns/purchase-returns.service';

describe('Inventory Phase 2 - Purchase Management Services', () => {
  let prismaMock: any;
  let auditMock: any;
  let stockHelper: InvStockHelper;

  beforeEach(() => {
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    stockHelper = new InvStockHelper();

    prismaMock = {
      invWarehouse: { findFirst: vi.fn() },
      invSupplier: { findFirst: vi.fn() },
      invProduct: { findMany: vi.fn() },
      invSettings: { findFirst: vi.fn() },
      invPurchaseRequisition: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invPurchaseRequisitionItem: { deleteMany: vi.fn() },
      invPurchaseOrder: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invPurchaseOrderItem: { deleteMany: vi.fn(), update: vi.fn() },
      invGoodsReceiptNote: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invGrnItem: { deleteMany: vi.fn() },
      invPurchaseInvoice: {
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invPurchaseReturn: {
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
      invBatch: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      invSerialNumber: { findUnique: vi.fn(), create: vi.fn() },
      invValuationLayer: { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      invStockLedger: { create: vi.fn() },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
  });

  it('creates, approves, and converts a Purchase Requisition into a GST-split Purchase Order', async () => {
    const prService = new InvPurchaseRequisitionsService(prismaMock, auditMock);
    prismaMock.invPurchaseRequisition.findUnique.mockResolvedValue({
      id: 'pr-1',
      requisitionNumber: 'PR-2026-1001',
      warehouseId: 'wh-tn',
      approvalStatus: 'APPROVED',
      warehouse: { id: 'wh-tn', state: 'Tamil Nadu' },
      items: [
        {
          id: 'pri-1',
          productId: 'prod-1',
          quantity: 10,
          product: { id: 'prod-1', purchasePrice: 1000, gstRate: 18, taxInclusive: false },
        },
      ],
    });
    prismaMock.invSupplier.findFirst.mockResolvedValue({
      id: 'sup-ka',
      supplierName: 'Karnataka Bearings',
      state: 'Karnataka',
      paymentTerms: 'NET_30',
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      defaultCompanyState: 'Tamil Nadu',
      poNumberPrefix: 'PO-',
    });
    prismaMock.invPurchaseOrder.count.mockResolvedValue(0);
    prismaMock.invPurchaseOrder.create.mockImplementation(async ({ data }: any) => ({
      id: 'po-1',
      ...data,
    }));
    prismaMock.invPurchaseRequisition.update.mockResolvedValue({ approvalStatus: 'CONVERTED' });

    const po = await prService.convertToPurchaseOrder(
      'pr-1',
      { supplierId: 'sup-ka' },
      { id: 'usr-1' },
    );

    expect(po.taxableAmount).toBe(10000);
    expect(po.igstAmount).toBe(1800); // Inter-state TN vs Karnataka
    expect(po.cgstAmount).toBe(0);
    expect(po.totalAmount).toBe(11800);
    expect(prismaMock.invPurchaseRequisition.update).toHaveBeenCalledWith({
      where: { id: 'pr-1' },
      data: { approvalStatus: 'CONVERTED', updatedBy: 'usr-1' },
    });
  });

  it('computes intra-state CGST+SGST on PO creation and blocks canceling after partial receipt', async () => {
    const poService = new InvPurchaseOrdersService(prismaMock, auditMock);
    prismaMock.invSupplier.findFirst.mockResolvedValue({
      id: 'sup-tn',
      supplierName: 'Chennai Valves',
      state: 'Tamil Nadu',
      paymentTerms: 'NET_15',
    });
    prismaMock.invWarehouse.findFirst.mockResolvedValue({
      id: 'wh-tn',
      state: 'Tamil Nadu',
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      poNumberPrefix: 'PO-',
      requirePurchaseApproval: true,
    });
    prismaMock.invProduct.findMany.mockResolvedValue([
      { id: 'prod-1', gstRate: 18, taxInclusive: false },
    ]);
    prismaMock.invPurchaseOrder.count.mockResolvedValue(2);
    prismaMock.invPurchaseOrder.findUnique.mockResolvedValue(null);
    prismaMock.invPurchaseOrder.create.mockImplementation(async ({ data }: any) => ({
      id: 'po-2',
      ...data,
    }));

    const po = await poService.create(
      {
        supplierId: 'sup-tn',
        warehouseId: 'wh-tn',
        submitForApproval: true,
        items: [{ productId: 'prod-1', quantity: 5, unitPrice: 2000, gstRate: 18 }],
      },
      { id: 'usr-1' },
    );

    expect(po.taxableAmount).toBe(10000);
    expect(po.cgstAmount).toBe(900);
    expect(po.sgstAmount).toBe(900);
    expect(po.igstAmount).toBe(0);
    expect(po.status).toBe('PENDING_APPROVAL');

    prismaMock.invPurchaseOrder.findUnique.mockResolvedValue({
      id: 'po-2',
      poNumber: 'PO-2026-1003',
      status: 'PARTIALLY_RECEIVED',
      items: [{ receivedQty: 2 }],
    });
    await expect(poService.cancel('po-2')).rejects.toThrow(ConflictException);
  });

  it('atomically posts GRN for partial delivery, updates stock balance/ledger/batch/valuation & marks PO PARTIALLY_RECEIVED; blocks duplicate posting', async () => {
    const grnService = new InvGoodsReceiptsService(prismaMock, auditMock, stockHelper);

    prismaMock.invGoodsReceiptNote.findUnique.mockResolvedValue({
      id: 'grn-1',
      grnNumber: 'GRN-2026-1001',
      purchaseOrderId: 'po-1',
      supplierId: 'sup-1',
      warehouseId: 'wh-1',
      qualityInspectionStatus: 'PARTIAL',
      status: 'DRAFT',
      workspaceId: null,
      items: [
        {
          id: 'gi-1',
          productId: 'prod-1',
          orderedQty: 10,
          receivedQty: 6,
          acceptedQty: 5,
          rejectedQty: 1,
          unitCost: 400,
          batchNumber: 'BATCH-JAN',
          expiryDate: new Date('2027-12-31'),
          serialNumbers: ['SN-001', 'SN-002', 'SN-003', 'SN-004', 'SN-005'],
          product: {
            id: 'prod-1',
            name: 'Motor',
            purchasePrice: 400,
            trackBatch: true,
            trackSerial: true,
            trackExpiry: true,
          },
        },
      ],
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({ valuationMethod: 'FIFO' });
    prismaMock.invStockBalance.findUnique.mockResolvedValue(null);
    prismaMock.invStockBalance.create.mockResolvedValue({ id: 'sb-1', physicalQty: 5 });
    prismaMock.invBatch.findUnique.mockResolvedValue(null);
    prismaMock.invBatch.create.mockResolvedValue({ id: 'bat-1', availableQty: 5 });
    prismaMock.invSerialNumber.findUnique.mockResolvedValue(null);
    prismaMock.invSerialNumber.create.mockResolvedValue({ id: 'sn' });
    prismaMock.invValuationLayer.create.mockResolvedValue({ id: 'vl-1' });
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invPurchaseOrder.findUnique.mockResolvedValue({
      id: 'po-1',
      status: 'APPROVED',
      items: [{ id: 'poi-1', productId: 'prod-1', quantity: 10, receivedQty: 0 }],
    });
    prismaMock.invPurchaseOrderItem.update.mockResolvedValue({});
    prismaMock.invPurchaseOrder.update.mockResolvedValue({});
    prismaMock.invGoodsReceiptNote.update.mockImplementation(async ({ data }: any) => ({
      id: 'grn-1',
      grnNumber: 'GRN-2026-1001',
      purchaseOrderId: 'po-1',
      warehouseId: 'wh-1',
      ...data,
      items: [],
    }));

    const posted = await grnService.approveAndPost(
      'grn-1',
      { qualityInspectionStatus: 'PARTIAL' },
      { id: 'storekeeper-1' },
    );

    expect(posted.status).toBe('APPROVED_POSTED');
    expect(prismaMock.invStockBalance.create).toHaveBeenCalled();
    expect(prismaMock.invValuationLayer.create).toHaveBeenCalled();
    expect(prismaMock.invSerialNumber.create).toHaveBeenCalledTimes(5);
    expect(prismaMock.invStockLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          transactionType: 'GRN_IN',
          inwardQty: 5,
          runningBalance: 5,
        }),
      }),
    );
    expect(prismaMock.invPurchaseOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PARTIALLY_RECEIVED' }),
      }),
    );

    // Duplicate GRN posting prevention
    prismaMock.invGoodsReceiptNote.findUnique.mockResolvedValue({
      id: 'grn-1',
      grnNumber: 'GRN-2026-1001',
      status: 'APPROVED_POSTED',
      items: [],
    });
    await expect(grnService.approveAndPost('grn-1')).rejects.toThrow(ConflictException);
  });

  it('prevents duplicate vendor invoice numbers and NEVER double-posts stock when GRN is linked', async () => {
    const invService = new InvPurchaseInvoicesService(prismaMock, auditMock);
    prismaMock.invSupplier.findFirst.mockResolvedValue({
      id: 'sup-1',
      supplierName: 'Bharat Steel',
    });
    prismaMock.invPurchaseInvoice.findUnique.mockResolvedValue({
      id: 'existing-bill',
      supplierInvoiceNumber: 'SUP-900',
    });

    await expect(
      invService.create({
        supplierId: 'sup-1',
        supplierInvoiceNumber: 'SUP-900',
        taxableAmount: 5000,
      }),
    ).rejects.toThrow(ConflictException);

    prismaMock.invPurchaseInvoice.findUnique.mockResolvedValue(null);
    prismaMock.invGoodsReceiptNote.findUnique.mockResolvedValue({
      id: 'grn-1',
      status: 'APPROVED_POSTED',
    });
    prismaMock.invPurchaseInvoice.count.mockResolvedValue(0);
    prismaMock.invPurchaseInvoice.create.mockImplementation(async ({ data }: any) => ({
      id: 'pinv-1',
      ...data,
    }));

    const bill = await invService.create({
      supplierId: 'sup-1',
      supplierInvoiceNumber: 'SUP-901',
      grnId: 'grn-1',
      taxableAmount: 10000,
      cgstAmount: 900,
      sgstAmount: 900,
    });

    expect(bill.totalAmount).toBe(11800);
    expect(prismaMock.invStockBalance.update).not.toHaveBeenCalled();
    expect(prismaMock.invStockLedger.create).not.toHaveBeenCalled();
  });

  it('deducts stock and depletes batch & valuation layers on Purchase Return post, while blocking insufficient stock', async () => {
    const prtnService = new InvPurchaseReturnsService(prismaMock, auditMock, stockHelper);

    prismaMock.invPurchaseReturn.findUnique.mockResolvedValue({
      id: 'prtn-1',
      returnNumber: 'PRTN-2026-1001',
      debitNoteNumber: 'DN-2026-1001',
      warehouseId: 'wh-1',
      status: 'DRAFT',
      workspaceId: null,
      items: [{ id: 'pri-1', productId: 'prod-1', returnQty: 15, batchNumber: 'BATCH-1' }],
    });
    prismaMock.invSettings.findFirst.mockResolvedValue({
      allowNegativeStock: false,
      valuationMethod: 'FIFO',
    });
    prismaMock.invStockBalance.findUnique.mockResolvedValue({
      id: 'sb-1',
      physicalQty: 10,
      reservedQty: 0,
      availableQty: 10,
      totalOutward: 0,
      weightedAvgCost: 500,
      totalValue: 5000,
    });

    await expect(prtnService.approveAndPost('prtn-1')).rejects.toThrow(BadRequestException);

    // Now test sufficient stock return of 4 units
    prismaMock.invPurchaseReturn.findUnique.mockResolvedValue({
      id: 'prtn-1',
      returnNumber: 'PRTN-2026-1001',
      debitNoteNumber: 'DN-2026-1001',
      warehouseId: 'wh-1',
      status: 'DRAFT',
      workspaceId: null,
      totalReturnAmount: 2360,
      items: [{ id: 'pri-1', productId: 'prod-1', returnQty: 4, batchNumber: 'BATCH-1' }],
    });
    prismaMock.invBatch.findUnique.mockResolvedValue({
      id: 'bat-1',
      batchNumber: 'BATCH-1',
      availableQty: 10,
    });
    prismaMock.invBatch.update.mockResolvedValue({ id: 'bat-1', availableQty: 6 });
    prismaMock.invValuationLayer.findMany.mockResolvedValue([
      { id: 'vl-1', remainingQty: 10, unitCost: 500 },
    ]);
    prismaMock.invValuationLayer.update.mockResolvedValue({});
    prismaMock.invStockBalance.update.mockResolvedValue({ id: 'sb-1', physicalQty: 6 });
    prismaMock.invStockLedger.create.mockImplementation(async ({ data }: any) => data);
    prismaMock.invPurchaseReturn.update.mockImplementation(async ({ data }: any) => ({
      id: 'prtn-1',
      returnNumber: 'PRTN-2026-1001',
      debitNoteNumber: 'DN-2026-1001',
      ...data,
      items: [],
    }));

    const posted = await prtnService.approveAndPost('prtn-1', { id: 'mgr-1' });
    expect(posted.status).toBe('APPROVED_POSTED');
    expect(prismaMock.invStockBalance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ physicalQty: 6, availableQty: 6, totalValue: 3000 }),
      }),
    );
    expect(prismaMock.invStockLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          transactionType: 'PURCHASE_RETURN_OUT',
          outwardQty: 4,
          runningBalance: 6,
        }),
      }),
    );
  });
});
