import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { round2, validateIndianGstin, validateIndianPan, validatePinCode } from '../common/gst.util';
import { CreateInvSupplierDto, UpdateInvSupplierDto } from './dto/supplier.dto';

@Injectable()
export class InvSuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(s: any) {
    const unpaidInvoices = Array.isArray(s.purchaseInvoices)
      ? s.purchaseInvoices
          .filter((inv: any) => inv.paymentStatus !== 'PAID')
          .reduce((sum: number, inv: any) => sum + Number(inv.totalAmount || 0), 0)
      : 0;
    const postedReturns = Array.isArray(s.purchaseReturns)
      ? s.purchaseReturns
          .filter((r: any) => r.status === 'APPROVED_POSTED')
          .reduce((sum: number, r: any) => sum + Number(r.totalReturnAmount || 0), 0)
      : 0;
    const openingBalance = Number(s.openingBalance || 0);
    return {
      ...s,
      openingBalance,
      outstandingBalance: round2(openingBalance + unpaidInvoices - postedReturns),
    };
  }

  async findAll(query?: any, user?: any) {
    const where: any = { isDeleted: false };
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { supplierName: { contains: query.search, mode: 'insensitive' } },
            { supplierCode: { contains: query.search, mode: 'insensitive' } },
            { gstin: { contains: query.search, mode: 'insensitive' } },
            { contactPerson: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const suppliers = await this.prisma.invSupplier.findMany({
      where,
      include: {
        purchaseInvoices: { select: { totalAmount: true, paymentStatus: true } },
        purchaseReturns: { select: { totalReturnAmount: true, status: true } },
        _count: { select: { purchaseOrders: true, goodsReceipts: true, purchaseInvoices: true } },
      },
      orderBy: { supplierName: 'asc' },
    });

    return {
      data: suppliers.map((s) => this.serialize(s)),
      meta: { total: suppliers.length },
    };
  }

  async findOne(id: string) {
    const s = await this.prisma.invSupplier.findFirst({
      where: { isDeleted: false, OR: [{ id }, { supplierCode: id }] },
      include: {
        purchaseOrders: { orderBy: { poDate: 'desc' }, take: 25 },
        goodsReceipts: { orderBy: { receiptDate: 'desc' }, take: 25 },
        purchaseInvoices: { orderBy: { invoiceDate: 'desc' }, take: 25 },
        purchaseReturns: { orderBy: { returnDate: 'desc' }, take: 25 },
      },
    });
    if (!s) throw new NotFoundException('Supplier not found');
    return this.serialize(s);
  }

  async create(dto: CreateInvSupplierDto, user?: any) {
    const count = await this.prisma.invSupplier.count();
    const supplierCode = (
      dto.supplierCode?.trim() || `SUP-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dup = await this.prisma.invSupplier.findUnique({ where: { supplierCode } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Supplier code '${supplierCode}' already exists`);
    }

    const gstin = validateIndianGstin(dto.gstin);
    const panNumber = validateIndianPan(dto.panNumber);
    const pinCode = validatePinCode(dto.pinCode);

    const created = await this.prisma.invSupplier.create({
      data: {
        supplierName: dto.supplierName.trim(),
        supplierCode,
        contactPerson: dto.contactPerson || null,
        mobile: dto.mobile || null,
        email: dto.email || null,
        address: dto.address || null,
        city: dto.city || null,
        state: dto.state || null,
        pinCode,
        gstin,
        panNumber,
        paymentTerms: dto.paymentTerms || 'NET_30',
        openingBalance: dto.openingBalance ?? 0,
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_SUPPLIER_CREATED',
      entityType: 'InvSupplier',
      entityId: created.id,
      entityName: `${created.supplierCode} - ${created.supplierName}`,
      user,
    });

    return this.serialize(created);
  }

  async update(id: string, dto: UpdateInvSupplierDto, user?: any) {
    const existing = await this.prisma.invSupplier.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException('Supplier not found');

    const gstin = dto.gstin !== undefined ? validateIndianGstin(dto.gstin) : existing.gstin;
    const panNumber = dto.panNumber !== undefined ? validateIndianPan(dto.panNumber) : existing.panNumber;
    const pinCode = dto.pinCode !== undefined ? validatePinCode(dto.pinCode) : existing.pinCode;

    const updated = await this.prisma.invSupplier.update({
      where: { id },
      data: {
        supplierName: dto.supplierName?.trim() ?? existing.supplierName,
        contactPerson: dto.contactPerson !== undefined ? dto.contactPerson : existing.contactPerson,
        mobile: dto.mobile !== undefined ? dto.mobile : existing.mobile,
        email: dto.email !== undefined ? dto.email : existing.email,
        address: dto.address !== undefined ? dto.address : existing.address,
        city: dto.city !== undefined ? dto.city : existing.city,
        state: dto.state !== undefined ? dto.state : existing.state,
        pinCode,
        gstin,
        panNumber,
        paymentTerms: dto.paymentTerms !== undefined ? dto.paymentTerms : existing.paymentTerms,
        openingBalance: dto.openingBalance !== undefined ? dto.openingBalance : existing.openingBalance,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_SUPPLIER_UPDATED',
      entityType: 'InvSupplier',
      entityId: updated.id,
      entityName: updated.supplierName,
      user,
    });

    return this.serialize(updated);
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invSupplier.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException('Supplier not found');

    await this.prisma.invSupplier.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });

    return { message: 'Supplier deactivated cleanly' };
  }
}
