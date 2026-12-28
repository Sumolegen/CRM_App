import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvReportsController } from './reports.controller';
import { InvReportsService } from './reports.service';
import { InvAlertsService } from './inv-alerts.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvReportsController],
  providers: [InvReportsService, InvAlertsService],
  exports: [InvReportsService, InvAlertsService],
})
export class InvReportsModule {}
