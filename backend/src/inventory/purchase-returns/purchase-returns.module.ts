import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvPurchaseReturnsController } from './purchase-returns.controller';
import { InvPurchaseReturnsService } from './purchase-returns.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvPurchaseReturnsController],
  providers: [InvPurchaseReturnsService],
  exports: [InvPurchaseReturnsService],
})
export class InvPurchaseReturnsModule {}
