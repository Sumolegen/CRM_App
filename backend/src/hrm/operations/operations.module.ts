import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmOperationsController } from './operations.controller';
import { HrmMaternityService } from './maternity.service';
import { HrmPoshService } from './posh.service';
import { HrmExitFnfService } from './exit-fnf.service';

@Module({
  imports: [DatabaseModule],
  controllers: [HrmOperationsController],
  providers: [HrmMaternityService, HrmPoshService, HrmExitFnfService],
  exports: [HrmMaternityService, HrmPoshService, HrmExitFnfService],
})
export class HrmOperationsModule {}
