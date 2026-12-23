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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import { HrmMaternityService } from './maternity.service';
import { HrmPoshService } from './posh.service';
import { HrmExitFnfService } from './exit-fnf.service';
import {
  AddPoshLogDto,
  AddPoshMemberDto,
  ApproveExitDto,
  ComputeFnfDto,
  CreateMaternityCaseDto,
  FinalizeFnfDto,
  RegisterPoshComplaintDto,
  SubmitResignationDto,
  UpdateClearanceDto,
  UpdateMaternityStatusDto,
  UpdatePoshComplaintDto,
} from './dto/operations.dto';

@ApiTags('HRM - Maternity, POSH & Exit F&F')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm')
export class HrmOperationsController {
  constructor(
    private readonly maternityService: HrmMaternityService,
    private readonly poshService: HrmPoshService,
    private readonly exitFnfService: HrmExitFnfService,
  ) {}

  // ==================== MATERNITY BENEFITS ====================

  @Get('maternity')
  @HrmPermissions('hrm.maternity:read', 'hrm.leave:apply')
  @ApiOperation({ summary: 'List Maternity Benefit cases (restricted to HR/Compliance Officers or applicant self-service)' })
  async listMaternityCases(@Query() query: any, @CurrentUser() user: any) {
    return this.maternityService.listCases(query, user);
  }

  @Post('maternity')
  @HrmPermissions('hrm.maternity:manage', 'hrm.leave:apply')
  @ApiOperation({ summary: 'Apply for Maternity Benefit Act leave & benefit estimate (>= 80 days eligibility check)' })
  async applyMaternity(@Body() dto: CreateMaternityCaseDto, @CurrentUser() user: any) {
    return this.maternityService.applyCase(dto, user);
  }

  @Patch('maternity/:id/status')
  @HrmPermissions('hrm.maternity:manage')
  @ApiOperation({ summary: 'Approve, update delivery dates, or record return-to-work for a Maternity Benefit case' })
  async updateMaternityStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMaternityStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.maternityService.updateStatus(id, dto, user);
  }

  // ==================== POSH COMPLIANCE ====================

  @Get('posh/committee')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiOperation({ summary: 'List Internal Committee (IC) members (statutory workplace notice directory)' })
  async listCommittee(@CurrentUser() user: any) {
    return this.poshService.listCommitteeMembers(user);
  }

  @Post('posh/committee')
  @HrmPermissions('hrm.posh:ic_access')
  @ApiOperation({ summary: 'Appoint Internal Committee Presiding Officer, Internal Member, or External NGO Member' })
  async addCommitteeMember(@Body() dto: AddPoshMemberDto, @CurrentUser() user: any) {
    return this.poshService.addCommitteeMember(dto, user);
  }

  @Delete('posh/committee/:id')
  @HrmPermissions('hrm.posh:ic_access')
  @ApiOperation({ summary: 'Deactivate Internal Committee member' })
  async removeCommitteeMember(@Param('id') id: string, @CurrentUser() user: any) {
    return this.poshService.removeCommitteeMember(id, user);
  }

  @Get('posh/complaints')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiOperation({ summary: 'List confidential POSH complaints (IC sees encrypted-decrypted inquiry docket; complainants see own filings)' })
  async listPoshComplaints(@CurrentUser() user: any) {
    return this.poshService.listComplaints(user);
  }

  @Post('posh/complaints')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiOperation({ summary: 'File confidential POSH complaint (AES-256-GCM encrypted & 90-day statutory deadline)' })
  async registerPoshComplaint(
    @Body() dto: RegisterPoshComplaintDto,
    @CurrentUser() user: any,
  ) {
    return this.poshService.registerComplaint(dto, user);
  }

  @Patch('posh/complaints/:id')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiOperation({ summary: 'Update POSH inquiry findings & action taken (strictly Internal Committee enforced)' })
  async updatePoshComplaint(
    @Param('id') id: string,
    @Body() dto: UpdatePoshComplaintDto,
    @CurrentUser() user: any,
  ) {
    return this.poshService.updateComplaint(id, dto, user);
  }

  @Post('posh/complaints/:id/logs')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiOperation({ summary: 'Record confidential hearing/statement/interim relief inquiry log (strictly IC enforced)' })
  async addPoshLog(
    @Param('id') id: string,
    @Body() dto: AddPoshLogDto,
    @CurrentUser() user: any,
  ) {
    return this.poshService.addInvestigationLog(id, dto, user);
  }

  @Get('posh/annual-report')
  @HrmPermissions('hrm.posh:ic_access', 'hrm.employees:read')
  @ApiQuery({ name: 'year', required: false })
  @ApiOperation({ summary: 'Generate POSH Act Section 21 Annual Report metrics (strictly IC / Compliance enforced)' })
  async getPoshAnnualReport(@Query('year') year: string, @CurrentUser() user: any) {
    return this.poshService.getAnnualReport(Number(year) || new Date().getFullYear(), user);
  }

  // ==================== EXIT MANAGEMENT & FULL AND FINAL SETTLEMENT ====================

  @Get('exits')
  @HrmPermissions('hrm.exit:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List employee resignations, clearances, and Full & Final settlements' })
  async listExits(@Query() query: any, @CurrentUser() user: any) {
    return this.exitFnfService.listExits(query, user);
  }

  @Post('exits')
  @HrmPermissions('hrm.exit:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'Submit employee resignation or initiate separation workflow' })
  async submitResignation(@Body() dto: SubmitResignationDto, @CurrentUser() user: any) {
    return this.exitFnfService.submitResignation(dto, user);
  }

  @Patch('exits/:id/approve')
  @HrmPermissions('hrm.exit:manage')
  @ApiOperation({ summary: 'Approve resignation, adjust notice period waivers/shortfalls & last working day' })
  async approveExit(
    @Param('id') id: string,
    @Body() dto: ApproveExitDto,
    @CurrentUser() user: any,
  ) {
    return this.exitFnfService.approveExit(id, dto, user);
  }

  @Patch('exits/:id/clearance')
  @HrmPermissions('hrm.exit:manage')
  @ApiOperation({ summary: 'Record IT access revocation, asset clearance, and relieving/experience letter links' })
  async updateClearance(
    @Param('id') id: string,
    @Body() dto: UpdateClearanceDto,
    @CurrentUser() user: any,
  ) {
    return this.exitFnfService.updateClearance(id, dto, user);
  }

  @Post('exits/:id/compute-fnf')
  @HrmPermissions('hrm.exit:manage')
  @ApiOperation({ summary: 'Compute Full & Final settlement (prorated salary, EL encashment, gratuity, loan recovery, notice shortfall)' })
  async computeFnf(
    @Param('id') id: string,
    @Body() dto: ComputeFnfDto,
    @CurrentUser() user: any,
  ) {
    return this.exitFnfService.computeFnfSettlement(id, dto, user);
  }

  @Patch('fnf/:settlementId/finalize')
  @HrmPermissions('hrm.exit:manage')
  @ApiOperation({ summary: 'Approve or mark F&F Settlement PAID (closes loans/exits atomically)' })
  async finalizeFnf(
    @Param('settlementId') settlementId: string,
    @Body() dto: FinalizeFnfDto,
    @CurrentUser() user: any,
  ) {
    return this.exitFnfService.finalizeFnf(settlementId, dto, user);
  }
}
