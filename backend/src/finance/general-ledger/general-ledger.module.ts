import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinGeneralLedgerController } from './general-ledger.controller';
import { FinGeneralLedgerService } from './general-ledger.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinGeneralLedgerController],
  providers: [FinGeneralLedgerService],
  exports: [FinGeneralLedgerService],
})
export class FinGeneralLedgerModule {}
