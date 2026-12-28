import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvStockController } from './stock.controller';
import { InvStockService } from './stock.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvStockController],
  providers: [InvStockService],
  exports: [InvStockService],
})
export class InvStockModule {}
