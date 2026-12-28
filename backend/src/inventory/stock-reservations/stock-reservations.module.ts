import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvStockReservationsController } from './stock-reservations.controller';
import { InvStockReservationsService } from './stock-reservations.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvStockReservationsController],
  providers: [InvStockReservationsService],
  exports: [InvStockReservationsService],
})
export class InvStockReservationsModule {}
