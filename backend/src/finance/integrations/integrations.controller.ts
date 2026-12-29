import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinIntegrationsService } from './integrations.service';
import {
  PostInventoryCogsDto,
  PostPayrollRunToFinanceDto,
  RecordPayrollPaymentDto,
} from './dto/integrations.dto';

@ApiTags('Finance - Cross-Module Integrations (HRM Payroll, Inventory & CRM)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/integrations')
export class FinIntegrationsController {
  constructor(private readonly service: FinIntegrationsService) {}

  @Get('overview')
  @FinPermissions('fin.integration:read', 'fin.dashboard:read')
  @ApiOperation({ summary: 'Unified Finance integration summary across HRM Payroll, Inventory & CRM' })
  getOverview(@CurrentUser() user: any) {
    return this.service.getOverview(user);
  }

  @Get('payroll/runs')
  @FinPermissions('fin.integration:read')
  @ApiOperation({ summary: 'List HRM Payroll Runs alongside Finance Liability & Payment GL posting status' })
  listPayrollRuns(@CurrentUser() user: any) {
    return this.service.listPayrollRuns(user);
  }

  @Post('payroll/runs/:id/post')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Post approved/locked HRM Payroll Run to Finance General Ledger (prevents duplicates)' })
  postPayrollRun(
    @Param('id') id: string,
    @Body() dto: PostPayrollRunToFinanceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.postPayrollRunToFinance(id, dto, user);
  }

  @Post('payroll/runs/:id/pay')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Record Bank disbursement for posted HRM Payroll Run & mark Payslips PAID' })
  payPayrollRun(
    @Param('id') id: string,
    @Body() dto: RecordPayrollPaymentDto,
    @CurrentUser() user: any,
  ) {
    return this.service.recordPayrollPayment(id, dto, user);
  }

  @Get('inventory/documents')
  @FinPermissions('fin.integration:read')
  @ApiOperation({ summary: 'List Inventory Purchase Returns, Sales Returns, Stock Adjustments & GL posting status' })
  listInventoryDocs(@CurrentUser() user: any) {
    return this.service.listInventoryIntegrations(user);
  }

  @Post('inventory/purchase-returns/:id/post')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Post Inventory Approved Purchase Return to Finance GL (no stock qty mutation)' })
  postPurchaseReturn(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.postPurchaseReturn(id, user);
  }

  @Post('inventory/sales-returns/:id/post')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Post Inventory Accepted Sales Return Credit Note to Finance GL' })
  postSalesReturn(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.postSalesReturn(id, user);
  }

  @Post('inventory/stock-adjustments/:id/post')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Post Inventory Approved Stock Adjustment valuation variance to Finance GL' })
  postStockAdjustment(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.postStockAdjustment(id, user);
  }

  @Get('inventory/valuation')
  @FinPermissions('fin.integration:read')
  @ApiOperation({ summary: 'Reconcile live Inventory FIFO/Weighted-Average valuation vs GL Inventory account balance' })
  getInventoryValuation(@CurrentUser() user: any) {
    return this.service.getInventoryValuationReconciliation(user);
  }

  @Post('inventory/cogs/post')
  @FinPermissions('fin.integration:post')
  @ApiOperation({ summary: 'Post periodic Inventory Dispatch COGS batch journal (Dr COGS / Cr Inventory)' })
  postInventoryCogs(@Body() dto: PostInventoryCogsDto, @CurrentUser() user: any) {
    return this.service.postInventoryCogsBatch(dto, user);
  }

  @Get('crm-reconciliation')
  @FinPermissions('fin.integration:read', 'fin.dashboard:read')
  @ApiOperation({ summary: 'Unified reconciliation across CRM Customers, HRM Branches, Departments & Warehouses' })
  getCrmReconciliation(@CurrentUser() user: any) {
    return this.service.getCrmBranchDepartmentReconciliation(user);
  }
}
