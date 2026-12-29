import { Module } from '@nestjs/common';
import { FinCommonModule } from './common/fin-common.module';
import { FinSettingsModule } from './settings/settings.module';
import { FinFiscalYearsModule } from './fiscal-years/fiscal-years.module';
import { FinCoaModule } from './chart-of-accounts/coa.module';
import { FinJournalsModule } from './journal-entries/journals.module';
import { FinGeneralLedgerModule } from './general-ledger/general-ledger.module';
import { FinVouchersModule } from './vouchers/vouchers.module';
import { FinAccountsPayableModule } from './accounts-payable/accounts-payable.module';
import { FinAccountsReceivableModule } from './accounts-receivable/accounts-receivable.module';
import { FinBankingModule } from './banking/banking.module';
import { FinBrsModule } from './bank-reconciliation/brs.module';
import { FinGstModule } from './gst/gst.module';
import { FinTdsModule } from './tds/tds.module';
import { FinExpensesModule } from './expenses/expenses.module';
import { FinFixedAssetsModule } from './fixed-assets/fixed-assets.module';
import { FinBudgetsModule } from './budgets/budgets.module';
import { FinApprovalsModule } from './approvals/approvals.module';
import { FinIntegrationsModule } from './integrations/integrations.module';
import { FinReportsModule } from './reports/reports.module';

@Module({
  imports: [
    FinCommonModule,
    FinSettingsModule,
    FinFiscalYearsModule,
    FinCoaModule,
    FinJournalsModule,
    FinGeneralLedgerModule,
    FinVouchersModule,
    FinAccountsPayableModule,
    FinAccountsReceivableModule,
    FinBankingModule,
    FinBrsModule,
    FinGstModule,
    FinTdsModule,
    FinExpensesModule,
    FinFixedAssetsModule,
    FinBudgetsModule,
    FinApprovalsModule,
    FinIntegrationsModule,
    FinReportsModule,
  ],
  exports: [
    FinCommonModule,
    FinSettingsModule,
    FinFiscalYearsModule,
    FinCoaModule,
    FinJournalsModule,
    FinGeneralLedgerModule,
    FinVouchersModule,
    FinAccountsPayableModule,
    FinAccountsReceivableModule,
    FinBankingModule,
    FinBrsModule,
    FinGstModule,
    FinTdsModule,
    FinExpensesModule,
    FinFixedAssetsModule,
    FinBudgetsModule,
    FinApprovalsModule,
    FinIntegrationsModule,
    FinReportsModule,
  ],
})
export class FinanceModule {}
