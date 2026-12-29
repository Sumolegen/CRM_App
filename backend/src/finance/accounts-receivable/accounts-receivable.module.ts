import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinAccountsReceivableController } from './accounts-receivable.controller';
import { FinAccountsReceivableService } from './accounts-receivable.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinAccountsReceivableController],
  providers: [FinAccountsReceivableService],
  exports: [FinAccountsReceivableService],
})
export class FinAccountsReceivableModule {}
