import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvPurchaseOrdersController } from './purchase-orders.controller';
import { InvPurchaseOrdersService } from './purchase-orders.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvPurchaseOrdersController],
  providers: [InvPurchaseOrdersService],
  exports: [InvPurchaseOrdersService],
})
export class InvPurchaseOrdersModule {}
