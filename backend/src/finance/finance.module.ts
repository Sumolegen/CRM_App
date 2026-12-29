import { Module } from '@nestjs/common';
import { FinCommonModule } from './common/fin-common.module';
import { FinSettingsModule } from './settings/settings.module';
import { FinFiscalYearsModule } from './fiscal-years/fiscal-years.module';
import { FinCoaModule } from './chart-of-accounts/coa.module';
import { FinJournalsModule } from './journal-entries/journals.module';
import { FinGeneralLedgerModule } from './general-ledger/general-ledger.module';
import { FinVouchersModule } from './vouchers/vouchers.module';

@Module({
  imports: [
    FinCommonModule,
    FinSettingsModule,
    FinFiscalYearsModule,
    FinCoaModule,
    FinJournalsModule,
    FinGeneralLedgerModule,
    FinVouchersModule,
  ],
  exports: [
    FinCommonModule,
    FinSettingsModule,
    FinFiscalYearsModule,
    FinCoaModule,
    FinJournalsModule,
    FinGeneralLedgerModule,
    FinVouchersModule,
  ],
})
export class FinanceModule {}
