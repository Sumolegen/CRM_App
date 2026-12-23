import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { HrmAttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import {
  BiometricSyncDto,
  CheckInDto,
  CreateRegularizationDto,
} from './dto/attendance.dto';

@ApiTags('HRM - Attendance & Regularisation')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/attendance')
export class HrmAttendanceController {
  constructor(private readonly service: HrmAttendanceService) {}

  @Get()
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'List employee daily attendance records' })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('summary/daily')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Get aggregated today attendance summary KPI from DB' })
  async getDailySummary() {
    return this.service.getDailySummary();
  }

  @Get('monthly')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Get monthly attendance register & paid/LOP days' })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'year', required: false })
  async getMonthly(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @CurrentUser() user?: any,
  ) {
    const now = new Date();
    return this.service.getMonthlyRegister(
      Number(month) || now.getMonth() + 1,
      Number(year) || now.getFullYear(),
      user,
    );
  }

  @Get('regularizations')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'List missed-punch and attendance regularisation requests' })
  async listRegularizations(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listRegularizations(query, user);
  }

  @Post('regularizations')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Submit missed-punch, WFH, or attendance correction request' })
  async submitRegularization(@Body() dto: CreateRegularizationDto, @CurrentUser() user: any) {
    return this.service.submitRegularization(dto, user);
  }

  @Post('regularizations/:id/manager-approve')
  @HrmPermissions('hrm.attendance:approve')
  @ApiOperation({ summary: 'Managerial approval for attendance regularisation' })
  async managerApproveReg(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.managerApproveRegularization(id, user);
  }

  @Post('regularizations/:id/hr-approve')
  @HrmPermissions('hrm.attendance:manage')
  @ApiOperation({ summary: 'Final HR approval updating employee attendance register' })
  async hrApproveReg(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.hrApproveRegularization(id, user);
  }

  @Post('regularizations/:id/reject')
  @HrmPermissions('hrm.attendance:approve', 'hrm.attendance:manage')
  @ApiOperation({ summary: 'Reject attendance regularisation request' })
  async rejectReg(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: any,
  ) {
    return this.service.rejectRegularization(id, reason, user);
  }

  @Post('biometric-sync')
  @HrmPermissions('hrm.attendance:manage')
  @ApiOperation({ summary: 'Ingest batch punch logs from biometric attendance devices' })
  async biometricSync(@Body() dto: BiometricSyncDto, @CurrentUser() user: any) {
    return this.service.syncBiometricPunches(dto, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Get single attendance record details' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('check-in')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Record employee work shift clock-in' })
  async checkIn(@Body() dto: CheckInDto, @CurrentUser() user: any) {
    return this.service.checkIn(dto, user);
  }

  @Post(':id/check-out')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Record employee shift clock-out with real working & OT hours' })
  @ApiParam({ name: 'id', description: 'Attendance record ID' })
  async checkOut(@Param('id') id: string) {
    return this.service.checkOut(id);
  }

  @Post('check-out/:id')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Record employee shift clock-out (alias)' })
  @ApiParam({ name: 'id', description: 'Attendance record ID' })
  async checkOutAlias(@Param('id') id: string) {
    return this.service.checkOut(id);
  }
}
