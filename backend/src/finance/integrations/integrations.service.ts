import {
  BadRequestException,
  ConflictException,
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
  PostInventoryCogsDto,
  PostPayrollRunToFinanceDto,
  RecordPayrollPaymentDto,
} from './dto/integrations.dto';

@Injectable()
export class FinIntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  // ---- UNIFIED OVERVIEW ----

  async getOverview(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const [
      payrollRuns,
      purInvoices,
      purPayables,
      saleInvoices,
      saleReceivables,
      purReturns,
      saleReturns,
      stockAdjs,
      integrationJournals,
    ] = await Promise.all([
      this.prisma.hrmPayrollRun.findMany({ where: { isDeleted: false }, take: 100 }),
      this.prisma.invPurchaseInvoice.count(),
      this.prisma.finPayable.count({ where: { purchaseInvoiceId: { not: null }, status: { not: 'CANCELLED' } } }),
      this.prisma.invSalesInvoice.count(),
      this.prisma.finReceivable.count({ where: { salesInvoiceId: { not: null }, status: { not: 'CANCELLED' } } }),
      this.prisma.invPurchaseReturn.count({ where: { status: 'APPROVED_POSTED' } }),
      this.prisma.invSalesReturn.count({ where: { status: 'ACCEPTED_POSTED' } }),
      this.prisma.invStockAdjustment.count({ where: { status: 'APPROVED_POSTED' } }),
      this.prisma.finJournal.findMany({
        where: {
          sourceModule: {
            in: [
              'HRM_PAYROLL_RUN',
              'HRM_PAYROLL_PAYMENT',
              'INV_PURCHASE_RETURN',
              'INV_SALES_RETURN',
              'INV_STOCK_ADJUSTMENT',
              'INV_COGS_BATCH',
            ],
          },
          status: { not: 'CANCELLED' },
        },
        select: { id: true, sourceModule: true, sourceDocumentId: true, journalNumber: true },
      }),
    ]);

    const postedPayrollIds = new Set(
      integrationJournals.filter((j: any) => j.sourceModule === 'HRM_PAYROLL_RUN').map((j: any) => j.sourceDocumentId),
    );
    const paidPayrollIds = new Set(
      integrationJournals.filter((j: any) => j.sourceModule === 'HRM_PAYROLL_PAYMENT').map((j: any) => j.sourceDocumentId),
    );

    const approvedRuns = payrollRuns.filter((r: any) => ['APPROVED', 'LOCKED', 'PAID'].includes(r.status));
    const valuation = await this.getInventoryValuationReconciliation(user);

    return {
      hrmPayroll: {
        totalRuns: payrollRuns.length,
        approvedOrLockedRuns: approvedRuns.length,
        postedRunsCount: postedPayrollIds.size,
        pendingPayrollPostingCount: approvedRuns.filter((r: any) => !postedPayrollIds.has(r.id)).length,
        paidViaFinanceCount: paidPayrollIds.size,
      },
      inventory: {
        purchaseInvoicesTotal: purInvoices,
        purchaseInvoicesPostedToAp: purPayables,
        salesInvoicesTotal: saleInvoices,
        salesInvoicesPostedToAr: saleReceivables,
        approvedPurchaseReturns: purReturns,
        acceptedSalesReturns: saleReturns,
        approvedStockAdjustments: stockAdjs,
        valuationMethod: valuation.valuationMethod,
        inventorySubledgerValue: valuation.subledgerTotalValue,
        inventoryGlBalance: valuation.glInventoryBalance,
        valuationVariance: valuation.varianceAmount,
      },
    };
  }

  // ---- HRM PAYROLL -> FINANCE ACCOUNTING INTEGRATION ----

  async listPayrollRuns(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const [runs, journals] = await Promise.all([
      this.prisma.hrmPayrollRun.findMany({
        where: { isDeleted: false },
        include: {
          branch: { select: { id: true, code: true, name: true } },
          payslips: {
            select: {
              id: true,
              advanceRecovery: true,
              loanRecovery: true,
              otherDeductions: true,
              paymentStatus: true,
            },
          },
        },
        orderBy: [{ year: 'desc' }, { monthNumber: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
      this.prisma.finJournal.findMany({
        where: {
          sourceModule: { in: ['HRM_PAYROLL_RUN', 'HRM_PAYROLL_PAYMENT'] },
          status: { in: ['POSTED', 'APPROVED', 'DRAFT', 'PENDING_APPROVAL'] },
        },
        select: { id: true, journalNumber: true, sourceModule: true, sourceDocumentId: true, status: true },
      }),
    ]);

    const liabByRun = new Map(
      journals.filter((j: any) => j.sourceModule === 'HRM_PAYROLL_RUN').map((j: any) => [j.sourceDocumentId, j]),
    );
    const payByRun = new Map(
      journals.filter((j: any) => j.sourceModule === 'HRM_PAYROLL_PAYMENT').map((j: any) => [j.sourceDocumentId, j]),
    );

    const data = runs.map((r: any) => {
      const advRecovery = paiseToNumber(
        (r.payslips || []).reduce((s: number, p: any) => addPaise(s, toPaise(p.advanceRecovery), toPaise(p.loanRecovery)), 0),
      );
      return {
        ...r,
        advanceAndLoanRecoveryTotal: advRecovery,
        liabilityJournal: liabByRun.get(r.id) || null,
        paymentJournal: payByRun.get(r.id) || null,
      };
    });

    return { data };
  }

  async postPayrollRunToFinance(runId: string, dto: PostPayrollRunToFinanceDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const run = await this.prisma.hrmPayrollRun.findUnique({
      where: { id: runId },
      include: {
        branch: true,
        payslips: true,
      },
    });
    if (!run || run.isDeleted) throw new NotFoundException('HRM Payroll Run not found');
    if (!['APPROVED', 'LOCKED', 'PAID'].includes(run.status)) {
      throw new BadRequestException(
        `Payroll Run '${run.month}' must be APPROVED or LOCKED in HRM before posting to Finance GL (current status: ${run.status}).`,
      );
    }

    const existing = await this.prisma.finJournal.findFirst({
      where: {
        sourceModule: 'HRM_PAYROLL_RUN',
        sourceDocumentId: run.id,
        status: { not: 'CANCELLED' },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Payroll Run '${run.month}' is already posted to GL as '${existing.journalNumber}'.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const salaryExpAcc = settings?.defaultSalaryExpenseAccountId;
      const empStatExpAcc = settings?.defaultEmployerStatAccountId || salaryExpAcc;
      const salaryPayAcc = settings?.defaultSalaryPayableAccountId;
      const statPayAcc = settings?.defaultStatPayableAccountId;
      const tdsPayAcc = settings?.defaultTdsPayableAccountId;
      const recoveryAcc = dto.advanceRecoveryAccountId || settings?.defaultArAccountId;
      const roundOffAcc = settings?.defaultRoundOffAccountId || salaryExpAcc;

      if (!salaryExpAcc || !salaryPayAcc || !statPayAcc) {
        throw new BadRequestException(
          'Salary Expense, Salary Payable, and Statutory Payable control accounts must be configured in Finance Settings.',
        );
      }

      const grossP = toPaise(run.totalGross);
      const employerStatP = toPaise(run.totalEmployerContributions);
      const netP = toPaise(run.totalNet);
      const tdsP = toPaise(run.totalTds);
      const eeStatutoryP = addPaise(
        toPaise(run.totalEmployeePf),
        toPaise(run.totalEmployeeEsi),
        toPaise(run.totalPt),
        toPaise(run.totalLwf),
      );
      const vpfAndAdminP = (run.payslips || []).reduce(
        (s: number, p: any) => addPaise(s, toPaise(p.vpfAmount)),
        0,
      );
      const totalStatPayableP = addPaise(eeStatutoryP, vpfAndAdminP, employerStatP);

      const advLoanRecoveryP = (run.payslips || []).reduce(
        (s: number, p: any) => addPaise(s, toPaise(p.advanceRecovery), toPaise(p.loanRecovery)),
        0,
      );

      const totalDebitsP = addPaise(grossP, employerStatP);
      const expectedCoreCreditsP = addPaise(netP, totalStatPayableP, tdsP, advLoanRecoveryP);
      const residualP = subPaise(totalDebitsP, expectedCoreCreditsP);

      const lines: JournalLineInput[] = [];
      if (grossP > 0) {
        lines.push({
          accountId: salaryExpAcc,
          branchId: run.branchId || null,
          description: `Gross Salary Expenses (${run.month}, ${run.employeeCount} employees)`,
          debitAmount: paiseToNumber(grossP),
          creditAmount: 0,
        });
      }
      if (employerStatP > 0 && empStatExpAcc) {
        lines.push({
          accountId: empStatExpAcc,
          branchId: run.branchId || null,
          description: `Employer EPF/EPS/EDLI/ESI/LWF Contributions (${run.month})`,
          debitAmount: paiseToNumber(employerStatP),
          creditAmount: 0,
        });
      }
      if (netP > 0) {
        lines.push({
          accountId: salaryPayAcc,
          branchId: run.branchId || null,
          description: `Net Salary Payable to Employees (${run.month})`,
          debitAmount: 0,
          creditAmount: paiseToNumber(netP),
        });
      }
      if (totalStatPayableP > 0) {
        lines.push({
          accountId: statPayAcc,
          branchId: run.branchId || null,
          description: `EPF, EPS, EDLI, ESI, PT & LWF Statutory Liabilities (${run.month})`,
          debitAmount: 0,
          creditAmount: paiseToNumber(totalStatPayableP),
          taxComponent: 'STATUTORY_PAYROLL',
        });
      }
      if (tdsP > 0 && tdsPayAcc) {
        lines.push({
          accountId: tdsPayAcc,
          branchId: run.branchId || null,
          description: `Employee Salary TDS Payable (${run.month})`,
          debitAmount: 0,
          creditAmount: paiseToNumber(tdsP),
          taxComponent: 'TDS',
        });
      }
      if (advLoanRecoveryP > 0 && recoveryAcc) {
        lines.push({
          accountId: recoveryAcc,
          branchId: run.branchId || null,
          description: `Employee Salary Advance & Loan EMI Recoveries (${run.month})`,
          debitAmount: 0,
          creditAmount: paiseToNumber(advLoanRecoveryP),
        });
      }

      if (residualP > 0 && roundOffAcc) {
        lines.push({
          accountId: roundOffAcc,
          branchId: run.branchId || null,
          description: `Other Deductions & Rounding Adjustment (${run.month})`,
          debitAmount: 0,
          creditAmount: paiseToNumber(residualP),
        });
      } else if (residualP < 0 && roundOffAcc) {
        lines.push({
          accountId: roundOffAcc,
          branchId: run.branchId || null,
          description: `Payroll Rounding & Reconciled Diff (${run.month})`,
          debitAmount: paiseToNumber(Math.abs(residualP)),
          creditAmount: 0,
        });
      }

      const postDate = dto.postingDate ? new Date(dto.postingDate) : run.payPeriodEnd || new Date();
      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: postDate,
        voucherType: 'JOURNAL',
        narration: dto.narration?.trim() || `HRM Payroll Accounting Posting — ${run.month} (${run.periodCode || ''})`,
        referenceNumber: run.periodCode || run.month,
        sourceModule: 'HRM_PAYROLL_RUN',
        sourceDocumentId: run.id,
        branchId: run.branchId || null,
        lines,
        postImmediately: true,
        user,
        workspaceId: ws,
      });

      await this.auditHelper.logFinancialEvent({
        action: 'POST_HRM_PAYROLL_RUN',
        transactionType: 'HRM_PAYROLL_INTEGRATION',
        transactionNumber: run.periodCode || run.month,
        entityId: run.id,
        user,
        updatedValues: {
          journalNumber: journal.journalNumber,
          totalGross: run.totalGross,
          totalNet: run.totalNet,
          totalEmployerContributions: run.totalEmployerContributions,
        },
        tx,
      });

      return journal;
    });
  }

  async recordPayrollPayment(runId: string, dto: RecordPayrollPaymentDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const run = await this.prisma.hrmPayrollRun.findUnique({ where: { id: runId } });
    if (!run || run.isDeleted) throw new NotFoundException('HRM Payroll Run not found');

    const liabilityPosted = await this.prisma.finJournal.findFirst({
      where: {
        sourceModule: 'HRM_PAYROLL_RUN',
        sourceDocumentId: run.id,
        status: 'POSTED',
      },
    });
    if (!liabilityPosted) {
      throw new BadRequestException(
        `Post Payroll Liability Journal for '${run.month}' before recording Salary Disbursement payment.`,
      );
    }

    const alreadyPaid = await this.prisma.finJournal.findFirst({
      where: {
        sourceModule: 'HRM_PAYROLL_PAYMENT',
        sourceDocumentId: run.id,
        status: { not: 'CANCELLED' },
      },
    });
    if (alreadyPaid) {
      throw new ConflictException(`Salary payment already posted as '${alreadyPaid.journalNumber}'.`);
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const salaryPayAcc = settings?.defaultSalaryPayableAccountId;
      let bankAcc: any = null;
      let bankCoa = settings?.defaultBankAccountId;

      if (dto.bankAccountId) {
        bankAcc = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
        if (!bankAcc || bankAcc.isDeleted) throw new NotFoundException('Bank account not found');
        bankCoa = bankAcc.coaAccountId;
      }

      if (!salaryPayAcc || !bankCoa) {
        throw new BadRequestException('Salary Payable and Bank COA accounts must be configured.');
      }

      const netP = toPaise(run.totalNet);
      const payDate = dto.paymentDate ? new Date(dto.paymentDate) : new Date();
      const ref = dto.paymentReference?.trim() || `SAL-${run.periodCode || run.id.slice(0, 6)}`;

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: payDate,
        voucherType: 'PAYMENT',
        narration: `Salary Disbursement — ${run.month} (${ref})`,
        referenceNumber: ref,
        sourceModule: 'HRM_PAYROLL_PAYMENT',
        sourceDocumentId: run.id,
        branchId: run.branchId || null,
        lines: [
          {
            accountId: salaryPayAcc,
            branchId: run.branchId || null,
            description: `Clear Net Salary Payable (${run.month})`,
            debitAmount: paiseToNumber(netP),
            creditAmount: 0,
          },
          {
            accountId: bankCoa,
            branchId: run.branchId || null,
            description: `Bank Salary Payout (${run.month})`,
            debitAmount: 0,
            creditAmount: paiseToNumber(netP),
          },
        ],
        postImmediately: true,
        user,
        workspaceId: ws,
      });

      const actorId = user?.id ?? user?.userId ?? null;
      if (bankAcc && netP > 0) {
        const nextBal = paiseToNumber(subPaise(toPaise(bankAcc.currentBookBalance), netP));
        await tx.finBankAccount.update({ where: { id: bankAcc.id }, data: { currentBookBalance: nextBal } });
        await tx.finBankTransaction.create({
          data: {
            transactionNumber: `BTX-SAL-${ref}`,
            transactionDate: payDate,
            bankAccountId: bankAcc.id,
            transactionType: 'SALARY_PAYMENT',
            direction: 'OUTFLOW',
            amount: paiseToNumber(netP),
            counterAccountId: salaryPayAcc,
            referenceNumber: ref,
            description: `Payroll disbursement ${run.month}`,
            journalId: journal.id,
            createdBy: actorId,
            workspaceId: ws,
          },
        });
      }

      await tx.hrmPayrollRun.update({
        where: { id: run.id },
        data: { status: 'PAID', paymentRef: ref, paidAt: payDate },
      });
      await tx.hrmPayslip.updateMany({
        where: { payrollRunId: run.id },
        data: { paymentStatus: 'PAID', paymentDate: payDate, paymentReference: ref },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'RECORD_PAYROLL_PAYMENT',
        transactionType: 'HRM_PAYROLL_PAYMENT',
        transactionNumber: ref,
        entityId: run.id,
        user,
        updatedValues: { totalPaid: run.totalNet, journalNumber: journal.journalNumber },
        tx,
      });

      return journal;
    });
  }

  // ---- INVENTORY RETURNS, ADJUSTMENTS & VALUATION / COGS GL INTEGRATION ----

  async listInventoryIntegrations(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const [purReturns, saleReturns, stockAdjs, journals] = await Promise.all([
      this.prisma.invPurchaseReturn.findMany({
        include: {
          supplier: { select: { id: true, supplierName: true, supplierCode: true } },
          warehouse: { select: { id: true, name: true, branchId: true } },
        },
        orderBy: { returnDate: 'desc' },
        take: 100,
      }),
      this.prisma.invSalesReturn.findMany({
        include: {
          customer: { include: { organization: true, contact: true } },
          warehouse: { select: { id: true, name: true, branchId: true } },
        },
        orderBy: { returnDate: 'desc' },
        take: 100,
      }),
      this.prisma.invStockAdjustment.findMany({
        include: {
          warehouse: { select: { id: true, name: true, branchId: true } },
          items: true,
        },
        orderBy: { adjustmentDate: 'desc' },
        take: 100,
      }),
      this.prisma.finJournal.findMany({
        where: {
          sourceModule: { in: ['INV_PURCHASE_RETURN', 'INV_SALES_RETURN', 'INV_STOCK_ADJUSTMENT', 'INV_COGS_BATCH'] },
          status: { not: 'CANCELLED' },
        },
        select: { id: true, journalNumber: true, sourceModule: true, sourceDocumentId: true, status: true, totalDebit: true },
      }),
    ]);

    const journalMap = new Map(
      journals.map((j: any) => [`${j.sourceModule}:${j.sourceDocumentId}`, j]),
    );

    return {
      purchaseReturns: purReturns.map((r: any) => ({
        ...r,
        postedJournal: journalMap.get(`INV_PURCHASE_RETURN:${r.id}`) || null,
      })),
      salesReturns: saleReturns.map((r: any) => ({
        ...r,
        postedJournal: journalMap.get(`INV_SALES_RETURN:${r.id}`) || null,
      })),
      stockAdjustments: stockAdjs.map((a: any) => {
        const valueDelta = paiseToNumber(
          (a.items || []).reduce((s: number, i: any) => s + Math.round(Number(i.varianceQty || 0) * Number(i.unitCost || 0) * 100), 0),
        );
        return {
          ...a,
          valueDelta,
          postedJournal: journalMap.get(`INV_STOCK_ADJUSTMENT:${a.id}`) || null,
        };
      }),
      cogsJournals: journals.filter((j: any) => j.sourceModule === 'INV_COGS_BATCH'),
    };
  }

  async postPurchaseReturn(returnId: string, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const ret = await this.prisma.invPurchaseReturn.findUnique({
      where: { id: returnId },
      include: { supplier: true, warehouse: true },
    });
    if (!ret) throw new NotFoundException('Inventory Purchase Return not found');
    if (ret.status !== 'APPROVED_POSTED') {
      throw new BadRequestException('Purchase Return must be APPROVED_POSTED in Inventory before GL posting.');
    }

    const dup = await this.prisma.finJournal.findFirst({
      where: { sourceModule: 'INV_PURCHASE_RETURN', sourceDocumentId: ret.id, status: { not: 'CANCELLED' } },
    });
    if (dup) throw new ConflictException(`Purchase Return '${ret.returnNumber}' already posted as ${dup.journalNumber}.`);

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const apAcc = settings?.defaultApAccountId;
      const purchaseOrInvAcc = settings?.defaultInventoryAccountId || settings?.defaultPurchaseAccountId;
      if (!apAcc || !purchaseOrInvAcc) {
        throw new BadRequestException('AP and Inventory/Purchase COA accounts missing in Finance Settings.');
      }

      const totalP = toPaise(ret.totalReturnAmount);
      const taxP = toPaise(ret.taxAdjustmentAmt);
      const baseP = subPaise(totalP, taxP);
      if (totalP <= 0) throw new BadRequestException('Purchase Return amount must be positive.');

      const lines: JournalLineInput[] = [
        {
          accountId: apAcc,
          branchId: ret.warehouse?.branchId || null,
          description: `Debit Note / Purchase Return ${ret.returnNumber} (${ret.supplier?.supplierName})`,
          debitAmount: paiseToNumber(totalP),
          creditAmount: 0,
          partyType: 'SUPPLIER',
          partyId: ret.supplierId,
          partyName: ret.supplier?.supplierName,
        },
        {
          accountId: purchaseOrInvAcc,
          branchId: ret.warehouse?.branchId || null,
          description: `Inventory/Purchase reversal - ${ret.returnNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(baseP),
        },
      ];

      if (taxP > 0) {
        const cgstAcc = settings?.defaultInputCgstAccountId || purchaseOrInvAcc;
        lines.push({
          accountId: cgstAcc,
          branchId: ret.warehouse?.branchId || null,
          description: `Input GST Reversal on Debit Note ${ret.returnNumber}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(taxP),
          taxComponent: 'GST',
        });
      }

      return this.postingHelper.createJournal(tx, {
        journalDate: ret.returnDate,
        voucherType: 'DEBIT_NOTE',
        narration: `Inventory Purchase Return ${ret.returnNumber} (No stock qty altered in Finance)`,
        referenceNumber: ret.debitNoteNumber || ret.returnNumber,
        sourceModule: 'INV_PURCHASE_RETURN',
        sourceDocumentId: ret.id,
        branchId: ret.warehouse?.branchId || null,
        lines,
        postImmediately: true,
        user,
        workspaceId: ws,
      });
    });
  }

  async postSalesReturn(returnId: string, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const ret = await this.prisma.invSalesReturn.findUnique({
      where: { id: returnId },
      include: { customer: { include: { organization: true, contact: true } }, warehouse: true },
    });
    if (!ret) throw new NotFoundException('Inventory Sales Return not found');
    if (ret.status !== 'ACCEPTED_POSTED') {
      throw new BadRequestException('Sales Return must be ACCEPTED_POSTED in Inventory before GL posting.');
    }

    const dup = await this.prisma.finJournal.findFirst({
      where: { sourceModule: 'INV_SALES_RETURN', sourceDocumentId: ret.id, status: { not: 'CANCELLED' } },
    });
    if (dup) throw new ConflictException(`Sales Return '${ret.returnNumber}' already posted as ${dup.journalNumber}.`);

    const custName =
      ret.customer?.organization?.name ||
      `${ret.customer?.contact?.firstName || ''} ${ret.customer?.contact?.lastName || ''}`.trim() ||
      ret.customer?.customerCode ||
      'Customer';

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const arAcc = settings?.defaultArAccountId;
      const salesAcc = settings?.defaultSalesAccountId;
      if (!arAcc || !salesAcc) {
        throw new BadRequestException('AR and Sales Revenue COA accounts missing in Finance Settings.');
      }

      const totalP = toPaise(ret.totalReturnAmount);
      const taxP = toPaise(ret.taxAdjustmentAmt);
      const baseP = subPaise(totalP, taxP);
      if (totalP <= 0) throw new BadRequestException('Sales Return amount must be positive.');

      const lines: JournalLineInput[] = [
        {
          accountId: salesAcc,
          branchId: ret.warehouse?.branchId || null,
          description: `Sales Return ${ret.returnNumber} (${custName})`,
          debitAmount: paiseToNumber(baseP),
          creditAmount: 0,
        },
      ];
      if (taxP > 0) {
        const outGstAcc = settings?.defaultOutputCgstAccountId || salesAcc;
        lines.push({
          accountId: outGstAcc,
          branchId: ret.warehouse?.branchId || null,
          description: `Output GST Reversal on Credit Note ${ret.returnNumber}`,
          debitAmount: paiseToNumber(taxP),
          creditAmount: 0,
          taxComponent: 'GST',
        });
      }
      lines.push({
        accountId: arAcc,
        branchId: ret.warehouse?.branchId || null,
        description: `Credit Note ${ret.returnNumber} AR reduction (${custName})`,
        debitAmount: 0,
        creditAmount: paiseToNumber(totalP),
        partyType: 'CUSTOMER',
        partyId: ret.customerId,
        partyName: custName,
      });

      return this.postingHelper.createJournal(tx, {
        journalDate: ret.returnDate,
        voucherType: 'CREDIT_NOTE',
        narration: `Inventory Sales Return ${ret.returnNumber} (${ret.restockDecision})`,
        referenceNumber: ret.creditNoteNumber || ret.returnNumber,
        sourceModule: 'INV_SALES_RETURN',
        sourceDocumentId: ret.id,
        branchId: ret.warehouse?.branchId || null,
        lines,
        postImmediately: true,
        user,
        workspaceId: ws,
      });
    });
  }

  async postStockAdjustment(adjustmentId: string, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const adj = await this.prisma.invStockAdjustment.findUnique({
      where: { id: adjustmentId },
      include: { warehouse: true, items: true },
    });
    if (!adj) throw new NotFoundException('Stock Adjustment not found');
    if (adj.status !== 'APPROVED_POSTED') {
      throw new BadRequestException('Stock Adjustment must be APPROVED_POSTED in Inventory before GL posting.');
    }

    const dup = await this.prisma.finJournal.findFirst({
      where: { sourceModule: 'INV_STOCK_ADJUSTMENT', sourceDocumentId: adj.id, status: { not: 'CANCELLED' } },
    });
    if (dup) throw new ConflictException(`Stock Adjustment '${adj.adjustmentNumber}' already posted as ${dup.journalNumber}.`);

    const deltaP = (adj.items || []).reduce(
      (s: number, i: any) => s + Math.round(Number(i.varianceQty || 0) * Number(i.unitCost || 0) * 100),
      0,
    );
    if (deltaP === 0) {
      throw new BadRequestException('Net valuation impact of this adjustment is ₹0.00 — nothing to post to GL.');
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const invAcc = settings?.defaultInventoryAccountId;
      const cogsOrLossAcc = settings?.defaultCogsAccountId || settings?.defaultPurchaseAccountId;
      const adjIncomeOrRoundAcc = settings?.defaultRoundOffAccountId || cogsOrLossAcc;
      if (!invAcc || !cogsOrLossAcc) {
        throw new BadRequestException('Inventory & COGS control accounts missing in Finance Settings.');
      }

      const absAmt = paiseToNumber(Math.abs(deltaP));
      const lines: JournalLineInput[] =
        deltaP > 0
          ? [
              { accountId: invAcc, branchId: adj.warehouse?.branchId || null, description: `Inventory Excess (${adj.adjustmentNumber})`, debitAmount: absAmt, creditAmount: 0 },
              { accountId: adjIncomeOrRoundAcc!, branchId: adj.warehouse?.branchId || null, description: `Stock Adjustment Gain (${adj.adjustmentType})`, debitAmount: 0, creditAmount: absAmt },
            ]
          : [
              { accountId: cogsOrLossAcc, branchId: adj.warehouse?.branchId || null, description: `Inventory Shrinkage / Write-off (${adj.adjustmentType})`, debitAmount: absAmt, creditAmount: 0 },
              { accountId: invAcc, branchId: adj.warehouse?.branchId || null, description: `Inventory Value reduction (${adj.adjustmentNumber})`, debitAmount: 0, creditAmount: absAmt },
            ];

      return this.postingHelper.createJournal(tx, {
        journalDate: adj.adjustmentDate,
        voucherType: 'JOURNAL',
        narration: `Inventory Stock Adjustment GL (${adj.adjustmentNumber}: ${adj.adjustmentType})`,
        referenceNumber: adj.adjustmentNumber,
        sourceModule: 'INV_STOCK_ADJUSTMENT',
        sourceDocumentId: adj.id,
        branchId: adj.warehouse?.branchId || null,
        lines,
        postImmediately: true,
        user,
        workspaceId: ws,
      });
    });
  }

  async getInventoryValuationReconciliation(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const [invSettings, stockBalances, fifoLayers, dispatchLedgers, finSettings] = await Promise.all([
      this.prisma.invSettings.findFirst(),
      this.prisma.invStockBalance.findMany({
        include: {
          warehouse: { select: { id: true, name: true, code: true, branchId: true } },
          product: { select: { id: true, sku: true, name: true } },
        },
      }),
      this.prisma.invValuationLayer.findMany({ where: { remainingQty: { gt: 0 } } }),
      this.prisma.invStockLedger.findMany({
        where: { transactionType: 'SALES_DISPATCH_OUT' },
        orderBy: { transactionDate: 'desc' },
        take: 150,
      }),
      this.prisma.finSettings.findFirst({ where: { workspaceId: ws } }),
    ]);

    const method = invSettings?.valuationMethod || 'FIFO';
    const wacTotalP = stockBalances.reduce((s: number, b: any) => s + toPaise(b.totalValue), 0);
    const fifoTotalP = fifoLayers.reduce(
      (s: number, l: any) => s + Math.round(Number(l.remainingQty || 0) * Number(l.unitCost || 0) * 100),
      0,
    );
    const subledgerTotalValue = paiseToNumber(method === 'FIFO' && fifoLayers.length > 0 ? fifoTotalP : wacTotalP);

    let glInventoryBalance = 0;
    if (finSettings?.defaultInventoryAccountId) {
      const invGlEntries = await this.prisma.finJournalEntry.findMany({
        where: { accountId: finSettings.defaultInventoryAccountId, journal: { status: 'POSTED' } },
      });
      const glPaise = invGlEntries.reduce((s: number, e: any) => s + subPaise(toPaise(e.debitAmount), toPaise(e.creditAmount)), 0);
      glInventoryBalance = paiseToNumber(glPaise);
    }

    const totalDispatchCogsValue = paiseToNumber(
      dispatchLedgers.reduce((s: number, l: any) => s + toPaise(l.totalValue), 0),
    );

    return {
      valuationMethod: method,
      subledgerTotalValue,
      wacValuationValue: paiseToNumber(wacTotalP),
      fifoValuationValue: paiseToNumber(fifoTotalP),
      glInventoryBalance,
      varianceAmount: paiseToNumber(subPaise(toPaise(subledgerTotalValue), toPaise(glInventoryBalance))),
      dispatchMovementsCount: dispatchLedgers.length,
      dispatchMovementsTotalValue: totalDispatchCogsValue,
      recentDispatches: dispatchLedgers.slice(0, 25),
    };
  }

  async postInventoryCogsBatch(dto: PostInventoryCogsDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const dup = await this.prisma.finJournal.findFirst({
      where: {
        sourceModule: 'INV_COGS_BATCH',
        sourceDocumentId: dto.periodCode.trim(),
        status: { not: 'CANCELLED' },
      },
    });
    if (dup) {
      throw new ConflictException(`COGS batch for period '${dto.periodCode}' is already posted (${dup.journalNumber}).`);
    }

    const where: any = { transactionType: 'SALES_DISPATCH_OUT' };
    if (dto.ledgerIds?.length) where.id = { in: dto.ledgerIds };
    if (dto.warehouseId) where.warehouseId = dto.warehouseId;

    const dispatches = await this.prisma.invStockLedger.findMany({ where });
    const totalCogsP = dispatches.reduce((s: number, d: any) => s + toPaise(d.totalValue), 0);
    if (totalCogsP <= 0) {
      throw new BadRequestException('No positive Cost of Goods Sold (SALES_DISPATCH_OUT) value found to post.');
    }

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const cogsAcc = settings?.defaultCogsAccountId || settings?.defaultPurchaseAccountId;
      const invAcc = settings?.defaultInventoryAccountId;
      if (!cogsAcc || !invAcc) {
        throw new BadRequestException('COGS & Inventory COA accounts must be configured in Finance Settings.');
      }

      const cogsNum = paiseToNumber(totalCogsP);
      return this.postingHelper.createJournal(tx, {
        journalDate: new Date(dto.postingDate),
        voucherType: 'JOURNAL',
        narration: `Cost of Goods Sold (COGS) Valuation Batch (${dto.periodCode} across ${dispatches.length} dispatches)`,
        referenceNumber: `COGS-${dto.periodCode.trim()}`,
        sourceModule: 'INV_COGS_BATCH',
        sourceDocumentId: dto.periodCode.trim(),
        lines: [
          { accountId: cogsAcc, description: `COGS recognised for Inventory Dispatches (${dto.periodCode})`, debitAmount: cogsNum, creditAmount: 0 },
          { accountId: invAcc, description: `Inventory Stock Asset consumed (${dto.periodCode})`, debitAmount: 0, creditAmount: cogsNum },
        ],
        postImmediately: true,
        user,
        workspaceId: ws,
      });
    });
  }

  // ---- UNIFIED CRM CUSTOMERS, BRANCHES & DEPARTMENTS RECONCILIATION ----

  async getCrmBranchDepartmentReconciliation(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const [branches, departments, customers, postedGlLines, employees, warehouses] = await Promise.all([
      this.prisma.hrmBranch.findMany({ where: { isDeleted: false }, select: { id: true, code: true, name: true, state: true } }),
      this.prisma.hrmDepartment.findMany({ where: { isDeleted: false }, select: { id: true, code: true, name: true, annualBudget: true, branchId: true } }),
      this.prisma.invCustomerProfile.findMany({
        where: { isDeleted: false },
        include: {
          organization: { select: { id: true, name: true } },
          contact: { select: { id: true, firstName: true, lastName: true } },
          salesInvoices: { select: { id: true, totalAmount: true, paymentStatus: true } },
          finReceivables: { where: { status: { not: 'CANCELLED' } }, select: { id: true, netReceivableAmount: true, balanceAmount: true } },
        },
        take: 100,
      }),
      this.prisma.finJournalEntry.findMany({
        where: { branchId: { not: null }, journal: { status: 'POSTED' } },
        include: { account: { select: { classification: true } } },
      }),
      this.prisma.hrmEmployee.findMany({ where: { isDeleted: false, status: 'ACTIVE' }, select: { id: true, branchId: true, departmentId: true } }),
      this.prisma.invWarehouse.findMany({ where: { isDeleted: false }, select: { id: true, branchId: true, name: true } }),
    ]);

    const branchRows = branches.map((b: any) => {
      const bLines = postedGlLines.filter((l: any) => l.branchId === b.id);
      const revP = bLines
        .filter((l: any) => l.account?.classification === 'INCOME')
        .reduce((s: number, l: any) => s + subPaise(toPaise(l.creditAmount), toPaise(l.debitAmount)), 0);
      const expP = bLines
        .filter((l: any) => l.account?.classification === 'EXPENSE')
        .reduce((s: number, l: any) => s + subPaise(toPaise(l.debitAmount), toPaise(l.creditAmount)), 0);
      return {
        branchId: b.id,
        branchCode: b.code,
        branchName: b.name,
        state: b.state,
        employeeCount: employees.filter((e: any) => e.branchId === b.id).length,
        warehouseCount: warehouses.filter((w: any) => w.branchId === b.id).length,
        postedRevenue: paiseToNumber(revP),
        postedExpenses: paiseToNumber(expP),
        netContribution: paiseToNumber(subPaise(revP, expP)),
      };
    });

    const deptRows = departments.map((d: any) => ({
      departmentId: d.id,
      departmentName: d.name,
      hrmAnnualBudget: d.annualBudget || 0,
      employeeCount: employees.filter((e: any) => e.departmentId === d.id).length,
    }));

    const crmCustomerRows = customers.map((c: any) => {
      const displayName =
        c.organization?.name ||
        `${c.contact?.firstName || ''} ${c.contact?.lastName || ''}`.trim() ||
        c.customerCode;
      const invTotal = paiseToNumber((c.salesInvoices || []).reduce((s: number, i: any) => s + toPaise(i.totalAmount), 0));
      const finBilled = paiseToNumber((c.finReceivables || []).reduce((s: number, r: any) => s + toPaise(r.netReceivableAmount), 0));
      const finOutstanding = paiseToNumber((c.finReceivables || []).reduce((s: number, r: any) => s + toPaise(r.balanceAmount), 0));
      return {
        customerId: c.id,
        customerCode: c.customerCode,
        customerName: displayName,
        gstin: c.gstin,
        inventorySalesTotal: invTotal,
        financeReceivableBilled: finBilled,
        financeOutstanding: finOutstanding,
        unpostedDelta: paiseToNumber(subPaise(toPaise(invTotal), toPaise(finBilled))),
      };
    });

    return {
      branches: branchRows,
      departments: deptRows,
      crmCustomers: crmCustomerRows,
    };
  }
}
