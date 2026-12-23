import { Controller, Get, Post, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { HrmShiftsService } from './shifts.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Shifts & Rosters')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/shifts')
export class HrmShiftsController {
  constructor(private readonly service: HrmShiftsService) {}

  @Get()
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'List all work shift configurations' })
  async findAll(@CurrentUser() user: any) {
    return this.service.findAll(user);
  }

  @Get(':id')
  @HrmPermissions('hrm.attendance:read')
  @ApiOperation({ summary: 'Get shift details' })
  @ApiParam({ name: 'id', description: 'Shift ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.attendance:manage')
  @ApiOperation({ summary: 'Create new shift timing and weekly-off configuration' })
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.service.create(body, user);
  }

  @Post('assign')
  @HrmPermissions('hrm.attendance:manage')
  @ApiOperation({ summary: 'Assign employees to shift roster' })
  async assign(@Body() body: { shiftId: string; employeeIds: string[]; startDate?: string; endDate?: string }) {
    return this.service.assign(body);
  }

  @Delete(':id')
  @HrmPermissions('hrm.attendance:manage')
  @ApiOperation({ summary: 'Archive shift' })
  async remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
