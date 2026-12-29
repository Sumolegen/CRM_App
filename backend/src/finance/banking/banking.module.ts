import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinBankingController } from './banking.controller';
import { FinBankingService } from './banking.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinBankingController],
  providers: [FinBankingService],
  exports: [FinBankingService],
})
export class FinBankingModule {}
