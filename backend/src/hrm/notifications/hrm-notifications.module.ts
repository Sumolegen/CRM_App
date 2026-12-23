import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmNotificationsController } from './hrm-notifications.controller';
import { HrmNotificationsService } from './hrm-notifications.service';

@Module({
  imports: [DatabaseModule],
  controllers: [HrmNotificationsController],
  providers: [HrmNotificationsService],
  exports: [HrmNotificationsService],
})
export class HrmNotificationsModule {}
