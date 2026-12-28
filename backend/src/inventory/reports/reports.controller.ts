import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvReportsService } from './reports.service';
import { InvAlertsService } from './inv-alerts.service';

@ApiTags('Inventory - Reports & Operational Alerts')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/reports')
export class InvReportsController {
  constructor(
    private readonly reportsService: InvReportsService,
    private readonly alertsService: InvAlertsService,
  ) {}

  @Get('catalog')
  @InvPermissions('inv.reports:read')
  @ApiOperation({ summary: 'List all 20 supported real-database Inventory & GST analytical reports' })
  getCatalog() {
    return this.reportsService.getCatalog();
  }

  @Get('alerts/feed')
  @InvPermissions('inv.dashboard:read', 'inv.reports:read')
  @ApiOperation({
    summary: 'Get real-time Inventory operational alerts (low/out of stock, expiry, pending approvals/transfers)',
  })
  getAlertsFeed(@CurrentUser() user: any) {
    return this.alertsService.getNotificationFeed(user);
  }

  @Post('alerts/scan')
  @InvPermissions('inv.reports:read', 'inv.settings:manage', 'inv.dashboard:read')
  @ApiOperation({ summary: 'Scan live database triggers & dispatch deduplicated CRM Notification / email alerts' })
  scanAndDispatch(
    @Body('sendEmails') sendEmails: boolean,
    @CurrentUser() user: any,
  ) {
    return this.alertsService.scanAndDispatch(Boolean(sendEmails), user);
  }

  @Get('generate/:reportKey')
  @InvPermissions('inv.reports:read')
  @ApiOperation({ summary: 'Generate any of the 20 Inventory analytical reports from live PostgreSQL records' })
  generateReport(
    @Param('reportKey') reportKey: string,
    @Query() query: any,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.generateReport(reportKey, query, user);
  }

  @Get('export/:reportKey')
  @InvPermissions('inv.reports:export', 'inv.reports:read')
  @ApiOperation({ summary: 'Export any of the 20 Inventory reports to CSV or Excel (.xls)' })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'excel'] })
  async exportReport(
    @Param('reportKey') reportKey: string,
    @Query('format') format: 'csv' | 'excel',
    @Query() query: any,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const file = await this.reportsService.exportReport(reportKey, format || 'csv', query, user);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return res.send(file.content);
  }
}
