import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { HrmJobGradesService } from './job-grades.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Job Grades')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/job-grades')
export class HrmJobGradesController {
  constructor(private readonly service: HrmJobGradesService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List all job grades & INR salary bands' })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get JobGrade by ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Create a new JobGrade' })
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.service.create(body, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Update a JobGrade' })
  async update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Soft-delete a JobGrade' })
  async remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
