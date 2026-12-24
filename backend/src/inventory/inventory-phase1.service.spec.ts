import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  computeGstLine,
  validateIndianGstin,
  validateIndianPan,
  validatePinCode,
} from './common/gst.util';
import { hasInvPermission } from './common/inv-rbac';
import { InvCategoriesService } from './categories/categories.service';
import { InvUnitsService } from './units/units.service';
import { InvWarehousesService } from './warehouses/warehouses.service';
import { InvProductsService } from './products/products.service';
import { InvSuppliersService } from './suppliers/suppliers.service';
import { InvCustomersService } from './customers/customers.service';
import { InvDashboardService } from './dashboard/dashboard.service';
import { InvSettingsService } from './settings/settings.service';

describe('Inventory Phase 1 - GST Utilities & Indian Statutory Validation', () => {
  it('validates Indian GSTIN, PAN, and PIN codes accurately', () => {
    expect(validateIndianGstin('33AABCU9603R1ZM')).toBe('33AABCU9603R1ZM');
    expect(validateIndianPan('aabcu9603r')).toBe('AABCU9603R');
    expect(validatePinCode('600001')).toBe('600001');

    expect(() => validateIndianGstin('INVALID-GSTIN')).toThrow(BadRequestException);
    expect(() => validateIndianPan('BADPAN123')).toThrow(BadRequestException);
    expect(() => validatePinCode('000123')).toThrow(BadRequestException);
  });

  it('computes intra-state CGST + SGST and inter-state IGST accurately for inclusive & exclusive pricing', () => {
    const intra = computeGstLine({
      quantity: 10,
      unitPrice: 1000,
      discountPercent: 10,
      gstRate: 18,
      taxInclusive: false,
      companyState: 'Tamil Nadu',
      partyState: 'Tamil Nadu',
    });
    expect(intra.discountAmount).toBe(1000);
    expect(intra.taxableAmount).toBe(9000);
    expect(intra.cgstAmount).toBe(810);
    expect(intra.sgstAmount).toBe(810);
    expect(intra.igstAmount).toBe(0);
    expect(intra.totalAmount).toBe(10620);
    expect(intra.isInterState).toBe(false);

    const interInclusive = computeGstLine({
      quantity: 1,
      unitPrice: 1180,
      gstRate: 18,
      taxInclusive: true,
      companyState: 'Tamil Nadu',
      partyState: 'Karnataka',
    });
    expect(interInclusive.taxableAmount).toBe(1000);
    expect(interInclusive.igstAmount).toBe(180);
    expect(interInclusive.cgstAmount).toBe(0);
    expect(interInclusive.totalAmount).toBe(1180);
    expect(interInclusive.isInterState).toBe(true);
  });
});

describe('Inventory Phase 1 - Role-Based Access Control', () => {
  it('enforces granular permissions per Inventory role', () => {
    expect(hasInvPermission({ role: 'SUPER_ADMIN' }, 'inv.settings:manage')).toBe(true);
    expect(hasInvPermission({ role: 'INVENTORY_MANAGER' }, 'inv.products:write')).toBe(true);
    expect(hasInvPermission({ role: 'STOREKEEPER' }, 'inv.stock:transfer')).toBe(true);
    expect(hasInvPermission({ role: 'STOREKEEPER' }, 'inv.settings:manage')).toBe(false);
    expect(hasInvPermission({ role: 'PURCHASE_MANAGER' }, 'inv.purchase:approve')).toBe(true);
    expect(hasInvPermission({ role: 'PURCHASE_MANAGER' }, 'inv.sales:approve')).toBe(false);
    expect(hasInvPermission({ role: 'ACCOUNTANT' }, 'inv.purchase:invoice')).toBe(true);
    expect(hasInvPermission({ role: 'VIEWER' }, 'inv.products:read')).toBe(true);
    expect(hasInvPermission({ role: 'VIEWER' }, 'inv.products:write')).toBe(false);
  });
});

describe('Inventory Phase 1 - Foundation Services', () => {
  let prismaMock: any;
  let auditMock: any;

  beforeEach(() => {
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    prismaMock = {
      invCategory: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      invBrand: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        count: vi.fn(),
      },
      invUnitOfMeasurement: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        count: vi.fn(),
      },
      invWarehouse: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      invWarehouseLocation: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      invProduct: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      invSupplier: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      invCustomerProfile: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      invSettings: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      invStockBalance: { findMany: vi.fn() },
      invPurchaseOrder: { findMany: vi.fn() },
      invSalesOrder: { findMany: vi.fn() },
      invStockLedger: { findMany: vi.fn() },
      hrmBranch: { findFirst: vi.fn() },
      contact: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      organization: { create: vi.fn() },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
  });

  it('prevents duplicate SKU and exports product CSV safely', async () => {
    const productsService = new InvProductsService(prismaMock, auditMock);
    prismaMock.invProduct.findUnique.mockResolvedValue({ id: 'p-existing', sku: 'SKU-1001' });

    await expect(
      productsService.create({
        name: 'Industrial Pump',
        sku: 'SKU-1001',
        productCode: 'PRD-1001',
        categoryId: 'cat-1',
        unitId: 'unit-1',
      }),
    ).rejects.toThrow(ConflictException);

    prismaMock.invProduct.findUnique.mockResolvedValue(null);
    prismaMock.invCategory.findFirst.mockResolvedValue({ id: 'cat-1' });
    prismaMock.invUnitOfMeasurement.findFirst.mockResolvedValue({ id: 'unit-1' });
    prismaMock.invProduct.create.mockImplementation(async ({ data }: any) => ({
      id: 'prod-1',
      ...data,
      gstRate: 18,
      purchasePrice: 500,
      sellingPrice: 750,
      mrp: 800,
      minStockLevel: 5,
      maxStockLevel: 100,
      reorderLevel: 10,
    }));

    const created = await productsService.create(
      {
        name: 'Industrial Pump',
        sku: 'SKU-1002',
        productCode: 'PRD-1002',
        categoryId: 'cat-1',
        unitId: 'unit-1',
        purchasePrice: 500,
        sellingPrice: 750,
      },
      { id: 'usr-1' },
    );
    expect(created.sku).toBe('SKU-1002');
    expect(auditMock.logAction).toHaveBeenCalled();

    prismaMock.invProduct.findMany.mockResolvedValue([
      {
        ...created,
        category: { name: 'Hardware' },
        brand: { name: 'Kirloskar' },
        unit: { symbol: 'Nos' },
      },
    ]);
    const csvExport = await productsService.exportCatalog('csv');
    expect(csvExport.contentType).toContain('text/csv');
    expect(csvExport.content).toContain('SKU-1002');
  });

  it('rejects incompatible UOM conversions and converts compatible weights cleanly', async () => {
    const unitsService = new InvUnitsService(prismaMock, auditMock);
    prismaMock.invUnitOfMeasurement.findFirst
      .mockResolvedValueOnce({ id: 'u-kg', name: 'Kilograms', symbol: 'Kg', unitType: 'WEIGHT', conversionFactor: 1000 })
      .mockResolvedValueOnce({ id: 'u-l', name: 'Litres', symbol: 'L', unitType: 'VOLUME', conversionFactor: 1000 });

    await expect(
      unitsService.convertQuantity({ fromUnitId: 'u-kg', toUnitId: 'u-l', quantity: 5 }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.invUnitOfMeasurement.findFirst
      .mockResolvedValueOnce({ id: 'u-kg', name: 'Kilograms', symbol: 'Kg', unitType: 'WEIGHT', conversionFactor: 1000 })
      .mockResolvedValueOnce({ id: 'u-gm', name: 'Grams', symbol: 'Gm', unitType: 'WEIGHT', conversionFactor: 1 });

    const converted = await unitsService.convertQuantity({
      fromUnitId: 'u-kg',
      toUnitId: 'u-gm',
      quantity: 2.5,
    });
    expect(converted.convertedQuantity).toBe(2500);
  });

  it('creates hierarchical categories and CRM-branch-linked warehouses', async () => {
    const categoriesService = new InvCategoriesService(prismaMock, auditMock);
    prismaMock.invCategory.findUnique.mockResolvedValue(null);
    prismaMock.invCategory.findFirst.mockResolvedValue({ id: 'cat-parent', name: 'Electronics' });
    prismaMock.invCategory.create.mockImplementation(async ({ data }: any) => ({
      id: 'cat-child',
      ...data,
    }));

    const sub = await categoriesService.create({
      name: 'Sensors',
      code: 'CAT-SENS',
      parentId: 'cat-parent',
    });
    expect(sub.parentId).toBe('cat-parent');

    const whService = new InvWarehousesService(prismaMock, auditMock);
    prismaMock.invWarehouse.findUnique.mockResolvedValue(null);
    prismaMock.hrmBranch.findFirst.mockResolvedValue({
      id: 'br-chennai',
      name: 'Chennai HQ',
      state: 'Tamil Nadu',
      gstin: '33AABCU9603R1ZM',
      pinCode: '600001',
    });
    prismaMock.invWarehouse.create.mockImplementation(async ({ data }: any) => ({
      id: 'wh-1',
      ...data,
    }));

    const wh = await whService.create({
      name: 'Chennai Main Hub',
      code: 'WH-CHN',
      branchId: 'br-chennai',
      state: 'Tamil Nadu',
      pinCode: '600001',
    });
    expect(wh.branchId).toBe('br-chennai');
    expect(wh.gstin).toBe('33AABCU9603R1ZM');
  });

  it('calculates supplier outstanding payable balance and links CRM customers without duplicating contacts', async () => {
    const suppliersService = new InvSuppliersService(prismaMock, auditMock);
    prismaMock.invSupplier.findMany.mockResolvedValue([
      {
        id: 'sup-1',
        supplierCode: 'SUP-1001',
        supplierName: 'Bharat Steel Works',
        openingBalance: 5000,
        purchaseInvoices: [
          { totalAmount: 12000, paymentStatus: 'UNPAID' },
          { totalAmount: 3000, paymentStatus: 'PAID' },
        ],
        purchaseReturns: [{ totalReturnAmount: 2000, status: 'APPROVED_POSTED' }],
      },
    ]);

    const suppliers = await suppliersService.findAll();
    expect(suppliers.data[0].outstandingBalance).toBe(15000); // 5000 + 12000 - 2000

    const customersService = new InvCustomersService(prismaMock, auditMock);
    prismaMock.invCustomerProfile.count.mockResolvedValue(1);
    prismaMock.invCustomerProfile.findUnique.mockResolvedValue(null);
    prismaMock.contact.findUnique.mockResolvedValue({
      id: 'crm-contact-1',
      firstName: 'Ananya',
      lastName: 'Rao',
      email: 'ananya@acme.in',
      stage: 'LEAD',
      organizationId: 'org-1',
    });
    prismaMock.contact.update.mockResolvedValue({ id: 'crm-contact-1', stage: 'CUSTOMER' });
    prismaMock.invCustomerProfile.create.mockImplementation(async ({ data }: any) => ({
      id: 'cust-prof-1',
      ...data,
      creditLimit: 250000,
      openingBalance: 0,
      contact: { firstName: 'Ananya', lastName: 'Rao', email: 'ananya@acme.in', phone: '9876543210' },
      organization: { name: 'Acme Retail Pvt Ltd' },
    }));

    const cust = await customersService.createOrLink({
      contactId: 'crm-contact-1',
      gstin: '29AABCU9603R1ZN',
      state: 'Karnataka',
      creditLimit: 250000,
    });
    expect(cust.contactId).toBe('crm-contact-1');
    expect(prismaMock.contact.update).toHaveBeenCalledWith({
      where: { id: 'crm-contact-1' },
      data: { stage: 'CUSTOMER' },
    });
    expect(prismaMock.contact.create).not.toHaveBeenCalled();
  });

  it('computes real dashboard summary metrics from database records and manages settings', async () => {
    const dashboardService = new InvDashboardService(prismaMock);
    prismaMock.invProduct.count.mockResolvedValue(2);
    prismaMock.invCategory.count.mockResolvedValue(1);
    prismaMock.invWarehouse.count.mockResolvedValue(1);
    prismaMock.invSupplier.count.mockResolvedValue(1);
    prismaMock.invCustomerProfile.count.mockResolvedValue(1);
    prismaMock.invWarehouse.findMany.mockResolvedValue([
      { id: 'wh-1', name: 'Chennai Main', code: 'WH-01', state: 'Tamil Nadu', status: 'ACTIVE' },
    ]);
    prismaMock.invProduct.findMany.mockResolvedValue([
      { id: 'p-1', name: 'Bolt M8', sku: 'SKU-1', reorderLevel: 20, minStockLevel: 5, unit: { symbol: 'Nos' }, category: { name: 'Fasteners' } },
      { id: 'p-2', name: 'Motor 2HP', sku: 'SKU-2', reorderLevel: 5, minStockLevel: 2, unit: { symbol: 'Nos' }, category: { name: 'Motors' } },
    ]);
    prismaMock.invStockBalance.findMany.mockResolvedValue([
      { productId: 'p-1', warehouseId: 'wh-1', physicalQty: 12, reservedQty: 2, availableQty: 10, totalValue: 1200 },
    ]);
    prismaMock.invPurchaseOrder.findMany.mockResolvedValue([]);
    prismaMock.invSalesOrder.findMany.mockResolvedValue([]);
    prismaMock.invStockLedger.findMany.mockResolvedValue([]);

    const summary = await dashboardService.getSummary();
    expect(summary.summaryCards.totalProducts).toBe(2);
    expect(summary.summaryCards.totalStockQuantity).toBe(12);
    expect(summary.summaryCards.totalInventoryValuation).toBe(1200);
    expect(summary.summaryCards.lowStockProducts).toBe(1); // p-1 has 12 <= reorder 20
    expect(summary.summaryCards.outOfStockProducts).toBe(1); // p-2 has 0

    const settingsService = new InvSettingsService(prismaMock, auditMock);
    prismaMock.invSettings.findFirst.mockResolvedValue(null);
    prismaMock.invSettings.create.mockResolvedValue({
      id: 'set-1',
      valuationMethod: 'FIFO',
      defaultGstRate: 18,
      defaultCompanyState: 'Tamil Nadu',
      financialYearLabel: '2026-27',
    });
    const settings = await settingsService.getSettings({ id: 'usr-1' });
    expect(settings.valuationMethod).toBe('FIFO');
    expect(settings.defaultGstRate).toBe(18);
  });
});
