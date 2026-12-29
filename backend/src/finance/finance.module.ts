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
  ],
})
export class FinanceModule {}
