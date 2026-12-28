import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSerialNumbersController } from './serial-numbers.controller';
import { InvSerialNumbersService } from './serial-numbers.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSerialNumbersController],
  providers: [InvSerialNumbersService],
  exports: [InvSerialNumbersService],
})
export class InvSerialNumbersModule {}
