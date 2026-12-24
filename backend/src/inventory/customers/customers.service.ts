import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { round2, validateIndianGstin, validateIndianPan, validatePinCode } from '../common/gst.util';
import { CreateInvCustomerDto, UpdateInvCustomerDto } from './dto/customer.dto';

@Injectable()
export class InvCustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(c: any) {
    const unpaidSales = Array.isArray(c.salesInvoices)
      ? c.salesInvoices
          .filter((inv: any) => inv.paymentStatus !== 'PAID')
          .reduce((sum: number, inv: any) => sum + Number(inv.totalAmount || 0), 0)
      : 0;
    const creditNotes = Array.isArray(c.salesReturns)
      ? c.salesReturns
          .filter((r: any) => r.status === 'ACCEPTED_POSTED')
          .reduce((sum: number, r: any) => sum + Number(r.totalReturnAmount || 0), 0)
      : 0;
    const openingBalance = Number(c.openingBalance || 0);

    return {
      ...c,
      customerName:
        c.organization?.name ||
        `${c.contact?.firstName || ''} ${c.contact?.lastName || ''}`.trim() ||
        c.customerCode,
      contactPerson: c.contact
        ? `${c.contact.firstName} ${c.contact.lastName}`.trim()
        : null,
      email: c.contact?.email || null,
      mobile: c.contact?.phone || null,
      creditLimit: Number(c.creditLimit || 0),
      openingBalance,
      receivableBalance: round2(openingBalance + unpaidSales - creditNotes),
    };
  }

  async listAvailableCrmContacts(search?: string) {
    const where: any = { invCustomerProfile: null };
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const contacts = await this.prisma.contact.findMany({
      where,
      include: { organization: { select: { id: true, name: true, city: true, address: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return { data: contacts, meta: { total: contacts.length } };
  }

  async findAll(query?: any, user?: any) {
    const where: any = { isDeleted: false };
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (query?.search) {
      const q = String(query.search).trim();
      where.AND = [
        {
          OR: [
            { customerCode: { contains: q, mode: 'insensitive' } },
            { gstin: { contains: q, mode: 'insensitive' } },
            { contact: { firstName: { contains: q, mode: 'insensitive' } } },
            { contact: { lastName: { contains: q, mode: 'insensitive' } } },
            { contact: { email: { contains: q, mode: 'insensitive' } } },
            { organization: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const customers = await this.prisma.invCustomerProfile.findMany({
      where,
      include: {
        contact: true,
        organization: true,
        salesInvoices: { select: { totalAmount: true, paymentStatus: true } },
        salesReturns: { select: { totalReturnAmount: true, status: true } },
        _count: { select: { salesOrders: true, salesInvoices: true, deliveryChallans: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: customers.map((c) => this.serialize(c)),
      meta: { total: customers.length },
    };
  }

  async findOne(id: string) {
    const c = await this.prisma.invCustomerProfile.findFirst({
      where: { isDeleted: false, OR: [{ id }, { customerCode: id }, { contactId: id }] },
      include: {
        contact: true,
        organization: true,
        salesOrders: { orderBy: { orderDate: 'desc' }, take: 25 },
        salesInvoices: { orderBy: { invoiceDate: 'desc' }, take: 25 },
        salesReturns: { orderBy: { returnDate: 'desc' }, take: 25 },
      },
    });
    if (!c) throw new NotFoundException('Customer profile not found');
    return this.serialize(c);
  }

  async createOrLink(dto: CreateInvCustomerDto, user?: any) {
    const gstin = validateIndianGstin(dto.gstin);
    const panNumber = validateIndianPan(dto.panNumber);
    const pinCode = validatePinCode(dto.pinCode);

    const count = await this.prisma.invCustomerProfile.count();
    const customerCode = (
      dto.customerCode?.trim() || `CUST-${String(count + 1001).padStart(4, '0')}`
    ).toUpperCase();

    const dupCode = await this.prisma.invCustomerProfile.findUnique({ where: { customerCode } });
    if (dupCode && !dupCode.isDeleted) {
      throw new ConflictException(`Customer code '${customerCode}' already exists`);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      let resolvedContactId = dto.contactId;
      let resolvedOrgId = dto.organizationId || null;

      if (resolvedContactId) {
        const contact = await tx.contact.findUnique({ where: { id: resolvedContactId } });
        if (!contact) throw new NotFoundException('Selected CRM Contact not found');

        const existingLink = await tx.invCustomerProfile.findUnique({
          where: { contactId: resolvedContactId },
        });
        if (existingLink && !existingLink.isDeleted) {
          throw new ConflictException('CRM Contact already has an Inventory customer profile');
        }

        if (contact.stage !== 'CUSTOMER') {
          await tx.contact.update({
            where: { id: contact.id },
            data: { stage: 'CUSTOMER' },
          });
        }
        resolvedOrgId = resolvedOrgId || contact.organizationId || null;
      } else {
        if (!dto.email || (!dto.customerName && !dto.contactPerson)) {
          throw new BadRequestException(
            'Either link an existing CRM contactId or provide customerName/contactPerson and email',
          );
        }

        const existingByEmail = await tx.contact.findUnique({
          where: { email: dto.email.trim().toLowerCase() },
          include: { invCustomerProfile: true },
        });

        if (existingByEmail) {
          if (existingByEmail.invCustomerProfile && !existingByEmail.invCustomerProfile.isDeleted) {
            throw new ConflictException(
              `Customer with CRM email '${dto.email}' already exists (Contact ID: ${existingByEmail.id})`,
            );
          }
          resolvedContactId = existingByEmail.id;
          resolvedOrgId = resolvedOrgId || existingByEmail.organizationId || null;
          if (existingByEmail.stage !== 'CUSTOMER') {
            await tx.contact.update({ where: { id: existingByEmail.id }, data: { stage: 'CUSTOMER' } });
          }
        } else {
          const fullName = (dto.contactPerson || dto.customerName || '').trim();
          const parts = fullName.split(/\s+/);
          const firstName = parts[0] || fullName;
          const lastName = parts.slice(1).join(' ') || '-';

          if (!resolvedOrgId && dto.customerName && dto.customerName.trim() !== fullName) {
            const org = await tx.organization.create({
              data: {
                name: dto.customerName.trim(),
                phone: dto.mobile || null,
                address: dto.billingAddress || null,
                city: dto.city || null,
                country: 'India',
              },
            });
            resolvedOrgId = org.id;
          }

          const newContact = await tx.contact.create({
            data: {
              firstName,
              lastName,
              email: dto.email.trim().toLowerCase(),
              phone: dto.mobile || null,
              stage: 'CUSTOMER',
              organizationId: resolvedOrgId,
              ownerId: user?.id ?? null,
            },
          });
          resolvedContactId = newContact.id;
        }
      }

      return tx.invCustomerProfile.create({
        data: {
          customerCode,
          contactId: resolvedContactId!,
          organizationId: resolvedOrgId,
          billingAddress: dto.billingAddress || null,
          shippingAddress: dto.shippingAddress || dto.billingAddress || null,
          city: dto.city || null,
          state: dto.state || null,
          pinCode,
          gstin,
          panNumber,
          creditLimit: dto.creditLimit ?? 0,
          paymentTerms: dto.paymentTerms || 'IMMEDIATE',
          openingBalance: dto.openingBalance ?? 0,
          status: dto.status || 'ACTIVE',
          createdBy: user?.id ?? null,
          workspaceId: user?.activeWorkspaceId ?? null,
        },
        include: { contact: true, organization: true },
      });
    });

    await this.auditHelper.logAction({
      action: 'INV_CUSTOMER_LINKED_OR_CREATED',
      entityType: 'InvCustomerProfile',
      entityId: result.id,
      entityName: result.customerCode,
      user,
      details: { contactId: result.contactId, gstin: result.gstin },
    });

    return this.serialize(result);
  }

  async update(id: string, dto: UpdateInvCustomerDto, user?: any) {
    const existing = await this.prisma.invCustomerProfile.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Customer profile not found');

    const gstin = dto.gstin !== undefined ? validateIndianGstin(dto.gstin) : existing.gstin;
    const panNumber = dto.panNumber !== undefined ? validateIndianPan(dto.panNumber) : existing.panNumber;
    const pinCode = dto.pinCode !== undefined ? validatePinCode(dto.pinCode) : existing.pinCode;

    const updated = await this.prisma.invCustomerProfile.update({
      where: { id },
      data: {
        billingAddress:
          dto.billingAddress !== undefined ? dto.billingAddress : existing.billingAddress,
        shippingAddress:
          dto.shippingAddress !== undefined ? dto.shippingAddress : existing.shippingAddress,
        city: dto.city !== undefined ? dto.city : existing.city,
        state: dto.state !== undefined ? dto.state : existing.state,
        pinCode,
        gstin,
        panNumber,
        creditLimit: dto.creditLimit !== undefined ? dto.creditLimit : existing.creditLimit,
        paymentTerms: dto.paymentTerms !== undefined ? dto.paymentTerms : existing.paymentTerms,
        openingBalance:
          dto.openingBalance !== undefined ? dto.openingBalance : existing.openingBalance,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
      include: { contact: true, organization: true },
    });

    return this.serialize(updated);
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invCustomerProfile.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Customer profile not found');

    await this.prisma.invCustomerProfile.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });
    return { message: 'Inventory customer profile deactivated (CRM Contact preserved)' };
  }
}
