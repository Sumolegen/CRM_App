import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvPurchaseRequisitionsController } from './purchase-requisitions.controller';
import { InvPurchaseRequisitionsService } from './purchase-requisitions.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvPurchaseRequisitionsController],
  providers: [InvPurchaseRequisitionsService],
  exports: [InvPurchaseRequisitionsService],
})
export class InvPurchaseRequisitionsModule {}
