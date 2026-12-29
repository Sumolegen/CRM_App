import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FinBootstrapService, paiseToNumber, toPaise } from '../common';

@Injectable()
export class FinGeneralLedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bootstrap: FinBootstrapService,
  ) {}

  async getAccountLedger(accountId: string, query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const account = await this.prisma.finChartOfAccount.findUnique({
      where: { id: accountId },
      include: {
        group: true,
        branch: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
    });
    if (!account || account.isDeleted) {
      throw new NotFoundException('Chart of Accounts ledger not found');
    }

    let fy = query?.fiscalYearId
      ? await this.prisma.finFiscalYear.findUnique({ where: { id: query.fiscalYearId } })
      : await this.prisma.finFiscalYear.findFirst({ where: { isCurrent: true }, orderBy: { startDate: 'desc' } });

    const fromDate = query?.fromDate
      ? new Date(query.fromDate)
      : fy?.startDate ?? new Date(Date.UTC(new Date().getUTCFullYear(), 3, 1));
    const toDate = query?.toDate ? new Date(query.toDate) : new Date(8640000000000000);
    if (query?.toDate) toDate.setHours(23, 59, 59, 999);

    const branchId = query?.branchId?.trim() || undefined;
    const costCenterId = query?.costCenterId?.trim() || undefined;

    const obWhere: any = { accountId };
    if (fy?.id) obWhere.fiscalYearId = fy.id;
    if (branchId) obWhere.branchId = branchId;
    if (costCenterId) obWhere.costCenterId = costCenterId;

    const obRows = await this.prisma.finOpeningBalance.findMany({ where: obWhere });

    let openingNetPaise = 0; // +ve = Debit, -ve = Credit
    if (obRows.length > 0) {
      for (const r of obRows) {
        openingNetPaise += toPaise(r.debitAmount) - toPaise(r.creditAmount);
      }
    } else if (!branchId && !costCenterId) {
      openingNetPaise =
        account.openingBalanceType === 'DEBIT'
          ? toPaise(account.openingBalance)
          : -toPaise(account.openingBalance);
    }

    // Add posted activity strictly prior to fromDate (within same FY or general range)
    const priorWhere: any = {
      accountId,
      journal: {
        status: 'POSTED',
        ...(fy?.id ? { fiscalYearId: fy.id } : {}),
        journalDate: { lt: fromDate },
      },
      ...(branchId ? { branchId } : {}),
      ...(costCenterId ? { costCenterId } : {}),
    };
    const priorEntries = await this.prisma.finJournalEntry.findMany({
      where: priorWhere,
      select: { debitAmount: true, creditAmount: true },
    });
    for (const p of priorEntries) {
      openingNetPaise += toPaise(p.debitAmount) - toPaise(p.creditAmount);
    }

    const periodEntries = await this.prisma.finJournalEntry.findMany({
      where: {
        accountId,
        journal: {
          status: 'POSTED',
          ...(fy?.id && !query?.fromDate ? { fiscalYearId: fy.id } : {}),
          journalDate: { gte: fromDate, lte: toDate },
        },
        ...(branchId ? { branchId } : {}),
        ...(costCenterId ? { costCenterId } : {}),
      },
      include: {
        journal: {
          select: {
            id: true,
            journalNumber: true,
            journalDate: true,
            voucherType: true,
            narration: true,
            referenceNumber: true,
            sourceModule: true,
            sourceDocumentId: true,
          },
        },
        branch: { select: { id: true, code: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }, { lineOrder: 'asc' }],
    });

    let runningNetPaise = openingNetPaise;
    let totalPeriodDrPaise = 0;
    let totalPeriodCrPaise = 0;

    const ledgerRows = periodEntries.map((e: any) => {
      const dr = toPaise(e.debitAmount);
      const cr = toPaise(e.creditAmount);
      totalPeriodDrPaise += dr;
      totalPeriodCrPaise += cr;
      runningNetPaise += dr - cr;

      return {
        id: e.id,
        journalId: e.journal?.id,
        journalNumber: e.journal?.journalNumber,
        journalDate: e.journal?.journalDate || e.entryDate,
        voucherType: e.journal?.voucherType,
        referenceNumber: e.journal?.referenceNumber,
        sourceModule: e.journal?.sourceModule,
        description: e.description || e.journal?.narration,
        branch: e.branch,
        costCenter: e.costCenter,
        partyName: e.partyName,
        debitAmount: paiseToNumber(dr),
        creditAmount: paiseToNumber(cr),
        runningBalanceAbs: paiseToNumber(Math.abs(runningNetPaise)),
        runningBalanceSide: runningNetPaise >= 0 ? 'DEBIT' : 'CREDIT',
      };
    });

    return {
      account: {
        id: account.id,
        code: account.code,
        name: account.name,
        classification: account.classification,
        normalBalance: account.normalBalance,
        group: account.group,
      },
      fiscalYear: fy ? { id: fy.id, code: fy.code, name: fy.name } : null,
      openingBalance: paiseToNumber(Math.abs(openingNetPaise)),
      openingBalanceSide: openingNetPaise >= 0 ? 'DEBIT' : 'CREDIT',
      totalDebit: paiseToNumber(totalPeriodDrPaise),
      totalCredit: paiseToNumber(totalPeriodCrPaise),
      closingBalance: paiseToNumber(Math.abs(runningNetPaise)),
      closingBalanceSide: runningNetPaise >= 0 ? 'DEBIT' : 'CREDIT',
      entries: ledgerRows,
    };
  }

  async getTrialBalance(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);

    const fy = query?.fiscalYearId
      ? await this.prisma.finFiscalYear.findUnique({ where: { id: query.fiscalYearId } })
      : await this.prisma.finFiscalYear.findFirst({ where: { isCurrent: true }, orderBy: { startDate: 'desc' } });

    const branchId = query?.branchId?.trim() || undefined;
    const hideZero = query?.hideZero === 'true';
    const asOfDate = query?.asOfDate ? new Date(query.asOfDate) : undefined;
    if (asOfDate) asOfDate.setHours(23, 59, 59, 999);

    const [accounts, openingRows, entries] = await Promise.all([
      this.prisma.finChartOfAccount.findMany({
        where: { isDeleted: false, isPostable: true },
        include: { group: { select: { code: true, name: true, scheduleRef: true } } },
        orderBy: { code: 'asc' },
      }),
      fy
        ? this.prisma.finOpeningBalance.findMany({
            where: {
              fiscalYearId: fy.id,
              ...(branchId ? { branchId } : {}),
            },
          })
        : Promise.resolve([]),
      this.prisma.finJournalEntry.findMany({
        where: {
          journal: {
            status: 'POSTED',
            ...(fy ? { fiscalYearId: fy.id } : {}),
            ...(asOfDate ? { journalDate: { lte: asOfDate } } : {}),
          },
          ...(branchId ? { branchId } : {}),
        },
        select: { accountId: true, debitAmount: true, creditAmount: true },
      }),
    ]);

    const obByAcc = new Map<string, number>();
    for (const r of openingRows) {
      obByAcc.set(
        r.accountId,
        (obByAcc.get(r.accountId) || 0) + toPaise(r.debitAmount) - toPaise(r.creditAmount),
      );
    }

    const mvByAcc = new Map<string, { dr: number; cr: number }>();
    for (const e of entries) {
      const cur = mvByAcc.get(e.accountId) || { dr: 0, cr: 0 };
      cur.dr += toPaise(e.debitAmount);
      cur.cr += toPaise(e.creditAmount);
      mvByAcc.set(e.accountId, cur);
    }

    let sumOpenDr = 0;
    let sumOpenCr = 0;
    let sumPeriodDr = 0;
    let sumPeriodCr = 0;
    let sumCloseDr = 0;
    let sumCloseCr = 0;

    const rows: any[] = [];
    for (const acc of accounts) {
      const obNet = obByAcc.get(acc.id) ?? 0;
      const openDr = obNet > 0 ? obNet : 0;
      const openCr = obNet < 0 ? Math.abs(obNet) : 0;
      const mv = mvByAcc.get(acc.id) || { dr: 0, cr: 0 };
      const closingNet = obNet + (mv.dr - mv.cr);
      const closeDr = closingNet > 0 ? closingNet : 0;
      const closeCr = closingNet < 0 ? Math.abs(closingNet) : 0;

      if (hideZero && openDr === 0 && openCr === 0 && mv.dr === 0 && mv.cr === 0) {
        continue;
      }

      sumOpenDr += openDr;
      sumOpenCr += openCr;
      sumPeriodDr += mv.dr;
      sumPeriodCr += mv.cr;
      sumCloseDr += closeDr;
      sumCloseCr += closeCr;

      rows.push({
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        classification: acc.classification,
        groupName: acc.group?.name,
        openingDebit: paiseToNumber(openDr),
        openingCredit: paiseToNumber(openCr),
        periodDebit: paiseToNumber(mv.dr),
        periodCredit: paiseToNumber(mv.cr),
        closingDebit: paiseToNumber(closeDr),
        closingCredit: paiseToNumber(closeCr),
      });
    }

    return {
      fiscalYear: fy ? { id: fy.id, code: fy.code, name: fy.name } : null,
      asOfDate: asOfDate ? asOfDate.toISOString() : new Date().toISOString(),
      rows,
      totals: {
        openingDebit: paiseToNumber(sumOpenDr),
        openingCredit: paiseToNumber(sumOpenCr),
        periodDebit: paiseToNumber(sumPeriodDr),
        periodCredit: paiseToNumber(sumPeriodCr),
        closingDebit: paiseToNumber(sumCloseDr),
        closingCredit: paiseToNumber(sumCloseCr),
        isBalanced: sumCloseDr === sumCloseCr,
        difference: paiseToNumber(sumCloseDr - sumCloseCr),
      },
    };
  }

  async getAccountingOverview(query?: any, user?: any) {
    const tb = await this.getTrialBalance(query, user);
    let assetsPaise = 0;
    let liabilitiesPaise = 0;
    let equityPaise = 0;
    let incomePaise = 0;
    let expensePaise = 0;
    let cashPaise = 0;
    let bankPaise = 0;

    const accounts = await this.prisma.finChartOfAccount.findMany({
      where: { isDeleted: false, isPostable: true },
      select: { id: true, accountSubType: true, classification: true },
    });
    const metaMap = new Map<string, any>(accounts.map((a: any) => [a.id, a]));

    for (const r of tb.rows) {
      const drMinusCr = toPaise(r.closingDebit) - toPaise(r.closingCredit);
      const m = metaMap.get(r.accountId);
      switch (r.classification) {
        case 'ASSET':
          assetsPaise += drMinusCr;
          if (m?.accountSubType === 'CASH') cashPaise += drMinusCr;
          if (m?.accountSubType === 'BANK') bankPaise += drMinusCr;
          break;
        case 'LIABILITY':
          liabilitiesPaise += -drMinusCr;
          break;
        case 'EQUITY':
          equityPaise += -drMinusCr;
          break;
        case 'INCOME':
          incomePaise += -drMinusCr;
          break;
        case 'EXPENSE':
          expensePaise += drMinusCr;
          break;
      }
    }

    const [
      postedJournalsCount,
      pendingApprovalJournals,
      draftVouchersCount,
      coaCount,
      recentJournals,
    ] = await Promise.all([
      this.prisma.finJournal.count({ where: { status: 'POSTED' } }),
      this.prisma.finJournal.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.prisma.finVoucher.count({ where: { status: { in: ['DRAFT', 'PENDING_APPROVAL'] } } }),
      this.prisma.finChartOfAccount.count({ where: { isDeleted: false, isActive: true } }),
      this.prisma.finJournal.findMany({
        take: 10,
        orderBy: [{ journalDate: 'desc' }, { createdAt: 'desc' }],
        include: { branch: { select: { name: true, code: true } } },
      }),
    ]);

    return {
      fiscalYear: tb.fiscalYear,
      kpis: {
        totalAssets: paiseToNumber(assetsPaise),
        totalLiabilities: paiseToNumber(liabilitiesPaise),
        totalEquity: paiseToNumber(equityPaise),
        totalRevenue: paiseToNumber(incomePaise),
        totalExpenses: paiseToNumber(expensePaise),
        netProfit: paiseToNumber(incomePaise - expensePaise),
        cashBalance: paiseToNumber(cashPaise),
        bankBalance: paiseToNumber(bankPaise),
        postedJournalsCount,
        pendingApprovalJournals,
        draftVouchersCount,
        coaCount,
        trialBalanceBalanced: tb.totals.isBalanced,
      },
      recentJournals,
    };
  }
}
