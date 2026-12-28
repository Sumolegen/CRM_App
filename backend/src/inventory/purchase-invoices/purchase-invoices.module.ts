import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvPurchaseInvoicesController } from './purchase-invoices.controller';
import { InvPurchaseInvoicesService } from './purchase-invoices.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvPurchaseInvoicesController],
  providers: [InvPurchaseInvoicesService],
  exports: [InvPurchaseInvoicesService],
})
export class InvPurchaseInvoicesModule {}
