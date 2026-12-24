import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSettingsController } from './settings.controller';
import { InvSettingsService } from './settings.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSettingsController],
  providers: [InvSettingsService],
  exports: [InvSettingsService],
})
export class InvSettingsModule {}
