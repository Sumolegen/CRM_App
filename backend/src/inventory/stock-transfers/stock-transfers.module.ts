import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvStockTransfersController } from './stock-transfers.controller';
import { InvStockTransfersService } from './stock-transfers.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvStockTransfersController],
  providers: [InvStockTransfersService],
  exports: [InvStockTransfersService],
})
export class InvStockTransfersModule {}
