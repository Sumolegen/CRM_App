import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { round2, round3 } from '../common/gst.util';

export const INVENTORY_REPORT_CATALOG = [
  { key: 'stock-summary', title: 'Stock Summary Report', category: 'Stock', description: 'Product-level opening, inward, outward, reserved, available & valuation' },
  { key: 'stock-ledger', title: 'Stock Ledger Report', category: 'Stock', description: 'Chronological stock transaction ledger with running balances' },
  { key: 'stock-valuation', title: 'Stock Valuation Report', category: 'Valuation', description: 'FIFO layers vs Weighted Average Cost book valuation' },
  { key: 'warehouse-stock', title: 'Warehouse-wise Stock Report', category: 'Warehouse', description: 'Warehouse SKU counts, physical qty, reserved qty & valuation' },
  { key: 'product-stock', title: 'Product-wise Stock Report', category: 'Stock', description: 'Product master aggregated stock across all warehouses with reorder flags' },
  { key: 'low-stock', title: 'Low Stock Report', category: 'Alerts', description: 'Products with available stock > 0 and at or below reorder threshold' },
  { key: 'out-of-stock', title: 'Out of Stock Report', category: 'Alerts', description: 'Active SKUs with zero physical or available stock' },
  { key: 'purchase-register', title: 'Purchase Register', category: 'Purchase', description: 'Supplier Purchase Invoices & POs with CGST, SGST, IGST breakdown' },
  { key: 'sales-register', title: 'Sales Register', category: 'Sales', description: 'Customer Sales Invoices with CGST, SGST, IGST & payment status' },
  { key: 'supplier-purchase', title: 'Supplier Purchase Report', category: 'Purchase', description: 'Vendor-wise total purchases, returns & payable summary' },
  { key: 'customer-sales', title: 'Customer Sales Report', category: 'Sales', description: 'Customer-wise sales revenue, GST, credit notes & receivable summary' },
  { key: 'purchase-return', title: 'Purchase Return Report', category: 'Purchase', description: 'Vendor return debit notes with GST adjustment and posted status' },
  { key: 'sales-return', title: 'Sales Return Report', category: 'Sales', description: 'Customer return credit notes with condition & restocking decision' },
  { key: 'stock-transfer', title: 'Stock Transfer Report', category: 'Stock', description: 'Inter-warehouse transfers tracking dispatched, in-transit & received' },
  { key: 'stock-adjustment', title: 'Stock Adjustment Report', category: 'Stock', description: 'Physical count, excess, shortage, damaged & expired variances' },
  { key: 'batch-stock', title: 'Batch-wise Stock Report', category: 'Traceability', description: 'Lot inventory by warehouse, manufacturing & expiry date' },
  { key: 'expiry', title: 'Expiry Report', category: 'Traceability', description: 'Expired and near-expiry lots requiring FEFO priority or quarantine' },
  { key: 'slow-moving', title: 'Slow Moving Stock Report', category: 'Velocity', description: 'Stocked items sorted by lowest outward consumption velocity' },
  { key: 'fast-moving', title: 'Fast Moving Stock Report', category: 'Velocity', description: 'Highest turnover items ranked by outward quantity moved' },
  { key: 'dead-stock', title: 'Dead Stock Report', category: 'Velocity', description: 'Stocked products with zero outward movement within date window' },
] as const;

@Injectable()
export class InvReportsService {
  constructor(private readonly prisma: PrismaService) {}

  getCatalog() {
    return [...INVENTORY_REPORT_CATALOG];
  }

  private dateRange(query?: any, defaultDays = 90) {
    const toDate = query?.toDate ? new Date(query.toDate) : new Date();
    if (query?.toDate) toDate.setHours(23, 59, 59, 999);
    const fromDate = query?.fromDate
      ? new Date(query.fromDate)
      : new Date(toDate.getTime() - defaultDays * 24 * 60 * 60 * 1000);
    return { fromDate, toDate };
  }

  async generateReport(reportKey: string, query?: any, user?: any) {
    const meta = INVENTORY_REPORT_CATALOG.find((r) => r.key === reportKey);
    if (!meta) {
      throw new BadRequestException(`Unknown inventory report key '${reportKey}'`);
    }

    const { fromDate, toDate } = this.dateRange(query, 90);
    const warehouseId = query?.warehouseId?.trim() || undefined;
    const productId = query?.productId?.trim() || undefined;
    const categoryId = query?.categoryId?.trim() || undefined;
    const supplierId = query?.supplierId?.trim() || undefined;
    const customerId = query?.customerId?.trim() || undefined;
    const qSearch = query?.search?.trim()?.toLowerCase() || '';

    let columns: Array<{ key: string; label: string }> = [];
    let rows: Record<string, any>[] = [];
    let summary: Record<string, any> = {};

    switch (reportKey) {
      case 'stock-summary':
      case 'product-stock':
      case 'low-stock':
      case 'out-of-stock': {
        const [products, balances] = await Promise.all([
          this.prisma.invProduct.findMany({
            where: {
              isDeleted: false,
              ...(productId ? { id: productId } : {}),
              ...(categoryId ? { categoryId } : {}),
            },
            include: { category: true, unit: true },
            orderBy: { name: 'asc' },
          }),
          this.prisma.invStockBalance.findMany({
            where: {
              ...(warehouseId ? { warehouseId } : {}),
              ...(productId ? { productId } : {}),
            },
            include: { warehouse: true },
          }),
        ]);

        const aggMap = new Map<string, any>();
        for (const b of balances) {
          const cur = aggMap.get(b.productId) || {
            opening: 0,
            inward: 0,
            outward: 0,
            physical: 0,
            reserved: 0,
            available: 0,
            damaged: 0,
            inTransit: 0,
            value: 0,
          };
          cur.opening += Number(b.openingStock || 0);
          cur.inward += Number(b.totalInward || 0);
          cur.outward += Number(b.totalOutward || 0);
          cur.physical += Number(b.physicalQty || 0);
          cur.reserved += Number(b.reservedQty || 0);
          cur.available += Number(b.availableQty || 0);
          cur.damaged += Number(b.damagedQty || 0);
          cur.inTransit += Number(b.inTransitQty || 0);
          cur.value += Number(b.totalValue || 0);
          aggMap.set(b.productId, cur);
        }

        let mapped = products.map((p) => {
          const s = aggMap.get(p.id) || {
            opening: 0, inward: 0, outward: 0, physical: 0, reserved: 0, available: 0, damaged: 0, inTransit: 0, value: 0,
          };
          const reorder = Number(p.reorderLevel || 0);
          const status = s.available <= 0 ? 'OUT_OF_STOCK' : s.available <= reorder ? 'LOW_STOCK' : 'IN_STOCK';
          return {
            sku: p.sku,
            productName: p.name,
            category: p.category?.name || '—',
            unit: p.unit?.symbol || '',
            opening: round3(s.opening),
            inward: round3(s.inward),
            outward: round3(s.outward),
            physical: round3(s.physical),
            reserved: round3(s.reserved),
            available: round3(s.available),
            reorderLevel: round3(reorder),
            valuation: round2(s.value),
            stockStatus: status,
          };
        });

        if (reportKey === 'low-stock') {
          mapped = mapped.filter((r) => r.stockStatus === 'LOW_STOCK');
        } else if (reportKey === 'out-of-stock') {
          mapped = mapped.filter((r) => r.stockStatus === 'OUT_OF_STOCK');
        }

        columns = [
          { key: 'sku', label: 'SKU' },
          { key: 'productName', label: 'Product' },
          { key: 'category', label: 'Category' },
          { key: 'unit', label: 'UOM' },
          { key: 'opening', label: 'Opening' },
          { key: 'inward', label: 'Inward' },
          { key: 'outward', label: 'Outward' },
          { key: 'physical', label: 'Physical' },
          { key: 'reserved', label: 'Reserved' },
          { key: 'available', label: 'Available' },
          { key: 'reorderLevel', label: 'Reorder Lvl' },
          { key: 'valuation', label: 'Valuation (INR)' },
          { key: 'stockStatus', label: 'Status' },
        ];
        rows = mapped;
        summary = {
          totalSkus: rows.length,
          totalPhysicalQty: round3(rows.reduce((a, b) => a + b.physical, 0)),
          totalValuation: round2(rows.reduce((a, b) => a + b.valuation, 0)),
        };
        break;
      }

      case 'stock-ledger': {
        const ledger = await this.prisma.invStockLedger.findMany({
          where: {
            transactionDate: { gte: fromDate, lte: toDate },
            ...(warehouseId ? { warehouseId } : {}),
            ...(productId ? { productId } : {}),
          },
          orderBy: { transactionDate: 'desc' },
          take: 500,
          include: {
            product: { select: { name: true, sku: true } },
            warehouse: { select: { name: true, code: true } },
          },
        });
        columns = [
          { key: 'date', label: 'Date' },
          { key: 'txNumber', label: 'Tx Number' },
          { key: 'type', label: 'Type' },
          { key: 'sku', label: 'SKU' },
          { key: 'productName', label: 'Product' },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'inward', label: 'Inward' },
          { key: 'outward', label: 'Outward' },
          { key: 'balance', label: 'Running Bal' },
          { key: 'value', label: 'Value (INR)' },
          { key: 'ref', label: 'Reference' },
        ];
        rows = ledger.map((l) => ({
          date: new Date(l.transactionDate).toISOString().slice(0, 10),
          txNumber: l.transactionNumber,
          type: l.transactionType,
          sku: l.product?.sku || '',
          productName: l.product?.name || '',
          warehouse: l.warehouse ? `${l.warehouse.name} (${l.warehouse.code})` : '',
          inward: Number(l.inwardQty || 0),
          outward: Number(l.outwardQty || 0),
          balance: Number(l.runningBalance || 0),
          value: Number(l.totalValue || 0),
          ref: l.referenceNumber || l.referenceType,
        }));
        summary = {
          transactions: rows.length,
          totalInward: round3(rows.reduce((a, b) => a + b.inward, 0)),
          totalOutward: round3(rows.reduce((a, b) => a + b.outward, 0)),
        };
        break;
      }

      case 'stock-valuation': {
        const [settings, balances, layers] = await Promise.all([
          this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
          this.prisma.invStockBalance.findMany({
            where: {
              physicalQty: { gt: 0 },
              ...(warehouseId ? { warehouseId } : {}),
              ...(productId ? { productId } : {}),
            },
            include: { product: true, warehouse: true },
          }),
          this.prisma.invValuationLayer.findMany({
            where: {
              remainingQty: { gt: 0 },
              ...(warehouseId ? { warehouseId } : {}),
            },
          }),
        ]);
        const fifoMap = new Map<string, number>();
        for (const l of layers) {
          const k = `${l.productId}:${l.warehouseId}`;
          fifoMap.set(k, round2((fifoMap.get(k) || 0) + Number(l.remainingQty || 0) * Number(l.unitCost || 0)));
        }
        const method = settings?.valuationMethod || 'FIFO';
        columns = [
          { key: 'sku', label: 'SKU' },
          { key: 'productName', label: 'Product' },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'physicalQty', label: 'Physical Qty' },
          { key: 'wac', label: 'Weighted Avg Cost' },
          { key: 'weightedValue', label: 'Weighted Value' },
          { key: 'fifoValue', label: 'FIFO Value' },
          { key: 'effectiveValue', label: `Active (${method})` },
        ];
        rows = balances.map((b) => {
          const phys = Number(b.physicalQty || 0);
          const wac = Number(b.weightedAvgCost || 0);
          const wVal = round2(phys * wac);
          const fVal = fifoMap.get(`${b.productId}:${b.warehouseId}`) ?? wVal;
          return {
            sku: b.product?.sku || '',
            productName: b.product?.name || '',
            warehouse: `${b.warehouse?.name} (${b.warehouse?.code})`,
            physicalQty: phys,
            wac,
            weightedValue: wVal,
            fifoValue: fVal,
            effectiveValue: method === 'WEIGHTED_AVERAGE' ? wVal : fVal,
          };
        });
        summary = {
          valuationPolicy: method,
          totalWeightedValue: round2(rows.reduce((a, b) => a + b.weightedValue, 0)),
          totalFifoValue: round2(rows.reduce((a, b) => a + b.fifoValue, 0)),
        };
        break;
      }

      case 'warehouse-stock': {
        const [warehouses, balances] = await Promise.all([
          this.prisma.invWarehouse.findMany({
            where: { isDeleted: false, ...(warehouseId ? { id: warehouseId } : {}) },
            orderBy: { name: 'asc' },
          }),
          this.prisma.invStockBalance.findMany({
            where: warehouseId ? { warehouseId } : undefined,
          }),
        ]);
        columns = [
          { key: 'code', label: 'Warehouse Code' },
          { key: 'name', label: 'Warehouse Name' },
          { key: 'state', label: 'State' },
          { key: 'skuCount', label: 'Active SKUs' },
          { key: 'physicalQty', label: 'Physical Qty' },
          { key: 'reservedQty', label: 'Reserved Qty' },
          { key: 'availableQty', label: 'Available Qty' },
          { key: 'inTransitQty', label: 'In-Transit Qty' },
          { key: 'totalValue', label: 'Valuation (INR)' },
        ];
        rows = warehouses.map((wh) => {
          const whBals = balances.filter((b) => b.warehouseId === wh.id);
          return {
            code: wh.code,
            name: wh.name,
            state: wh.state || '—',
            skuCount: whBals.filter((b) => Number(b.physicalQty) > 0).length,
            physicalQty: round3(whBals.reduce((s, b) => s + Number(b.physicalQty || 0), 0)),
            reservedQty: round3(whBals.reduce((s, b) => s + Number(b.reservedQty || 0), 0)),
            availableQty: round3(whBals.reduce((s, b) => s + Number(b.availableQty || 0), 0)),
            inTransitQty: round3(whBals.reduce((s, b) => s + Number(b.inTransitQty || 0), 0)),
            totalValue: round2(whBals.reduce((s, b) => s + Number(b.totalValue || 0), 0)),
          };
        });
        summary = {
          warehouses: rows.length,
          totalValuation: round2(rows.reduce((a, b) => a + b.totalValue, 0)),
        };
        break;
      }

      case 'purchase-register': {
        const invs = await this.prisma.invPurchaseInvoice.findMany({
          where: {
            invoiceDate: { gte: fromDate, lte: toDate },
            ...(supplierId ? { supplierId } : {}),
          },
          orderBy: { invoiceDate: 'desc' },
          include: { supplier: true, purchaseOrder: true, grn: true },
        });
        columns = [
          { key: 'date', label: 'Invoice Date' },
          { key: 'invoiceNumber', label: 'Invoice #' },
          { key: 'supplierInv', label: 'Vendor Bill #' },
          { key: 'supplierName', label: 'Supplier' },
          { key: 'gstin', label: 'Supplier GSTIN' },
          { key: 'taxable', label: 'Taxable (INR)' },
          { key: 'cgst', label: 'CGST' },
          { key: 'sgst', label: 'SGST' },
          { key: 'igst', label: 'IGST' },
          { key: 'total', label: 'Total (INR)' },
          { key: 'paymentStatus', label: 'Payment' },
        ];
        rows = invs.map((i) => ({
          date: new Date(i.invoiceDate).toISOString().slice(0, 10),
          invoiceNumber: i.invoiceNumber,
          supplierInv: i.supplierInvoiceNumber,
          supplierName: i.supplier?.supplierName || '',
          gstin: i.supplier?.gstin || 'Unregistered',
          taxable: Number(i.taxableAmount || 0),
          cgst: Number(i.cgstAmount || 0),
          sgst: Number(i.sgstAmount || 0),
          igst: Number(i.igstAmount || 0),
          total: Number(i.totalAmount || 0),
          paymentStatus: i.paymentStatus,
        }));
        summary = {
          invoicesCount: rows.length,
          totalTaxable: round2(rows.reduce((a, b) => a + b.taxable, 0)),
          totalGst: round2(rows.reduce((a, b) => a + b.cgst + b.sgst + b.igst, 0)),
          totalAmount: round2(rows.reduce((a, b) => a + b.total, 0)),
        };
        break;
      }

      case 'sales-register': {
        const invs = await this.prisma.invSalesInvoice.findMany({
          where: {
            invoiceDate: { gte: fromDate, lte: toDate },
            ...(customerId ? { customerId } : {}),
          },
          orderBy: { invoiceDate: 'desc' },
          include: { customer: { include: { contact: true, organization: true } } },
        });
        columns = [
          { key: 'date', label: 'Invoice Date' },
          { key: 'invoiceNumber', label: 'Invoice #' },
          { key: 'customerName', label: 'Customer' },
          { key: 'gstin', label: 'Customer GSTIN' },
          { key: 'taxable', label: 'Taxable (INR)' },
          { key: 'cgst', label: 'CGST' },
          { key: 'sgst', label: 'SGST' },
          { key: 'igst', label: 'IGST' },
          { key: 'total', label: 'Total (INR)' },
          { key: 'paymentStatus', label: 'Payment' },
        ];
        rows = invs.map((i) => ({
          date: new Date(i.invoiceDate).toISOString().slice(0, 10),
          invoiceNumber: i.invoiceNumber,
          customerName:
            i.customer?.organization?.name ||
            `${i.customer?.contact?.firstName || ''} ${i.customer?.contact?.lastName || ''}`.trim() ||
            i.customer?.customerCode,
          gstin: i.customer?.gstin || 'B2C',
          taxable: Number(i.taxableAmount || 0),
          cgst: Number(i.cgstAmount || 0),
          sgst: Number(i.sgstAmount || 0),
          igst: Number(i.igstAmount || 0),
          total: Number(i.totalAmount || 0),
          paymentStatus: i.paymentStatus,
        }));
        summary = {
          invoicesCount: rows.length,
          totalTaxable: round2(rows.reduce((a, b) => a + b.taxable, 0)),
          totalGst: round2(rows.reduce((a, b) => a + b.cgst + b.sgst + b.igst, 0)),
          totalAmount: round2(rows.reduce((a, b) => a + b.total, 0)),
        };
        break;
      }

      case 'supplier-purchase': {
        const suppliers = await this.prisma.invSupplier.findMany({
          where: { isDeleted: false, ...(supplierId ? { id: supplierId } : {}) },
          include: {
            purchaseOrders: true,
            purchaseInvoices: true,
            purchaseReturns: true,
          },
          orderBy: { supplierName: 'asc' },
        });
        columns = [
          { key: 'code', label: 'Supplier Code' },
          { key: 'name', label: 'Supplier Name' },
          { key: 'gstin', label: 'GSTIN' },
          { key: 'poCount', label: 'PO Count' },
          { key: 'totalBilled', label: 'Total Billed' },
          { key: 'totalReturns', label: 'Debit Returns' },
          { key: 'unpaid', label: 'Unpaid Invoices' },
        ];
        rows = suppliers.map((s) => {
          const totalBilled = round2(s.purchaseInvoices.reduce((a, b) => a + Number(b.totalAmount || 0), 0));
          const totalReturns = round2(
            s.purchaseReturns
              .filter((r) => r.status === 'APPROVED_POSTED')
              .reduce((a, b) => a + Number(b.totalReturnAmount || 0), 0),
          );
          const unpaid = round2(
            s.purchaseInvoices
              .filter((i) => i.paymentStatus !== 'PAID')
              .reduce((a, b) => a + Number(b.totalAmount || 0), 0),
          );
          return {
            code: s.supplierCode,
            name: s.supplierName,
            gstin: s.gstin || '—',
            poCount: s.purchaseOrders.length,
            totalBilled,
            totalReturns,
            unpaid,
          };
        });
        summary = {
          suppliers: rows.length,
          totalBilled: round2(rows.reduce((a, b) => a + b.totalBilled, 0)),
          totalUnpaid: round2(rows.reduce((a, b) => a + b.unpaid, 0)),
        };
        break;
      }

      case 'customer-sales': {
        const customers = await this.prisma.invCustomerProfile.findMany({
          where: { isDeleted: false, ...(customerId ? { id: customerId } : {}) },
          include: {
            contact: true,
            organization: true,
            salesOrders: true,
            salesInvoices: true,
            salesReturns: true,
          },
        });
        columns = [
          { key: 'code', label: 'Customer Code' },
          { key: 'name', label: 'Customer / Account' },
          { key: 'gstin', label: 'GSTIN' },
          { key: 'soCount', label: 'Sales Orders' },
          { key: 'totalInvoiced', label: 'Total Invoiced' },
          { key: 'totalCredits', label: 'Credit Returns' },
          { key: 'receivable', label: 'Unpaid Balance' },
        ];
        rows = customers.map((c) => {
          const totalInvoiced = round2(c.salesInvoices.reduce((a, b) => a + Number(b.totalAmount || 0), 0));
          const totalCredits = round2(
            c.salesReturns
              .filter((r) => r.status === 'ACCEPTED_POSTED')
              .reduce((a, b) => a + Number(b.totalReturnAmount || 0), 0),
          );
          const unpaid = round2(
            c.salesInvoices
              .filter((i) => i.paymentStatus !== 'PAID')
              .reduce((a, b) => a + Number(b.totalAmount || 0), 0),
          );
          return {
            code: c.customerCode,
            name:
              c.organization?.name ||
              `${c.contact?.firstName || ''} ${c.contact?.lastName || ''}`.trim() ||
              c.customerCode,
            gstin: c.gstin || 'B2C',
            soCount: c.salesOrders.length,
            totalInvoiced,
            totalCredits,
            receivable: round2(Number(c.openingBalance || 0) + unpaid - totalCredits),
          };
        });
        summary = {
          customers: rows.length,
          totalInvoiced: round2(rows.reduce((a, b) => a + b.totalInvoiced, 0)),
          totalReceivable: round2(rows.reduce((a, b) => a + b.receivable, 0)),
        };
        break;
      }

      case 'purchase-return': {
        const rets = await this.prisma.invPurchaseReturn.findMany({
          where: {
            returnDate: { gte: fromDate, lte: toDate },
            ...(warehouseId ? { warehouseId } : {}),
            ...(supplierId ? { supplierId } : {}),
          },
          orderBy: { returnDate: 'desc' },
          include: { supplier: true, warehouse: true },
        });
        columns = [
          { key: 'date', label: 'Return Date' },
          { key: 'returnNumber', label: 'Return #' },
          { key: 'debitNoteNumber', label: 'Debit Note #' },
          { key: 'supplierName', label: 'Supplier' },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'taxAdj', label: 'Tax Adjust' },
          { key: 'total', label: 'Total Debit (INR)' },
          { key: 'status', label: 'Status' },
        ];
        rows = rets.map((r) => ({
          date: new Date(r.returnDate).toISOString().slice(0, 10),
          returnNumber: r.returnNumber,
          debitNoteNumber: r.debitNoteNumber || '—',
          supplierName: r.supplier?.supplierName || '',
          warehouse: r.warehouse?.name || '',
          taxAdj: Number(r.taxAdjustmentAmt || 0),
          total: Number(r.totalReturnAmount || 0),
          status: r.status,
        }));
        summary = { count: rows.length, totalDebitValue: round2(rows.reduce((a, b) => a + b.total, 0)) };
        break;
      }

      case 'sales-return': {
        const rets = await this.prisma.invSalesReturn.findMany({
          where: {
            returnDate: { gte: fromDate, lte: toDate },
            ...(warehouseId ? { warehouseId } : {}),
            ...(customerId ? { customerId } : {}),
          },
          orderBy: { returnDate: 'desc' },
          include: { customer: { include: { contact: true, organization: true } }, warehouse: true },
        });
        columns = [
          { key: 'date', label: 'Return Date' },
          { key: 'returnNumber', label: 'Return #' },
          { key: 'creditNoteNumber', label: 'Credit Note #' },
          { key: 'customerName', label: 'Customer' },
          { key: 'condition', label: 'Condition' },
          { key: 'restockDecision', label: 'Restock Decision' },
          { key: 'total', label: 'Total Credit (INR)' },
          { key: 'status', label: 'Status' },
        ];
        rows = rets.map((r) => ({
          date: new Date(r.returnDate).toISOString().slice(0, 10),
          returnNumber: r.returnNumber,
          creditNoteNumber: r.creditNoteNumber || '—',
          customerName:
            r.customer?.organization?.name ||
            `${r.customer?.contact?.firstName || ''} ${r.customer?.contact?.lastName || ''}`.trim() ||
            r.customer?.customerCode,
          condition: r.condition,
          restockDecision: r.restockDecision,
          total: Number(r.totalReturnAmount || 0),
          status: r.status,
        }));
        summary = { count: rows.length, totalCreditValue: round2(rows.reduce((a, b) => a + b.total, 0)) };
        break;
      }

      case 'stock-transfer': {
        const trs = await this.prisma.invStockTransfer.findMany({
          where: {
            transferDate: { gte: fromDate, lte: toDate },
            ...(warehouseId
              ? { OR: [{ sourceWarehouseId: warehouseId }, { destinationWarehouseId: warehouseId }] }
              : {}),
          },
          orderBy: { transferDate: 'desc' },
          include: { sourceWarehouse: true, destinationWarehouse: true, items: true },
        });
        columns = [
          { key: 'date', label: 'Date' },
          { key: 'transferNumber', label: 'Transfer #' },
          { key: 'source', label: 'Source Warehouse' },
          { key: 'destination', label: 'Destination Warehouse' },
          { key: 'lines', label: 'Lines' },
          { key: 'totalQty', label: 'Total Qty' },
          { key: 'status', label: 'Status' },
        ];
        rows = trs.map((t) => ({
          date: new Date(t.transferDate).toISOString().slice(0, 10),
          transferNumber: t.transferNumber,
          source: t.sourceWarehouse?.name || '',
          destination: t.destinationWarehouse?.name || '',
          lines: t.items.length,
          totalQty: round3(t.items.reduce((s, i) => s + Number(i.quantity || 0), 0)),
          status: t.status,
        }));
        summary = { transfersCount: rows.length };
        break;
      }

      case 'stock-adjustment': {
        const adjs = await this.prisma.invStockAdjustment.findMany({
          where: {
            adjustmentDate: { gte: fromDate, lte: toDate },
            ...(warehouseId ? { warehouseId } : {}),
          },
          orderBy: { adjustmentDate: 'desc' },
          include: { warehouse: true, items: true },
        });
        columns = [
          { key: 'date', label: 'Date' },
          { key: 'adjustmentNumber', label: 'Adjustment #' },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'type', label: 'Type' },
          { key: 'reason', label: 'Reason' },
          { key: 'netVariance', label: 'Net Qty Variance' },
          { key: 'status', label: 'Status' },
        ];
        rows = adjs.map((a) => ({
          date: new Date(a.adjustmentDate).toISOString().slice(0, 10),
          adjustmentNumber: a.adjustmentNumber,
          warehouse: a.warehouse?.name || '',
          type: a.adjustmentType,
          reason: a.reason,
          netVariance: round3(a.items.reduce((s, i) => s + Number(i.varianceQty || 0), 0)),
          status: a.status,
        }));
        summary = { adjustmentsCount: rows.length };
        break;
      }

      case 'batch-stock':
      case 'expiry': {
        const [settings, batches] = await Promise.all([
          this.prisma.invSettings.findFirst({ where: { workspaceId: user?.activeWorkspaceId ?? null } }),
          this.prisma.invBatch.findMany({
            where: {
              ...(warehouseId ? { warehouseId } : {}),
              ...(productId ? { productId } : {}),
            },
            orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
            include: { product: true, warehouse: true },
          }),
        ]);
        const alertDays = Number(settings?.expiryAlertDays ?? 30);
        const cutoffMs = Date.now() + alertDays * 24 * 60 * 60 * 1000;

        let filtered = batches;
        if (reportKey === 'expiry') {
          filtered = batches.filter(
            (b) => Number(b.availableQty || 0) > 0 && b.expiryDate && new Date(b.expiryDate).getTime() <= cutoffMs,
          );
        }

        columns = [
          { key: 'batchNumber', label: 'Batch #' },
          { key: 'sku', label: 'SKU' },
          { key: 'productName', label: 'Product' },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'expiryDate', label: 'Expiry Date' },
          { key: 'receivedQty', label: 'Received' },
          { key: 'availableQty', label: 'Available' },
          { key: 'valueAtCost', label: 'Value (INR)' },
          { key: 'status', label: 'Status' },
        ];
        rows = filtered.map((b) => ({
          batchNumber: b.batchNumber,
          sku: b.product?.sku || '',
          productName: b.product?.name || '',
          warehouse: b.warehouse?.name || '',
          expiryDate: b.expiryDate ? new Date(b.expiryDate).toISOString().slice(0, 10) : 'No Expiry',
          receivedQty: Number(b.receivedQty || 0),
          availableQty: Number(b.availableQty || 0),
          valueAtCost: round2(Number(b.availableQty || 0) * Number(b.unitCost || 0)),
          status: b.status,
        }));
        summary = {
          batchesCount: rows.length,
          totalAvailable: round3(rows.reduce((a, b) => a + b.availableQty, 0)),
          valueAtRisk: round2(rows.reduce((a, b) => a + b.valueAtCost, 0)),
        };
        break;
      }

      case 'slow-moving':
      case 'fast-moving':
      case 'dead-stock': {
        const [products, balances, outwardEntries] = await Promise.all([
          this.prisma.invProduct.findMany({
            where: {
              isDeleted: false,
              status: 'ACTIVE',
              ...(productId ? { id: productId } : {}),
              ...(categoryId ? { categoryId } : {}),
            },
            include: { category: true, unit: true },
          }),
          this.prisma.invStockBalance.findMany({
            where: warehouseId ? { warehouseId } : undefined,
          }),
          this.prisma.invStockLedger.findMany({
            where: {
              transactionDate: { gte: fromDate, lte: toDate },
              outwardQty: { gt: 0 },
              ...(warehouseId ? { warehouseId } : {}),
            },
            select: { productId: true, outwardQty: true, totalValue: true },
          }),
        ]);

        const stockMap = new Map<string, { qty: number; val: number }>();
        for (const b of balances) {
          const cur = stockMap.get(b.productId) || { qty: 0, val: 0 };
          cur.qty += Number(b.physicalQty || 0);
          cur.val += Number(b.totalValue || 0);
          stockMap.set(b.productId, cur);
        }

        const outMap = new Map<string, { qty: number; val: number }>();
        for (const l of outwardEntries) {
          const cur = outMap.get(l.productId) || { qty: 0, val: 0 };
          cur.qty += Number(l.outwardQty || 0);
          cur.val += Number(l.totalValue || 0);
          outMap.set(l.productId, cur);
        }

        let velocityRows = products.map((p) => {
          const stk = stockMap.get(p.id) || { qty: 0, val: 0 };
          const out = outMap.get(p.id) || { qty: 0, val: 0 };
          return {
            sku: p.sku,
            productName: p.name,
            category: p.category?.name || '—',
            unit: p.unit?.symbol || '',
            currentStock: round3(stk.qty),
            stockValue: round2(stk.val),
            outwardMoved: round3(out.qty),
            outwardCostValue: round2(out.val),
          };
        });

        if (reportKey === 'dead-stock') {
          velocityRows = velocityRows.filter((r) => r.currentStock > 0 && r.outwardMoved <= 0);
          velocityRows.sort((a, b) => b.stockValue - a.stockValue);
        } else if (reportKey === 'slow-moving') {
          velocityRows = velocityRows.filter((r) => r.currentStock > 0);
          velocityRows.sort((a, b) => a.outwardMoved - b.outwardMoved);
        } else {
          velocityRows = velocityRows.filter((r) => r.outwardMoved > 0);
          velocityRows.sort((a, b) => b.outwardMoved - a.outwardMoved);
        }

        columns = [
          { key: 'sku', label: 'SKU' },
          { key: 'productName', label: 'Product' },
          { key: 'category', label: 'Category' },
          { key: 'unit', label: 'UOM' },
          { key: 'currentStock', label: 'Stock On Hand' },
          { key: 'stockValue', label: 'Capital Tied Up (INR)' },
          { key: 'outwardMoved', label: 'Outward Moved (Period)' },
          { key: 'outwardCostValue', label: 'Outward Value (INR)' },
        ];
        rows = velocityRows;
        summary = {
          matchingProducts: rows.length,
          capitalTiedUp: round2(rows.reduce((a, b) => a + b.stockValue, 0)),
        };
        break;
      }
    }

    if (qSearch) {
      rows = rows.filter((r) =>
        Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(qSearch)),
      );
    }

    return {
      reportKey,
      title: meta.title,
      category: meta.category,
      description: meta.description,
      generatedAt: new Date().toISOString(),
      period: { fromDate: fromDate.toISOString(), toDate: toDate.toISOString() },
      columns,
      summary,
      rows,
    };
  }

  async exportReport(
    reportKey: string,
    format: 'csv' | 'excel' = 'csv',
    query?: any,
    user?: any,
  ) {
    const report = await this.generateReport(reportKey, query, user);
    const headers = report.columns.map((c) => c.label);

    if (format === 'excel') {
      const escXml = (v: any) =>
        String(v ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      const headerXml = `<Row>${headers.map((h) => `<Cell><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('')}</Row>`;
      const dataXml = report.rows
        .map(
          (row) =>
            `<Row>${report.columns
              .map((col) => `<Cell><Data ss:Type="String">${escXml(row[col.key] ?? '')}</Data></Cell>`)
              .join('')}</Row>`,
        )
        .join('');

      const workbook = `<?xml version="1.0"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${escXml(report.title.slice(0, 30))}"><Table>${headerXml}${dataXml}</Table></Worksheet></Workbook>`;
      return {
        filename: `${reportKey}-report.xls`,
        contentType: 'application/vnd.ms-excel',
        content: workbook,
      };
    }

    const escCsv = (v: any) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.map(escCsv).join(','),
      ...report.rows.map((row) =>
        report.columns.map((c) => escCsv(row[c.key] ?? '')).join(','),
      ),
    ];

    return {
      filename: `${reportKey}-report.csv`,
      contentType: 'text/csv; charset=utf-8',
      content: lines.join('\r\n'),
    };
  }
}
