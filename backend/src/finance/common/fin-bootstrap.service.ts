import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { getIndianFiscalYearInfo } from './fin-money.util';

const DEFAULT_GROUPS = [
  { code: 'GRP-ASSET', name: 'Assets', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Assets', parentCode: null },
  { code: 'GRP-CURR-ASSET', name: 'Current Assets', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Current Assets', parentCode: 'GRP-ASSET' },
  { code: 'GRP-CASH-BANK', name: 'Cash & Bank Balances', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Cash & Cash Equivalents', parentCode: 'GRP-CURR-ASSET' },
  { code: 'GRP-AR', name: 'Trade Receivables', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Trade Receivables', parentCode: 'GRP-CURR-ASSET' },
  { code: 'GRP-INVENTORY', name: 'Inventories', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Inventories', parentCode: 'GRP-CURR-ASSET' },
  { code: 'GRP-TAX-ASSET', name: 'GST Input & Tax Receivables', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Other Current Assets', parentCode: 'GRP-CURR-ASSET' },
  { code: 'GRP-FIXED-ASSET', name: 'Property, Plant & Equipment', classification: 'ASSET', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Non-Current PPE', parentCode: 'GRP-ASSET' },

  { code: 'GRP-LIABILITY', name: 'Liabilities', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Liabilities', parentCode: null },
  { code: 'GRP-CURR-LIAB', name: 'Current Liabilities', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Current Liabilities', parentCode: 'GRP-LIABILITY' },
  { code: 'GRP-AP', name: 'Trade Payables', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Trade Payables', parentCode: 'GRP-CURR-LIAB' },
  { code: 'GRP-TAX-LIAB', name: 'GST & Direct Tax Liabilities', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Statutory Dues', parentCode: 'GRP-CURR-LIAB' },
  { code: 'GRP-STAT-LIAB', name: 'Payroll & Statutory Payables', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Employee Benefits Payable', parentCode: 'GRP-CURR-LIAB' },
  { code: 'GRP-LONG-LIAB', name: 'Borrowings & Loans Payable', classification: 'LIABILITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Borrowings', parentCode: 'GRP-LIABILITY' },

  { code: 'GRP-EQUITY', name: 'Equity & Capital', classification: 'EQUITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Equity', parentCode: null },
  { code: 'GRP-SHARE-CAP', name: 'Capital Accounts', classification: 'EQUITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Share Capital', parentCode: 'GRP-EQUITY' },
  { code: 'GRP-RESERVES', name: 'Reserves & Retained Earnings', classification: 'EQUITY', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Reserves & Surplus', parentCode: 'GRP-EQUITY' },

  { code: 'GRP-INCOME', name: 'Income & Revenue', classification: 'INCOME', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Revenue', parentCode: null },
  { code: 'GRP-OP-REV', name: 'Revenue from Operations', classification: 'INCOME', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Revenue from Operations', parentCode: 'GRP-INCOME' },
  { code: 'GRP-OTHER-INC', name: 'Other & Interest Income', classification: 'INCOME', normalBalance: 'CREDIT', scheduleRef: 'Schedule III - Other Income', parentCode: 'GRP-INCOME' },

  { code: 'GRP-EXPENSE', name: 'Expenses', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Expenses', parentCode: null },
  { code: 'GRP-COGS', name: 'Cost of Goods & Purchases', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Purchases & COGS', parentCode: 'GRP-EXPENSE' },
  { code: 'GRP-PAYROLL-EXP', name: 'Employee Benefit Expenses', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Employee Benefits', parentCode: 'GRP-EXPENSE' },
  { code: 'GRP-OPEX', name: 'Operating & Admin Expenses', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Other Expenses', parentCode: 'GRP-EXPENSE' },
  { code: 'GRP-DEP-EXP', name: 'Depreciation & Amortisation', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Depreciation', parentCode: 'GRP-EXPENSE' },
  { code: 'GRP-FIN-COST', name: 'Finance Costs & Bank Charges', classification: 'EXPENSE', normalBalance: 'DEBIT', scheduleRef: 'Schedule III - Finance Costs', parentCode: 'GRP-EXPENSE' },
];

const DEFAULT_ACCOUNTS = [
  // Assets
  { code: '1110', name: 'Cash in Hand', groupCode: 'GRP-CASH-BANK', classification: 'ASSET', accountSubType: 'CASH', normalBalance: 'DEBIT', isPostable: true },
  { code: '1120', name: 'Bank Accounts', groupCode: 'GRP-CASH-BANK', classification: 'ASSET', accountSubType: 'BANK', normalBalance: 'DEBIT', isPostable: true },
  { code: '1130', name: 'Accounts Receivable', groupCode: 'GRP-AR', classification: 'ASSET', accountSubType: 'AR', normalBalance: 'DEBIT', isPostable: true },
  { code: '1140', name: 'Inventory', groupCode: 'GRP-INVENTORY', classification: 'ASSET', accountSubType: 'INVENTORY', normalBalance: 'DEBIT', isPostable: true },
  { code: '1150', name: 'Input GST', groupCode: 'GRP-TAX-ASSET', classification: 'ASSET', accountSubType: 'GST_INPUT', normalBalance: 'DEBIT', isPostable: false },
  { code: '1151', name: 'Input CGST', groupCode: 'GRP-TAX-ASSET', classification: 'ASSET', accountSubType: 'GST_INPUT', normalBalance: 'DEBIT', isPostable: true, parentCode: '1150' },
  { code: '1152', name: 'Input SGST', groupCode: 'GRP-TAX-ASSET', classification: 'ASSET', accountSubType: 'GST_INPUT', normalBalance: 'DEBIT', isPostable: true, parentCode: '1150' },
  { code: '1153', name: 'Input IGST', groupCode: 'GRP-TAX-ASSET', classification: 'ASSET', accountSubType: 'GST_INPUT', normalBalance: 'DEBIT', isPostable: true, parentCode: '1150' },
  { code: '1160', name: 'TDS Receivable', groupCode: 'GRP-TAX-ASSET', classification: 'ASSET', accountSubType: 'TDS_RECEIVABLE', normalBalance: 'DEBIT', isPostable: true },
  { code: '1210', name: 'Fixed Assets', groupCode: 'GRP-FIXED-ASSET', classification: 'ASSET', accountSubType: 'FIXED_ASSET', normalBalance: 'DEBIT', isPostable: true },
  { code: '1215', name: 'Accumulated Depreciation', groupCode: 'GRP-FIXED-ASSET', classification: 'ASSET', accountSubType: 'ACCUM_DEPRECIATION', normalBalance: 'CREDIT', isPostable: true },

  // Liabilities
  { code: '2110', name: 'Accounts Payable', groupCode: 'GRP-AP', classification: 'LIABILITY', accountSubType: 'AP', normalBalance: 'CREDIT', isPostable: true },
  { code: '2120', name: 'Salary Payable', groupCode: 'GRP-STAT-LIAB', classification: 'LIABILITY', accountSubType: 'SALARY_PAYABLE', normalBalance: 'CREDIT', isPostable: true },
  { code: '2125', name: 'Statutory Payables (EPF/ESI/PT/LWF)', groupCode: 'GRP-STAT-LIAB', classification: 'LIABILITY', accountSubType: 'STATUTORY_PAYABLE', normalBalance: 'CREDIT', isPostable: true },
  { code: '2130', name: 'Output GST', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'GST_OUTPUT', normalBalance: 'CREDIT', isPostable: false },
  { code: '2131', name: 'Output CGST', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'GST_OUTPUT', normalBalance: 'CREDIT', isPostable: true, parentCode: '2130' },
  { code: '2132', name: 'Output SGST', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'GST_OUTPUT', normalBalance: 'CREDIT', isPostable: true, parentCode: '2130' },
  { code: '2133', name: 'Output IGST', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'GST_OUTPUT', normalBalance: 'CREDIT', isPostable: true, parentCode: '2130' },
  { code: '2140', name: 'TDS Payable', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'TDS_PAYABLE', normalBalance: 'CREDIT', isPostable: true },
  { code: '2145', name: 'TCS Payable', groupCode: 'GRP-TAX-LIAB', classification: 'LIABILITY', accountSubType: 'TCS_PAYABLE', normalBalance: 'CREDIT', isPostable: true },
  { code: '2210', name: 'Loans Payable', groupCode: 'GRP-LONG-LIAB', classification: 'LIABILITY', accountSubType: 'GENERAL', normalBalance: 'CREDIT', isPostable: true },

  // Equity
  { code: '3100', name: "Owner's / Share Capital", groupCode: 'GRP-SHARE-CAP', classification: 'EQUITY', accountSubType: 'EQUITY', normalBalance: 'CREDIT', isPostable: true },
  { code: '3200', name: 'Retained Earnings', groupCode: 'GRP-RESERVES', classification: 'EQUITY', accountSubType: 'RETAINED_EARNINGS', normalBalance: 'CREDIT', isPostable: true },

  // Income
  { code: '4100', name: 'Sales Revenue', groupCode: 'GRP-OP-REV', classification: 'INCOME', accountSubType: 'REVENUE', normalBalance: 'CREDIT', isPostable: true },
  { code: '4200', name: 'Service Revenue', groupCode: 'GRP-OP-REV', classification: 'INCOME', accountSubType: 'REVENUE', normalBalance: 'CREDIT', isPostable: true },
  { code: '4300', name: 'Other Income', groupCode: 'GRP-OTHER-INC', classification: 'INCOME', accountSubType: 'REVENUE', normalBalance: 'CREDIT', isPostable: true },
  { code: '4400', name: 'Interest Income', groupCode: 'GRP-OTHER-INC', classification: 'INCOME', accountSubType: 'REVENUE', normalBalance: 'CREDIT', isPostable: true },

  // Expenses
  { code: '5100', name: 'Purchase & COGS Expenses', groupCode: 'GRP-COGS', classification: 'EXPENSE', accountSubType: 'COGS', normalBalance: 'DEBIT', isPostable: true },
  { code: '5200', name: 'Salary Expenses', groupCode: 'GRP-PAYROLL-EXP', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5210', name: 'Employer Statutory Contributions', groupCode: 'GRP-PAYROLL-EXP', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5300', name: 'Rent Expenses', groupCode: 'GRP-OPEX', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5310', name: 'Electricity Expenses', groupCode: 'GRP-OPEX', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5320', name: 'Office Expenses', groupCode: 'GRP-OPEX', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5330', name: 'Travel Expenses', groupCode: 'GRP-OPEX', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5340', name: 'Depreciation Expenses', groupCode: 'GRP-DEP-EXP', classification: 'EXPENSE', accountSubType: 'DEPRECIATION', normalBalance: 'DEBIT', isPostable: true },
  { code: '5350', name: 'Bank Charges', groupCode: 'GRP-FIN-COST', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
  { code: '5390', name: 'Round Off & Adjustment', groupCode: 'GRP-OPEX', classification: 'EXPENSE', accountSubType: 'EXPENSE', normalBalance: 'DEBIT', isPostable: true },
];

const MONTH_NAMES = [
  'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December', 'January', 'February', 'March',
];

@Injectable()
export class FinBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(FinBootstrapService.name);
  private initializedWorkspaces = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    this.ensureInitialized(null).catch((err) =>
      this.logger.warn(`Deferred Finance bootstrap notice: ${err?.message}`),
    );
  }

  async ensureFiscalYearPeriods(
    db: any,
    fiscalYearId: string,
    startYear: number,
    workspaceId?: string | null,
  ) {
    for (let i = 0; i < 12; i++) {
      const periodNumber = i + 1;
      const monthZeroBased = (3 + i) % 12; // Apr=3 .. Dec=11, Jan=0, Feb=1, Mar=2
      const yr = monthZeroBased >= 3 ? startYear : startYear + 1;
      const startDate = new Date(Date.UTC(yr, monthZeroBased, 1, 0, 0, 0, 0));
      const endDate = new Date(Date.UTC(yr, monthZeroBased + 1, 0, 23, 59, 59, 999));
      const periodCode = `${yr}-${String(monthZeroBased + 1).padStart(2, '0')}`;
      const name = `${MONTH_NAMES[i]} ${yr}`;

      await db.finAccountingPeriod.upsert({
        where: { fiscalYearId_periodNumber: { fiscalYearId, periodNumber } },
        update: {},
        create: {
          fiscalYearId,
          periodNumber,
          periodCode,
          name,
          startDate,
          endDate,
          status: 'OPEN',
          workspaceId: workspaceId ?? null,
        },
      });
    }
  }

  async ensureInitialized(workspaceId?: string | null) {
    const cacheKey = workspaceId || '__DEFAULT__';
    if (this.initializedWorkspaces.has(cacheKey)) return;

    // 1. Ensure current Indian Fiscal Year (1 Apr - 31 Mar) + 12 periods
    const fyInfo = getIndianFiscalYearInfo(new Date());
    const existingFy = await this.prisma.finFiscalYear.findUnique({
      where: { code: fyInfo.code },
    });
    const fy =
      existingFy ||
      (await this.prisma.finFiscalYear.create({
        data: {
          code: fyInfo.code,
          name: fyInfo.name,
          startDate: fyInfo.startDate,
          endDate: fyInfo.endDate,
          isCurrent: true,
          status: 'OPEN',
          workspaceId: workspaceId ?? null,
        },
      }));
    await this.ensureFiscalYearPeriods(this.prisma, fy.id, fyInfo.startYear, workspaceId);

    // 2. Ensure Indian Schedule III Account Groups
    const groupByCode = new Map<string, string>();
    for (const grp of DEFAULT_GROUPS) {
      const parentId = grp.parentCode ? groupByCode.get(grp.parentCode) ?? null : null;
      const saved = await this.prisma.finAccountGroup.upsert({
        where: { code: grp.code },
        update: {},
        create: {
          code: grp.code,
          name: grp.name,
          classification: grp.classification,
          normalBalance: grp.normalBalance,
          scheduleRef: grp.scheduleRef,
          parentId,
          isSystem: true,
          workspaceId: workspaceId ?? null,
        },
      });
      groupByCode.set(grp.code, saved.id);
    }

    // 3. Ensure default Indian Chart of Accounts
    const accByCode = new Map<string, string>();
    for (const acc of DEFAULT_ACCOUNTS) {
      const groupId = groupByCode.get(acc.groupCode);
      if (!groupId) continue;
      const parentId = (acc as any).parentCode ? accByCode.get((acc as any).parentCode) ?? null : null;
      const saved = await this.prisma.finChartOfAccount.upsert({
        where: { code: acc.code },
        update: {},
        create: {
          code: acc.code,
          name: acc.name,
          groupId,
          parentId,
          classification: acc.classification,
          accountSubType: acc.accountSubType,
          normalBalance: acc.normalBalance,
          openingBalanceType: acc.normalBalance,
          isPostable: acc.isPostable,
          isSystem: true,
          workspaceId: workspaceId ?? null,
        },
      });
      accByCode.set(acc.code, saved.id);
    }

    // 4. Ensure FinSettings linked to default control accounts
    const existingSettings = await this.prisma.finSettings.findFirst({
      where: { workspaceId: workspaceId ?? null },
    });
    if (!existingSettings) {
      await this.prisma.finSettings.create({
        data: {
          workspaceId: workspaceId ?? null,
          currentFiscalYearCode: fy.code,
          defaultCashAccountId: accByCode.get('1110') ?? null,
          defaultBankAccountId: accByCode.get('1120') ?? null,
          defaultArAccountId: accByCode.get('1130') ?? null,
          defaultInventoryAccountId: accByCode.get('1140') ?? null,
          defaultInputCgstAccountId: accByCode.get('1151') ?? null,
          defaultInputSgstAccountId: accByCode.get('1152') ?? null,
          defaultInputIgstAccountId: accByCode.get('1153') ?? null,
          defaultTdsReceivableAccountId: accByCode.get('1160') ?? null,
          defaultFixedAssetAccountId: accByCode.get('1210') ?? null,
          defaultAccumDepAccountId: accByCode.get('1215') ?? null,
          defaultApAccountId: accByCode.get('2110') ?? null,
          defaultSalaryPayableAccountId: accByCode.get('2120') ?? null,
          defaultStatPayableAccountId: accByCode.get('2125') ?? null,
          defaultOutputCgstAccountId: accByCode.get('2131') ?? null,
          defaultOutputSgstAccountId: accByCode.get('2132') ?? null,
          defaultOutputIgstAccountId: accByCode.get('2133') ?? null,
          defaultTdsPayableAccountId: accByCode.get('2140') ?? null,
          defaultTcsPayableAccountId: accByCode.get('2145') ?? null,
          defaultRetainedEarningsAccountId: accByCode.get('3200') ?? null,
          defaultSalesAccountId: accByCode.get('4100') ?? null,
          defaultInterestIncomeAccountId: accByCode.get('4400') ?? null,
          defaultPurchaseAccountId: accByCode.get('5100') ?? null,
          defaultCogsAccountId: accByCode.get('5100') ?? null,
          defaultSalaryExpenseAccountId: accByCode.get('5200') ?? null,
          defaultEmployerStatAccountId: accByCode.get('5210') ?? null,
          defaultDepExpenseAccountId: accByCode.get('5340') ?? null,
          defaultBankChargesAccountId: accByCode.get('5350') ?? null,
          defaultRoundOffAccountId: accByCode.get('5390') ?? null,
        },
      });
    }

    this.initializedWorkspaces.add(cacheKey);
  }
}
