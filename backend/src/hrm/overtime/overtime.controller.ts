import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import { HrmOvertimeService } from './overtime.service';
import { CreateOvertimeDto } from '../attendance/dto/attendance.dto';

@ApiTags('HRM - Overtime Management')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/overtime')
export class HrmOvertimeController {
  constructor(private readonly service: HrmOvertimeService) {}

  @Get()
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'List employee overtime claims and payouts' })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Submit or record employee overtime with statutory 2x wage rate' })
  async create(@Body() dto: CreateOvertimeDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/approve')
  @HrmPermissions('hrm.attendance:approve', 'hrm.attendance:manage')
  @ApiOperation({ summary: 'Approve overtime claim for payroll inclusion' })
  async approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Post(':id/reject')
  @HrmPermissions('hrm.attendance:approve', 'hrm.attendance:manage')
  @ApiOperation({ summary: 'Reject overtime claim' })
  async reject(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.reject(id, user);
  }
}
