import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { HrmDashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/dashboard')
export class HrmDashboardController {
  constructor(private readonly service: HrmDashboardService) {}

  @Get('overview')
  @HrmPermissions('hrm.dashboard:read', 'hrm.employees:read')
  @ApiOperation({ summary: 'Get real-time Indian HRMS dashboard overview (headcount, attendance, payroll, statutory dues, birthdays, compliance alerts)' })
  @ApiResponse({ status: 200, description: 'Live database-backed HRM executive dashboard overview' })
  async getOverview(@CurrentUser() user: any) {
    return this.service.getOverview(user);
  }

  @Get('stats')
  @HrmPermissions('hrm.dashboard:read', 'hrm.employees:read')
  @ApiOperation({ summary: 'Get live HRM operational statistics' })
  @ApiResponse({ status: 200, description: 'HRM operational statistics' })
  async getStats(@CurrentUser() user: any) {
    return this.service.getStats(user);
  }

  @Get('recent-activity')
  @HrmPermissions('hrm.dashboard:read', 'hrm.employees:read')
  @ApiOperation({ summary: 'Get live HRM employee lifecycle activity stream' })
  @ApiResponse({ status: 200, description: 'Recent employee lifecycle activity logs' })
  async getRecentActivity(@CurrentUser() user: any) {
    return this.service.getRecentActivity(user);
  }
}
