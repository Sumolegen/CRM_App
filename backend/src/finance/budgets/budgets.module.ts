import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinBudgetsController } from './budgets.controller';
import { FinBudgetsService } from './budgets.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinBudgetsController],
  providers: [FinBudgetsService],
  exports: [FinBudgetsService],
})
export class FinBudgetsModule {}
