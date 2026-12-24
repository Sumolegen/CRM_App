import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvDashboardController } from './dashboard.controller';
import { InvDashboardService } from './dashboard.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvDashboardController],
  providers: [InvDashboardService],
  exports: [InvDashboardService],
})
export class InvDashboardModule {}
