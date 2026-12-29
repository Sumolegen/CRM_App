import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinTdsService } from './tds.service';
import {
  CalculateTdsTcsDto,
  CreateTcsTransactionDto,
  CreateTdsChallanDto,
  CreateTdsTransactionDto,
  DepositTcsDto,
  IssueTdsCertificateDto,
  PrepareTdsReturnDto,
  UpsertTdsRuleDto,
  VerifyTdsReturnDto,
} from './dto/tds.dto';

@ApiTags('Finance - Indian TDS & TCS Management')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/tds')
export class FinTdsController {
  constructor(private readonly service: FinTdsService) {}

  @Get('reports')
  @FinPermissions('fin.tax:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Consolidated TDS Payable, Receivable, Challan, TCS & Return reports' })
  getReports(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getTdsTcsReport(query, user);
  }

  @Get('rules')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List effective-dated Indian TDS & TCS statutory rules (Income-tax Act, 2025 & Historical)' })
  listRules(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listRules(query, user);
  }

  @Post('rules')
  @FinPermissions('fin.tax:configure')
  @ApiOperation({ summary: 'Create or update configurable effective-dated TDS / TCS rule' })
  upsertRule(@Body() dto: UpsertTdsRuleDto, @CurrentUser() user: any) {
    return this.service.upsertRule(dto, user);
  }

  @Post('calculate')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'Compute effective-dated TDS/TCS (handles thresholds, missing PAN & lower deduction cert)' })
  calculateTax(@Body() dto: CalculateTdsTcsDto, @CurrentUser() user: any) {
    return this.service.calculateTax(dto, user);
  }

  @Get('transactions')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List TDS Payable & Receivable deduction transactions' })
  listTransactions(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listTdsTransactions(query, user);
  }

  @Post('transactions')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record TDS deduction (Payable or Receivable) with optional GL posting' })
  recordTransaction(@Body() dto: CreateTdsTransactionDto, @CurrentUser() user: any) {
    return this.service.recordTdsTransaction(dto, user);
  }

  @Patch('transactions/:id/certificate')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Issue / record Form 16A / TDS certificate reference' })
  issueCertificate(
    @Param('id') id: string,
    @Body() dto: IssueTdsCertificateDto,
    @CurrentUser() user: any,
  ) {
    return this.service.issueCertificate(id, dto.certificateRef, user);
  }

  @Get('challans')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List ITNS 281 TDS deposit challans' })
  listChallans() {
    return this.service.listChallans();
  }

  @Post('challans')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record TDS Challan deposit, link deducted transactions & optionally post Bank/GL entry' })
  recordChallan(@Body() dto: CreateTdsChallanDto, @CurrentUser() user: any) {
    return this.service.recordChallan(dto, user);
  }

  @Patch('challans/:id/verify')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Mark TDS Challan as verified against OLTAS/TRACES' })
  verifyChallan(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.verifyChallan(id, user);
  }

  @Get('returns')
  @FinPermissions('fin.tax:read', 'fin.reports:read')
  @ApiOperation({ summary: 'List TDS/TCS Quarterly Returns (24Q, 26Q, 27Q, 27EQ)' })
  listReturns() {
    return this.service.listReturns();
  }

  @Post('returns/prepare')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Prepare Quarterly TDS/TCS return aggregate from posted transactions' })
  prepareReturn(@Body() dto: PrepareTdsReturnDto, @CurrentUser() user: any) {
    return this.service.prepareReturn(dto, user);
  }

  @Patch('returns/:id/verify-filing')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record verified TRACES/NSDL Provisional Token after official filing' })
  verifyReturnFiling(
    @Param('id') id: string,
    @Body() dto: VerifyTdsReturnDto,
    @CurrentUser() user: any,
  ) {
    return this.service.verifyReturnFiling(id, dto, user);
  }

  @Get('tcs')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List TCS collection transactions' })
  listTcs(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listTcsTransactions(query, user);
  }

  @Post('tcs')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record TCS collection entry from effective-dated statutory rule' })
  recordTcs(@Body() dto: CreateTcsTransactionDto, @CurrentUser() user: any) {
    return this.service.recordTcsTransaction(dto, user);
  }

  @Patch('tcs/:id/deposit')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record TCS challan deposit reference' })
  depositTcs(
    @Param('id') id: string,
    @Body() dto: DepositTcsDto,
    @CurrentUser() user: any,
  ) {
    return this.service.markTcsDeposited(id, dto.challanRef, user);
  }
}
