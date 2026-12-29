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
  AllocateSupplierAdvanceDto,
  CreateSupplierCreditNoteDto,
  CreateSupplierPaymentDto,
  PostPurchaseInvoiceToFinanceDto,
  ReverseApPaymentDto,
} from './dto/ap.dto';

@Injectable()
export class FinAccountsPayableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private async nextSequence(tx: any, model: 'finPayable' | 'finSupplierPayment', field: 'payableNumber' | 'paymentNumber', prefix: string) {
    const yr = new Date().getUTCFullYear();
    const count = await tx[model].count();
    for (let i = 1; i <= 15; i++) {
      const candidate = `${prefix}${yr}-${String(count + i).padStart(4, '0')}`;
      const exists = await tx[model].findUnique({ where: { [field]: candidate }, select: { id: true } });
      if (!exists) return candidate;
    }
    return `${prefix}${yr}-${Date.now().toString().slice(-6)}`;
  }

  /**
   * Lists existing Inventory Purchase Invoices along with their Finance posting status
   * so AP executives can post pending bills into General Ledger with one click (zero duplicates).
   */
  async listInventoryPurchaseInvoices(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const where: any = {};
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: s, mode: 'insensitive' } },
        { supplierInvoiceNumber: { contains: s, mode: 'insensitive' } },
        { supplier: { supplierName: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const invoices = await this.prisma.invPurchaseInvoice.findMany({
      where,
      include: {
        supplier: { select: { id: true, supplierCode: true, supplierName: true, gstin: true, state: true, paymentTerms: true } },
        purchaseOrder: { select: { id: true, poNumber: true, warehouseId: true } },
        finPayables: {
          where: { status: { not: 'CANCELLED' } },
          select: { id: true, payableNumber: true, journalId: true, balanceAmount: true, paidAmount: true, status: true },
        },
      },
      orderBy: { invoiceDate: 'desc' },
      take: 100,
    });

    return {
      data: invoices.map((inv: any) => ({
        ...inv,
        isPostedToFinance: (inv.finPayables || []).length > 0,
        financePayable: inv.finPayables?.[0] || null,
      })),
    };
  }

  /**
   * Posts an Inventory Purchase Invoice into Finance General Ledger + AP Sub-ledger.
   * Never creates a duplicate stock receipt or duplicate supplier.
   */
  async postPurchaseInvoiceToFinance(
    invoiceId: string,
    dto: PostPurchaseInvoiceToFinanceDto,
    user?: any,
  ) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const invoice = await this.prisma.invPurchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        purchaseOrder: { include: { warehouse: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Inventory Purchase Invoice not found');

    const alreadyPosted = await this.prisma.finPayable.findFirst({
      where: { purchaseInvoiceId: invoice.id, status: { not: 'CANCELLED' } },
    });
    if (alreadyPosted) {
      throw new ConflictException(
        `Purchase Invoice '${invoice.invoiceNumber}' is already posted to Finance as ${alreadyPosted.payableNumber}.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const apAccId = settings?.defaultApAccountId;
      const purchaseAccId =
        dto.debitAccountId || settings?.defaultPurchaseAccountId || settings?.defaultInventoryAccountId;
      if (!apAccId || !purchaseAccId) {
        throw new BadRequestException(
          'Accounts Payable and Purchase/Inventory control accounts must be configured in Finance Settings.',
        );
      }

      const taxablePaise = toPaise(invoice.taxableAmount);
      const cgstPaise = toPaise(invoice.cgstAmount);
      const sgstPaise = toPaise(invoice.sgstAmount);
      const igstPaise = toPaise(invoice.igstAmount);
      const grossPaise = toPaise(invoice.totalAmount);
      const tdsPaise = toPaise(dto.tdsDeducted || 0);
      const netPayablePaise = grossPaise - tdsPaise;
      if (netPayablePaise <= 0) {
        throw new BadRequestException('Net payable amount after TDS must be positive.');
      }

      const lines: JournalLineInput[] = [
        {
          accountId: purchaseAccId,
          branchId: dto.branchId || invoice.purchaseOrder?.warehouse?.branchId || null,
          costCenterId: dto.costCenterId || null,
          description: `Purchase Invoice ${invoice.invoiceNumber} (Vendor Bill: ${invoice.supplierInvoiceNumber})`,
          debitAmount: paiseToNumber(taxablePaise),
          creditAmount: 0,
          partyType: 'SUPPLIER',
          partyId: invoice.supplierId,
          partyName: invoice.supplier.supplierName,
        },
      ];

      if (cgstPaise > 0) {
        if (!settings?.defaultInputCgstAccountId) {
          throw new BadRequestException('Input CGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultInputCgstAccountId,
          description: `Input CGST - ${invoice.invoiceNumber}`,
          debitAmount: paiseToNumber(cgstPaise),
          creditAmount: 0,
          taxComponent: 'CGST',
        });
      }
      if (sgstPaise > 0) {
        if (!settings?.defaultInputSgstAccountId) {
          throw new BadRequestException('Input SGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultInputSgstAccountId,
          description: `Input SGST - ${invoice.invoiceNumber}`,
          debitAmount: paiseToNumber(sgstPaise),
          creditAmount: 0,
          taxComponent: 'SGST',
        });
      }
      if (igstPaise > 0) {
        if (!settings?.defaultInputIgstAccountId) {
          throw new BadRequestException('Input IGST control account not configured.');
        }
        lines.push({
          accountId: settings.defaultInputIgstAccountId,
          description: `Input IGST - ${invoice.invoiceNumber}`,
          debitAmount: paiseToNumber(igstPaise),
          creditAmount: 0,
          taxComponent: 'IGST',
        });
      }

      // Handle minor invoice discount/round-off difference cleanly
      const totalDebitsPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise;
      const diffPaise = grossPaise - totalDebitsPaise;
      if (diffPaise !== 0) {
        const roundAccId = settings?.defaultRoundOffAccountId || purchaseAccId;
        lines.push({
          accountId: roundAccId,
          description: `Invoice discount/round-off variance - ${invoice.invoiceNumber}`,
          debitAmount: diffPaise > 0 ? paiseToNumber(diffPaise) : 0,
          creditAmount: diffPaise < 0 ? paiseToNumber(Math.abs(diffPaise)) : 0,
        });
      }

      if (tdsPaise > 0) {
        if (!settings?.defaultTdsPayableAccountId) {
          throw new BadRequestException('TDS Payable control account not configured.');
        }
        lines.push({
          accountId: settings.defaultTdsPayableAccountId,
          description: `TDS (${dto.tdsSection || 'Standard'}) - ${invoice.invoiceNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(tdsPaise),
          partyType: 'SUPPLIER',
          partyId: invoice.supplierId,
          partyName: invoice.supplier.supplierName,
          taxComponent: 'TDS',
        });
      }

      lines.push({
        accountId: apAccId,
        description: `Accounts Payable - ${invoice.supplier.supplierName}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(netPayablePaise),
        partyType: 'SUPPLIER',
        partyId: invoice.supplierId,
        partyName: invoice.supplier.supplierName,
      });

      const branchId = dto.branchId || invoice.purchaseOrder?.warehouse?.branchId || null;

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: invoice.invoiceDate,
        voucherType: 'PURCHASE',
        narration: `Purchase Invoice ${invoice.invoiceNumber} • ${invoice.supplier.supplierName}`,
        referenceNumber: invoice.supplierInvoiceNumber,
        sourceModule: 'INV_PURCHASE',
        sourceDocumentId: invoice.id,
        branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId,
      });

      const payableNumber = await this.nextSequence(tx, 'finPayable', 'payableNumber', 'AP-');
      const actorId = user?.id ?? user?.userId ?? null;

      const payable = await tx.finPayable.create({
        data: {
          payableNumber,
          supplierId: invoice.supplierId,
          purchaseInvoiceId: invoice.id,
          branchId,
          journalId: journal.id,
          documentType: 'PURCHASE_INVOICE',
          documentNumber: invoice.invoiceNumber,
          documentDate: invoice.invoiceDate,
          dueDate: invoice.dueDate || new Date(new Date(invoice.invoiceDate).getTime() + 30 * 86400000),
          taxableAmount: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(cgstPaise),
          sgstAmount: paiseToNumber(sgstPaise),
          igstAmount: paiseToNumber(igstPaise),
          grossAmount: paiseToNumber(grossPaise),
          tdsSection: dto.tdsSection || null,
          tdsDeducted: paiseToNumber(tdsPaise),
          netPayableAmount: paiseToNumber(netPayablePaise),
          paidAmount: 0,
          balanceAmount: paiseToNumber(netPayablePaise),
          status: 'OPEN',
          notes: dto.notes || `Posted from Inventory Purchase Invoice ${invoice.invoiceNumber}`,
          createdBy: actorId,
          updatedBy: actorId,
          workspaceId,
        },
        include: {
          supplier: { select: { id: true, supplierCode: true, supplierName: true } },
          journal: { select: { id: true, journalNumber: true, status: true } },
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'POST_PURCHASE_INVOICE',
        transactionType: 'PAYABLE',
        transactionNumber: payable.payableNumber,
        entityId: payable.id,
        user,
        workspaceId,
        updatedValues: {
          purchaseInvoiceNumber: invoice.invoiceNumber,
          netPayableAmount: payable.netPayableAmount,
          journalNumber: journal.journalNumber,
        },
        tx,
      });

      return payable;
    });
  }

  /**
   * Records a Supplier Credit Note (vendor debit/return allowance) and posts AP reversal/reduction entry.
   */
  async createSupplierCreditNote(dto: CreateSupplierCreditNoteDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const supplier = await this.prisma.invSupplier.findUnique({ where: { id: dto.supplierId } });
    if (!supplier || supplier.isDeleted) throw new NotFoundException('Supplier not found');

    const taxablePaise = toPaise(dto.taxableAmount);
    const cgstPaise = toPaise(dto.cgstAmount || 0);
    const sgstPaise = toPaise(dto.sgstAmount || 0);
    const igstPaise = toPaise(dto.igstAmount || 0);
    const totalPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise;

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const apAccId = settings?.defaultApAccountId;
      const purchaseAccId = settings?.defaultPurchaseAccountId || settings?.defaultInventoryAccountId;
      if (!apAccId || !purchaseAccId) {
        throw new BadRequestException('AP and Purchase control accounts must be configured.');
      }

      const lines: JournalLineInput[] = [
        {
          accountId: apAccId,
          branchId: dto.branchId || null,
          description: `Supplier Credit Note ${dto.documentNumber} - ${supplier.supplierName}`,
          debitAmount: paiseToNumber(totalPaise),
          creditAmount: 0,
          partyType: 'SUPPLIER',
          partyId: supplier.id,
          partyName: supplier.supplierName,
        },
        {
          accountId: purchaseAccId,
          branchId: dto.branchId || null,
          description: `Purchase return / allowance - ${dto.documentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(taxablePaise),
        },
      ];
      if (cgstPaise > 0 && settings?.defaultInputCgstAccountId) {
        lines.push({
          accountId: settings.defaultInputCgstAccountId,
          description: `Input CGST Reversal - ${dto.documentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(cgstPaise),
          taxComponent: 'CGST',
        });
      }
      if (sgstPaise > 0 && settings?.defaultInputSgstAccountId) {
        lines.push({
          accountId: settings.defaultInputSgstAccountId,
          description: `Input SGST Reversal - ${dto.documentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(sgstPaise),
          taxComponent: 'SGST',
        });
      }
      if (igstPaise > 0 && settings?.defaultInputIgstAccountId) {
        lines.push({
          accountId: settings.defaultInputIgstAccountId,
          description: `Input IGST Reversal - ${dto.documentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(igstPaise),
          taxComponent: 'IGST',
        });
      }

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: new Date(dto.documentDate),
        voucherType: 'DEBIT_NOTE',
        narration: `Supplier Credit/Return Note ${dto.documentNumber} • ${supplier.supplierName}`,
        referenceNumber: dto.documentNumber,
        sourceModule: 'AP_CREDIT_NOTE',
        sourceDocumentId: `${supplier.id}-${dto.documentNumber}`,
        branchId: dto.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId,
      });

      const payableNumber = await this.nextSequence(tx, 'finPayable', 'payableNumber', 'SCN-');
      let remainingUnappliedPaise = totalPaise;

      if (dto.applyToPayableId) {
        const target = await tx.finPayable.findUnique({ where: { id: dto.applyToPayableId } });
        if (!target || target.supplierId !== supplier.id) {
          throw new BadRequestException('Invalid target payable invoice for supplier credit note.');
        }
        const targetBalPaise = toPaise(target.balanceAmount);
        const deductPaise = Math.min(targetBalPaise, totalPaise);
        const newBalPaise = targetBalPaise - deductPaise;
        await tx.finPayable.update({
          where: { id: target.id },
          data: {
            paidAmount: paiseToNumber(toPaise(target.paidAmount) + deductPaise),
            balanceAmount: paiseToNumber(newBalPaise),
            status: newBalPaise === 0 ? 'SETTLED' : 'PARTIAL',
          },
        });
        if (target.purchaseInvoiceId) {
          await tx.invPurchaseInvoice.update({
            where: { id: target.purchaseInvoiceId },
            data: { paymentStatus: newBalPaise === 0 ? 'PAID' : 'PARTIAL' },
          });
        }
        remainingUnappliedPaise -= deductPaise;
      }

      const creditRecord = await tx.finPayable.create({
        data: {
          payableNumber,
          supplierId: supplier.id,
          purchaseInvoiceId: dto.purchaseInvoiceId || null,
          branchId: dto.branchId || null,
          journalId: journal.id,
          documentType: 'SUPPLIER_CREDIT_NOTE',
          documentNumber: dto.documentNumber,
          documentDate: new Date(dto.documentDate),
          taxableAmount: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(cgstPaise),
          sgstAmount: paiseToNumber(sgstPaise),
          igstAmount: paiseToNumber(igstPaise),
          grossAmount: paiseToNumber(totalPaise),
          netPayableAmount: paiseToNumber(totalPaise),
          paidAmount: paiseToNumber(totalPaise - remainingUnappliedPaise),
          balanceAmount: paiseToNumber(remainingUnappliedPaise),
          status: remainingUnappliedPaise === 0 ? 'SETTLED' : 'OPEN',
          notes: dto.notes || null,
          createdBy: user?.id ?? user?.userId ?? null,
          workspaceId,
        },
        include: { supplier: true, journal: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_SUPPLIER_CREDIT_NOTE',
        transactionType: 'PAYABLE',
        transactionNumber: creditRecord.payableNumber,
        entityId: creditRecord.id,
        user,
        updatedValues: { totalAmount: creditRecord.netPayableAmount, appliedToPayableId: dto.applyToPayableId || null },
        tx,
      });

      return creditRecord;
    });
  }

  async listPayables(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.documentType && query.documentType !== 'ALL') where.documentType = query.documentType;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { payableNumber: { contains: s, mode: 'insensitive' } },
        { documentNumber: { contains: s, mode: 'insensitive' } },
        { supplier: { supplierName: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const rows = await this.prisma.finPayable.findMany({
      where,
      include: {
        supplier: { select: { id: true, supplierCode: true, supplierName: true, gstin: true } },
        branch: { select: { id: true, code: true, name: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: [{ documentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return { data: rows };
  }

  /**
   * Lists consolidated Supplier Outstanding across all Inventory Suppliers
   * accounting for Open Payables, Credit Notes & Unallocated Advances.
   */
  async getSupplierOutstanding(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const [suppliers, payables, postedAdvances] = await Promise.all([
      this.prisma.invSupplier.findMany({
        where: { isDeleted: false },
        select: { id: true, supplierCode: true, supplierName: true, gstin: true, openingBalance: true, paymentTerms: true },
        orderBy: { supplierName: 'asc' },
      }),
      this.prisma.finPayable.findMany({ where: { status: { not: 'CANCELLED' } } }),
      this.prisma.finSupplierPayment.findMany({
        where: { status: 'POSTED', unallocatedAmount: { gt: 0 } },
      }),
    ]);

    const now = Date.now();
    const rows = suppliers.map((s: any) => {
      const supPayables = payables.filter((p: any) => p.supplierId === s.id);
      const invoices = supPayables.filter((p: any) => p.documentType !== 'SUPPLIER_CREDIT_NOTE');
      const creditNotes = supPayables.filter((p: any) => p.documentType === 'SUPPLIER_CREDIT_NOTE');

      const totalBilledPaise = invoices.reduce((sum: number, p: any) => sum + toPaise(p.netPayableAmount), 0);
      const totalPaidPaise = invoices.reduce((sum: number, p: any) => sum + toPaise(p.paidAmount), 0);
      const openInvoiceBalancePaise = invoices.reduce((sum: number, p: any) => sum + toPaise(p.balanceAmount), 0);
      const openCreditNotePaise = creditNotes.reduce((sum: number, p: any) => sum + toPaise(p.balanceAmount), 0);
      const overduePaise = invoices
        .filter((p: any) => toPaise(p.balanceAmount) > 0 && p.dueDate && new Date(p.dueDate).getTime() < now)
        .reduce((sum: number, p: any) => sum + toPaise(p.balanceAmount), 0);

      const unallocatedAdvancePaise = postedAdvances
        .filter((a: any) => a.supplierId === s.id)
        .reduce((sum: number, a: any) => sum + toPaise(a.unallocatedAmount), 0);

      const netOutstandingPaise =
        openInvoiceBalancePaise - openCreditNotePaise - unallocatedAdvancePaise;

      return {
        supplierId: s.id,
        supplierCode: s.supplierCode,
        supplierName: s.supplierName,
        gstin: s.gstin,
        paymentTerms: s.paymentTerms,
        invoiceCount: invoices.length,
        totalBilled: paiseToNumber(totalBilledPaise),
        totalPaid: paiseToNumber(totalPaidPaise),
        openPayables: paiseToNumber(openInvoiceBalancePaise),
        unappliedCreditNotes: paiseToNumber(openCreditNotePaise),
        unallocatedAdvances: paiseToNumber(unallocatedAdvancePaise),
        overdueAmount: paiseToNumber(overduePaise),
        netOutstanding: paiseToNumber(netOutstandingPaise),
      };
    });

    const summary = {
      totalOpenPayables: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.openPayables), 0)),
      totalOverdue: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.overdueAmount), 0)),
      totalUnallocatedAdvances: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.unallocatedAdvances), 0)),
      totalNetOutstanding: paiseToNumber(rows.reduce((s, r) => s + toPaise(r.netOutstanding), 0)),
    };

    return { data: rows, summary };
  }

  /**
   * Lists Supplier Payments & Advance Payments.
   */
  async listPayments(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.supplierId) where.supplierId = query.supplierId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.isAdvance === 'true') where.isAdvance = true;

    const data = await this.prisma.finSupplierPayment.findMany({
      where,
      include: {
        supplier: { select: { id: true, supplierCode: true, supplierName: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
        allocations: {
          include: {
            payable: { select: { id: true, payableNumber: true, documentNumber: true } },
          },
        },
      },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return { data };
  }

  private async resolvePayAccountId(tx: any, dto: { bankAccountId?: string | null; cashAccountId?: string | null; coaAccountId?: string | null; paymentMode: string }, settings: any): Promise<string> {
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

  private async applyPaymentAllocationsTx(
    tx: any,
    payment: any,
    allocs: Array<{ payableId: string; allocatedAmount: number }>,
    actorId: string | null,
  ) {
    let newlyAllocatedPaise = 0;
    let remainingAdvancePaise = toPaise(payment.unallocatedAmount);

    for (const a of allocs) {
      const allocPaise = toPaise(a.allocatedAmount);
      if (allocPaise <= 0) {
        throw new BadRequestException('Allocation amount must be positive.');
      }
      if (allocPaise > remainingAdvancePaise) {
        throw new BadRequestException(
          `Allocation (${paiseToNumber(allocPaise)}) exceeds remaining payment balance (${paiseToNumber(remainingAdvancePaise)}).`,
        );
      }

      const payable = await tx.finPayable.findUnique({ where: { id: a.payableId } });
      if (!payable || payable.supplierId !== payment.supplierId) {
        throw new BadRequestException(`Invalid payable '${a.payableId}' for this supplier.`);
      }
      if (payable.documentType === 'SUPPLIER_CREDIT_NOTE') {
        throw new BadRequestException('Cannot allocate cash payment to a Supplier Credit Note.');
      }
      const curBalPaise = toPaise(payable.balanceAmount);
      if (allocPaise > curBalPaise) {
        throw new BadRequestException(
          `Allocation (${paiseToNumber(allocPaise)}) exceeds unpaid balance (${paiseToNumber(curBalPaise)}) of ${payable.payableNumber}.`,
        );
      }

      await tx.finPaymentAllocation.create({
        data: {
          paymentId: payment.id,
          payableId: payable.id,
          allocatedAmount: paiseToNumber(allocPaise),
          createdBy: actorId,
        },
      });

      const nextPaidPaise = toPaise(payable.paidAmount) + allocPaise;
      const nextBalPaise = curBalPaise - allocPaise;
      const nextStatus = nextBalPaise === 0 ? 'SETTLED' : 'PARTIAL';

      await tx.finPayable.update({
        where: { id: payable.id },
        data: {
          paidAmount: paiseToNumber(nextPaidPaise),
          balanceAmount: paiseToNumber(nextBalPaise),
          status: nextStatus,
        },
      });

      if (payable.purchaseInvoiceId) {
        await tx.invPurchaseInvoice.update({
          where: { id: payable.purchaseInvoiceId },
          data: { paymentStatus: nextBalPaise === 0 ? 'PAID' : 'PARTIAL' },
        });
      }

      newlyAllocatedPaise += allocPaise;
      remainingAdvancePaise -= allocPaise;
    }

    await tx.finSupplierPayment.update({
      where: { id: payment.id },
      data: {
        allocatedAmount: paiseToNumber(toPaise(payment.allocatedAmount) + newlyAllocatedPaise),
        unallocatedAmount: paiseToNumber(remainingAdvancePaise),
      },
    });
  }

  /**
   * Creates Supplier Payment (Advance, Single Invoice Partial/Full, or Multi-Invoice Settlement).
   */
  async createPayment(dto: CreateSupplierPaymentDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const supplier = await this.prisma.invSupplier.findUnique({ where: { id: dto.supplierId } });
    if (!supplier || supplier.isDeleted) throw new NotFoundException('Supplier not found');

    const grossPaise = toPaise(dto.grossAmount);
    const tdsPaise = toPaise(dto.tdsDeducted || 0);
    const netPaidPaise = grossPaise - tdsPaise;
    if (grossPaise <= 0 || netPaidPaise < 0) {
      throw new BadRequestException('Invalid payment gross or TDS amount.');
    }

    const allocs = dto.allocations || [];
    const requestedAllocPaise = allocs.reduce((s, a) => s + toPaise(a.allocatedAmount), 0);
    if (requestedAllocPaise > grossPaise) {
      throw new BadRequestException('Total invoice allocations cannot exceed gross payment amount.');
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const apAccId = settings?.defaultApAccountId;
      if (!apAccId) throw new BadRequestException('Accounts Payable control account not configured.');
      const payCoaId = await this.resolvePayAccountId(tx, dto, settings);

      const paymentNumber = await this.nextSequence(
        tx,
        'finSupplierPayment',
        'paymentNumber',
        settings?.payablePaymentPrefix || 'SPAY-',
      );
      const actorId = user?.id ?? user?.userId ?? null;

      const canPost =
        Boolean(dto.postImmediately) &&
        hasFinPermission(user, 'fin.ap:post') &&
        !settings?.requirePaymentApproval;

      let postedJournal: any = null;
      if (canPost) {
        const lines: JournalLineInput[] = [
          {
            accountId: apAccId,
            branchId: dto.branchId || null,
            description: `${dto.isAdvance ? 'Advance Payment' : 'Supplier Payment'} ${paymentNumber} - ${supplier.supplierName}`,
            debitAmount: paiseToNumber(grossPaise),
            creditAmount: 0,
            partyType: 'SUPPLIER',
            partyId: supplier.id,
            partyName: supplier.supplierName,
          },
        ];
        if (tdsPaise > 0) {
          if (!settings?.defaultTdsPayableAccountId) {
            throw new BadRequestException('TDS Payable control account not configured.');
          }
          lines.push({
            accountId: settings.defaultTdsPayableAccountId,
            branchId: dto.branchId || null,
            description: `TDS (${dto.tdsSection || 'Payment'}) - ${paymentNumber}`,
            debitAmount: 0,
            creditAmount: paiseToNumber(tdsPaise),
            taxComponent: 'TDS',
          });
        }
        if (netPaidPaise > 0) {
          lines.push({
            accountId: payCoaId,
            branchId: dto.branchId || null,
            description: `${dto.paymentMode} payment ${paymentNumber} (${dto.referenceNumber || ''})`,
            debitAmount: 0,
            creditAmount: paiseToNumber(netPaidPaise),
          });
        }

        postedJournal = await this.postingHelper.createJournal(tx, {
          journalDate: new Date(dto.paymentDate),
          voucherType: 'PAYMENT',
          narration: dto.narration || `Supplier Payment ${paymentNumber} • ${supplier.supplierName}`,
          referenceNumber: dto.referenceNumber || dto.chequeNumber || paymentNumber,
          sourceModule: 'AP_PAYMENT',
          sourceDocumentId: paymentNumber,
          branchId: dto.branchId,
          lines,
          postImmediately: true,
          user,
          workspaceId,
        });
      }

      const payment = await tx.finSupplierPayment.create({
        data: {
          paymentNumber,
          supplierId: supplier.id,
          paymentDate: new Date(dto.paymentDate),
          paymentMode: dto.paymentMode,
          bankAccountId: dto.bankAccountId || null,
          cashAccountId: dto.cashAccountId || null,
          isAdvance: Boolean(dto.isAdvance) || allocs.length === 0,
          grossAmount: paiseToNumber(grossPaise),
          tdsSection: dto.tdsSection || null,
          tdsDeducted: paiseToNumber(tdsPaise),
          netPaidAmount: paiseToNumber(netPaidPaise),
          allocatedAmount: 0,
          unallocatedAmount: paiseToNumber(grossPaise),
          referenceNumber: dto.referenceNumber || null,
          chequeNumber: dto.chequeNumber || null,
          chequeDate: dto.chequeDate ? new Date(dto.chequeDate) : null,
          narration: dto.narration || null,
          branchId: dto.branchId || null,
          journalId: postedJournal?.id ?? null,
          status: canPost ? 'POSTED' : 'PENDING_APPROVAL',
          postedBy: canPost ? actorId : null,
          postedAt: canPost ? new Date() : null,
          createdBy: actorId,
          updatedBy: actorId,
          workspaceId,
        },
      });

      if (allocs.length > 0) {
        if (canPost) {
          await this.applyPaymentAllocationsTx(tx, payment, allocs, actorId);
        } else {
          // Record planned allocations in FinPaymentAllocation without mutating invoice balances until approved/posted
          for (const a of allocs) {
            await tx.finPaymentAllocation.create({
              data: {
                paymentId: payment.id,
                payableId: a.payableId,
                allocatedAmount: paiseToNumber(toPaise(a.allocatedAmount)),
                createdBy: actorId,
              },
            });
          }
        }
      }

      await this.auditHelper.logFinancialEvent({
        action: canPost ? 'POST_PAYMENT' : 'CREATE_PAYMENT',
        transactionType: 'SUPPLIER_PAYMENT',
        transactionNumber: payment.paymentNumber,
        entityId: payment.id,
        user,
        workspaceId,
        updatedValues: {
          supplierName: supplier.supplierName,
          grossAmount: payment.grossAmount,
          tdsDeducted: payment.tdsDeducted,
          netPaidAmount: payment.netPaidAmount,
          status: payment.status,
        },
        tx,
      });

      return tx.finSupplierPayment.findUnique({
        where: { id: payment.id },
        include: { supplier: true, journal: true, allocations: { include: { payable: true } } },
      });
    });
  }

  async approveAndPostPayment(paymentId: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.finSupplierPayment.findUnique({
        where: { id: paymentId },
        include: { supplier: true, allocations: true },
      });
      if (!payment) throw new NotFoundException('Supplier payment not found');
      if (payment.status === 'POSTED' || payment.status === 'REVERSED') {
        throw new BadRequestException(`Payment '${payment.paymentNumber}' is already ${payment.status}.`);
      }

      const settings = await tx.finSettings.findFirst({ where: { workspaceId: payment.workspaceId ?? null } });
      const actorId = user?.id ?? user?.userId ?? null;
      if (settings?.enforceMakerChecker && payment.createdBy && actorId && payment.createdBy === actorId) {
        throw new BadRequestException('Maker-Checker control: Payment creator cannot self-approve.');
      }

      const apAccId = settings?.defaultApAccountId;
      if (!apAccId) throw new BadRequestException('Accounts Payable control account not configured.');
      const payCoaId = await this.resolvePayAccountId(tx, payment, settings);

      const grossPaise = toPaise(payment.grossAmount);
      const tdsPaise = toPaise(payment.tdsDeducted);
      const netPaise = toPaise(payment.netPaidAmount);

      const lines: JournalLineInput[] = [
        {
          accountId: apAccId,
          branchId: payment.branchId || null,
          description: `Supplier Payment ${payment.paymentNumber} - ${payment.supplier.supplierName}`,
          debitAmount: paiseToNumber(grossPaise),
          creditAmount: 0,
          partyType: 'SUPPLIER',
          partyId: payment.supplierId,
          partyName: payment.supplier.supplierName,
        },
      ];
      if (tdsPaise > 0) {
        if (!settings?.defaultTdsPayableAccountId) {
          throw new BadRequestException('TDS Payable control account not configured.');
        }
        lines.push({
          accountId: settings.defaultTdsPayableAccountId,
          description: `TDS (${payment.tdsSection || 'Payment'}) - ${payment.paymentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(tdsPaise),
          taxComponent: 'TDS',
        });
      }
      if (netPaise > 0) {
        lines.push({
          accountId: payCoaId,
          description: `${payment.paymentMode} payment ${payment.paymentNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(netPaise),
        });
      }

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: payment.paymentDate,
        voucherType: 'PAYMENT',
        narration: payment.narration || `Supplier Payment ${payment.paymentNumber} • ${payment.supplier.supplierName}`,
        referenceNumber: payment.referenceNumber || payment.chequeNumber || payment.paymentNumber,
        sourceModule: 'AP_PAYMENT',
        sourceDocumentId: payment.paymentNumber,
        branchId: payment.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId: payment.workspaceId,
      });

      // Settle planned allocations if created at draft stage
      const planned = [...(payment.allocations || [])];
      if (planned.length > 0) {
        await tx.finPaymentAllocation.deleteMany({ where: { paymentId: payment.id } });
        await this.applyPaymentAllocationsTx(
          tx,
          payment,
          planned.map((p: any) => ({ payableId: p.payableId, allocatedAmount: Number(p.allocatedAmount) })),
          actorId,
        );
      }

      const updated = await tx.finSupplierPayment.update({
        where: { id: payment.id },
        data: {
          status: 'POSTED',
          journalId: journal.id,
          approvedBy: actorId,
          approvedAt: new Date(),
          postedBy: actorId,
          postedAt: new Date(),
          updatedBy: actorId,
        },
        include: { supplier: true, journal: true, allocations: { include: { payable: true } } },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'APPROVE_AND_POST_PAYMENT',
        transactionType: 'SUPPLIER_PAYMENT',
        transactionNumber: updated.paymentNumber,
        entityId: updated.id,
        user,
        updatedValues: { status: 'POSTED', journalNumber: journal.journalNumber },
        tx,
      });

      return updated;
    });
  }

  async allocateAdvancePayment(paymentId: string, dto: AllocateSupplierAdvanceDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.finSupplierPayment.findUnique({ where: { id: paymentId } });
      if (!payment) throw new NotFoundException('Supplier payment not found');
      if (payment.status !== 'POSTED') {
        throw new BadRequestException('Only POSTED payments/advances can be allocated against bills.');
      }

      const actorId = user?.id ?? user?.userId ?? null;
      await this.applyPaymentAllocationsTx(tx, payment, dto.allocations, actorId);

      await this.auditHelper.logFinancialEvent({
        action: 'ALLOCATE_PAYMENT',
        transactionType: 'SUPPLIER_PAYMENT',
        transactionNumber: payment.paymentNumber,
        entityId: payment.id,
        user,
        updatedValues: { allocations: dto.allocations },
        tx,
      });

      return tx.finSupplierPayment.findUnique({
        where: { id: payment.id },
        include: { supplier: true, allocations: { include: { payable: true } } },
      });
    });
  }

  async reversePayment(paymentId: string, dto: ReverseApPaymentDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.finSupplierPayment.findUnique({
        where: { id: paymentId },
        include: { allocations: true },
      });
      if (!payment) throw new NotFoundException('Supplier payment not found');
      if (payment.status !== 'POSTED' || !payment.journalId) {
        throw new BadRequestException('Only POSTED payments can be reversed.');
      }

      const rev = await this.postingHelper.reversePostedJournal(
        tx,
        payment.journalId,
        dto.reason,
        user,
      );

      // Restore allocated payable balances
      for (const a of payment.allocations) {
        const payable = await tx.finPayable.findUnique({ where: { id: a.payableId } });
        if (!payable) continue;
        const allocPaise = toPaise(a.allocatedAmount);
        const nextPaid = Math.max(0, toPaise(payable.paidAmount) - allocPaise);
        const nextBal = toPaise(payable.balanceAmount) + allocPaise;
        await tx.finPayable.update({
          where: { id: payable.id },
          data: {
            paidAmount: paiseToNumber(nextPaid),
            balanceAmount: paiseToNumber(nextBal),
            status: nextPaid === 0 ? 'OPEN' : 'PARTIAL',
          },
        });
        if (payable.purchaseInvoiceId) {
          await tx.invPurchaseInvoice.update({
            where: { id: payable.purchaseInvoiceId },
            data: { paymentStatus: nextPaid === 0 ? 'UNPAID' : 'PARTIAL' },
          });
        }
      }

      const updated = await tx.finSupplierPayment.update({
        where: { id: payment.id },
        data: {
          status: 'REVERSED',
          allocatedAmount: 0,
          unallocatedAmount: 0,
          updatedBy: user?.id ?? user?.userId ?? null,
        },
      });

      return { payment: updated, reversalJournal: rev.reversalJournal };
    });
  }

  /**
   * Standard Accounts Payable Ageing Report (Current, 1-30, 31-60, 61-90, 90+ Days).
   */
  async getPayableAgeing(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const asOf = query?.asOfDate ? new Date(query.asOfDate) : new Date();
    const openBills = await this.prisma.finPayable.findMany({
      where: {
        documentType: { not: 'SUPPLIER_CREDIT_NOTE' },
        status: { in: ['OPEN', 'PARTIAL'] },
        ...(query?.supplierId ? { supplierId: query.supplierId } : {}),
      },
      include: {
        supplier: { select: { id: true, supplierCode: true, supplierName: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    const bucketMap = new Map<string, any>();
    for (const b of openBills) {
      const balPaise = toPaise(b.balanceAmount);
      if (balPaise <= 0) continue;

      const cur = bucketMap.get(b.supplierId) || {
        supplierId: b.supplierId,
        supplierCode: b.supplier?.supplierCode,
        supplierName: b.supplier?.supplierName,
        currentPaise: 0,
        d1_30Paise: 0,
        d31_60Paise: 0,
        d61_90Paise: 0,
        d90PlusPaise: 0,
        totalPaise: 0,
      };

      const due = b.dueDate ? new Date(b.dueDate).getTime() : new Date(b.documentDate).getTime();
      const daysPastDue = Math.floor((asOf.getTime() - due) / 86400000);

      if (daysPastDue <= 0) cur.currentPaise += balPaise;
      else if (daysPastDue <= 30) cur.d1_30Paise += balPaise;
      else if (daysPastDue <= 60) cur.d31_60Paise += balPaise;
      else if (daysPastDue <= 90) cur.d61_90Paise += balPaise;
      else cur.d90PlusPaise += balPaise;

      cur.totalPaise += balPaise;
      bucketMap.set(b.supplierId, cur);
    }

    const rows = Array.from(bucketMap.values()).map((r) => ({
      supplierId: r.supplierId,
      supplierCode: r.supplierCode,
      supplierName: r.supplierName,
      current: paiseToNumber(r.currentPaise),
      days1to30: paiseToNumber(r.d1_30Paise),
      days31to60: paiseToNumber(r.d31_60Paise),
      days61to90: paiseToNumber(r.d61_90Paise),
      days90Plus: paiseToNumber(r.d90PlusPaise),
      totalOutstanding: paiseToNumber(r.totalPaise),
    }));

    return { asOfDate: asOf.toISOString(), rows };
  }
}
