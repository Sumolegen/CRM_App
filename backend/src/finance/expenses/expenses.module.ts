import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinExpensesController } from './expenses.controller';
import { FinExpensesService } from './expenses.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinExpensesController],
  providers: [FinExpensesService],
  exports: [FinExpensesService],
})
export class FinExpensesModule {}
