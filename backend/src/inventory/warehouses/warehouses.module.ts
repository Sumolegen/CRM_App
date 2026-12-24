import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvWarehousesController } from './warehouses.controller';
import { InvWarehousesService } from './warehouses.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvWarehousesController],
  providers: [InvWarehousesService],
  exports: [InvWarehousesService],
})
export class InvWarehousesModule {}
