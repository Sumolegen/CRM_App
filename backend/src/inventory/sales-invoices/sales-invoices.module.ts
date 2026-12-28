import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSalesInvoicesController } from './sales-invoices.controller';
import { InvSalesInvoicesService } from './sales-invoices.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSalesInvoicesController],
  providers: [InvSalesInvoicesService],
  exports: [InvSalesInvoicesService],
})
export class InvSalesInvoicesModule {}
