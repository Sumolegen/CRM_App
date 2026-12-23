import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import { HrmStatutoryContribService } from './pf-esi-pt-lwf.service';
import { HrmTaxTdsService } from './tds-tax.service';
import { HrmBenefitsComplianceService } from './gratuity-bonus-minwage.service';
import { HrmComplianceRegisterService } from './compliance-register.service';
import {
  ComputeBonusBatchDto,
  ComputeGratuityDto,
  CreateComplianceRecordDto,
  GenerateChallanDto,
  PayGratuityDto,
  RecordChallanPaymentDto,
  RunMinWageAuditDto,
  SyncComplianceRegisterDto,
  UpdateComplianceRecordDto,
  UpsertTaxDeclarationDto,
  VerifyTaxDeclarationDto,
} from './dto/compliance.dto';

@ApiTags('HRM - Indian Statutory Compliance')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/indian-compliance')
export class HrmIndianComplianceController {
  constructor(
    private readonly contribService: HrmStatutoryContribService,
    private readonly taxService: HrmTaxTdsService,
    private readonly benefitsService: HrmBenefitsComplianceService,
    private readonly registerService: HrmComplianceRegisterService,
  ) {}

  // ==================== EPF / EPS / EDLI + ECR ====================

  @Get('epf/ledger')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'Monthly EPF, EPS, EDLI & VPF contribution ledger' })
  async getPfLedger(@Query() query: any, @CurrentUser() user: any) {
    return this.contribService.getPfLedger(query, user);
  }

  @Get('epf/ecr')
  @HrmPermissions('hrm.compliance:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Generate EPFO Unified Portal ECR (#~# delimited) preparation preview' })
  @ApiQuery({ name: 'month', required: true })
  @ApiQuery({ name: 'year', required: true })
  @ApiQuery({ name: 'branchId', required: false })
  async exportEcr(
    @Query('month') month: string,
    @Query('year') year: string,
    @Query('branchId') branchId: string,
    @CurrentUser() user: any,
  ) {
    return this.contribService.exportEpfoEcr(Number(month), Number(year), branchId, user);
  }

  @Get('epf/ecr/download')
  @HrmPermissions('hrm.compliance:read', 'hrm.reports:export')
  @ApiOperation({ summary: 'Download official EPFO ECR text file (#~# delimiter)' })
  async downloadEcr(
    @Query('month') month: string,
    @Query('year') year: string,
    @Query('branchId') branchId: string,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const out = await this.contribService.exportEpfoEcr(Number(month), Number(year), branchId, user);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${out.filename}"`);
    return res.send(out.ecrContent);
  }

  // ==================== ESIC / PT / LWF ====================

  @Get('esi/ledger')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'Monthly ESIC contribution register (0.75% EE / 3.25% ER + continuation period tracking)' })
  async getEsiLedger(@Query() query: any, @CurrentUser() user: any) {
    return this.contribService.getEsiLedger(query, user);
  }

  @Get('pt/ledger')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'State-wise Professional Tax ledger & configured slabs' })
  async getPtLedger(@Query() query: any, @CurrentUser() user: any) {
    return this.contribService.getPtLedger(query, user);
  }

  @Get('lwf/ledger')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'State-wise Labour Welfare Fund ledger & rules' })
  async getLwfLedger(@Query() query: any, @CurrentUser() user: any) {
    return this.contribService.getLwfLedger(query, user);
  }

  // ==================== STATUTORY CHALLANS & RETURNS ====================

  @Get('challans')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'List EPF, ESI, PT, LWF & TDS challans with overdue indicators' })
  async listChallans(@Query() query: any, @CurrentUser() user: any) {
    return this.contribService.listChallans(query, user);
  }

  @Post('challans/generate')
  @HrmPermissions('hrm.compliance:manage')
  @ApiOperation({ summary: 'Aggregate unpaid monthly ledger items into an official statutory challan' })
  async generateChallan(@Body() dto: GenerateChallanDto, @CurrentUser() user: any) {
    return this.contribService.generateChallan(dto, user);
  }

  @Patch('challans/:id/payment')
  @HrmPermissions('hrm.compliance:manage')
  @ApiOperation({ summary: 'Record TRRN / BSR / Challan payment and acknowledgement filing details' })
  async recordChallanPayment(
    @Param('id') id: string,
    @Body() dto: RecordChallanPaymentDto,
    @CurrentUser() user: any,
  ) {
    return this.contribService.recordChallanPayment(id, dto, user);
  }

  // ==================== INCOME TAX & TDS (IT ACT 2025) ====================

  @Get('tax/declarations')
  @HrmPermissions('hrm.tax:read')
  @ApiOperation({ summary: 'List employee investment & HRA declarations (role-scoped)' })
  async listDeclarations(@Query() query: any, @CurrentUser() user: any) {
    return this.taxService.listDeclarations(query, user);
  }

  @Post('tax/declarations')
  @HrmPermissions('hrm.tax:read')
  @ApiOperation({ summary: 'Submit or update employee tax regime & investment declaration with live Old vs New comparison' })
  async upsertDeclaration(@Body() dto: UpsertTaxDeclarationDto, @CurrentUser() user: any) {
    return this.taxService.upsertDeclaration(dto, user);
  }

  @Patch('tax/declarations/:id/verify')
  @HrmPermissions('hrm.tax:manage')
  @ApiOperation({ summary: 'Verify or reject employee investment proofs' })
  async verifyDeclaration(
    @Param('id') id: string,
    @Body() dto: VerifyTaxDeclarationDto,
    @CurrentUser() user: any,
  ) {
    return this.taxService.verifyDeclaration(id, dto, user);
  }

  @Get('tax/compare')
  @HrmPermissions('hrm.tax:read')
  @ApiOperation({ summary: 'Compare Income-tax Act 2025 Section 202 New Regime vs Old Regime for an employee' })
  async compareRegimes(
    @Query('employeeId') employeeId: string,
    @Query('financialYear') financialYear: string,
    @CurrentUser() user: any,
  ) {
    return this.taxService.previewTaxComparison(employeeId, financialYear || '2026-27', user);
  }

  @Get('tax/calculations')
  @HrmPermissions('hrm.tax:read')
  @ApiOperation({ summary: 'List monthly payroll TDS calculations' })
  async listTaxCalcs(@Query() query: any, @CurrentUser() user: any) {
    return this.taxService.listTaxCalculations(query, user);
  }

  @Get('tax/form16')
  @HrmPermissions('hrm.tax:read')
  @ApiOperation({ summary: 'Generate structured Form 16 Part A & Part B statement for an employee' })
  async getForm16(
    @Query('employeeId') employeeId: string,
    @Query('financialYear') financialYear: string,
    @CurrentUser() user: any,
  ) {
    return this.taxService.generateForm16Data(employeeId, financialYear || '2026-27', user);
  }

  @Get('tax/form24q')
  @HrmPermissions('hrm.tax:manage', 'hrm.compliance:read')
  @ApiOperation({ summary: 'Quarterly Form 24Q TDS return preparation summary' })
  async getForm24Q(
    @Query('financialYear') financialYear: string,
    @Query('quarter') quarter: string,
    @CurrentUser() user: any,
  ) {
    return this.taxService.getForm24QSummary(financialYear || '2026-27', quarter, user);
  }

  // ==================== GRATUITY, BONUS & MINIMUM WAGES ====================

  @Get('gratuity')
  @HrmPermissions('hrm.gratuity:manage', 'hrm.compliance:read')
  @ApiOperation({ summary: 'List Gratuity valuations and settlement records' })
  async listGratuity(@Query() query: any) {
    return this.benefitsService.listGratuityRecords(query);
  }

  @Post('gratuity/calculate')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Compute Gratuity under Code on Social Security 2020 (5y Perm / 1y FTE)' })
  async calcGratuity(@Body() dto: ComputeGratuityDto, @CurrentUser() user: any) {
    return this.benefitsService.calculateGratuityForEmployee(dto, user);
  }

  @Post('gratuity/valuate-all')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Run company-wide accrued gratuity liability valuation across active staff' })
  async valuateAllGratuity(@CurrentUser() user: any) {
    return this.benefitsService.valuateAllActiveGratuity(user);
  }

  @Post('gratuity/:id/pay')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Mark gratuity settlement as Paid' })
  async payGratuity(@Param('id') id: string, @Body() dto: PayGratuityDto, @CurrentUser() user: any) {
    return this.benefitsService.markGratuityPaid(id, dto, user);
  }

  @Get('bonus')
  @HrmPermissions('hrm.gratuity:manage', 'hrm.compliance:read')
  @ApiOperation({ summary: 'List statutory & policy bonus calculations' })
  async listBonus(@Query() query: any) {
    return this.benefitsService.listBonusRecords(query);
  }

  @Post('bonus/compute')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Compute Statutory Bonus (8.33% - 20%) across eligible employees' })
  async computeBonus(@Body() dto: ComputeBonusBatchDto, @CurrentUser() user: any) {
    return this.benefitsService.computeBonusBatch(dto, user);
  }

  @Post('bonus/:id/approve')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Approve computed bonus payout' })
  async approveBonus(@Param('id') id: string, @CurrentUser() user: any) {
    return this.benefitsService.approveOrPayBonus(id, 'APPROVED', user);
  }

  @Post('bonus/:id/pay')
  @HrmPermissions('hrm.gratuity:manage')
  @ApiOperation({ summary: 'Mark bonus payout as Paid' })
  async payBonus(@Param('id') id: string, @CurrentUser() user: any) {
    return this.benefitsService.approveOrPayBonus(id, 'PAID', user);
  }

  @Get('minimum-wages')
  @HrmPermissions('hrm.min_wages:manage', 'hrm.compliance:read')
  @ApiOperation({ summary: 'List state-wise Minimum Wage audit checks & alerts' })
  async listMinWages(@Query() query: any) {
    return this.benefitsService.listMinimumWageChecks(query);
  }

  @Post('minimum-wages/audit')
  @HrmPermissions('hrm.min_wages:manage')
  @ApiOperation({ summary: 'Audit all active employees against state & skill notified Minimum Wages' })
  async runMinWageAudit(@Body() dto: RunMinWageAuditDto, @CurrentUser() user: any) {
    return this.benefitsService.runMinimumWageAudit(dto, user);
  }

  @Patch('minimum-wages/:id/alert')
  @HrmPermissions('hrm.min_wages:manage')
  @ApiOperation({ summary: 'Acknowledge or resolve a Minimum Wage compliance alert' })
  async updateMinWageAlert(
    @Param('id') id: string,
    @Body('alertStatus') alertStatus: 'ACKNOWLEDGED' | 'RESOLVED',
    @CurrentUser() user: any,
  ) {
    return this.benefitsService.updateMinWageAlert(id, alertStatus || 'ACKNOWLEDGED', user);
  }

  // ==================== UNIFIED COMPLIANCE REGISTER (MODULE 22) ====================

  @Get('register')
  @HrmPermissions('hrm.compliance:read')
  @ApiOperation({ summary: 'List Indian statutory compliance register (filtered by applicability, state, frequency & status)' })
  async listRegister(@Query() query: any, @CurrentUser() user: any) {
    return this.registerService.listComplianceRecords(query, user);
  }

  @Post('register/sync')
  @HrmPermissions('hrm.compliance:manage')
  @ApiOperation({ summary: 'Auto-generate applicable compliance obligations for branch state, headcount & establishment type' })
  async syncRegister(@Body() dto: SyncComplianceRegisterDto, @CurrentUser() user: any) {
    return this.registerService.syncComplianceRegister(dto, user);
  }

  @Post('register')
  @HrmPermissions('hrm.compliance:manage')
  @ApiOperation({ summary: 'Create a custom statutory compliance obligation entry' })
  async createRegisterItem(@Body() dto: CreateComplianceRecordDto, @CurrentUser() user: any) {
    return this.registerService.createComplianceRecord(dto, user);
  }

  @Patch('register/:id')
  @HrmPermissions('hrm.compliance:manage')
  @ApiOperation({ summary: 'Update compliance payment status, filing status, challan & acknowledgement numbers' })
  async updateRegisterItem(
    @Param('id') id: string,
    @Body() dto: UpdateComplianceRecordDto,
    @CurrentUser() user: any,
  ) {
    return this.registerService.updateComplianceRecord(id, dto, user);
  }
}
