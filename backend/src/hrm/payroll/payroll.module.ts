import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmStatutoryRulesModule } from '../statutory-rules/statutory-rules.module';
import { HrmPayrollController } from './payroll.controller';
import { HrmPayrollService } from './payroll.service';
import { HrmSalaryStructuresService } from './salary-structures.service';

@Module({
  imports: [DatabaseModule, HrmStatutoryRulesModule],
  controllers: [HrmPayrollController],
  providers: [HrmPayrollService, HrmSalaryStructuresService],
  exports: [HrmPayrollService, HrmSalaryStructuresService],
})
export class HrmPayrollModule {}
