import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmCommonModule } from '../common/hrm-common.module';
import { HrmBranchesController } from './branches.controller';
import { HrmBranchesService } from './branches.service';

@Module({
  imports: [DatabaseModule, HrmCommonModule],
  controllers: [HrmBranchesController],
  providers: [HrmBranchesService],
  exports: [HrmBranchesService],
})
export class HrmBranchesModule {}
