import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvGoodsReceiptsController } from './goods-receipts.controller';
import { InvGoodsReceiptsService } from './goods-receipts.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvGoodsReceiptsController],
  providers: [InvGoodsReceiptsService],
  exports: [InvGoodsReceiptsService],
})
export class InvGoodsReceiptsModule {}
