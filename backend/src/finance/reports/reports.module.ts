import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinGeneralLedgerModule } from '../general-ledger/general-ledger.module';
import { FinReportsController } from './reports.controller';
import { FinReportsService } from './reports.service';

@Module({
  imports: [DatabaseModule, FinCommonModule, FinGeneralLedgerModule],
  controllers: [FinReportsController],
  providers: [FinReportsService],
  exports: [FinReportsService],
})
export class FinReportsModule {}
