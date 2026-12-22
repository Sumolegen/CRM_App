import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmCommonModule } from '../common/hrm-common.module';
import { HrmStatutoryRulesController } from './statutory-rules.controller';
import { HrmStatutoryRulesService } from './statutory-rules.service';

@Module({
  imports: [DatabaseModule, HrmCommonModule],
  controllers: [HrmStatutoryRulesController],
  providers: [HrmStatutoryRulesService],
  exports: [HrmStatutoryRulesService],
})
export class HrmStatutoryRulesModule {}
