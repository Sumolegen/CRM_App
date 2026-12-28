import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { round2 } from '../common/gst.util';
import {
  CreatePurchaseInvoiceDto,
  UpdatePurchaseInvoiceDto,
} from './dto/purchase-invoice.dto';

@Injectable()
export class InvPurchaseInvoicesService {
  private readonly attachmentRoot = path.resolve(
    process.cwd(),
    'uploads',
    'inventory-purchase-invoices',
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {
    if (!fs.existsSync(this.attachmentRoot)) {
      fs.mkdirSync(this.attachmentRoot, { recursive: true });
    }
  }

  private serialize(inv: any) {
    if (!inv) return inv;
    return {
      ...inv,
      taxableAmount: Number(inv.taxableAmount || 0),
      cgstAmount: Number(inv.cgstAmount || 0),
      sgstAmount: Number(inv.sgstAmount || 0),
      igstAmount: Number(inv.igstAmount || 0),
      discountAmount: Number(inv.discountAmount || 0),
      totalAmount: Number(inv.totalAmount || 0),
    };
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.paymentStatus && query.paymentStatus !== 'ALL') {
      where.paymentStatus = query.paymentStatus;
    }
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
            { supplierInvoiceNumber: { contains: query.search, mode: 'insensitive' } },
            { supplier: { supplierName: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invPurchaseInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { invoiceDate: 'desc' },
        include: {
          supplier: { select: { id: true, supplierName: true, supplierCode: true, gstin: true } },
          purchaseOrder: { select: { id: true, poNumber: true, totalAmount: true } },
          grn: { select: { id: true, grnNumber: true, status: true } },
        },
      }),
      this.prisma.invPurchaseInvoice.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async findOne(id: string) {
    const inv = await this.prisma.invPurchaseInvoice.findFirst({
      where: { OR: [{ id }, { invoiceNumber: id }] },
      include: {
        supplier: true,
        purchaseOrder: true,
        grn: true,
        purchaseReturns: true,
      },
    });
    if (!inv) throw new NotFoundException('Purchase Invoice not found');
    return this.serialize(inv);
  }

  async create(dto: CreatePurchaseInvoiceDto, user?: any) {
    const supplier = await this.prisma.invSupplier.findFirst({
      where: { id: dto.supplierId, isDeleted: false },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    const supplierInvNum = dto.supplierInvoiceNumber.trim().toUpperCase();
    const dupVendorBill = await this.prisma.invPurchaseInvoice.findUnique({
      where: {
        supplierId_supplierInvoiceNumber: {
          supplierId: supplier.id,
          supplierInvoiceNumber: supplierInvNum,
        },
      },
    });
    if (dupVendorBill) {
      throw new ConflictException(
        `Supplier invoice number '${supplierInvNum}' already recorded for ${supplier.supplierName}`,
      );
    }

    if (dto.purchaseOrderId) {
      const po = await this.prisma.invPurchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
      });
      if (!po) throw new NotFoundException('Referenced Purchase Order not found');
    }

    if (dto.grnId) {
      const grn = await this.prisma.invGoodsReceiptNote.findUnique({
        where: { id: dto.grnId },
      });
      if (!grn) throw new NotFoundException('Referenced GRN not found');
    }

    const count = await this.prisma.invPurchaseInvoice.count();
    const invoiceNumber = (
      dto.invoiceNumber?.trim() || `PINV-${new Date().getUTCFullYear()}-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dupInv = await this.prisma.invPurchaseInvoice.findUnique({
      where: { invoiceNumber },
    });
    if (dupInv) {
      throw new ConflictException(`Invoice number '${invoiceNumber}' already exists`);
    }

    const taxable = round2(dto.taxableAmount);
    const cgst = round2(dto.cgstAmount ?? 0);
    const sgst = round2(dto.sgstAmount ?? 0);
    const igst = round2(dto.igstAmount ?? 0);
    const discount = round2(dto.discountAmount ?? 0);
    const computedTotal = round2(taxable + cgst + sgst + igst - discount);
    const totalAmount =
      dto.totalAmount !== undefined && dto.totalAmount > 0 ? round2(dto.totalAmount) : computedTotal;

    // Purchase Invoice creates financial liability & GST record ONLY; never creates a second stock receipt
    const created = await this.prisma.invPurchaseInvoice.create({
      data: {
        invoiceNumber,
        supplierId: supplier.id,
        supplierInvoiceNumber: supplierInvNum,
        invoiceDate: dto.invoiceDate ? new Date(dto.invoiceDate) : new Date(),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        purchaseOrderId: dto.purchaseOrderId || null,
        grnId: dto.grnId || null,
        taxableAmount: taxable,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        discountAmount: discount,
        totalAmount,
        paymentStatus: dto.paymentStatus || 'UNPAID',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { supplier: true, purchaseOrder: true, grn: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_PURCHASE_INVOICE_CREATED',
      entityType: 'InvPurchaseInvoice',
      entityId: created.id,
      entityName: `${created.invoiceNumber} (${supplierInvNum})`,
      user,
      details: { totalAmount, grnLinked: Boolean(created.grnId) },
    });

    return this.serialize(created);
  }

  async updatePaymentStatus(
    id: string,
    paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID',
    user?: any,
  ) {
    const existing = await this.prisma.invPurchaseInvoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Purchase Invoice not found');

    const updated = await this.prisma.invPurchaseInvoice.update({
      where: { id },
      data: { paymentStatus, updatedBy: user?.id ?? null },
      include: { supplier: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_PURCHASE_INVOICE_PAYMENT_UPDATED',
      entityType: 'InvPurchaseInvoice',
      entityId: updated.id,
      entityName: updated.invoiceNumber,
      user,
      details: { from: existing.paymentStatus, to: paymentStatus },
    });

    return this.serialize(updated);
  }

  async update(id: string, dto: UpdatePurchaseInvoiceDto, user?: any) {
    const existing = await this.prisma.invPurchaseInvoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Purchase Invoice not found');

    const updated = await this.prisma.invPurchaseInvoice.update({
      where: { id },
      data: {
        dueDate: dto.dueDate ? new Date(dto.dueDate) : existing.dueDate,
        paymentStatus: dto.paymentStatus ?? existing.paymentStatus,
        updatedBy: user?.id ?? null,
      },
    });
    return this.serialize(updated);
  }

  async uploadAttachment(
    id: string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    user?: any,
  ) {
    const existing = await this.prisma.invPurchaseInvoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Purchase Invoice not found');

    const safeName = `${existing.invoiceNumber}-${Date.now()}-${path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const dest = path.join(this.attachmentRoot, safeName);
    fs.writeFileSync(dest, file.buffer);

    const attachmentUrl = `/inventory/purchase-invoices/attachments/${safeName}`;
    const updated = await this.prisma.invPurchaseInvoice.update({
      where: { id },
      data: { attachmentUrl, updatedBy: user?.id ?? null },
    });

    return this.serialize(updated);
  }

  getAttachmentPath(fileName: string): string {
    const clean = path.basename(fileName);
    const full = path.join(this.attachmentRoot, clean);
    if (!fs.existsSync(full)) {
      throw new NotFoundException('Invoice attachment file not found');
    }
    return full;
  }
}
