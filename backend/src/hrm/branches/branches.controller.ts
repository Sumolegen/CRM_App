import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';
import { HrmBranchesService } from './branches.service';
import {
  CreateBranchDto,
  CreateCostCenterDto,
  CreateJobRoleDto,
} from './dto/branch.dto';

@ApiTags('HRM - Branches, Cost Centres & Job Roles')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/branches')
export class HrmBranchesController {
  constructor(private readonly service: HrmBranchesService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List Indian legal establishments & state branches' })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('cost-centers')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List organizational cost centres' })
  async listCostCenters(@CurrentUser() user: any) {
    return this.service.listCostCenters(user);
  }

  @Post('cost-centers')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Create a new cost centre' })
  async createCostCenter(
    @Body() dto: CreateCostCenterDto,
    @CurrentUser() user: any,
  ) {
    return this.service.createCostCenter(dto, user);
  }

  @Delete('cost-centers/:id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Archive a cost centre' })
  async removeCostCenter(@Param('id') id: string) {
    return this.service.removeCostCenter(id);
  }

  @Get('job-roles')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List job roles across departments' })
  async listJobRoles(@CurrentUser() user: any) {
    return this.service.listJobRoles(user);
  }

  @Post('job-roles')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Create a job role' })
  async createJobRole(@Body() dto: CreateJobRoleDto, @CurrentUser() user: any) {
    return this.service.createJobRole(dto, user);
  }

  @Delete('job-roles/:id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Archive a job role' })
  async removeJobRole(@Param('id') id: string) {
    return this.service.removeJobRole(id);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get branch details by ID or code' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Create a state branch / legal establishment' })
  async create(@Body() dto: CreateBranchDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Update a state branch / establishment registration' })
  async update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateBranchDto>,
    @CurrentUser() user: any,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Soft-delete a branch' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
