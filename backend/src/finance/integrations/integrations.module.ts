import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCommonModule } from '../common/fin-common.module';
import { FinIntegrationsController } from './integrations.controller';
import { FinIntegrationsService } from './integrations.service';

@Module({
  imports: [DatabaseModule, FinCommonModule],
  controllers: [FinIntegrationsController],
  providers: [FinIntegrationsService],
  exports: [FinIntegrationsService],
})
export class FinIntegrationsModule {}
