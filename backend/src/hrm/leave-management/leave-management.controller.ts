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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { HrmLeaveManagementService } from './leave-management.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';
import {
  AccrueLeaveDto,
  AllocateLeaveBalanceDto,
  CarryForwardLeaveDto,
  CreateHolidayDto,
  CreateLeaveRequestDto,
  CreateLeaveTypeDto,
  EncashLeaveDto,
  SeedHolidaysDto,
  UpdateLeaveTypeDto,
} from './dto/leave.dto';

@ApiTags('HRM - Leave Management & Holidays')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/leave-management')
export class HrmLeaveManagementController {
  constructor(private readonly service: HrmLeaveManagementService) {}

  // ==================== STATIC ROUTES BEFORE :id ====================

  @Get('types')
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'List Indian statutory and company leave types' })
  async getLeaveTypes() {
    return this.service.getLeaveTypes();
  }

  @Post('types')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Create a configurable leave type' })
  async createLeaveType(@Body() dto: CreateLeaveTypeDto, @CurrentUser() user: any) {
    return this.service.createLeaveType(dto, user);
  }

  @Patch('types/:id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Update leave type policy & quotas' })
  async updateLeaveType(
    @Param('id') id: string,
    @Body() dto: UpdateLeaveTypeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateLeaveType(id, dto, user);
  }

  @Get('balances')
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'Get employee leave balances (role-scoped)' })
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  async getBalances(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getBalances(query, user);
  }

  @Post('balances/allocate')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Allocate annual leave quotas for active employees' })
  async allocateBalances(@Body() dto: AllocateLeaveBalanceDto, @CurrentUser() user: any) {
    return this.service.allocateBalances(dto, user);
  }

  @Post('balances/accrue')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Run monthly leave accrual (Earned Leave)' })
  async accrue(@Body() dto: AccrueLeaveDto, @CurrentUser() user: any) {
    return this.service.runMonthlyAccrual(dto, user);
  }

  @Post('balances/carry-forward')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Run year-end leave carry-forward and lapse unused excess' })
  async carryForward(@Body() dto: CarryForwardLeaveDto, @CurrentUser() user: any) {
    return this.service.runCarryForward(dto, user);
  }

  @Post('balances/encash')
  @HrmPermissions('hrm.leave:approve')
  @ApiOperation({ summary: 'Encash eligible Earned/Privilege leave days' })
  async encash(@Body() dto: EncashLeaveDto, @CurrentUser() user: any) {
    return this.service.encashLeave(dto, user);
  }

  @Get('holidays')
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'Get National & State-specific Holiday Calendar' })
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'state', required: false })
  async getHolidays(@Query() query: any) {
    return this.service.getHolidays(query);
  }

  @Post('holidays')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Add a national, state, or branch holiday' })
  async createHoliday(@Body() dto: CreateHolidayDto, @CurrentUser() user: any) {
    return this.service.createHoliday(dto, user);
  }

  @Post('holidays/seed')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Seed standard Indian public holidays for a year' })
  async seedHolidays(@Body() dto: SeedHolidaysDto, @CurrentUser() user: any) {
    return this.service.seedIndianHolidays(dto, user);
  }

  @Delete('holidays/:id')
  @HrmPermissions('hrm.org:manage')
  @ApiOperation({ summary: 'Delete a holiday record' })
  async deleteHoliday(@Param('id') id: string) {
    return this.service.deleteHoliday(id);
  }

  // ==================== LEAVE REQUESTS ====================

  @Get('requests')
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'List leave requests (alias)' })
  async findAllAlias(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post('requests')
  @HrmPermissions('hrm.leave:apply')
  @ApiOperation({ summary: 'Submit a leave request (alias)' })
  async createAlias(@Body() dto: CreateLeaveRequestDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post('requests/:id/approve')
  @HrmPermissions('hrm.leave:approve')
  @ApiOperation({ summary: 'Approve a pending leave request (alias)' })
  async approveAlias(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Post('requests/:id/reject')
  @HrmPermissions('hrm.leave:approve')
  @ApiOperation({ summary: 'Reject a pending leave request (alias)' })
  async rejectAlias(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: any,
  ) {
    return this.service.reject(id, reason, user);
  }

  @Post('requests/:id/cancel')
  @HrmPermissions('hrm.leave:apply')
  @ApiOperation({ summary: 'Cancel an employee leave request (alias)' })
  async cancelAlias(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.cancel(id, user);
  }

  @Get()
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'List leave requests (role-scoped)' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.leave:read')
  @ApiOperation({ summary: 'Get leave request details by ID' })
  @ApiParam({ name: 'id', description: 'Leave request ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.leave:apply')
  @ApiOperation({ summary: 'Submit a leave request (auto holiday/weekly-off exclusion & balance check)' })
  async create(@Body() dto: CreateLeaveRequestDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/approve')
  @HrmPermissions('hrm.leave:approve')
  @ApiOperation({ summary: 'Approve a pending leave request' })
  async approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Post(':id/reject')
  @HrmPermissions('hrm.leave:approve')
  @ApiOperation({ summary: 'Reject a pending leave request' })
  async reject(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: any,
  ) {
    return this.service.reject(id, reason, user);
  }

  @Post(':id/cancel')
  @HrmPermissions('hrm.leave:apply')
  @ApiOperation({ summary: 'Cancel an employee leave request and restore balance' })
  async cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.cancel(id, user);
  }
}
