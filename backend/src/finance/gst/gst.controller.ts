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
import { FinGstService } from './gst.service';
import {
  CreateGstTransactionDto,
  ReconcileGstr2bDto,
  UpdateItcStatusDto,
  UpsertEInvoiceDto,
  UpsertEWayBillDto,
  UpsertFinTaxRateDto,
} from './dto/gst.dto';

@ApiTags('Finance - Indian GST Management')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/gst')
export class FinGstController {
  constructor(private readonly service: FinGstService) {}

  @Get('dashboard')
  @FinPermissions('fin.tax:read', 'fin.dashboard:read')
  @ApiOperation({ summary: 'Get Indian GST Dashboard (Input, Output, ITC, RCM & Net Payable)' })
  getDashboard(@Query('returnPeriod') returnPeriod: string, @CurrentUser() user: any) {
    return this.service.getGstDashboard(returnPeriod, user);
  }

  @Get('rates')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List configurable GST / Cess tax rates & HSN/SAC slabs' })
  listRates(@CurrentUser() user: any) {
    return this.service.listTaxRates(user);
  }

  @Post('rates')
  @FinPermissions('fin.tax:configure')
  @ApiOperation({ summary: 'Configure or update GST / Cess tax rate slab' })
  upsertRate(@Body() dto: UpsertFinTaxRateDto, @CurrentUser() user: any) {
    return this.service.upsertTaxRate(dto, user);
  }

  @Post('sync-from-invoices')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Sync GST Input/Output register from Inventory Purchase & Sales Invoices' })
  syncFromInvoices(@CurrentUser() user: any) {
    return this.service.syncFromInventoryInvoices(user);
  }

  @Get('transactions')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List Input & Output GST register entries' })
  listTransactions(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listGstTransactions(query, user);
  }

  @Post('transactions')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record GST transaction (RCM, Export, Exempt, Nil-Rated, Non-GST, Note)' })
  createTransaction(@Body() dto: CreateGstTransactionDto, @CurrentUser() user: any) {
    return this.service.createGstTransaction(dto, user);
  }

  @Patch('transactions/:id/itc')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Update ITC eligibility / reversal status (optionally post GL reversal)' })
  updateItc(
    @Param('id') id: string,
    @Body() dto: UpdateItcStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateItcStatus(id, dto, user);
  }

  @Get('gstr1')
  @FinPermissions('fin.tax:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Prepare GSTR-1 return tables (B2B, B2C, Exports, CDNR, Exempt)' })
  prepareGstr1(@Query('returnPeriod') returnPeriod: string, @CurrentUser() user: any) {
    return this.service.prepareGstr1(returnPeriod, user);
  }

  @Get('gstr3b')
  @FinPermissions('fin.tax:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Prepare GSTR-3B liability & net ITC offset summary' })
  prepareGstr3b(@Query('returnPeriod') returnPeriod: string, @CurrentUser() user: any) {
    return this.service.prepareGstr3b(returnPeriod, user);
  }

  @Get('reconciliations')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List GSTR-2B / GST reconciliation history' })
  listReconciliations() {
    return this.service.listReconciliations();
  }

  @Post('gstr2b/reconcile')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Reconcile GSTR-2B portal data against book Input GST register' })
  reconcileGstr2b(@Body() dto: ReconcileGstr2bDto, @CurrentUser() user: any) {
    return this.service.reconcileGstr2b(dto, user);
  }

  @Get('e-invoices')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List E-Invoice IRN & IRP acknowledgement records' })
  listEInvoices() {
    return this.service.listEInvoices();
  }

  @Post('e-invoices')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record E-Invoice metadata / verified IRP IRN acknowledgement' })
  upsertEInvoice(@Body() dto: UpsertEInvoiceDto, @CurrentUser() user: any) {
    return this.service.upsertEInvoice(dto, user);
  }

  @Patch('e-invoices/:id/cancel')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Cancel E-Invoice tracking record with reason' })
  cancelEInvoice(@Param('id') id: string, @Body('reason') reason: string) {
    return this.service.cancelEInvoice(id, reason);
  }

  @Get('e-way-bills')
  @FinPermissions('fin.tax:read')
  @ApiOperation({ summary: 'List Finance & Inventory Delivery Challan E-Way Bill references' })
  listEWayBills() {
    return this.service.listEWayBills();
  }

  @Post('e-way-bills')
  @FinPermissions('fin.tax:manage')
  @ApiOperation({ summary: 'Record E-Way Bill reference & vehicle validity details' })
  createEWayBill(@Body() dto: UpsertEWayBillDto, @CurrentUser() user: any) {
    return this.service.createEWayBill(dto, user);
  }
}
