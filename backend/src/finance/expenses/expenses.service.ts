import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  addPaise,
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  JournalLineInput,
  paiseToNumber,
  subPaise,
  toPaise,
} from '../common';
import {
  ApprovePostExpenseDto,
  CreateExpenseClaimDto,
  CreateExpenseDto,
  ReimburseClaimDto,
  UpsertExpenseCategoryDto,
} from './dto/expenses.dto';

const DEFAULT_EXPENSE_CATEGORIES = [
  { code: 'EXP-RENT', name: 'Office & Premises Rent', coaCode: '5300', defaultGstRate: 18 },
  { code: 'EXP-ELEC', name: 'Electricity & Utilities', coaCode: '5310', defaultGstRate: 0 },
  { code: 'EXP-INTERNET', name: 'Internet & Telecom', coaCode: '5320', defaultGstRate: 18 },
  { code: 'EXP-TRAVEL', name: 'Travel & Conveyance', coaCode: '5330', defaultGstRate: 5 },
  { code: 'EXP-OFFICE', name: 'Office Supplies & Stationery', coaCode: '5320', defaultGstRate: 18 },
  { code: 'EXP-MAINT', name: 'Repairs & Maintenance', coaCode: '5320', defaultGstRate: 18 },
  { code: 'EXP-PROF', name: 'Professional & Legal Fees', coaCode: '5320', defaultGstRate: 18 },
  { code: 'EXP-MKTG', name: 'Marketing & Promotion', coaCode: '5320', defaultGstRate: 18 },
];

@Injectable()
export class FinExpensesService {
  private seeded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private async ensureDefaultCategories(workspaceId?: string | null) {
    if (this.seeded) return;
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    const count = await this.prisma.finExpenseCategory.count();
    if (count === 0) {
      const coas = await this.prisma.finChartOfAccount.findMany({
        select: { id: true, code: true },
      });
      const coaMap = new Map(coas.map((c: any) => [c.code, c.id]));
      for (const c of DEFAULT_EXPENSE_CATEGORIES) {
        await this.prisma.finExpenseCategory.upsert({
          where: { code: c.code },
          update: {},
          create: {
            code: c.code,
            name: c.name,
            coaAccountId: coaMap.get(c.coaCode) || coaMap.get('5320') || null,
            defaultGstRate: c.defaultGstRate,
            workspaceId: workspaceId ?? null,
          },
        });
      }
    }
    this.seeded = true;
  }

  private async nextSeq(
    tx: any,
    delegate: 'finExpense' | 'finExpenseClaim',
    field: 'expenseNumber' | 'claimNumber',
    prefix: string,
  ) {
    const yr = new Date().getUTCFullYear();
    const count = await tx[delegate].count();
    for (let i = 1; i <= 15; i++) {
      const cand = `${prefix}${yr}-${String(count + i).padStart(4, '0')}`;
      const existing = await tx[delegate].findUnique({ where: { [field]: cand }, select: { id: true } });
      if (!existing) return cand;
    }
    return `${prefix}${yr}-${Date.now().toString().slice(-6)}`;
  }

  private computeNextDueDate(base: Date, freq?: string | null): Date {
    const dt = new Date(base);
    if (freq === 'YEARLY') dt.setUTCFullYear(dt.getUTCFullYear() + 1);
    else if (freq === 'QUARTERLY') dt.setUTCMonth(dt.getUTCMonth() + 3);
    else dt.setUTCMonth(dt.getUTCMonth() + 1);
    return dt;
  }

  private async enforceMakerChecker(tx: any, entityType: string, createdBy?: string | null, user?: any) {
    const actorId = user?.id ?? user?.userId ?? null;
    const rule = await tx.finApprovalWorkflowRule.findUnique({ where: { entityType } });
    const settings = await tx.finSettings.findFirst();
    const enforce = rule ? rule.enforceMakerCheck && rule.isActive : Boolean(settings?.enforceMakerChecker);
    if (enforce && createdBy && actorId && createdBy === actorId) {
      throw new ForbiddenException(
        `Maker-Checker control: Creator cannot approve their own ${entityType} record.`,
      );
    }
  }

  // ---- CATEGORIES ----

  async listCategories(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultCategories(ws);
    const data = await this.prisma.finExpenseCategory.findMany({
      include: { coaAccount: { select: { id: true, code: true, name: true } } },
      orderBy: { name: 'asc' },
    });
    return { data };
  }

  async upsertCategory(dto: UpsertExpenseCategoryDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const saved = await this.prisma.finExpenseCategory.upsert({
      where: { code },
      update: {
        name: dto.name.trim(),
        coaAccountId: dto.coaAccountId ?? undefined,
        defaultGstRate: dto.defaultGstRate ?? 0,
        description: dto.description || null,
        isActive: dto.isActive ?? true,
      },
      create: {
        code,
        name: dto.name.trim(),
        coaAccountId: dto.coaAccountId || null,
        defaultGstRate: dto.defaultGstRate ?? 0,
        description: dto.description || null,
        isActive: dto.isActive ?? true,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
    return saved;
  }

  // ---- EXPENSE ENTRIES & RECURRING ----

  async listExpenses(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.categoryId) where.categoryId = query.categoryId;
    if (query?.branchId) where.branchId = query.branchId;
    if (query?.departmentId) where.departmentId = query.departmentId;
    if (query?.isRecurring === 'true') where.isRecurring = true;

    const data = await this.prisma.finExpense.findMany({
      where,
      include: {
        category: { select: { id: true, code: true, name: true } },
        coaAccount: { select: { id: true, code: true, name: true } },
        branch: { select: { id: true, code: true, name: true } },
        department: { select: { id: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async createExpense(dto: CreateExpenseDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultCategories(ws);

    const cat = await this.prisma.finExpenseCategory.findUnique({ where: { id: dto.categoryId } });
    if (!cat) throw new NotFoundException('Expense category not found');

    const amtPaise = toPaise(dto.amount);
    const gstPaise = toPaise(dto.gstAmount || 0);
    const tdsPaise = toPaise(dto.tdsAmount || 0);
    const netPaise = subPaise(addPaise(amtPaise, gstPaise), tdsPaise);
    if (netPaise <= 0) {
      throw new BadRequestException('Net payable expense must be greater than zero.');
    }

    const expDate = new Date(dto.expenseDate);
    const submitForApproval = dto.submitForApproval ?? true;
    const status = submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT';
    const actorId = user?.id ?? user?.userId ?? null;

    return this.prisma.$transaction(async (tx) => {
      const expenseNumber = await this.nextSeq(tx, 'finExpense', 'expenseNumber', 'EXP-');
      const created = await tx.finExpense.create({
        data: {
          expenseNumber,
          expenseDate: expDate,
          categoryId: cat.id,
          coaAccountId: dto.coaAccountId || cat.coaAccountId || null,
          employeeId: dto.employeeId || null,
          departmentId: dto.departmentId || null,
          branchId: dto.branchId || null,
          costCenterId: dto.costCenterId || null,
          amount: paiseToNumber(amtPaise),
          gstAmount: paiseToNumber(gstPaise),
          tdsAmount: paiseToNumber(tdsPaise),
          netPayableAmount: paiseToNumber(netPaise),
          paymentMethod: dto.paymentMethod || 'BANK_TRANSFER',
          description: dto.description.trim(),
          billAttachmentUrl: dto.billAttachmentUrl || null,
          isRecurring: Boolean(dto.isRecurring),
          recurringFrequency: dto.isRecurring ? dto.recurringFrequency || 'MONTHLY' : null,
          nextDueDate: dto.isRecurring
            ? dto.nextDueDate
              ? new Date(dto.nextDueDate)
              : this.computeNextDueDate(expDate, dto.recurringFrequency || 'MONTHLY')
            : null,
          status,
          createdBy: actorId,
          workspaceId: ws,
        },
        include: { category: true },
      });

      if (submitForApproval) {
        await tx.finApprovalRequest.create({
          data: {
            entityType: 'EXPENSE',
            entityId: created.id,
            documentNumber: created.expenseNumber,
            amount: created.netPayableAmount,
            requestedBy: actorId || 'SYSTEM',
            status: 'PENDING',
            workspaceId: ws,
          },
        });
      }

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE_EXPENSE',
        transactionType: 'EXPENSE',
        transactionNumber: created.expenseNumber,
        entityId: created.id,
        user,
        updatedValues: { amount: created.amount, gstAmount: created.gstAmount, netPayable: created.netPayableAmount },
        tx,
      });

      return created;
    });
  }

  async approveAndPostExpense(id: string, dto: ApprovePostExpenseDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const exp = await tx.finExpense.findUnique({ where: { id }, include: { category: true } });
      if (!exp) throw new NotFoundException('Expense record not found');
      if (exp.status === 'POSTED' || exp.status === 'REJECTED') {
        throw new BadRequestException(`Expense '${exp.expenseNumber}' is already ${exp.status}.`);
      }

      await this.enforceMakerChecker(tx, 'EXPENSE', exp.createdBy, user);

      const settings = await tx.finSettings.findFirst({ where: { workspaceId: exp.workspaceId ?? null } });
      const expCoa = exp.coaAccountId || exp.category?.coaAccountId || settings?.defaultPurchaseAccountId;
      if (!expCoa) throw new BadRequestException('Expense COA ledger missing for category.');

      let settlementCoa =
        exp.paymentMethod === 'CASH'
          ? settings?.defaultCashAccountId
          : exp.paymentMethod === 'PAYABLE'
            ? settings?.defaultApAccountId
            : settings?.defaultBankAccountId;

      let bankAcc: any = null;
      if (dto.bankAccountId) {
        bankAcc = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
        if (!bankAcc || bankAcc.isDeleted) throw new NotFoundException('Bank account not found');
        settlementCoa = bankAcc.coaAccountId;
      }
      if (!settlementCoa) throw new BadRequestException('Settlement COA ledger missing in Finance Settings.');

      const amtPaise = toPaise(exp.amount);
      const gstPaise = toPaise(exp.gstAmount);
      const tdsPaise = toPaise(exp.tdsAmount);
      const netPaise = subPaise(addPaise(amtPaise, gstPaise), tdsPaise);

      const lines: JournalLineInput[] = [
        {
          accountId: expCoa,
          branchId: exp.branchId,
          costCenterId: exp.costCenterId,
          description: `${exp.category?.name || 'Expense'}: ${exp.description}`,
          debitAmount: paiseToNumber(amtPaise),
          creditAmount: 0,
        },
      ];

      if (gstPaise > 0) {
        const cgstAcc = settings?.defaultInputCgstAccountId;
        const sgstAcc = settings?.defaultInputSgstAccountId;
        if (!cgstAcc || !sgstAcc) throw new BadRequestException('Input CGST/SGST COA accounts not configured.');
        const cgstP = Math.trunc(gstPaise / 2);
        const sgstP = gstPaise - cgstP;
        lines.push({
          accountId: cgstAcc,
          branchId: exp.branchId,
          description: `Input CGST on ${exp.expenseNumber}`,
          debitAmount: paiseToNumber(cgstP),
          creditAmount: 0,
          taxComponent: 'GST',
        });
        lines.push({
          accountId: sgstAcc,
          branchId: exp.branchId,
          description: `Input SGST on ${exp.expenseNumber}`,
          debitAmount: paiseToNumber(sgstP),
          creditAmount: 0,
          taxComponent: 'GST',
        });
      }

      if (tdsPaise > 0) {
        const tdsPayAcc = settings?.defaultTdsPayableAccountId;
        if (!tdsPayAcc) throw new BadRequestException('TDS Payable COA account not configured.');
        lines.push({
          accountId: tdsPayAcc,
          branchId: exp.branchId,
          description: `TDS Payable on ${exp.expenseNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(tdsPaise),
          taxComponent: 'TDS',
        });
      }

      lines.push({
        accountId: settlementCoa,
        branchId: exp.branchId,
        description: `Settlement (${exp.paymentMethod}) - ${exp.expenseNumber}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(netPaise),
      });

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: exp.expenseDate,
        voucherType: exp.paymentMethod === 'PAYABLE' ? 'JOURNAL' : 'PAYMENT',
        narration: `Expense ${exp.expenseNumber} - ${exp.description}`,
        referenceNumber: exp.expenseNumber,
        sourceModule: 'EXPENSE',
        sourceDocumentId: exp.id,
        branchId: exp.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId: exp.workspaceId,
      });

      const actorId = user?.id ?? user?.userId ?? null;
      if (bankAcc) {
        const nextBal = paiseToNumber(subPaise(toPaise(bankAcc.currentBookBalance), netPaise));
        await tx.finBankAccount.update({ where: { id: bankAcc.id }, data: { currentBookBalance: nextBal } });
        await tx.finBankTransaction.create({
          data: {
            transactionNumber: `BTX-${exp.expenseNumber}`,
            transactionDate: exp.expenseDate,
            bankAccountId: bankAcc.id,
            transactionType: 'SUPPLIER_PAYMENT',
            direction: 'OUTFLOW',
            amount: paiseToNumber(netPaise),
            counterAccountId: expCoa,
            referenceNumber: exp.expenseNumber,
            description: exp.description,
            journalId: journal.id,
            createdBy: actorId,
            workspaceId: exp.workspaceId,
          },
        });
      }

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'EXPENSE', entityId: exp.id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedBy: actorId, reviewedAt: new Date(), remarks: dto.remarks || 'Approved & posted' },
      });

      const updated = await tx.finExpense.update({
        where: { id: exp.id },
        data: {
          status: 'POSTED',
          approvedBy: actorId,
          approvedAt: new Date(),
          journalId: journal.id,
        },
        include: { category: true, journal: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'APPROVE_POST_EXPENSE',
        transactionType: 'EXPENSE',
        transactionNumber: exp.expenseNumber,
        entityId: exp.id,
        user,
        updatedValues: { status: 'POSTED', journalNumber: journal.journalNumber },
        tx,
      });

      return updated;
    });
  }

  async rejectExpense(id: string, reason: string, user?: any) {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason is required.');
    return this.prisma.$transaction(async (tx) => {
      const exp = await tx.finExpense.findUnique({ where: { id } });
      if (!exp) throw new NotFoundException('Expense not found');
      if (exp.status === 'POSTED') throw new BadRequestException('Posted expenses cannot be rejected.');
      const actorId = user?.id ?? user?.userId ?? null;

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'EXPENSE', entityId: id, status: 'PENDING' },
        data: { status: 'REJECTED', reviewedBy: actorId, reviewedAt: new Date(), remarks: reason.trim() },
      });

      return tx.finExpense.update({
        where: { id },
        data: { status: 'REJECTED' },
      });
    });
  }

  async generateRecurringInstance(id: string, user?: any) {
    const template = await this.prisma.finExpense.findUnique({ where: { id } });
    if (!template) throw new NotFoundException('Expense template not found');
    if (!template.isRecurring) throw new BadRequestException('Expense is not marked recurring.');

    const runDate = template.nextDueDate || new Date();
    const nextDate = this.computeNextDueDate(runDate, template.recurringFrequency);

    const nextExp = await this.createExpense(
      {
        expenseDate: runDate.toISOString(),
        categoryId: template.categoryId,
        coaAccountId: template.coaAccountId || undefined,
        employeeId: template.employeeId || undefined,
        departmentId: template.departmentId || undefined,
        branchId: template.branchId || undefined,
        costCenterId: template.costCenterId || undefined,
        amount: Number(template.amount),
        gstAmount: Number(template.gstAmount),
        tdsAmount: Number(template.tdsAmount),
        paymentMethod: template.paymentMethod,
        description: `[Recurring] ${template.description}`,
        isRecurring: false,
        submitForApproval: true,
      },
      user,
    );

    await this.prisma.finExpense.update({
      where: { id: template.id },
      data: { nextDueDate: nextDate },
    });

    return nextExp;
  }

  // ---- EMPLOYEE EXPENSE CLAIMS & HRM SYNC ----

  async syncFromHrmExpenses(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const [hrmRows, existingClaims] = await Promise.all([
      this.prisma.hrmExpense.findMany({ include: { employee: true }, take: 300 }),
      this.prisma.finExpenseClaim.findMany({
        where: { hrmExpenseId: { not: null } },
        select: { hrmExpenseId: true },
      }),
    ]);

    const seen = new Set(existingClaims.map((c: any) => c.hrmExpenseId));
    let syncedCount = 0;

    for (const h of hrmRows) {
      if (seen.has(h.id)) continue;
      const claimNumber = await this.nextSeq(this.prisma, 'finExpenseClaim', 'claimNumber', 'ECLM-');
      const approvalStatus =
        h.status === 'REIMBURSED'
          ? 'REIMBURSED'
          : h.status === 'APPROVED'
            ? 'APPROVED'
            : h.status === 'REJECTED'
              ? 'REJECTED'
              : 'PENDING_APPROVAL';
      const reimbursementStatus =
        h.status === 'REIMBURSED' ? 'PAID' : h.status === 'APPROVED' ? 'SCHEDULED' : 'UNPAID';

      await this.prisma.finExpenseClaim.create({
        data: {
          claimNumber,
          employeeId: h.employeeId,
          hrmExpenseId: h.id,
          claimType: h.category === 'TRAVEL' ? 'TRAVEL' : 'BUSINESS',
          claimDate: h.expenseDate,
          claimedAmount: Number(h.amount),
          advanceAdjustedAmt: 0,
          netRepayableAmount: Number(h.amount),
          description: h.title + (h.notes ? ` - ${h.notes}` : ''),
          receiptUrl: h.receiptUrl || null,
          approvalStatus,
          reimbursementStatus,
          approvedBy: h.approvedBy || null,
          approvedAt: h.approvedAt || null,
          workspaceId: ws,
        },
      });
      syncedCount += 1;
    }

    return { syncedCount };
  }

  async listClaims(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.approvalStatus && query.approvalStatus !== 'ALL') where.approvalStatus = query.approvalStatus;
    if (query?.claimType && query.claimType !== 'ALL') where.claimType = query.claimType;
    if (query?.employeeId) where.employeeId = query.employeeId;

    const data = await this.prisma.finExpenseClaim.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true, departmentId: true, branchId: true },
        },
      },
      orderBy: [{ claimDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async createClaim(dto: CreateExpenseClaimDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const emp = await this.prisma.hrmEmployee.findUnique({ where: { id: dto.employeeId } });
    if (!emp || emp.isDeleted) throw new NotFoundException('HRM Employee not found');

    const claimedP = toPaise(dto.claimedAmount);
    const advP = toPaise(dto.advanceAdjustedAmt || 0);
    const netP = subPaise(claimedP, advP);
    if (netP < 0) {
      throw new BadRequestException('Advance adjustment cannot exceed claimed amount.');
    }
    const actorId = user?.id ?? user?.userId ?? null;

    return this.prisma.$transaction(async (tx) => {
      const claimNumber = await this.nextSeq(tx, 'finExpenseClaim', 'claimNumber', 'ECLM-');
      const created = await tx.finExpenseClaim.create({
        data: {
          claimNumber,
          employeeId: emp.id,
          claimType: dto.claimType || 'BUSINESS',
          claimDate: dto.claimDate ? new Date(dto.claimDate) : new Date(),
          claimedAmount: paiseToNumber(claimedP),
          advanceAdjustedAmt: paiseToNumber(advP),
          netRepayableAmount: paiseToNumber(netP),
          description: dto.description.trim(),
          receiptUrl: dto.receiptUrl || null,
          approvalStatus: 'PENDING_APPROVAL',
          reimbursementStatus: 'UNPAID',
          createdBy: actorId,
          workspaceId: ws,
        },
        include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      });

      await tx.finApprovalRequest.create({
        data: {
          entityType: 'EXPENSE_CLAIM',
          entityId: created.id,
          documentNumber: created.claimNumber,
          amount: created.netRepayableAmount,
          requestedBy: actorId || emp.id,
          status: 'PENDING',
          workspaceId: ws,
        },
      });

      return created;
    });
  }

  async approveClaim(id: string, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.finExpenseClaim.findUnique({ where: { id } });
      if (!claim) throw new NotFoundException('Expense claim not found');
      if (claim.approvalStatus !== 'PENDING_APPROVAL' && claim.approvalStatus !== 'DRAFT') {
        throw new BadRequestException(`Claim '${claim.claimNumber}' is already ${claim.approvalStatus}.`);
      }

      await this.enforceMakerChecker(tx, 'EXPENSE_CLAIM', claim.createdBy, user);
      const actorId = user?.id ?? user?.userId ?? null;

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'EXPENSE_CLAIM', entityId: id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedBy: actorId, reviewedAt: new Date() },
      });

      if (claim.hrmExpenseId) {
        await tx.hrmExpense.update({
          where: { id: claim.hrmExpenseId },
          data: { status: 'APPROVED', approvedBy: actorId, approvedAt: new Date() },
        });
      }

      return tx.finExpenseClaim.update({
        where: { id },
        data: {
          approvalStatus: 'APPROVED',
          reimbursementStatus: 'SCHEDULED',
          approvedBy: actorId,
          approvedAt: new Date(),
        },
      });
    });
  }

  async rejectClaim(id: string, reason: string, user?: any) {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason required.');
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.finExpenseClaim.findUnique({ where: { id } });
      if (!claim) throw new NotFoundException('Expense claim not found');
      const actorId = user?.id ?? user?.userId ?? null;

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'EXPENSE_CLAIM', entityId: id, status: 'PENDING' },
        data: { status: 'REJECTED', reviewedBy: actorId, reviewedAt: new Date(), remarks: reason.trim() },
      });
      if (claim.hrmExpenseId) {
        await tx.hrmExpense.update({ where: { id: claim.hrmExpenseId }, data: { status: 'REJECTED' } });
      }
      return tx.finExpenseClaim.update({
        where: { id },
        data: { approvalStatus: 'REJECTED' },
      });
    });
  }

  async reimburseClaim(id: string, dto: ReimburseClaimDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.finExpenseClaim.findUnique({
        where: { id },
        include: { employee: true },
      });
      if (!claim) throw new NotFoundException('Expense claim not found');
      if (claim.approvalStatus !== 'APPROVED') {
        throw new BadRequestException('Only APPROVED claims can be reimbursed.');
      }

      const settings = await tx.finSettings.findFirst({ where: { workspaceId: claim.workspaceId ?? null } });
      const coas = await tx.finChartOfAccount.findMany({ select: { id: true, code: true } });
      const coaByCode = new Map(coas.map((c: any) => [c.code, c.id]));

      const travelOrOfficeExpAcc =
        (claim.claimType === 'TRAVEL' ? coaByCode.get('5330') : coaByCode.get('5320')) ||
        settings?.defaultPurchaseAccountId;
      let bankCoa = settings?.defaultBankAccountId;
      let bankAcc: any = null;

      if (dto.bankAccountId) {
        bankAcc = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
        if (!bankAcc || bankAcc.isDeleted) throw new NotFoundException('Bank account not found');
        bankCoa = bankAcc.coaAccountId;
      }

      if (!travelOrOfficeExpAcc || !bankCoa) {
        throw new BadRequestException('Expense/Bank COA accounts not configured in Finance Settings.');
      }

      const payDate = dto.paymentDate ? new Date(dto.paymentDate) : new Date();
      const claimedP = toPaise(claim.claimedAmount);
      const advP = toPaise(claim.advanceAdjustedAmt);
      const netP = subPaise(claimedP, advP);

      const empName = claim.employee
        ? `${claim.employee.firstName} ${claim.employee.lastName}`
        : claim.employeeId;

      const lines: JournalLineInput[] = [
        {
          accountId: travelOrOfficeExpAcc,
          branchId: claim.employee?.branchId || null,
          description: `Employee expense reimbursement (${claim.claimNumber}) - ${empName}`,
          debitAmount: paiseToNumber(claimedP),
          creditAmount: 0,
        },
      ];
      if (advP > 0) {
        const advRecAcc = settings?.defaultArAccountId || bankCoa;
        lines.push({
          accountId: advRecAcc,
          description: `Advance adjusted against claim ${claim.claimNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(advP),
        });
      }
      if (netP > 0) {
        lines.push({
          accountId: bankCoa,
          description: `Bank reimbursement paid to ${empName}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(netP),
        });
      }

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: payDate,
        voucherType: 'PAYMENT',
        narration: `Reimbursement ${claim.claimNumber} to ${empName}`,
        referenceNumber: claim.claimNumber,
        sourceModule: 'EXPENSE_CLAIM',
        sourceDocumentId: claim.id,
        branchId: claim.employee?.branchId || null,
        lines,
        postImmediately: true,
        user,
        workspaceId: claim.workspaceId,
      });

      const actorId = user?.id ?? user?.userId ?? null;
      if (bankAcc && netP > 0) {
        const nextBal = paiseToNumber(subPaise(toPaise(bankAcc.currentBookBalance), netP));
        await tx.finBankAccount.update({ where: { id: bankAcc.id }, data: { currentBookBalance: nextBal } });
        await tx.finBankTransaction.create({
          data: {
            transactionNumber: `BTX-${claim.claimNumber}`,
            transactionDate: payDate,
            bankAccountId: bankAcc.id,
            transactionType: 'SALARY_PAYMENT',
            direction: 'OUTFLOW',
            amount: paiseToNumber(netP),
            counterAccountId: travelOrOfficeExpAcc,
            referenceNumber: claim.claimNumber,
            description: `Reimbursement to ${empName}`,
            journalId: journal.id,
            createdBy: actorId,
            workspaceId: claim.workspaceId,
          },
        });
      }

      if (claim.hrmExpenseId) {
        await tx.hrmExpense.update({
          where: { id: claim.hrmExpenseId },
          data: { status: 'REIMBURSED' },
        });
      }

      const updated = await tx.finExpenseClaim.update({
        where: { id: claim.id },
        data: {
          approvalStatus: 'REIMBURSED',
          reimbursementStatus: 'PAID',
          reimbursedAt: payDate,
          journalId: journal.id,
        },
        include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } } },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'REIMBURSE_EXPENSE_CLAIM',
        transactionType: 'EXPENSE_CLAIM',
        transactionNumber: claim.claimNumber,
        entityId: claim.id,
        user,
        updatedValues: { netRepayableAmount: updated.netRepayableAmount, journalNumber: journal.journalNumber },
        tx,
      });

      return updated;
    });
  }

  // ---- EXPENSE REPORT ----

  async getExpenseReport(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const [expenses, claims] = await Promise.all([
      this.prisma.finExpense.findMany({
        include: {
          category: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.finExpenseClaim.findMany(),
    ]);

    const postedExpenses = expenses.filter((e: any) => e.status === 'POSTED');
    const pendingApprovals =
      expenses.filter((e: any) => e.status === 'PENDING_APPROVAL').length +
      claims.filter((c: any) => c.approvalStatus === 'PENDING_APPROVAL').length;

    const totalExpenseAmt = paiseToNumber(postedExpenses.reduce((s: number, e: any) => s + toPaise(e.amount), 0));
    const totalGstInput = paiseToNumber(postedExpenses.reduce((s: number, e: any) => s + toPaise(e.gstAmount), 0));
    const totalReimbursedClaims = paiseToNumber(
      claims.filter((c: any) => c.approvalStatus === 'REIMBURSED').reduce((s: number, c: any) => s + toPaise(c.netRepayableAmount), 0),
    );
    const travelTotal = paiseToNumber(
      claims.filter((c: any) => c.claimType === 'TRAVEL').reduce((s: number, c: any) => s + toPaise(c.claimedAmount), 0),
    );

    const byCatMap = new Map<string, { category: string; count: number; amountPaise: number; gstPaise: number }>();
    for (const e of expenses) {
      const key = e.category?.name || 'Uncategorized';
      const curr = byCatMap.get(key) || { category: key, count: 0, amountPaise: 0, gstPaise: 0 };
      curr.count += 1;
      curr.amountPaise += toPaise(e.amount);
      curr.gstPaise += toPaise(e.gstAmount);
      byCatMap.set(key, curr);
    }

    return {
      kpis: {
        totalPostedExpenses: totalExpenseAmt,
        totalInputGstOnExpenses: totalGstInput,
        totalReimbursedClaims,
        travelExpensesTotal: travelTotal,
        pendingApprovals,
        recurringTemplates: expenses.filter((e: any) => e.isRecurring).length,
      },
      byCategory: Array.from(byCatMap.values()).map((r) => ({
        category: r.category,
        count: r.count,
        amount: paiseToNumber(r.amountPaise),
        gstAmount: paiseToNumber(r.gstPaise),
      })),
    };
  }
}
