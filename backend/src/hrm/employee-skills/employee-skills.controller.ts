import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { HrmEmployeeSkillsService } from './employee-skills.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Employee Skills')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/employee-skills')
export class HrmEmployeeSkillsController {
  constructor(private readonly service: HrmEmployeeSkillsService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List employee skills' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get employee skill by ID' })
  @ApiParam({ name: 'id', description: 'Skill ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Add an employee skill' })
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.service.create(body, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Update an employee skill' })
  async update(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.service.update(id, body, user);
  }

  @Delete(':id')
  @HrmPermissions('hrm.employees:delete')
  @ApiOperation({ summary: 'Soft-delete an employee skill' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
