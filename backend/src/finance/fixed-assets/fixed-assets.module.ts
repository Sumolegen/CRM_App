import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinFixedAssetsController } from './fixed-assets.controller';
import { FinFixedAssetsService } from './fixed-assets.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinFixedAssetsController],
  providers: [FinFixedAssetsService],
  exports: [FinFixedAssetsService],
})
export class FinFixedAssetsModule {}
