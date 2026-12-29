import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinGstController } from './gst.controller';
import { FinGstService } from './gst.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinGstController],
  providers: [FinGstService],
  exports: [FinGstService],
})
export class FinGstModule {}
