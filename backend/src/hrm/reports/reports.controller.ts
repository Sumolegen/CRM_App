import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { HrmReportsService } from './reports.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Reports & Analytics')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/reports')
export class HrmReportsController {
  constructor(private readonly service: HrmReportsService) {}

  @Get('headcount')
  @HrmPermissions('hrm.dashboard:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get real-time employee headcount distribution by department' })
  async getHeadcount(@CurrentUser() user: any) {
    return this.service.getHeadcount(user);
  }

  @Get('turnover')
  @HrmPermissions('hrm.dashboard:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get live turnover and retention metrics' })
  async getTurnover(@CurrentUser() user: any) {
    return this.service.getTurnover(user);
  }

  @Get('attendance-summary')
  @HrmPermissions('hrm.dashboard:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get live attendance compliance summary' })
  async getAttendanceSummary(@CurrentUser() user: any) {
    return this.service.getAttendanceSummary(user);
  }

  @Get('payroll-summary')
  @HrmPermissions('hrm.payroll:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get live payroll and statutory spend summary (INR)' })
  async getPayrollSummary(@CurrentUser() user: any) {
    return this.service.getPayrollSummary(user);
  }

  @Get('diversity')
  @HrmPermissions('hrm.dashboard:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get workforce gender & branch distribution' })
  async getDiversity(@CurrentUser() user: any) {
    return this.service.getDiversity(user);
  }

  @Get('generate')
  @HrmPermissions('hrm.reports:export')
  @ApiOperation({ summary: 'Generate tabular HR, Attendance, Payroll or Indian Statutory report from live database' })
  @ApiQuery({ name: 'type', required: true })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'financialYear', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'branchId', required: false })
  async generateReport(@Query() query: any, @CurrentUser() user: any) {
    return this.service.generateReport(query, user);
  }

  @Get('export')
  @HrmPermissions('hrm.reports:export')
  @ApiOperation({ summary: 'Export HR / Payroll / Statutory report as CSV, Excel (.xls), or Printable PDF HTML' })
  @ApiQuery({ name: 'type', required: true })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'excel', 'html'] })
  async exportReport(
    @Query() query: any,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const format = (query?.format || 'csv') as 'csv' | 'excel' | 'html';
    const file = await this.service.exportReportFile(query, format, user);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return res.send(file.content);
  }
}
