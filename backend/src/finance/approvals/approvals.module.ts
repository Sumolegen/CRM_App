import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinApprovalsController } from './approvals.controller';
import { FinApprovalsService } from './approvals.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinApprovalsController],
  providers: [FinApprovalsService],
  exports: [FinApprovalsService],
})
export class FinApprovalsModule {}
