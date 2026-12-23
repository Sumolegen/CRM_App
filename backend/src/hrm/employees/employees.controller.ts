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
import { HrmEmployeesService } from './employees.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import {
  ConfirmEmployeeDto,
  CreateEmployeeDto,
  CreateNomineeDto,
  PromoteEmployeeDto,
  TransferEmployeeDto,
  UpdateEmployeeDto,
} from './dto/employee.dto';

@ApiTags('HRM - Employees')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/employees')
export class HrmEmployeesController {
  constructor(private readonly service: HrmEmployeesService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List employees (role-scoped, DPDP-masked statutory PII)' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'branchId', required: false })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get full Indian Employee Profile (Personal, Employment, Masked Statutory, Nominees, History)' })
  @ApiParam({ name: 'id', description: 'Employee UUID or Employee Number' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.findOne(id, user);
  }

  @Get(':id/statutory-unmasked')
  @HrmPermissions('hrm.statutory_pii:write')
  @ApiOperation({ summary: 'Audited decryption of PAN/Aadhaar/Bank details for authorized HR/Payroll admins' })
  async getUnmaskedStatutory(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.getUnmaskedStatutoryInfo(id, user);
  }

  @Post()
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Onboard / create a new employee with encrypted Indian statutory KYC' })
  async create(@Body() dto: CreateEmployeeDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Update employee details, employment terms, or statutory profile' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/confirm')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Confirm employee completion of probation period' })
  async confirmProbation(
    @Param('id') id: string,
    @Body() dto: ConfirmEmployeeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.confirmProbation(id, dto, user);
  }

  @Post(':id/transfer')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Transfer employee across branches, locations, departments, or managers' })
  async transfer(
    @Param('id') id: string,
    @Body() dto: TransferEmployeeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.transferEmployee(id, dto, user);
  }

  @Post(':id/promote')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Promote employee designation, job grade, or CTC' })
  async promote(
    @Param('id') id: string,
    @Body() dto: PromoteEmployeeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.promoteEmployee(id, dto, user);
  }

  @Get(':id/nominees')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List PF/EPS/Gratuity/ESI nominees and dependents' })
  async listNominees(@Param('id') id: string) {
    return this.service.listNominees(id);
  }

  @Post(':id/nominees')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Add nominee or ESI dependent' })
  async addNominee(
    @Param('id') id: string,
    @Body() dto: CreateNomineeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.addNominee(id, dto, user);
  }

  @Delete(':id/nominees/:nomineeId')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Remove nominee or dependent' })
  async removeNominee(
    @Param('id') id: string,
    @Param('nomineeId') nomineeId: string,
  ) {
    return this.service.removeNominee(id, nomineeId);
  }

  @Delete(':id')
  @HrmPermissions('hrm.employees:delete')
  @ApiOperation({ summary: 'Soft-delete employee while preserving statutory payroll/tax/exit history' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
