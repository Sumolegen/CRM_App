import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvStockAdjustmentsController } from './stock-adjustments.controller';
import { InvStockAdjustmentsService } from './stock-adjustments.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvStockAdjustmentsController],
  providers: [InvStockAdjustmentsService],
  exports: [InvStockAdjustmentsService],
})
export class InvStockAdjustmentsModule {}
