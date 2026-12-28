import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { INVENTORY_REPORT_CATALOG, InvReportsService } from './reports/reports.service';
import { InvAlertsService } from './reports/inv-alerts.service';

describe('Inventory Phase 6 - All 20 Reports & Operational Alerts', () => {
  let prismaMock: any;
  let emailMock: any;
  let auditMock: any;

  beforeEach(() => {
    emailMock = { sendSystemNotificationEmail: vi.fn().mockResolvedValue(undefined) };
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };

    prismaMock = {
      invSettings: { findFirst: vi.fn().mockResolvedValue({ valuationMethod: 'FIFO', expiryAlertDays: 30 }) },
      invProduct: { findMany: vi.fn().mockResolvedValue([]) },
      invStockBalance: { findMany: vi.fn().mockResolvedValue([]) },
      invStockLedger: { findMany: vi.fn().mockResolvedValue([]) },
      invValuationLayer: { findMany: vi.fn().mockResolvedValue([]) },
      invWarehouse: { findMany: vi.fn().mockResolvedValue([]) },
      invPurchaseInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      invSalesInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      invSupplier: { findMany: vi.fn().mockResolvedValue([]) },
      invCustomerProfile: { findMany: vi.fn().mockResolvedValue([]) },
      invPurchaseReturn: { findMany: vi.fn().mockResolvedValue([]) },
      invSalesReturn: { findMany: vi.fn().mockResolvedValue([]) },
      invStockTransfer: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
      invStockAdjustment: { findMany: vi.fn().mockResolvedValue([]) },
      invBatch: { findMany: vi.fn().mockResolvedValue([]) },
      invPurchaseOrder: { count: vi.fn().mockResolvedValue(0) },
      invPurchaseRequisition: { count: vi.fn().mockResolvedValue(0) },
      user: { findMany: vi.fn().mockResolvedValue([]) },
      notification: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({}) },
    };
  });

  it('registers all 20 required Inventory reports in catalog and generates/exports CSV & Excel cleanly', async () => {
    const reportsService = new InvReportsService(prismaMock);
    const catalog = reportsService.getCatalog();
    expect(catalog).toHaveLength(20);

    await expect(reportsService.generateReport('non-existent')).rejects.toThrow(
      BadRequestException,
    );

    prismaMock.invProduct.findMany.mockResolvedValue([
      { id: 'p-1', sku: 'SKU-1', name: 'CNC Spindle', reorderLevel: 5, category: { name: 'Spares' }, unit: { symbol: 'Nos' } },
      { id: 'p-2', sku: 'SKU-2', name: 'Old Gasket', reorderLevel: 5, category: { name: 'Seals' }, unit: { symbol: 'Nos' } },
    ]);
    prismaMock.invStockBalance.findMany.mockResolvedValue([
      { productId: 'p-1', physicalQty: 20, availableQty: 20, totalValue: 40000 },
      { productId: 'p-2', physicalQty: 15, availableQty: 15, totalValue: 1500 },
    ]);
    prismaMock.invStockLedger.findMany.mockResolvedValue([
      { productId: 'p-1', outwardQty: 8, totalValue: 16000 },
    ]);

    const deadStock = await reportsService.generateReport('dead-stock');
    expect(deadStock.rows).toHaveLength(1);
    expect(deadStock.rows[0].sku).toBe('SKU-2'); // p-2 had zero outward movement

    const fastMoving = await reportsService.generateReport('fast-moving');
    expect(fastMoving.rows).toHaveLength(1);
    expect(fastMoving.rows[0].sku).toBe('SKU-1');

    const csvExport = await reportsService.exportReport('dead-stock', 'csv');
    expect(csvExport.contentType).toContain('text/csv');
    expect(csvExport.content).toContain('SKU-2');

    const xlsExport = await reportsService.exportReport('fast-moving', 'excel');
    expect(xlsExport.contentType).toContain('application/vnd.ms-excel');
    expect(xlsExport.content).toContain('<Workbook');
  });

  it('generates every single one of the 20 report keys without errors', async () => {
    const reportsService = new InvReportsService(prismaMock);
    for (const def of INVENTORY_REPORT_CATALOG) {
      const rep = await reportsService.generateReport(def.key);
      expect(rep.reportKey).toBe(def.key);
      expect(Array.isArray(rep.columns)).toBe(true);
      expect(Array.isArray(rep.rows)).toBe(true);
    }
  });

  it('scans all operational triggers & dispatches deduplicated CRM notifications & emails', async () => {
    const alertsService = new InvAlertsService(prismaMock, emailMock, auditMock);
    const expiredDate = new Date(Date.now() - 2 * 86400000);
    const nearDate = new Date(Date.now() + 5 * 86400000);

    prismaMock.invProduct.findMany.mockResolvedValue([
      { id: 'p-zero', name: 'Zero Item', sku: 'Z1', reorderLevel: 5 },
      { id: 'p-low', name: 'Low Item', sku: 'L1', reorderLevel: 10 },
    ]);
    prismaMock.invStockBalance.findMany.mockResolvedValue([
      { productId: 'p-low', physicalQty: 4, availableQty: 4 },
    ]);
    prismaMock.invBatch.findMany.mockResolvedValue([
      { batchNumber: 'B-EXP', availableQty: 3, expiryDate: expiredDate, status: 'ACTIVE' },
      { batchNumber: 'B-NEAR', availableQty: 5, expiryDate: nearDate, status: 'ACTIVE' },
    ]);
    prismaMock.invPurchaseOrder.count.mockResolvedValue(2);
    prismaMock.invPurchaseRequisition.count.mockResolvedValue(1);
    prismaMock.invStockTransfer.count.mockResolvedValue(1);

    prismaMock.user.findMany.mockResolvedValue([
      { id: 'u-mgr', email: 'mgr@crm.in', firstName: 'Inventory Manager' },
    ]);
    prismaMock.notification.findMany.mockResolvedValue([]);

    const res = await alertsService.scanAndDispatch(true, { id: 'admin-1' });
    expect(res.evaluated).toBe(6); // outOfStock, lowStock, expiredBatch, nearExpiry, pendingPO/PR, pendingTransfer
    expect(res.dispatchedInApp).toBe(6);
    expect(res.dispatchedEmails).toBe(4); // ALERT + WARNING items trigger email digest
    expect(emailMock.sendSystemNotificationEmail).toHaveBeenCalledTimes(4);
    expect(auditMock.logAction).toHaveBeenCalled();
  });
});
