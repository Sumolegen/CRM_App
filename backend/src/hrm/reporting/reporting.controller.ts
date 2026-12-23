import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { HrmReportingService } from './reporting.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';

@ApiTags('HRM - Reporting Structure')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/reporting')
export class HrmReportingController {
  constructor(private readonly service: HrmReportingService) {}

  @Get('org-chart')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get corporate organizational chart tree from PostgreSQL' })
  @ApiResponse({ status: 200, description: 'Organization chart tree' })
  async getOrgChart(@CurrentUser() user: any) {
    return this.service.getOrgChart(user);
  }

  @Get('hierarchy')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get full organizational hierarchy (alias)' })
  async getAllHierarchy(@CurrentUser() user: any) {
    return this.service.getOrgChart(user);
  }

  @Get('hierarchy/:employeeId')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get management hierarchy chain and direct reports for an employee' })
  @ApiParam({ name: 'employeeId', description: 'Employee ID or Employee Number' })
  async getHierarchy(@Param('employeeId') employeeId: string) {
    return this.service.getHierarchy(employeeId);
  }

  @Get('direct-reports/:managerId')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List all direct reports for a manager' })
  @ApiParam({ name: 'managerId', description: 'Manager Employee ID' })
  async getDirectReports(@Param('managerId') managerId: string) {
    return this.service.getDirectReports(managerId);
  }

  @Post('assign-manager')
  @HrmPermissions('hrm.employees:write', 'hrm.org:manage')
  @ApiOperation({ summary: 'Assign or update an employee reporting manager' })
  @ApiBody({ schema: { type: 'object', properties: { employeeId: { type: 'string' }, managerId: { type: 'string' } } } })
  async assignManager(@Body() body: { employeeId: string; managerId?: string | null }, @CurrentUser() user: any) {
    return this.service.assignManager(body, user);
  }
}
