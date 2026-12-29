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
  JournalLineInput,
  paiseToNumber,
  toPaise,
} from '../common';
import {
  CloseFiscalYearDto,
  CreateFiscalYearDto,
  ReopenPeriodDto,
} from './dto/fiscal-year.dto';

@Injectable()
export class FinFiscalYearsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  async findAll(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const data = await this.prisma.finFiscalYear.findMany({
      include: {
        periods: { orderBy: { periodNumber: 'asc' } },
      },
      orderBy: { startDate: 'desc' },
    });
    return { data };
  }

  async create(dto: CreateFiscalYearDto, user?: any) {
    const startYear = Number(dto.startYear);
    const endYear = startYear + 1;
    const shortEnd = String(endYear).slice(-2);
    const code = (dto.code || `FY-${startYear}-${shortEnd}`).trim().toUpperCase();
    const name = (dto.name || `FY ${startYear}-${shortEnd}`).trim();

    const existing = await this.prisma.finFiscalYear.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Fiscal Year '${code}' already exists.`);
    }

    const startDate = new Date(Date.UTC(startYear, 3, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(endYear, 2, 31, 23, 59, 59, 999));
    const workspaceId = user?.activeWorkspaceId ?? null;
    const actorId = user?.id ?? user?.userId ?? null;

    const fy = await this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.finFiscalYear.updateMany({ data: { isCurrent: false } });
      }
      const created = await tx.finFiscalYear.create({
        data: {
          code,
          name,
          startDate,
          endDate,
          isCurrent: Boolean(dto.isCurrent),
          status: 'OPEN',
          createdBy: actorId,
          workspaceId,
        },
      });

      await this.bootstrap.ensureFiscalYearPeriods(tx, created.id, startYear, workspaceId);

      if (dto.isCurrent) {
        await tx.finSettings.updateMany({
          where: { workspaceId },
          data: { currentFiscalYearCode: created.code },
        });
      }

      await this.auditHelper.logFinancialEvent({
        action: 'CREATE',
        transactionType: 'FISCAL_YEAR',
        transactionNumber: created.code,
        entityId: created.id,
        user,
        workspaceId,
        updatedValues: { code, name, startDate, endDate },
        tx,
      });

      return tx.finFiscalYear.findUnique({
        where: { id: created.id },
        include: { periods: { orderBy: { periodNumber: 'asc' } } },
      });
    });

    return fy;
  }

  async setCurrent(fiscalYearId: string, user?: any) {
    const fy = await this.prisma.finFiscalYear.findUnique({ where: { id: fiscalYearId } });
    if (!fy) throw new NotFoundException('Fiscal Year not found');

    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.prisma.$transaction(async (tx) => {
      await tx.finFiscalYear.updateMany({ data: { isCurrent: false } });
      await tx.finFiscalYear.update({ where: { id: fy.id }, data: { isCurrent: true } });
      await tx.finSettings.updateMany({
        where: { workspaceId },
        data: { currentFiscalYearCode: fy.code },
      });
      await this.auditHelper.logFinancialEvent({
        action: 'SET_CURRENT',
        transactionType: 'FISCAL_YEAR',
        transactionNumber: fy.code,
        entityId: fy.id,
        user,
        workspaceId,
        updatedValues: { isCurrent: true },
        tx,
      });
    });

    return this.prisma.finFiscalYear.findUnique({
      where: { id: fy.id },
      include: { periods: { orderBy: { periodNumber: 'asc' } } },
    });
  }

  async lockPeriod(periodId: string, user?: any) {
    const period = await this.prisma.finAccountingPeriod.findUnique({
      where: { id: periodId },
      include: { fiscalYear: true },
    });
    if (!period) throw new NotFoundException('Accounting period not found');
    if (period.status === 'CLOSED') {
      throw new BadRequestException(`Period '${period.name}' is already CLOSED.`);
    }

    const pendingDrafts = await this.prisma.finJournal.count({
      where: {
        periodId: period.id,
        status: { in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'] },
      },
    });
    if (pendingDrafts > 0) {
      throw new BadRequestException(
        `Cannot lock period '${period.name}': ${pendingDrafts} unposted draft/pending journal(s) exist in this period.`,
      );
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const updated = await this.prisma.finAccountingPeriod.update({
      where: { id: period.id },
      data: {
        status: 'LOCKED',
        lockedBy: actorId,
        lockedAt: new Date(),
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'LOCK_PERIOD',
      transactionType: 'ACCOUNTING_PERIOD',
      transactionNumber: period.periodCode,
      entityId: period.id,
      user,
      previousValues: { status: period.status },
      updatedValues: { status: 'LOCKED' },
    });

    return updated;
  }

  async reopenPeriod(periodId: string, dto: ReopenPeriodDto, user?: any) {
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException('Authorized reason is mandatory to reopen a locked period.');
    }
    const period = await this.prisma.finAccountingPeriod.findUnique({
      where: { id: periodId },
      include: { fiscalYear: true },
    });
    if (!period) throw new NotFoundException('Accounting period not found');
    if (period.fiscalYear?.status === 'CLOSED') {
      throw new BadRequestException(
        `Fiscal Year '${period.fiscalYear.code}' is year-end CLOSED and cannot be reopened at period level.`,
      );
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const updated = await this.prisma.finAccountingPeriod.update({
      where: { id: period.id },
      data: {
        status: 'OPEN',
        reopenedBy: actorId,
        reopenedAt: new Date(),
        reopenReason: dto.reason.trim(),
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'REOPEN_PERIOD',
      transactionType: 'ACCOUNTING_PERIOD',
      transactionNumber: period.periodCode,
      entityId: period.id,
      user,
      previousValues: { status: period.status },
      updatedValues: { status: 'OPEN', reason: dto.reason.trim() },
    });

    return updated;
  }

  /**
   * Executes Indian Financial Year Closing:
   * - Calculates net Income & Expense totals across all POSTED journals in the FY
   * - Creates a balanced CLOSING journal zeroing P&L accounts and transferring Net Profit/Loss to Retained Earnings
   * - Locks all 12 periods & marks Fiscal Year CLOSED
   * - Optionally carries forward Balance Sheet (ASSET/LIABILITY/EQUITY) closing balances into next FY opening balances
   */
  async closeFiscalYear(fiscalYearId: string, dto: CloseFiscalYearDto, user?: any) {
    const fy = await this.prisma.finFiscalYear.findUnique({
      where: { id: fiscalYearId },
      include: { periods: { orderBy: { periodNumber: 'asc' } } },
    });
    if (!fy) throw new NotFoundException('Fiscal Year not found');
    if (fy.status === 'CLOSED') {
      throw new BadRequestException(`Fiscal Year '${fy.code}' is already closed.`);
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const workspaceId = user?.activeWorkspaceId ?? fy.workspaceId ?? null;

    return this.prisma.$transaction(async (tx) => {
      const pendingCount = await tx.finJournal.count({
        where: {
          fiscalYearId: fy.id,
          status: { in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'] },
        },
      });
      if (pendingCount > 0) {
        throw new BadRequestException(
          `Cannot execute Year-End Close: ${pendingCount} unposted journal(s) exist in ${fy.code}.`,
        );
      }

      const settings = await tx.finSettings.findFirst({ where: { workspaceId } });
      const retainedEarningsId =
        dto.retainedEarningsAccountId || settings?.defaultRetainedEarningsAccountId;
      if (!retainedEarningsId) {
        throw new BadRequestException(
          'Retained Earnings control account must be configured before Year-End Close.',
        );
      }

      const accounts = await tx.finChartOfAccount.findMany({
        where: { isDeleted: false },
      });
      const accMap = new Map<string, any>(accounts.map((a: any) => [a.id, a]));

      const entries = await tx.finJournalEntry.findMany({
        where: {
          journal: {
            fiscalYearId: fy.id,
            status: 'POSTED',
          },
        },
      });

      const openingRows = await tx.finOpeningBalance.findMany({
        where: { fiscalYearId: fy.id },
      });

      const netByAccPaise = new Map<string, number>();
      for (const ob of openingRows) {
        const prev = netByAccPaise.get(ob.accountId) || 0;
        netByAccPaise.set(
          ob.accountId,
          prev + toPaise(ob.debitAmount) - toPaise(ob.creditAmount),
        );
      }
      for (const line of entries) {
        const prev = netByAccPaise.get(line.accountId) || 0;
        netByAccPaise.set(
          line.accountId,
          prev + toPaise(line.debitAmount) - toPaise(line.creditAmount),
        );
      }

      // Temporarily ensure last period is OPEN so closing journal can post cleanly
      const lastPeriod = fy.periods[fy.periods.length - 1];
      if (!lastPeriod) {
        throw new BadRequestException(`No accounting periods defined for ${fy.code}`);
      }
      if (lastPeriod.status !== 'OPEN') {
        await tx.finAccountingPeriod.update({
          where: { id: lastPeriod.id },
          data: { status: 'OPEN' },
        });
      }

      const closingLines: JournalLineInput[] = [];
      let totalPnlNetCreditPaise = 0; // Positive = Profit, Negative = Loss

      for (const [accountId, netDrMinusCr] of netByAccPaise.entries()) {
        if (netDrMinusCr === 0) continue;
        const acc = accMap.get(accountId);
        if (!acc) continue;
        if (acc.classification === 'INCOME' || acc.classification === 'EXPENSE') {
          if (netDrMinusCr < 0) {
            // Net Credit balance (e.g. Revenue) -> Debit to close
            const amt = paiseToNumber(Math.abs(netDrMinusCr));
            closingLines.push({
              accountId,
              description: `Year-end P&L close (${acc.code} ${acc.name})`,
              debitAmount: amt,
              creditAmount: 0,
            });
            totalPnlNetCreditPaise += Math.abs(netDrMinusCr);
          } else {
            // Net Debit balance (e.g. Expense) -> Credit to close
            const amt = paiseToNumber(netDrMinusCr);
            closingLines.push({
              accountId,
              description: `Year-end P&L close (${acc.code} ${acc.name})`,
              debitAmount: 0,
              creditAmount: amt,
            });
            totalPnlNetCreditPaise -= netDrMinusCr;
          }
        }
      }

      let closingJournal: any = null;
      if (closingLines.length > 0 && totalPnlNetCreditPaise !== 0) {
        closingLines.push({
          accountId: retainedEarningsId,
          description: `Net Profit / (Loss) transferred to Retained Earnings for ${fy.code}`,
          debitAmount: totalPnlNetCreditPaise < 0 ? paiseToNumber(Math.abs(totalPnlNetCreditPaise)) : 0,
          creditAmount: totalPnlNetCreditPaise > 0 ? paiseToNumber(totalPnlNetCreditPaise) : 0,
        });

        closingJournal = await this.postingHelper.createJournal(tx, {
          journalDate: fy.endDate,
          voucherType: 'CLOSING',
          narration: `Year-End Closing & Retained Earnings Transfer for ${fy.code}`,
          referenceNumber: fy.code,
          sourceModule: 'YEAR_CLOSE',
          sourceDocumentId: fy.id,
          lines: closingLines,
          postImmediately: true,
          user,
          workspaceId,
        });
      }

      // Close all periods and fiscal year
      await tx.finAccountingPeriod.updateMany({
        where: { fiscalYearId: fy.id },
        data: { status: 'CLOSED', lockedBy: actorId, lockedAt: new Date() },
      });

      const closedFy = await tx.finFiscalYear.update({
        where: { id: fy.id },
        data: {
          status: 'CLOSED',
          isCurrent: false,
          closingJournalId: closingJournal?.id ?? null,
          retainedEarningsAmount: paiseToNumber(totalPnlNetCreditPaise),
          closedBy: actorId,
          closedAt: new Date(),
          updatedBy: actorId,
        },
        include: { periods: { orderBy: { periodNumber: 'asc' } } },
      });

      let carriedForwardToFy: string | null = null;
      if (dto.carryForwardBalances) {
        const nextStartYear = new Date(fy.startDate).getUTCFullYear() + 1;
        const nextEndYear = nextStartYear + 1;
        const nextCode = `FY-${nextStartYear}-${String(nextEndYear).slice(-2)}`;
        let nextFy = await tx.finFiscalYear.findUnique({ where: { code: nextCode } });
        if (!nextFy) {
          nextFy = await tx.finFiscalYear.create({
            data: {
              code: nextCode,
              name: `FY ${nextStartYear}-${String(nextEndYear).slice(-2)}`,
              startDate: new Date(Date.UTC(nextStartYear, 3, 1, 0, 0, 0, 0)),
              endDate: new Date(Date.UTC(nextEndYear, 2, 31, 23, 59, 59, 999)),
              isCurrent: true,
              status: 'OPEN',
              createdBy: actorId,
              workspaceId,
            },
          });
          await this.bootstrap.ensureFiscalYearPeriods(tx, nextFy.id, nextStartYear, workspaceId);
        } else {
          await tx.finFiscalYear.update({ where: { id: nextFy.id }, data: { isCurrent: true } });
        }

        // Update Retained Earnings carried forward balance
        netByAccPaise.set(
          retainedEarningsId,
          (netByAccPaise.get(retainedEarningsId) || 0) - totalPnlNetCreditPaise,
        );

        await tx.finOpeningBalance.deleteMany({ where: { fiscalYearId: nextFy.id } });
        for (const [accountId, balPaise] of netByAccPaise.entries()) {
          if (balPaise === 0) continue;
          const acc = accMap.get(accountId);
          if (!acc || acc.classification === 'INCOME' || acc.classification === 'EXPENSE') continue;
          await tx.finOpeningBalance.create({
            data: {
              fiscalYearId: nextFy.id,
              accountId,
              debitAmount: balPaise > 0 ? paiseToNumber(balPaise) : 0,
              creditAmount: balPaise < 0 ? paiseToNumber(Math.abs(balPaise)) : 0,
              asOfDate: nextFy.startDate,
              notes: `Opening carry-forward from closed ${fy.code}`,
              createdBy: actorId,
              workspaceId,
            },
          });
        }
        carriedForwardToFy = nextFy.code;
      }

      await this.auditHelper.logFinancialEvent({
        action: 'YEAR_END_CLOSE',
        transactionType: 'FISCAL_YEAR',
        transactionNumber: fy.code,
        entityId: fy.id,
        user,
        workspaceId,
        previousValues: { status: fy.status },
        updatedValues: {
          status: 'CLOSED',
          retainedEarningsTransferred: paiseToNumber(totalPnlNetCreditPaise),
          closingJournalNumber: closingJournal?.journalNumber ?? null,
          carriedForwardToFy,
        },
        tx,
      });

      return {
        fiscalYear: closedFy,
        closingJournal,
        retainedEarningsTransferred: paiseToNumber(totalPnlNetCreditPaise),
        carriedForwardToFy,
      };
    });
  }
}
