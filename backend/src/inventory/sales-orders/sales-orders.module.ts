import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSalesOrdersController } from './sales-orders.controller';
import { InvSalesOrdersService } from './sales-orders.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSalesOrdersController],
  providers: [InvSalesOrdersService],
  exports: [InvSalesOrdersService],
})
export class InvSalesOrdersModule {}
