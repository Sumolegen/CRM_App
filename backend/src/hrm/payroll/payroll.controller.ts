import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { HrmPayrollService } from './payroll.service';
import { HrmSalaryStructuresService } from './salary-structures.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';
import {
  CreateLoanAdvanceDto,
  CreateSalaryComponentDto,
  CreateSalaryStructureDto,
  PayrollWorkflowActionDto,
  PreviewCtcBreakupDto,
  ProcessPayrollDto,
} from './dto/payroll.dto';

@ApiTags('HRM - Payroll & Compensation')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/payroll')
export class HrmPayrollController {
  constructor(
    private readonly payrollService: HrmPayrollService,
    private readonly salaryService: HrmSalaryStructuresService,
  ) {}

  // ==================== SALARY COMPONENTS & STRUCTURES ====================

  @Get('components')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List Indian statutory & configurable salary components' })
  async getComponents() {
    return this.salaryService.getComponents();
  }

  @Post('components')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Create a custom salary component' })
  async createComponent(@Body() dto: CreateSalaryComponentDto, @CurrentUser() user: any) {
    return this.salaryService.createComponent(dto, user);
  }

  @Get('structures')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List employee CTC & monthly Indian salary structures' })
  @ApiQuery({ name: 'employeeId', required: false })
  @ApiQuery({ name: 'activeOnly', required: false })
  async listStructures(@Query() query: any, @CurrentUser() user: any) {
    return this.salaryService.listStructures(query, user);
  }

  @Post('structures/preview')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'Live preview of CTC breakup, 50% Wage Code check, EPF/ESI/Gratuity & state Minimum Wage check' })
  async previewStructure(@Body() dto: PreviewCtcBreakupDto, @CurrentUser() user: any) {
    return this.salaryService.previewCtcBreakup(dto, user?.activeWorkspaceId);
  }

  @Post('structures')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Assign or revise an employee Indian salary structure' })
  async createStructure(@Body() dto: CreateSalaryStructureDto, @CurrentUser() user: any) {
    return this.salaryService.createStructure(dto, user);
  }

  // ==================== LOANS & SALARY ADVANCES ====================

  @Get('loans')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List employee salary advances and loans with EMI recovery balances' })
  async listLoans(@Query() query: any, @CurrentUser() user: any) {
    return this.salaryService.listLoansAdvances(query, user);
  }

  @Post('loans')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Sanction an employee loan or salary advance with automatic EMI schedule' })
  async createLoan(@Body() dto: CreateLoanAdvanceDto, @CurrentUser() user: any) {
    return this.salaryService.createLoanAdvance(dto, user);
  }

  @Post('loans/:id/cancel')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Cancel an active loan or salary advance' })
  async cancelLoan(@Param('id') id: string, @CurrentUser() user: any) {
    return this.salaryService.cancelLoanAdvance(id, user);
  }

  // ==================== PAYROLL RUNS & WORKFLOW ====================

  @Get('runs')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List monthly Indian payroll batch runs' })
  async getRuns(@Query() query: any, @CurrentUser() user: any) {
    return this.payrollService.getRuns(query, user);
  }

  @Get('runs/:id')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'Get detailed payroll run breakdown with all employee payslips' })
  async getRunDetails(@Param('id') id: string) {
    return this.payrollService.getRunDetails(id);
  }

  @Get('runs/:id/bank-advice')
  @HrmPermissions('hrm.payroll:approve', 'hrm.payroll:process', 'hrm.reports:export')
  @ApiOperation({ summary: 'Get NEFT / IMPS Bank Transfer Salary Advice Statement' })
  async getBankAdvice(@Param('id') id: string) {
    return this.payrollService.getBankAdvice(id);
  }

  @Post('process')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Execute real Indian monthly payroll computation (LOP, OT, EPF, ESI, PT, LWF, TDS, Loans)' })
  async processRun(@Body() dto: ProcessPayrollDto, @CurrentUser() user: any) {
    return this.payrollService.processRun(dto, user);
  }

  @Post('runs/process')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Execute real Indian monthly payroll computation (alias)' })
  async processRunAlias(@Body() dto: ProcessPayrollDto, @CurrentUser() user: any) {
    return this.payrollService.processRun(dto, user);
  }

  @Post('runs/:id/submit')
  @HrmPermissions('hrm.payroll:process')
  @ApiOperation({ summary: 'Submit generated payroll run for management approval' })
  async submitRun(
    @Param('id') id: string,
    @Body() dto: PayrollWorkflowActionDto,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.submitForApproval(id, dto, user);
  }

  @Post('runs/:id/approve')
  @HrmPermissions('hrm.payroll:approve')
  @ApiOperation({ summary: 'Approve a generated or pending payroll run' })
  async approveRun(
    @Param('id') id: string,
    @Body() dto: PayrollWorkflowActionDto,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.approveRun(id, dto, user);
  }

  @Post('runs/:id/lock')
  @HrmPermissions('hrm.payroll:approve')
  @ApiOperation({ summary: 'Lock approved payroll permanently and apply loan/advance EMI recoveries' })
  async lockRun(@Param('id') id: string, @CurrentUser() user: any) {
    return this.payrollService.lockRun(id, user);
  }

  @Post('runs/:id/mark-paid')
  @HrmPermissions('hrm.payroll:approve')
  @ApiOperation({ summary: 'Mark locked payroll run & payslips as Paid with NEFT bank reference' })
  async markPaid(
    @Param('id') id: string,
    @Body() dto: PayrollWorkflowActionDto,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.markRunPaid(id, dto, user);
  }

  // ==================== PAYSLIPS ====================

  @Get('slips')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List employee monthly payslips (role-scoped)' })
  async getSlips(@Query() query: any, @CurrentUser() user: any) {
    return this.payrollService.getSlips(query, user);
  }

  @Get('payslips')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'List employee monthly payslips (alias)' })
  async getPayslips(@Query() query: any, @CurrentUser() user: any) {
    return this.payrollService.getSlips(query, user);
  }

  @Get('slips/:id')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'Get complete itemized Indian payslip with statutory & rule snapshot' })
  @ApiParam({ name: 'id', description: 'Payslip ID' })
  async getSlip(@Param('id') id: string, @CurrentUser() user: any) {
    return this.payrollService.getSlip(id, user);
  }

  @Get('payslips/:id')
  @HrmPermissions('hrm.payroll:read')
  @ApiOperation({ summary: 'Get complete itemized Indian payslip (alias)' })
  async getPayslipAlias(@Param('id') id: string, @CurrentUser() user: any) {
    return this.payrollService.getSlip(id, user);
  }
}
