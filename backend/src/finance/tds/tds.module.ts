import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinTdsController } from './tds.controller';
import { FinTdsService } from './tds.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinTdsController],
  providers: [FinTdsService],
  exports: [FinTdsService],
})
export class FinTdsModule {}
