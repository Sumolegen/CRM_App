import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvBatchesController } from './batches.controller';
import { InvBatchesService } from './batches.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvBatchesController],
  providers: [InvBatchesService],
  exports: [InvBatchesService],
})
export class InvBatchesModule {}
