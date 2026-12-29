import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinFiscalYearsController } from './fiscal-years.controller';
import { FinFiscalYearsService } from './fiscal-years.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinFiscalYearsController],
  providers: [FinFiscalYearsService],
  exports: [FinFiscalYearsService],
})
export class FinFiscalYearsModule {}
