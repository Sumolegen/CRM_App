import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import { HrmNotificationsService } from './hrm-notifications.service';
import { ScanHrmAlertsDto } from './dto/hrm-notifications.dto';

@ApiTags('HRM - Alerts & Notifications')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/notifications')
export class HrmNotificationsController {
  constructor(private readonly service: HrmNotificationsService) {}

  @Get('feed')
  @HrmPermissions('hrm.dashboard:read', 'hrm.employees:read')
  @ApiOperation({ summary: 'Get live HR, payroll, statutory due & expiry alerts alongside persisted in-app notifications' })
  async getFeed(@CurrentUser() user: any) {
    return this.service.getNotificationFeed(user);
  }

  @Post('scan')
  @HrmPermissions('hrm.compliance:manage', 'hrm.dashboard:read')
  @ApiOperation({ summary: 'Run real-time HR & statutory notification scanner and dispatch deduplicated in-app / optional email alerts' })
  async scanAndDispatch(@Body() dto: ScanHrmAlertsDto, @CurrentUser() user: any) {
    return this.service.scanAndDispatch(Boolean(dto?.sendEmails), user);
  }
}
