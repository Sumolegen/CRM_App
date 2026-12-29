import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinAccountsPayableController } from './accounts-payable.controller';
import { FinAccountsPayableService } from './accounts-payable.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinAccountsPayableController],
  providers: [FinAccountsPayableService],
  exports: [FinAccountsPayableService],
})
export class FinAccountsPayableModule {}
