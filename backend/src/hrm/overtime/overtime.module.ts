import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmCommonModule } from '../common/hrm-common.module';
import { HrmStatutoryRulesModule } from '../statutory-rules/statutory-rules.module';
import { HrmOvertimeController } from './overtime.controller';
import { HrmOvertimeService } from './overtime.service';

@Module({
  imports: [DatabaseModule, HrmCommonModule, HrmStatutoryRulesModule],
  controllers: [HrmOvertimeController],
  providers: [HrmOvertimeService],
  exports: [HrmOvertimeService],
})
export class HrmOvertimeModule {}
