import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  hasFinPermission,
  JournalLineInput,
  paiseToNumber,
  toPaise,
} from '../common';
import {
  AllocateCustomerAdvanceDto,
  CreateCustomerCreditNoteDto,
  CreateCustomerReceiptDto,
  PostSalesInvoiceToFinanceDto,
  ReverseArReceiptDto,
} from './dto/ar.dto';

@Injectable()
export class FinAccountsReceivableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private formatCustomerName(cust: any): string {
    const contactName = cust?.contact
      ? `${cust.contact.firstName || ''} ${cust.contact.lastName || ''}`.trim()
      : '';
    return cust?.organization?.name || contactName || cust?.customerCode || 'Customer';
  }

  private async nextSequence(
    tx: any,
    model: 'finReceivable' | 'finCustomerReceipt',
    field: 'receivableNumber' | 'receiptNumber',
    prefix: string,
  ) {
    const yr = new Date().getUTCFullYear();
    const count = await tx[model].count();
    for (let i = 1; i <= 15; i++) {
      const candidate = `${prefix}${yr}-${String(count + i).padStart(4, '0')}`;
      const exists = await tx[model].findUnique({
        where: { [field]: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
    }
    return `${prefix}${yr}-${Date.now().toString().slice(-6)}`;
  }

  /**
   * Lists existing Inventory Sales Invoices (linked to CRM Customer Profiles)
   * along with Finance AR posting state (prevents duplicates).
   */
  async listInventorySalesInvoices(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const where: any = {};
    if (query?.customerId) where.customerId = query.customerId;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: s, mode: 'insensitive' } },
        { customer: { customerCode: { contains: s, mode: 'insensitive' } } },
        { customer: { contact: { firstName: { contains: s, mode: 'insensitive' } } } },
      ];
    }

    const invoices = await this.prisma.invSalesInvoice.findMany({
      where,
      include: {
        customer: {
          include: {
            contact: { select: { firstName: true, lastName: true, email: true, phone: true } },
            organization: { select: { id: true, name: true } },
          },
        },
        salesOrder: { select: { id: true, salesOrderNumber: true, warehouseId: true } },
        finReceivables: {
          where: { status: { not: 'CANCELLED' } },
          select: {
            id: true,
            receivableNumber: true,
            journalId: true,
            balanceAmount: true,
            receivedAmount: true,
            status: true,
          },
        },
      },
      orderBy: { invoiceDate: 'desc' },
      take: 100,
    });

    return {
      data: invoices.map((inv: any) => ({
        ...inv,
        customerDisplayName: this.formatCustomerName(inv.customer),
        isPostedToFinance: (inv.finReceivables || []).length > 0,
        financeReceivable: inv.finReceivables?.[0] || null,
      })),
    };
  }

  /**
   * Posts an Inventory Sales Invoice into Finance AR + General Ledger:
   * Debit: Accounts Receivable (+ TDS Receivable if any)
   * Credit: Sales Revenue + Output CGST/SGST/IGST
   */
  async postSalesInvoiceToFinance(
    invoiceId: string,
    dto: PostSalesInvoiceToFinanceDto,
    user?: any,
  ) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const invoice = await this.prisma.invSalesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: {
          include: {
            contact: true,
            organization: true,
          },
        },
        salesOrder: { include: { warehouse: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Inventory Sales Invoice not found');

    const alreadyPosted = await this.prisma.finReceivable.findFirst({
      where: { salesInvoiceId: invoice.id, status: { not: 'CANCELLED' } },
    });
    if (alreadyPosted) {
      throw new ConflictException(
        `Sales Invoice '${invoice.invoiceNumber}' is already posted to Finance as ${alreadyPosted.receivableNumber}.`,
      );
    }

    const custName = this.formatCustomerName(invoice.customer);

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const arAccId = settings?.defaultArAccountId;
      const salesAccId = dto.creditAccountId || settings?.defaultSalesAccountId;
      if (!arAccId || !salesAccId) {
        throw new BadRequestException(
          'Accounts Receivable and Sales Revenue control accounts must be configured in Finance Settings.',
        );
      }

      const taxablePaise = toPaise(invoice.taxableAmount);
      const cgstPaise = toPaise(invoice.cgstAmount);
      const sgstPaise = toPaise(invoice.sgstAmount);
      const igstPaise = toPaise(invoice.igstAmount);
      const grossPaise = toPaise(invoice.totalAmount);
      const tdsRecPaise = toPaise(dto.tdsReceivable || 0);
      const netRecPaise = grossPaise - tdsRecPaise;
      if (netRecPaise <= 0) {
        throw new BadRequestException('Net receivable after TDS must be positive.');
      }

      const branchId = dto.branchId || invoice.salesOrder?.warehouse?.branchId || null;

      const lines: JournalLineInput[] = [
        {
          accountId: arAccId,
          branchId,
          costCenterId: dto.costCenterId || null,
          description: `Sales Invoice ${invoice.invoiceNumber} - ${custName}`,
          debitAmount: paiseToNumber(netRecPaise),
          creditAmount: 0,
          partyType: 'CUSTOMER',
          partyId: invoice.customerId,
          partyName: custName,
        },
      ];

      if (tdsRecPaise > 0) {
        if (!settings?.defaultTdsReceivableAccountId) {
          throw new BadRequestException('TDS Receivable control account not configured.');
        }
        lines.push({
          accountId: settings.defaultTdsReceivableAccountId,
          branchId,
          description: `TDS Receivable deducted on ${invoice.invoiceNumber}`,
          debitAmount: paiseToNumber(tdsRecPaise),
          creditAmount: 0,
          partyType: 'CUSTOMER',
          partyId: invoice.customerId,
          partyName: custName,
          taxComponent: 'TDS',
        });
      }

      lines.push({
        accountId: salesAccId,
        branchId,
        costCenterId: dto.costCenterId || null,
        description: `Sales Revenue - ${invoice.invoiceNumber}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(taxablePaise),
        partyType: 'CUSTOMER',
        partyId: invoice.customerId,
        partyName: custName,
      });

      if (cgstPaise > 0) {
        if (!settings?.defaultOutputCgstAccountId) {
          throw new BadRequestException('Output CGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultOutputCgstAccountId,
          description: `Output CGST - ${invoice.invoiceNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(cgstPaise),
          taxComponent: 'CGST',
        });
      }
      if (sgstPaise > 0) {
        if (!settings?.defaultOutputSgstAccountId) {
          throw new BadRequestException('Output SGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultOutputSgstAccountId,
          description: `Output SGST - ${invoice.invoiceNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(sgstPaise),
          taxComponent: 'SGST',
        });
      }
      if (igstPaise > 0) {
        if (!settings?.defaultOutputIgstAccountId) {
          throw new BadRequestException('Output IGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultOutputIgstAccountId,
          description: `Output IGST - ${invoice.invoiceNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(igstPaise),
          taxComponent: 'IGST',
        });
      }

      const totalCrPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise;
      const diffPaise = grossPaise - totalCrPaise;
      if (diffPaise !== 0) {
        const roundAccId = settings?.defaultRoundOffAccountId || salesAccId;
        lines.push({
          accountId: roundAccId,
          description: `Invoice discount/round-off - ${invoice.invoiceNumber}`,
          debitAmount: diffPaise < 0 ? paiseToNumber(Math.abs(diffPaise)) : 0,
          creditAmount: diffPaise > 0 ? paiseToNumber(diffPaise) : 0,
        });
      }

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: invoice.invoiceDate,
        voucherType: 'SALES',
        narration: `Sales Invoice ${invoice.invoiceNumber} • ${custName}`,
        referenceNumber: invoice.invoiceNumber,
        sourceModule: 'INV_SALES',
        sourceDocumentId: invoice.id,
        branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId,
      });

      const receivableNumber = await this.nextSequence(
        tx,
        'finReceivable',
        'receivableNumber',
        'AR-',
      );
      const actorId = user?.id ?? user?.userId ?? null;

      const receivable = await tx.finReceivable.create({
        data: {
          receivableNumber,
          customerId: invoice.customerId,
          salesInvoiceId: invoice.id,
          branchId,
          journalId: journal.id,
          documentType: 'SALES_INVOICE',
          documentNumber: invoice.invoiceNumber,
          documentDate: invoice.invoiceDate,
          dueDate:
            invoice.dueDate ||
            new Date(new Date(invoice.invoiceDate).getTime() + 30 * 86400000),
          taxableAmount: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(cgstPaise),
          sgstAmount: paiseToNumber(sgstPaise),
          igstAmount: paiseToNumber(igstPaise),
          grossAmount: paiseToNumber(grossPaise),
          tdsReceivable: paiseToNumber(tdsRecPaise),
          receivedAmount: 0,
          balanceAmount: paiseToNumber(netRecPaise),
          status: 'OPEN',
          notes: dto.notes || `Posted from Sales Invoice ${invoice.invoiceNumber}`,
          createdBy: actorId,
          updatedBy: actorId,
          workspaceId,
        },
        include: {
          customer: { include: { contact: true, organization: true } },
          journal: { select: { id: true, journalNumber: true, status: true } },
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'POST_SALES_INVOICE',
        transactionType: 'RECEIVABLE',
        transactionNumber: receivable.receivableNumber,
        entityId: receivable.id,
        user,
        workspaceId,
        updatedValues: {
          salesInvoiceNumber: invoice.invoiceNumber,
          grossAmount: receivable.grossAmount,
          journalNumber: journal.journalNumber,
        },
        tx,
      });

      return receivable;
    });
  }

  /**
   * Issues and posts a Customer Credit Note (Sales Return / Allowance), reversing revenue & output GST.
   */
  async createCustomerCreditNote(dto: CreateCustomerCreditNoteDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const customer = await this.prisma.invCustomerProfile.findUnique({
      where: { id: dto.customerId },
      include: { contact: true, organization: true },
    });
    if (!customer || customer.isDeleted) throw new NotFoundException('Customer not found');
    const custName = this.formatCustomerName(customer);

    const taxablePaise = toPaise(dto.taxableAmount);
    const cgstPaise = toPaise(dto.cgstAmount || 0);
    const sgstPaise = toPaise(dto.sgstAmount || 0);
    const igstPaise = toPaise(dto.igstAmount || 0);
    const totalPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise;

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const arAccId = settings?.defaultArAccountId;
      const salesAccId = settings?.defaultSalesAccountId;
      if (!arAccId || !salesAccId) {
        throw new BadRequestException('AR and Sales Revenue control accounts must be configured.');
      }

      const lines: JournalLineInput[] = [
        {
          accountId: salesAccId,
          branchId: dto.branchId || null,
          description: `Customer Credit Note ${dto.documentNumber} - ${custName}`,
          debitAmount: paiseToNumber(taxablePaise),
          creditAmount: 0,
        },
      ];
      if (cgstPaise > 0 && settings?.defaultOutputCgstAccountId) {
        lines.push({
          accountId: settings.defaultOutputCgstAccountId,
          description: `Output CGST Reversal - ${dto.documentNumber}`,
          debitAmount: paiseToNumber(cgstPaise),
          creditAmount: 0,
          taxComponent: 'CGST',
        });
      }
      if (sgstPaise > 0 && settings?.defaultOutputSgstAccountId) {
        lines.push({
          accountId: settings.defaultOutputSgstAccountId,
          description: `Output SGST Reversal - ${dto.documentNumber}`,
          debitAmount: paiseToNumber(sgstPaise),
          creditAmount: 0,
          taxComponent: 'SGST',
        });
      }
      if (igstPaise > 0 && settings?.defaultOutputIgstAccountId) {
        lines.push({
          accountId: settings.defaultOutputIgstAccountId,
          description: `Output IGST Reversal - ${dto.documentNumber}`,
          debitAmount: paiseToNumber(igstPaise),
          creditAmount: 0,
          taxComponent: 'IGST',
        });
      }

      lines.push({
        accountId: arAccId,
        branchId: dto.branchId || null,
        description: `Accounts Receivable reduction - ${dto.documentNumber}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(totalPaise),
        partyType: 'CUSTOMER',
        partyId: customer.id,
        partyName: custName,
      });

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: new Date(dto.documentDate),
        voucherType: 'CREDIT_NOTE',
        narration: `Customer Credit Note ${dto.documentNumber} • ${custName}`,
        referenceNumber: dto.documentNumber,
        sourceModule: 'AR_CREDIT_NOTE',
        sourceDocumentId: `${customer.id}-${dto.documentNumber}`,
        branchId: dto.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId,
      });

      let remainingCreditPaise = totalPaise;
      if (dto.applyToReceivableId) {
        const target = await tx.finReceivable.findUnique({ where: { id: dto.applyToReceivableId } });
        if (!target || target.customerId !== customer.id) {
          throw new BadRequestException('Invalid target receivable invoice for Credit Note.');
        }
        const targetBal = toPaise(target.balanceAmount);
        const applied = Math.min(targetBal, totalPaise);
        const newBal = targetBal - applied;
        await tx.finReceivable.update({
          where: { id: target.id },
          data: {
            receivedAmount: paiseToNumber(toPaise(target.receivedAmount) + applied),
            balanceAmount: paiseToNumber(newBal),
            status: newBal === 0 ? 'SETTLED' : 'PARTIAL',
          },
        });
        if (target.salesInvoiceId) {
          await tx.invSalesInvoice.update({
            where: { id: target.salesInvoiceId },
            data: { paymentStatus: newBal === 0 ? 'PAID' : 'PARTIAL' },
          });
        }
        remainingCreditPaise -= applied;
      }

      const recNum = await this.nextSequence(tx, 'finReceivable', 'receivableNumber', 'CCN-');
      const cn = await tx.finReceivable.create({
        data: {
          receivableNumber: recNum,
          customerId: customer.id,
          salesInvoiceId: dto.salesInvoiceId || null,
          branchId: dto.branchId || null,
          journalId: journal.id,
          documentType: 'CREDIT_NOTE',
          documentNumber: dto.documentNumber,
          documentDate: new Date(dto.documentDate),
          taxableAmount: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(cgstPaise),
          sgstAmount: paiseToNumber(sgstPaise),
          igstAmount: paiseToNumber(igstPaise),
          grossAmount: paiseToNumber(totalPaise),
          receivedAmount: paiseToNumber(totalPaise - remainingCreditPaise),
          balanceAmount: paiseToNumber(remainingCreditPaise),
          status: remainingCreditPaise === 0 ? 'SETTLED' : 'OPEN',
          notes: dto.notes || null,
          createdBy: user?.id ?? user?.userId ?? null,
          workspaceId,
        },
        include: { journal: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_CUSTOMER_CREDIT_NOTE',
        transactionType: 'RECEIVABLE',
        transactionNumber: cn.receivableNumber,
        entityId: cn.id,
        user,
        updatedValues: { totalAmount: cn.grossAmount, appliedToReceivableId: dto.applyToReceivableId || null },
        tx,
      });

      return cn;
    });
  }

  async listReceivables(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.customerId) where.customerId = query.customerId;
    if (query?.documentType && query.documentType !== 'ALL') where.documentType = query.documentType;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { receivableNumber: { contains: s, mode: 'insensitive' } },
        { documentNumber: { contains: s, mode: 'insensitive' } },
        { customer: { customerCode: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const rows = await this.prisma.finReceivable.findMany({
      where,
      include: {
        customer: {
          include: {
            contact: { select: { firstName: true, lastName: true, email: true } },
            organization: { select: { name: true } },
          },
        },
        branch: { select: { id: true, code: true, name: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: [{ documentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: rows.map((r: any) => ({
        ...r,
        customerDisplayName: this.formatCustomerName(r.customer),
      })),
    };
  }

  async getCustomerOutstanding(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const [customers, receivables, postedAdvances] = await Promise.all([
      this.prisma.invCustomerProfile.findMany({
        where: { isDeleted: false },
        include: {
          contact: { select: { firstName: true, lastName: true, email: true, phone: true } },
          organization: { select: { id: true, name: true } },
        },
        orderBy: { customerCode: 'asc' },
      }),
      this.prisma.finReceivable.findMany({ where: { status: { not: 'CANCELLED' } } }),
      this.prisma.finCustomerReceipt.findMany({
        where: { status: 'POSTED', unallocatedAmount: { gt: 0 } },
      }),
    ]);

    const now = Date.now();
    const rows = customers.map((c: any) => {
      const cRecs = receivables.filter((r: any) => r.customerId === c.id);
      const invoices = cRecs.filter((r: any) => r.documentType !== 'CREDIT_NOTE');
      const creditNotes = cRecs.filter((r: any) => r.documentType === 'CREDIT_NOTE');

      const totalBilledPaise = invoices.reduce((s: number, r: any) => s + toPaise(r.grossAmount), 0);
      const totalCollectedPaise = invoices.reduce((s: number, r: any) => s + toPaise(r.receivedAmount), 0);
      const openReceivablesPaise = invoices.reduce((s: number, r: any) => s + toPaise(r.balanceAmount), 0);
      const openCreditNotesPaise = creditNotes.reduce((s: number, r: any) => s + toPaise(r.balanceAmount), 0);
      const overduePaise = invoices
        .filter((r: any) => toPaise(r.balanceAmount) > 0 && r.dueDate && new Date(r.dueDate).getTime() < now)
        .reduce((s: number, r: any) => s + toPaise(r.balanceAmount), 0);

      const unallocatedAdvancesPaise = postedAdvances
        .filter((a: any) => a.customerId === c.id)
        .reduce((s: number, a: any) => s + toPaise(a.unallocatedAmount), 0);

      const netOutstandingPaise =
        openReceivablesPaise - openCreditNotesPaise - unallocatedAdvancesPaise;

      return {
        customerId: c.id,
        customerCode: c.customerCode,
        customerName: this.formatCustomerName(c),
        email: c.contact?.email,
        gstin: c.gstin,
        creditLimit: Number(c.creditLimit || 0),
        invoiceCount: invoices.length,
        totalBilled: paiseToNumber(totalBilledPaise),
        totalCollected: paiseToNumber(totalCollectedPaise),
        openReceivables: paiseToNumber(openReceivablesPaise),
        unappliedCreditNotes: paiseToNumber(openCreditNotesPaise),
        unallocatedAdvances: paiseToNumber(unallocatedAdvancesPaise),
        overdueAmount: paiseToNumber(overduePaise),
        netOutstanding: paiseToNumber(netOutstandingPaise),
      };
    });

    const summary = {
      totalOpenReceivables: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.openReceivables), 0)),
      totalOverdue: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.overdueAmount), 0)),
      totalUnallocatedAdvances: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.unallocatedAdvances), 0)),
      totalNetOutstanding: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.netOutstanding), 0)),
    };

    return { data: rows, summary };
  }

  async getCustomerHistory(customerId: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const customer = await this.prisma.invCustomerProfile.findUnique({
      where: { id: customerId },
      include: { contact: true, organization: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const [receivables, receipts] = await Promise.all([
      this.prisma.finReceivable.findMany({
        where: { customerId },
        include: { journal: { select: { journalNumber: true } } },
        orderBy: { documentDate: 'desc' },
      }),
      this.prisma.finCustomerReceipt.findMany({
        where: { customerId },
        include: {
          journal: { select: { journalNumber: true } },
          allocations: { include: { receivable: { select: { receivableNumber: true, documentNumber: true } } } },
        },
        orderBy: { receiptDate: 'desc' },
      }),
    ]);

    return {
      customer: {
        id: customer.id,
        customerCode: customer.customerCode,
        customerName: this.formatCustomerName(customer),
        gstin: customer.gstin,
        creditLimit: Number(customer.creditLimit || 0),
      },
      receivables,
      receipts,
    };
  }

  async listReceipts(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.customerId) where.customerId = query.customerId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.isAdvance === 'true') where.isAdvance = true;

    const data = await this.prisma.finCustomerReceipt.findMany({
      where,
      include: {
        customer: {
          include: {
            contact: { select: { firstName: true, lastName: true } },
            organization: { select: { name: true } },
          },
        },
        journal: { select: { id: true, journalNumber: true, status: true } },
        allocations: {
          include: {
            receivable: { select: { id: true, receivableNumber: true, documentNumber: true } },
          },
        },
      },
      orderBy: [{ receiptDate: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: data.map((r: any) => ({
        ...r,
        customerDisplayName: this.formatCustomerName(r.customer),
      })),
    };
  }

  private async resolveDepositAccountId(
    tx: any,
    dto: { bankAccountId?: string | null; cashAccountId?: string | null; coaAccountId?: string | null; paymentMode: string },
    settings: any,
  ): Promise<string> {
    if (dto.bankAccountId) {
      const ba = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
      if (!ba) throw new BadRequestException('Selected Bank Account not found.');
      return ba.coaAccountId;
    }
    if (dto.cashAccountId) {
      const ca = await tx.finCashAccount.findUnique({ where: { id: dto.cashAccountId } });
      if (!ca) throw new BadRequestException('Selected Cash Account not found.');
      return ca.coaAccountId;
    }
    if (dto.coaAccountId) return dto.coaAccountId;

    const fallbackId =
      dto.paymentMode === 'CASH'
        ? settings?.defaultCashAccountId
        : settings?.defaultBankAccountId;
    if (!fallbackId) {
      throw new BadRequestException(
        'Default Bank / Cash ledger account must be configured in Finance Settings.',
      );
    }
    return fallbackId;
  }

  private async applyReceiptAllocationsTx(
    tx: any,
    receipt: any,
    allocs: Array<{ receivableId: string; allocatedAmount: number }>,
    actorId: string | null,
  ) {
    let newlyAllocatedPaise = 0;
    let remainingAdvancePaise = toPaise(receipt.unallocatedAmount);

    for (const a of allocs) {
      const allocPaise = toPaise(a.allocatedAmount);
      if (allocPaise <= 0) {
        throw new BadRequestException('Receipt allocation amount must be positive.');
      }
      if (allocPaise > remainingAdvancePaise) {
        throw new BadRequestException(
          `Allocation (${paiseToNumber(allocPaise)}) exceeds unallocated receipt balance (${paiseToNumber(remainingAdvancePaise)}).`,
        );
      }

      const receivable = await tx.finReceivable.findUnique({ where: { id: a.receivableId } });
      if (!receivable || receivable.customerId !== receipt.customerId) {
        throw new BadRequestException(`Invalid receivable '${a.receivableId}' for this customer.`);
      }
      if (receivable.documentType === 'CREDIT_NOTE') {
        throw new BadRequestException('Cannot allocate cash receipt to a Credit Note.');
      }

      const curBalPaise = toPaise(receivable.balanceAmount);
      if (allocPaise > curBalPaise) {
        throw new BadRequestException(
          `Allocation (${paiseToNumber(allocPaise)}) exceeds open balance (${paiseToNumber(curBalPaise)}) of ${receivable.receivableNumber}.`,
        );
      }

      await tx.finReceiptAllocation.create({
        data: {
          receiptId: receipt.id,
          receivableId: receivable.id,
          allocatedAmount: paiseToNumber(allocPaise),
          createdBy: actorId,
        },
      });

      const nextRecPaise = toPaise(receivable.receivedAmount) + allocPaise;
      const nextBalPaise = curBalPaise - allocPaise;
      const nextStatus = nextBalPaise === 0 ? 'SETTLED' : 'PARTIAL';

      await tx.finReceivable.update({
        where: { id: receivable.id },
        data: {
          receivedAmount: paiseToNumber(nextRecPaise),
          balanceAmount: paiseToNumber(nextBalPaise),
          status: nextStatus,
        },
      });

      if (receivable.salesInvoiceId) {
        await tx.invSalesInvoice.update({
          where: { id: receivable.salesInvoiceId },
          data: { paymentStatus: nextBalPaise === 0 ? 'PAID' : 'PARTIAL' },
        });
      }

      newlyAllocatedPaise += allocPaise;
      remainingAdvancePaise -= allocPaise;
    }

    await tx.finCustomerReceipt.update({
      where: { id: receipt.id },
      data: {
        allocatedAmount: paiseToNumber(toPaise(receipt.allocatedAmount) + newlyAllocatedPaise),
        unallocatedAmount: paiseToNumber(remainingAdvancePaise),
      },
    });
  }

  async createReceipt(dto: CreateCustomerReceiptDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const customer = await this.prisma.invCustomerProfile.findUnique({
      where: { id: dto.customerId },
      include: { contact: true, organization: true },
    });
    if (!customer || customer.isDeleted) throw new NotFoundException('Customer not found');
    const custName = this.formatCustomerName(customer);

    const grossPaise = toPaise(dto.grossAmount);
    const tdsRecPaise = toPaise(dto.tdsDeductedByCust || 0);
    const netRecPaise = grossPaise - tdsRecPaise;
    if (grossPaise <= 0 || netRecPaise < 0) {
      throw new BadRequestException('Invalid receipt amount or customer TDS deduction.');
    }

    const allocs = dto.allocations || [];
    const totalAllocPaise = allocs.reduce((s, a) => s + toPaise(a.allocatedAmount), 0);
    if (totalAllocPaise > grossPaise) {
      throw new BadRequestException('Total invoice allocations cannot exceed gross receipt amount.');
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const arAccId = settings?.defaultArAccountId;
      if (!arAccId) throw new BadRequestException('Accounts Receivable control account not configured.');
      const depCoaId = await this.resolveDepositAccountId(tx, dto, settings);

      const receiptNumber = await this.nextSequence(
        tx,
        'finCustomerReceipt',
        'receiptNumber',
        settings?.receivableReceiptPrefix || 'CREC-',
      );
      const actorId = user?.id ?? user?.userId ?? null;
      const canPost = Boolean(dto.postImmediately) && hasFinPermission(user, 'fin.ar:post');

      let postedJournal: any = null;
      if (canPost) {
        const lines: JournalLineInput[] = [];
        if (netRecPaise > 0) {
          lines.push({
            accountId: depCoaId,
            branchId: dto.branchId || null,
            description: `${dto.paymentMode} receipt ${receiptNumber} - ${custName}`,
            debitAmount: paiseToNumber(netRecPaise),
            creditAmount: 0,
          });
        }
        if (tdsRecPaise > 0) {
          if (!settings?.defaultTdsReceivableAccountId) {
            throw new BadRequestException('TDS Receivable control account not configured.');
          }
          lines.push({
            accountId: settings.defaultTdsReceivableAccountId,
            branchId: dto.branchId || null,
            description: `TDS deducted by customer - ${receiptNumber}`,
            debitAmount: paiseToNumber(tdsRecPaise),
            creditAmount: 0,
            partyType: 'CUSTOMER',
            partyId: customer.id,
            partyName: custName,
            taxComponent: 'TDS',
          });
        }
        lines.push({
          accountId: arAccId,
          branchId: dto.branchId || null,
          description: `${dto.isAdvance ? 'Advance Receipt' : 'Customer Receipt'} ${receiptNumber} - ${custName}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(grossPaise),
          partyType: 'CUSTOMER',
          partyId: customer.id,
          partyName: custName,
        });

        postedJournal = await this.postingHelper.createJournal(tx, {
          journalDate: new Date(dto.receiptDate),
          voucherType: 'RECEIPT',
          narration: dto.narration || `Customer Receipt ${receiptNumber} • ${custName}`,
          referenceNumber: dto.referenceNumber || dto.chequeNumber || receiptNumber,
          sourceModule: 'AR_RECEIPT',
          sourceDocumentId: receiptNumber,
          branchId: dto.branchId,
          lines,
          postImmediately: true,
          user,
          workspaceId,
        });
      }

      const receipt = await tx.finCustomerReceipt.create({
        data: {
          receiptNumber,
          customerId: customer.id,
          receiptDate: new Date(dto.receiptDate),
          paymentMode: dto.paymentMode,
          bankAccountId: dto.bankAccountId || null,
          cashAccountId: dto.cashAccountId || null,
          isAdvance: Boolean(dto.isAdvance) || allocs.length === 0,
          grossAmount: paiseToNumber(grossPaise),
          tdsDeductedByCust: paiseToNumber(tdsRecPaise),
          netReceivedAmount: paiseToNumber(netRecPaise),
          allocatedAmount: 0,
          unallocatedAmount: paiseToNumber(grossPaise),
          referenceNumber: dto.referenceNumber || null,
          chequeNumber: dto.chequeNumber || null,
          chequeDate: dto.chequeDate ? new Date(dto.chequeDate) : null,
          narration: dto.narration || null,
          branchId: dto.branchId || null,
          journalId: postedJournal?.id ?? null,
          status: canPost ? 'POSTED' : 'DRAFT',
          postedBy: canPost ? actorId : null,
          postedAt: canPost ? new Date() : null,
          createdBy: actorId,
          updatedBy: actorId,
          workspaceId,
        },
      });

      if (allocs.length > 0) {
        if (canPost) {
          await this.applyReceiptAllocationsTx(tx, receipt, allocs, actorId);
        } else {
          for (const a of allocs) {
            await tx.finReceiptAllocation.create({
              data: {
                receiptId: receipt.id,
                receivableId: a.receivableId,
                allocatedAmount: paiseToNumber(toPaise(a.allocatedAmount)),
                createdBy: actorId,
              },
            });
          }
        }
      }

      await this.auditHelper.logFinancialEvent({
        action: canPost ? 'POST_RECEIPT' : 'CREATE_RECEIPT',
        transactionType: 'CUSTOMER_RECEIPT',
        transactionNumber: receipt.receiptNumber,
        entityId: receipt.id,
        user,
        workspaceId,
        updatedValues: {
          customerName: custName,
          grossAmount: receipt.grossAmount,
          tdsDeductedByCust: receipt.tdsDeductedByCust,
          netReceivedAmount: receipt.netReceivedAmount,
          status: receipt.status,
        },
        tx,
      });

      return tx.finCustomerReceipt.findUnique({
        where: { id: receipt.id },
        include: {
          customer: { include: { contact: true, organization: true } },
          journal: true,
          allocations: { include: { receivable: true } },
        },
      });
    });
  }

  async approveAndPostReceipt(receiptId: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.finCustomerReceipt.findUnique({
        where: { id: receiptId },
        include: {
          customer: { include: { contact: true, organization: true } },
          allocations: true,
        },
      });
      if (!receipt) throw new NotFoundException('Customer receipt not found');
      if (receipt.status === 'POSTED' || receipt.status === 'REVERSED') {
        throw new BadRequestException(`Receipt '${receipt.receiptNumber}' is already ${receipt.status}.`);
      }

      const custName = this.formatCustomerName(receipt.customer);
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: receipt.workspaceId ?? null } });
      const arAccId = settings?.defaultArAccountId;
      if (!arAccId) throw new BadRequestException('Accounts Receivable control account not configured.');
      const depCoaId = await this.resolveDepositAccountId(tx, receipt, settings);

      const grossPaise = toPaise(receipt.grossAmount);
      const tdsPaise = toPaise(receipt.tdsDeductedByCust);
      const netPaise = toPaise(receipt.netReceivedAmount);

      const lines: JournalLineInput[] = [];
      if (netPaise > 0) {
        lines.push({
          accountId: depCoaId,
          branchId: receipt.branchId || null,
          description: `${receipt.paymentMode} receipt ${receipt.receiptNumber} - ${custName}`,
          debitAmount: paiseToNumber(netPaise),
          creditAmount: 0,
        });
      }
      if (tdsPaise > 0 && settings?.defaultTdsReceivableAccountId) {
        lines.push({
          accountId: settings.defaultTdsReceivableAccountId,
          description: `TDS Receivable - ${receipt.receiptNumber}`,
          debitAmount: paiseToNumber(tdsPaise),
          creditAmount: 0,
          taxComponent: 'TDS',
        });
      }
      lines.push({
        accountId: arAccId,
        branchId: receipt.branchId || null,
        description: `Customer Receipt ${receipt.receiptNumber} - ${custName}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(grossPaise),
        partyType: 'CUSTOMER',
        partyId: receipt.customerId,
        partyName: custName,
      });

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: receipt.receiptDate,
        voucherType: 'RECEIPT',
        narration: receipt.narration || `Customer Receipt ${receipt.receiptNumber} • ${custName}`,
        referenceNumber: receipt.referenceNumber || receipt.chequeNumber || receipt.receiptNumber,
        sourceModule: 'AR_RECEIPT',
        sourceDocumentId: receipt.receiptNumber,
        branchId: receipt.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId: receipt.workspaceId,
      });

      const actorId = user?.id ?? user?.userId ?? null;
      const planned = [...(receipt.allocations || [])];
      if (planned.length > 0) {
        await tx.finReceiptAllocation.deleteMany({ where: { receiptId: receipt.id } });
        await this.applyReceiptAllocationsTx(
          tx,
          receipt,
          planned.map((p: any) => ({ receivableId: p.receivableId, allocatedAmount: Number(p.allocatedAmount) })),
          actorId,
        );
      }

      return tx.finCustomerReceipt.update({
        where: { id: receipt.id },
        data: {
          status: 'POSTED',
          journalId: journal.id,
          approvedBy: actorId,
          approvedAt: new Date(),
          postedBy: actorId,
          postedAt: new Date(),
          updatedBy: actorId,
        },
        include: { journal: true, allocations: { include: { receivable: true } } },
      });
    });
  }

  async allocateAdvanceReceipt(receiptId: string, dto: AllocateCustomerAdvanceDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.finCustomerReceipt.findUnique({ where: { id: receiptId } });
      if (!receipt) throw new NotFoundException('Customer receipt not found');
      if (receipt.status !== 'POSTED') {
        throw new BadRequestException('Only POSTED receipts/advances can be allocated.');
      }
      const actorId = user?.id ?? user?.userId ?? null;
      await this.applyReceiptAllocationsTx(tx, receipt, dto.allocations, actorId);

      await this.auditHelper.logFinancialEvent({
        action: 'ALLOCATE_RECEIPT',
        transactionType: 'CUSTOMER_RECEIPT',
        transactionNumber: receipt.receiptNumber,
        entityId: receipt.id,
        user,
        updatedValues: { allocations: dto.allocations },
        tx,
      });

      return tx.finCustomerReceipt.findUnique({
        where: { id: receipt.id },
        include: { allocations: { include: { receivable: true } } },
      });
    });
  }

  async reverseReceipt(receiptId: string, dto: ReverseArReceiptDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.finCustomerReceipt.findUnique({
        where: { id: receiptId },
        include: { allocations: true },
      });
      if (!receipt) throw new NotFoundException('Customer receipt not found');
      if (receipt.status !== 'POSTED' || !receipt.journalId) {
        throw new BadRequestException('Only POSTED customer receipts can be reversed.');
      }

      const rev = await this.postingHelper.reversePostedJournal(
        tx,
        receipt.journalId,
        dto.reason,
        user,
      );

      for (const a of receipt.allocations) {
        const rec = await tx.finReceivable.findUnique({ where: { id: a.receivableId } });
        if (!rec) continue;
        const allocPaise = toPaise(a.allocatedAmount);
        const nextReceived = Math.max(0, toPaise(rec.receivedAmount) - allocPaise);
        const nextBal = toPaise(rec.balanceAmount) + allocPaise;
        await tx.finReceivable.update({
          where: { id: rec.id },
          data: {
            receivedAmount: paiseToNumber(nextReceived),
            balanceAmount: paiseToNumber(nextBal),
            status: nextReceived === 0 ? 'OPEN' : 'PARTIAL',
          },
        });
        if (rec.salesInvoiceId) {
          await tx.invSalesInvoice.update({
            where: { id: rec.salesInvoiceId },
            data: { paymentStatus: nextReceived === 0 ? 'UNPAID' : 'PARTIAL' },
          });
        }
      }

      const updated = await tx.finCustomerReceipt.update({
        where: { id: receipt.id },
        data: {
          status: 'REVERSED',
          allocatedAmount: 0,
          unallocatedAmount: 0,
          updatedBy: user?.id ?? user?.userId ?? null,
        },
      });

      return { receipt: updated, reversalJournal: rev.reversalJournal };
    });
  }

  /**
   * Standard Accounts Receivable Ageing & Overdue Payments Report.
   */
  async getReceivableAgeing(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const asOf = query?.asOfDate ? new Date(query.asOfDate) : new Date();
    const openInvoices = await this.prisma.finReceivable.findMany({
      where: {
        documentType: { not: 'CREDIT_NOTE' },
        status: { in: ['OPEN', 'PARTIAL'] },
        ...(query?.customerId ? { customerId: query.customerId } : {}),
      },
      include: {
        customer: {
          include: {
            contact: { select: { firstName: true, lastName: true } },
            organization: { select: { name: true } },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const bucketMap = new Map<string, any>();
    const overdueList: any[] = [];

    for (const inv of openInvoices) {
      const balPaise = toPaise(inv.balanceAmount);
      if (balPaise <= 0) continue;

      const custName = this.formatCustomerName(inv.customer);
      const cur = bucketMap.get(inv.customerId) || {
        customerId: inv.customerId,
        customerCode: inv.customer?.customerCode,
        customerName: custName,
        currentPaise: 0,
        d1_30Paise: 0,
        d31_60Paise: 0,
        d61_90Paise: 0,
        d90PlusPaise: 0,
        totalPaise: 0,
      };

      const due = inv.dueDate ? new Date(inv.dueDate).getTime() : new Date(inv.documentDate).getTime();
      const daysPastDue = Math.floor((asOf.getTime() - due) / 86400000);

      if (daysPastDue <= 0) cur.currentPaise += balPaise;
      else if (daysPastDue <= 30) cur.d1_30Paise += balPaise;
      else if (daysPastDue <= 60) cur.d31_60Paise += balPaise;
      else if (daysPastDue <= 90) cur.d61_90Paise += balPaise;
      else cur.d90PlusPaise += balPaise;

      cur.totalPaise += balPaise;
      bucketMap.set(inv.customerId, cur);

      if (daysPastDue > 0) {
        overdueList.push({
          receivableId: inv.id,
          receivableNumber: inv.receivableNumber,
          documentNumber: inv.documentNumber,
          customerName: custName,
          dueDate: inv.dueDate,
          daysOverdue: daysPastDue,
          balanceAmount: paiseToNumber(balPaise),
        });
      }
    }

    const rows = Array.from(bucketMap.values()).map((r) => ({
      customerId: r.customerId,
      customerCode: r.customerCode,
      customerName: r.customerName,
      current: paiseToNumber(r.currentPaise),
      days1to30: paiseToNumber(r.d1_30Paise),
      days31to60: paiseToNumber(r.d31_60Paise),
      days61to90: paiseToNumber(r.d61_90Paise),
      days90Plus: paiseToNumber(r.d90PlusPaise),
      totalOutstanding: paiseToNumber(r.totalPaise),
    }));

    return {
      asOfDate: asOf.toISOString(),
      rows,
      overdueInvoices: overdueList.sort((a, b) => b.daysOverdue - a.daysOverdue),
    };
  }
}
