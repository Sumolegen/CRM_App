import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinVouchersController } from './vouchers.controller';
import { FinVouchersService } from './vouchers.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinVouchersController],
  providers: [FinVouchersService],
  exports: [FinVouchersService],
})
export class FinVouchersModule {}
