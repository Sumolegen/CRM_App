import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FinBootstrapService, paiseToNumber, subPaise, toPaise } from '../common';
import { FinGeneralLedgerService } from '../general-ledger/general-ledger.service';

@Injectable()
export class FinReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bootstrap: FinBootstrapService,
    private readonly glService: FinGeneralLedgerService,
  ) {}

  private async resolveFyAndDates(query?: any) {
    const fy = query?.fiscalYearId
      ? await this.prisma.finFiscalYear.findUnique({
          where: { id: query.fiscalYearId },
          include: { periods: { orderBy: { periodNumber: 'asc' } } },
        })
      : await this.prisma.finFiscalYear.findFirst({
          where: { isCurrent: true },
          include: { periods: { orderBy: { periodNumber: 'asc' } } },
          orderBy: { startDate: 'desc' },
        });

    const fromDate = query?.fromDate ? new Date(query.fromDate) : fy?.startDate;
    const toDate = query?.toDate ? new Date(query.toDate) : fy?.endDate || new Date();
    if (query?.toDate) toDate.setHours(23, 59, 59, 999);

    return { fy, fromDate, toDate };
  }

  // ---- ENTERPRISE FINANCE DASHBOARD ANALYTICS ----

  async getEnterpriseDashboard(query?: any, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const { fy, fromDate, toDate } = await this.resolveFyAndDates(query);
    const branchId = query?.branchId?.trim() || undefined;
    const departmentId = query?.departmentId?.trim() || undefined;
    const classification = query?.classification?.trim() || undefined;

    const overview = await this.glService.getAccountingOverview(
      { fiscalYearId: fy?.id, branchId },
      user,
    );

    const [
      openReceivables,
      openPayables,
      pendingTds,
      gstTxns,
      activeAssets,
      postedEntries,
      bankTxns,
      expenses,
      budgets,
      recentJournals,
      branches,
      departments,
    ] = await Promise.all([
      this.prisma.finReceivable.findMany({
        where: {
          status: { in: ['OPEN', 'PARTIAL', 'OVERDUE'] },
          ...(branchId ? { branchId } : {}),
        },
        include: {
          customer: { include: { organization: { select: { name: true } }, contact: { select: { firstName: true, lastName: true } } } },
        },
        orderBy: { dueDate: 'asc' },
        take: 100,
      }),
      this.prisma.finPayable.findMany({
        where: {
          status: { in: ['OPEN', 'PARTIAL'] },
          ...(branchId ? { branchId } : {}),
        },
        include: { supplier: { select: { supplierName: true } } },
        orderBy: { dueDate: 'asc' },
        take: 100,
      }),
      this.prisma.finTdsTransaction.findMany({
        where: { direction: 'PAYABLE', status: 'DEDUCTED' },
        orderBy: { depositDueDate: 'asc' },
        take: 100,
      }),
      this.prisma.finGstTransaction.findMany({ take: 500 }),
      this.prisma.finFixedAsset.findMany({
        where: { status: { in: ['ACTIVE', 'FULLY_DEPRECIATED'] }, ...(branchId ? { branchId } : {}) },
      }),
      this.prisma.finJournalEntry.findMany({
        where: {
          journal: {
            status: 'POSTED',
            ...(fy?.id ? { fiscalYearId: fy.id } : {}),
            ...(fromDate && toDate ? { journalDate: { gte: fromDate, lte: toDate } } : {}),
          },
          ...(branchId ? { branchId } : {}),
          ...(classification ? { account: { classification } } : {}),
        },
        include: {
          account: { select: { code: true, name: true, classification: true } },
          journal: { select: { journalDate: true, period: { select: { periodNumber: true, name: true } } } },
        },
      }),
      this.prisma.finBankTransaction.findMany({
        where: fromDate && toDate ? { transactionDate: { gte: fromDate, lte: toDate } } : undefined,
        take: 500,
      }),
      this.prisma.finExpense.findMany({
        where: {
          ...(branchId ? { branchId } : {}),
          ...(departmentId ? { departmentId } : {}),
          ...(fromDate && toDate ? { expenseDate: { gte: fromDate, lte: toDate } } : {}),
        },
        include: {
          category: { select: { name: true } },
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.finBudget.findMany({
        where: {
          ...(fy?.id ? { fiscalYearId: fy.id } : {}),
          ...(branchId ? { branchId } : {}),
          ...(departmentId ? { departmentId } : {}),
          status: { in: ['ACTIVE', 'APPROVED'] },
        },
        include: { entries: { include: { account: { select: { classification: true } } } } },
      }),
      this.prisma.finJournal.findMany({
        where: { status: 'POSTED', ...(branchId ? { branchId } : {}) },
        orderBy: { journalDate: 'desc' },
        take: 12,
        include: { branch: { select: { name: true } } },
      }),
      this.prisma.hrmBranch.findMany({ where: { isDeleted: false }, select: { id: true, code: true, name: true } }),
      this.prisma.hrmDepartment.findMany({ where: { isDeleted: false }, select: { id: true, name: true } }),
    ]);

    const outstandingReceivablesTotal = paiseToNumber(
      openReceivables.reduce((s: number, r: any) => s + toPaise(r.balanceAmount), 0),
    );
    const outstandingPayablesTotal = paiseToNumber(
      openPayables.reduce((s: number, p: any) => s + toPaise(p.balanceAmount), 0),
    );
    const tdsPayableTotal = paiseToNumber(
      pendingTds.reduce((s: number, t: any) => s + toPaise(t.tdsAmount), 0),
    );
    const totalFixedAssetsBookVal = paiseToNumber(
      activeAssets.reduce((s: number, a: any) => s + toPaise(a.currentBookValue), 0),
    );

    // Net GST Payable across register
    let outGstP = 0;
    let eligibleItcP = 0;
    for (const g of gstTxns) {
      const tot = toPaise(g.totalTaxAmount);
      if (g.direction === 'OUTPUT') {
        outGstP += g.supplyType === 'CREDIT_NOTE' ? -tot : tot;
      } else {
        if (g.isReverseCharge) outGstP += tot;
        if (g.itcEligibility === 'ELIGIBLE') {
          eligibleItcP += subPaise(tot, toPaise(g.itcReversedAmount));
        }
      }
    }
    const netGstPayable = outGstP > eligibleItcP ? paiseToNumber(subPaise(outGstP, eligibleItcP)) : 0;

    // Monthly Analytics Series
    const monthBuckets = new Map<
      string,
      { label: string; order: number; revP: number; expP: number; inflowP: number; outflowP: number }
    >();

    for (const e of postedEntries) {
      const dt = new Date(e.journal?.journalDate || e.entryDate);
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = e.journal?.period?.name || key;
      const b = monthBuckets.get(key) || {
        label,
        order: dt.getUTCFullYear() * 100 + dt.getUTCMonth() + 1,
        revP: 0,
        expP: 0,
        inflowP: 0,
        outflowP: 0,
      };
      if (e.account?.classification === 'INCOME') {
        b.revP += subPaise(toPaise(e.creditAmount), toPaise(e.debitAmount));
      } else if (e.account?.classification === 'EXPENSE') {
        b.expP += subPaise(toPaise(e.debitAmount), toPaise(e.creditAmount));
      }
      monthBuckets.set(key, b);
    }

    for (const t of bankTxns) {
      const dt = new Date(t.transactionDate);
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const b = monthBuckets.get(key) || {
        label: key,
        order: dt.getUTCFullYear() * 100 + dt.getUTCMonth() + 1,
        revP: 0,
        expP: 0,
        inflowP: 0,
        outflowP: 0,
      };
      if (t.direction === 'INFLOW') b.inflowP += toPaise(t.amount);
      else b.outflowP += toPaise(t.amount);
      monthBuckets.set(key, b);
    }

    const monthlyTrend = Array.from(monthBuckets.values())
      .sort((a, b) => a.order - b.order)
      .map((m) => ({
        month: m.label,
        revenue: paiseToNumber(m.revP),
        expenses: paiseToNumber(m.expP),
        netProfit: paiseToNumber(subPaise(m.revP, m.expP)),
        cashInflow: paiseToNumber(m.inflowP),
        cashOutflow: paiseToNumber(m.outflowP),
      }));

    // Expense Category Distribution
    const expCatMap = new Map<string, number>();
    for (const x of expenses) {
      const k = x.category?.name || 'Other';
      expCatMap.set(k, (expCatMap.get(k) || 0) + toPaise(x.amount));
    }
    const expenseCategoryDistribution = Array.from(expCatMap.entries()).map(([category, p]) => ({
      category,
      amount: paiseToNumber(p),
    }));

    // Revenue & Expense by Branch
    const revByBranch = branches.map((br: any) => {
      const rows = postedEntries.filter((e: any) => e.branchId === br.id);
      const revP = rows
        .filter((r: any) => r.account?.classification === 'INCOME')
        .reduce((s: number, r: any) => s + subPaise(toPaise(r.creditAmount), toPaise(r.debitAmount)), 0);
      const expP = rows
        .filter((r: any) => r.account?.classification === 'EXPENSE')
        .reduce((s: number, r: any) => s + subPaise(toPaise(r.debitAmount), toPaise(r.creditAmount)), 0);
      return {
        branchId: br.id,
        branchName: br.name,
        revenue: paiseToNumber(revP),
        expenses: paiseToNumber(expP),
      };
    });

    // Department Expenses & Budgets
    const byDepartment = departments.map((dept: any) => {
      const expP = expenses
        .filter((e: any) => e.departmentId === dept.id)
        .reduce((s: number, e: any) => s + toPaise(e.amount), 0);
      const budP = budgets
        .filter((b: any) => b.departmentId === dept.id)
        .reduce((s: number, b: any) => s + toPaise(b.totalAmount), 0);
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        budgeted: paiseToNumber(budP),
        actualExpenses: paiseToNumber(expP),
      };
    });

    const totalBudgetedAmount = paiseToNumber(budgets.reduce((s: number, b: any) => s + toPaise(b.totalAmount), 0));

    // Upcoming Due Dates (AP + AR + TDS)
    const upcomingDues = [
      ...openPayables.slice(0, 6).map((p: any) => ({
        kind: 'SUPPLIER_PAYABLE',
        documentNumber: p.payableNumber,
        party: p.supplier?.supplierName || 'Supplier',
        dueDate: p.dueDate || p.documentDate,
        amount: Number(p.balanceAmount),
      })),
      ...openReceivables.slice(0, 6).map((r: any) => ({
        kind: 'CUSTOMER_RECEIVABLE',
        documentNumber: r.receivableNumber,
        party:
          r.customer?.organization?.name ||
          `${r.customer?.contact?.firstName || ''} ${r.customer?.contact?.lastName || ''}`.trim() ||
          'Customer',
        dueDate: r.dueDate || r.documentDate,
        amount: Number(r.balanceAmount),
      })),
      ...pendingTds.slice(0, 5).map((t: any) => ({
        kind: 'TDS_CHALLAN_DUE',
        documentNumber: t.provisionRef,
        party: t.deducteeName,
        dueDate: t.depositDueDate,
        amount: Number(t.tdsAmount),
      })),
    ].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    return {
      fiscalYear: overview.fiscalYear,
      kpis: {
        ...overview.kpis,
        totalAccountsReceivable: outstandingReceivablesTotal,
        totalAccountsPayable: outstandingPayablesTotal,
        outstandingCustomerPayments: outstandingReceivablesTotal,
        outstandingSupplierPayments: outstandingPayablesTotal,
        gstPayable: netGstPayable,
        tdsPayable: tdsPayableTotal,
        totalFixedAssets: totalFixedAssetsBookVal,
        totalBudgetedAmount,
      },
      analytics: {
        monthlyTrend,
        expenseCategoryDistribution,
        revByBranch,
        byDepartment,
        budgetVsActual: {
          budgeted: totalBudgetedAmount,
          actualExpenses: overview.kpis.totalExpenses,
          variance: Number((totalBudgetedAmount - overview.kpis.totalExpenses).toFixed(2)),
        },
      },
      upcomingDues: upcomingDues.slice(0, 12),
      recentTransactions: recentJournals,
    };
  }

  // ---- CORE FINANCIAL STATEMENTS (SCHEDULE III) ----

  async getProfitAndLoss(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const { fy, fromDate, toDate } = await this.resolveFyAndDates(query);
    const branchId = query?.branchId?.trim() || undefined;
    const costCenterId = query?.costCenterId?.trim() || undefined;

    const [accounts, entries] = await Promise.all([
      this.prisma.finChartOfAccount.findMany({
        where: { isDeleted: false, isPostable: true, classification: { in: ['INCOME', 'EXPENSE'] } },
        include: { group: { select: { code: true, name: true, scheduleRef: true } } },
        orderBy: { code: 'asc' },
      }),
      this.prisma.finJournalEntry.findMany({
        where: {
          journal: {
            status: 'POSTED',
            ...(fy?.id && !query?.fromDate ? { fiscalYearId: fy.id } : {}),
            ...(fromDate && toDate ? { journalDate: { gte: fromDate, lte: toDate } } : {}),
          },
          ...(branchId ? { branchId } : {}),
          ...(costCenterId ? { costCenterId } : {}),
        },
        select: { accountId: true, debitAmount: true, creditAmount: true },
      }),
    ]);

    const netByAcc = new Map<string, number>();
    for (const e of entries) {
      netByAcc.set(e.accountId, (netByAcc.get(e.accountId) || 0) + toPaise(e.debitAmount) - toPaise(e.creditAmount));
    }

    const incomeRows: any[] = [];
    const expenseRows: any[] = [];
    let totalIncomeP = 0;
    let totalExpenseP = 0;

    for (const acc of accounts) {
      const netDr = netByAcc.get(acc.id) || 0;
      if (acc.classification === 'INCOME') {
        const amtP = -netDr; // Income normal balance is CREDIT
        if (amtP !== 0) {
          totalIncomeP += amtP;
          incomeRows.push({
            accountId: acc.id,
            accountCode: acc.code,
            accountName: acc.name,
            groupName: acc.group?.name || 'Revenue',
            scheduleRef: acc.group?.scheduleRef || 'Schedule III - Revenue',
            amount: paiseToNumber(amtP),
          });
        }
      } else {
        const amtP = netDr; // Expense normal balance is DEBIT
        if (amtP !== 0) {
          totalExpenseP += amtP;
          expenseRows.push({
            accountId: acc.id,
            accountCode: acc.code,
            accountName: acc.name,
            groupName: acc.group?.name || 'Expenses',
            scheduleRef: acc.group?.scheduleRef || 'Schedule III - Expenses',
            amount: paiseToNumber(amtP),
          });
        }
      }
    }

    const netProfitP = subPaise(totalIncomeP, totalExpenseP);

    return {
      statement: 'PROFIT_AND_LOSS',
      fiscalYear: fy ? { id: fy.id, code: fy.code, name: fy.name } : null,
      fromDate: fromDate?.toISOString() || null,
      toDate: toDate?.toISOString() || null,
      incomeRows,
      expenseRows,
      summary: {
        totalRevenue: paiseToNumber(totalIncomeP),
        totalExpenses: paiseToNumber(totalExpenseP),
        netProfit: paiseToNumber(netProfitP),
        profitMarginPct: totalIncomeP > 0 ? Number(((netProfitP / totalIncomeP) * 100).toFixed(2)) : 0,
      },
    };
  }

  async getBalanceSheet(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const { fy, toDate } = await this.resolveFyAndDates(query);
    const branchId = query?.branchId?.trim() || undefined;
    const costCenterId = query?.costCenterId?.trim() || undefined;

    const [accounts, openingRows, entries] = await Promise.all([
      this.prisma.finChartOfAccount.findMany({
        where: { isDeleted: false, isPostable: true },
        include: { group: { select: { code: true, name: true, scheduleRef: true } } },
        orderBy: { code: 'asc' },
      }),
      fy
        ? this.prisma.finOpeningBalance.findMany({
            where: { fiscalYearId: fy.id, ...(branchId ? { branchId } : {}), ...(costCenterId ? { costCenterId } : {}) },
          })
        : Promise.resolve([]),
      this.prisma.finJournalEntry.findMany({
        where: {
          journal: {
            status: 'POSTED',
            ...(fy ? { fiscalYearId: fy.id } : {}),
            ...(toDate ? { journalDate: { lte: toDate } } : {}),
          },
          ...(branchId ? { branchId } : {}),
          ...(costCenterId ? { costCenterId } : {}),
        },
        select: { accountId: true, debitAmount: true, creditAmount: true },
      }),
    ]);

    const obByAcc = new Map<string, number>();
    for (const r of openingRows) {
      obByAcc.set(r.accountId, (obByAcc.get(r.accountId) || 0) + toPaise(r.debitAmount) - toPaise(r.creditAmount));
    }

    const mvByAcc = new Map<string, number>();
    for (const e of entries) {
      mvByAcc.set(e.accountId, (mvByAcc.get(e.accountId) || 0) + toPaise(e.debitAmount) - toPaise(e.creditAmount));
    }

    const assetRows: any[] = [];
    const liabilityRows: any[] = [];
    const equityRows: any[] = [];

    let totalAssetsP = 0;
    let totalLiabilitiesP = 0;
    let totalEquityP = 0;
    let currentYearSurplusP = 0;

    for (const acc of accounts) {
      const obP =
        openingRows.length > 0
          ? obByAcc.get(acc.id) || 0
          : !branchId && !costCenterId
            ? acc.openingBalanceType === 'DEBIT'
              ? toPaise(acc.openingBalance)
              : -toPaise(acc.openingBalance)
            : 0;
      const netDrP = obP + (mvByAcc.get(acc.id) || 0);

      if (acc.classification === 'INCOME') {
        currentYearSurplusP += -netDrP;
      } else if (acc.classification === 'EXPENSE') {
        currentYearSurplusP -= netDrP;
      } else if (acc.classification === 'ASSET') {
        if (netDrP !== 0) {
          totalAssetsP += netDrP;
          assetRows.push({
            accountId: acc.id,
            accountCode: acc.code,
            accountName: acc.name,
            groupName: acc.group?.name || 'Assets',
            scheduleRef: acc.group?.scheduleRef || 'Schedule III - Assets',
            amount: paiseToNumber(netDrP),
          });
        }
      } else if (acc.classification === 'LIABILITY') {
        const crP = -netDrP;
        if (crP !== 0) {
          totalLiabilitiesP += crP;
          liabilityRows.push({
            accountId: acc.id,
            accountCode: acc.code,
            accountName: acc.name,
            groupName: acc.group?.name || 'Liabilities',
            scheduleRef: acc.group?.scheduleRef || 'Schedule III - Liabilities',
            amount: paiseToNumber(crP),
          });
        }
      } else if (acc.classification === 'EQUITY') {
        const crP = -netDrP;
        if (crP !== 0) {
          totalEquityP += crP;
          equityRows.push({
            accountId: acc.id,
            accountCode: acc.code,
            accountName: acc.name,
            groupName: acc.group?.name || 'Equity',
            scheduleRef: acc.group?.scheduleRef || 'Schedule III - Equity',
            amount: paiseToNumber(crP),
          });
        }
      }
    }

    if (currentYearSurplusP !== 0) {
      equityRows.push({
        accountId: 'CURRENT_SURPLUS',
        accountCode: 'P&L',
        accountName: 'Current Period Net Profit / (Loss) Transferred',
        groupName: 'Reserves & Surplus',
        scheduleRef: 'Schedule III - Surplus (P&L)',
        amount: paiseToNumber(currentYearSurplusP),
      });
      totalEquityP += currentYearSurplusP;
    }

    const totalEquitiesAndLiabilitiesP = totalEquityP + totalLiabilitiesP;
    const diffP = Math.abs(totalAssetsP - totalEquitiesAndLiabilitiesP);

    return {
      statement: 'BALANCE_SHEET',
      fiscalYear: fy ? { id: fy.id, code: fy.code, name: fy.name } : null,
      asOfDate: toDate?.toISOString() || new Date().toISOString(),
      assetRows,
      liabilityRows,
      equityRows,
      summary: {
        totalAssets: paiseToNumber(totalAssetsP),
        totalLiabilities: paiseToNumber(totalLiabilitiesP),
        totalEquityAndReserves: paiseToNumber(totalEquityP),
        totalEquityAndLiabilities: paiseToNumber(totalEquitiesAndLiabilitiesP),
        currentPeriodSurplus: paiseToNumber(currentYearSurplusP),
        isBalanced: diffP <= 1,
        difference: paiseToNumber(subPaise(totalAssetsP, totalEquitiesAndLiabilitiesP)),
      },
    };
  }

  async getCashFlowStatement(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const { fy, fromDate, toDate } = await this.resolveFyAndDates(query);
    const branchId = query?.branchId?.trim() || undefined;

    const cashBankAccounts = await this.prisma.finChartOfAccount.findMany({
      where: { isDeleted: false, isPostable: true, accountSubType: { in: ['CASH', 'BANK'] } },
      select: { id: true, code: true, name: true, openingBalance: true, openingBalanceType: true },
    });
    const cashIds = new Set(cashBankAccounts.map((a: any) => a.id));

    const openingCashP = cashBankAccounts.reduce((s: number, a: any) => {
      const p = toPaise(a.openingBalance);
      return s + (a.openingBalanceType === 'DEBIT' ? p : -p);
    }, 0);

    const cashJournals = await this.prisma.finJournal.findMany({
      where: {
        status: 'POSTED',
        ...(fy?.id && !query?.fromDate ? { fiscalYearId: fy.id } : {}),
        ...(fromDate && toDate ? { journalDate: { gte: fromDate, lte: toDate } } : {}),
        ...(branchId ? { branchId } : {}),
        entries: { some: { accountId: { in: Array.from(cashIds) } } },
      },
      include: {
        entries: { include: { account: { select: { id: true, code: true, name: true, classification: true, accountSubType: true } } } },
      },
    });

    let operatingInP = 0;
    let operatingOutP = 0;
    let investingInP = 0;
    let investingOutP = 0;
    let financingInP = 0;
    let financingOutP = 0;

    const activityLines: any[] = [];

    for (const j of cashJournals) {
      let cashDeltaP = 0;
      for (const e of j.entries) {
        if (cashIds.has(e.accountId)) {
          cashDeltaP += subPaise(toPaise(e.debitAmount), toPaise(e.creditAmount));
        }
      }
      if (cashDeltaP === 0) continue; // Internal cash/bank contra transfer doesn't alter total cash/bank

      const counterClasses = j.entries
        .filter((e: any) => !cashIds.has(e.accountId))
        .map((e: any) => ({
          subType: e.account?.accountSubType,
          cls: e.account?.classification,
        }));

      const isInvesting =
        counterClasses.some((c: any) => c.subType === 'FIXED_ASSET') ||
        ['FIXED_ASSET_ACQ', 'FIXED_ASSET_DISPOSAL'].includes(j.sourceModule);
      const isFinancing =
        counterClasses.some((c: any) => c.cls === 'EQUITY' || c.subType === 'GENERAL');

      let section = 'OPERATING';
      if (isInvesting) {
        section = 'INVESTING';
        if (cashDeltaP > 0) investingInP += cashDeltaP;
        else investingOutP += Math.abs(cashDeltaP);
      } else if (isFinancing) {
        section = 'FINANCING';
        if (cashDeltaP > 0) financingInP += cashDeltaP;
        else financingOutP += Math.abs(cashDeltaP);
      } else {
        if (cashDeltaP > 0) operatingInP += cashDeltaP;
        else operatingOutP += Math.abs(cashDeltaP);
      }

      activityLines.push({
        journalNumber: j.journalNumber,
        journalDate: j.journalDate,
        section,
        sourceModule: j.sourceModule,
        narration: j.narration,
        inflow: cashDeltaP > 0 ? paiseToNumber(cashDeltaP) : 0,
        outflow: cashDeltaP < 0 ? paiseToNumber(Math.abs(cashDeltaP)) : 0,
      });
    }

    const netOperatingP = subPaise(operatingInP, operatingOutP);
    const netInvestingP = subPaise(investingInP, investingOutP);
    const netFinancingP = subPaise(financingInP, financingOutP);
    const netCashChangeP = netOperatingP + netInvestingP + netFinancingP;
    const closingCashP = openingCashP + netCashChangeP;

    return {
      statement: 'CASH_FLOW',
      fiscalYear: fy ? { id: fy.id, code: fy.code, name: fy.name } : null,
      sections: {
        operating: {
          inflow: paiseToNumber(operatingInP),
          outflow: paiseToNumber(operatingOutP),
          net: paiseToNumber(netOperatingP),
        },
        investing: {
          inflow: paiseToNumber(investingInP),
          outflow: paiseToNumber(investingOutP),
          net: paiseToNumber(netInvestingP),
        },
        financing: {
          inflow: paiseToNumber(financingInP),
          outflow: paiseToNumber(financingOutP),
          net: paiseToNumber(netFinancingP),
        },
      },
      summary: {
        openingCashAndBank: paiseToNumber(openingCashP),
        netIncreaseDecreaseInCash: paiseToNumber(netCashChangeP),
        closingCashAndBank: paiseToNumber(closingCashP),
      },
      activityLines,
    };
  }

  async getRegisters(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const registerType = query?.registerType || 'JOURNAL';
    const { fy, fromDate, toDate } = await this.resolveFyAndDates(query);
    const branchId = query?.branchId?.trim() || undefined;

    const where: any = {
      ...(fy?.id && !query?.fromDate ? { fiscalYearId: fy.id } : {}),
      ...(fromDate && toDate ? { journalDate: { gte: fromDate, lte: toDate } } : {}),
      ...(branchId ? { branchId } : {}),
    };
    if (registerType === 'PAYMENT') where.voucherType = 'PAYMENT';
    else if (registerType === 'RECEIPT') where.voucherType = 'RECEIPT';

    const rows = await this.prisma.finJournal.findMany({
      where,
      include: {
        branch: { select: { code: true, name: true } },
        entries: { include: { account: { select: { code: true, name: true } } } },
      },
      orderBy: [{ journalDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });

    return { registerType, count: rows.length, rows };
  }
}
