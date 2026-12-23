import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { HrmEmployeeCertificationsService } from './employee-certifications.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Employee Certifications')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/employee-certifications')
export class HrmEmployeeCertificationsController {
  constructor(private readonly service: HrmEmployeeCertificationsService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List employee certifications' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get employee certification by ID' })
  @ApiParam({ name: 'id', description: 'Certification ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Add an employee certification' })
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.service.create(body, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Update an employee certification' })
  async update(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.service.update(id, body, user);
  }

  @Delete(':id')
  @HrmPermissions('hrm.employees:delete')
  @ApiOperation({ summary: 'Soft-delete an employee certification' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
