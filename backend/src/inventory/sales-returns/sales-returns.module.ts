import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSalesReturnsController } from './sales-returns.controller';
import { InvSalesReturnsService } from './sales-returns.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSalesReturnsController],
  providers: [InvSalesReturnsService],
  exports: [InvSalesReturnsService],
})
export class InvSalesReturnsModule {}
