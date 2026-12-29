import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinSettingsController } from './settings.controller';
import { FinSettingsService } from './settings.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinSettingsController],
  providers: [FinSettingsService],
  exports: [FinSettingsService],
})
export class FinSettingsModule {}
