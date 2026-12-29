import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinBankingModule } from '../banking/banking.module';
import { FinBrsController } from './brs.controller';
import { FinBrsService } from './brs.service';

@Module({
  imports: [DatabaseModule, FinBankingModule],
  controllers: [FinBrsController],
  providers: [FinBrsService],
  exports: [FinBrsService],
})
export class FinBrsModule {}
