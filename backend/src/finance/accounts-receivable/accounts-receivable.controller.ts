import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinAccountsReceivableService } from './accounts-receivable.service';
import {
  AllocateCustomerAdvanceDto,
  CreateCustomerCreditNoteDto,
  CreateCustomerReceiptDto,
  PostSalesInvoiceToFinanceDto,
  ReverseArReceiptDto,
} from './dto/ar.dto';

@ApiTags('Finance - Accounts Receivable (AR)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/ar')
export class FinAccountsReceivableController {
  constructor(private readonly service: FinAccountsReceivableService) {}

  @Get('inventory-invoices')
  @FinPermissions('fin.ar:read')
  @ApiOperation({ summary: 'List Inventory Sales Invoices & their Finance posting status' })
  listInventoryInvoices(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listInventorySalesInvoices(query, user);
  }

  @Post('post-sales-invoice/:invoiceId')
  @FinPermissions('fin.ar:post', 'fin.integration:post')
  @ApiOperation({ summary: 'Post Inventory Sales Invoice into GL & Accounts Receivable sub-ledger' })
  postSalesInvoice(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: PostSalesInvoiceToFinanceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.postSalesInvoiceToFinance(invoiceId, dto, user);
  }

  @Get('outstanding')
  @FinPermissions('fin.ar:read')
  @ApiOperation({ summary: 'Get Customer Outstanding balances reusing CRM Contacts & Sales Invoices' })
  getOutstanding(@CurrentUser() user: any) {
    return this.service.getCustomerOutstanding(user);
  }

  @Get('customer/:customerId/history')
  @FinPermissions('fin.ar:read')
  @ApiOperation({ summary: 'Get complete receivable & collection transaction history for a customer' })
  getCustomerHistory(@Param('customerId') customerId: string, @CurrentUser() user: any) {
    return this.service.getCustomerHistory(customerId, user);
  }

  @Get('receivables')
  @FinPermissions('fin.ar:read')
  @ApiOperation({ summary: 'List Accounts Receivable invoices & customer credit notes' })
  listReceivables(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listReceivables(query, user);
  }

  @Post('credit-notes')
  @FinPermissions('fin.ar:approve', 'fin.ar:post')
  @ApiOperation({ summary: 'Issue & post Customer Credit Note (Sales Return / Allowance)' })
  createCreditNote(@Body() dto: CreateCustomerCreditNoteDto, @CurrentUser() user: any) {
    return this.service.createCustomerCreditNote(dto, user);
  }

  @Get('receipts')
  @FinPermissions('fin.ar:read')
  @ApiOperation({ summary: 'List Customer Receipts & Advance Receipts' })
  listReceipts(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listReceipts(query, user);
  }

  @Post('receipts')
  @FinPermissions('fin.ar:write')
  @ApiOperation({ summary: 'Record Customer Receipt / Advance with Multi-Invoice Allocation & Customer TDS' })
  createReceipt(@Body() dto: CreateCustomerReceiptDto, @CurrentUser() user: any) {
    return this.service.createReceipt(dto, user);
  }

  @Post('receipts/:id/approve-post')
  @FinPermissions('fin.ar:approve', 'fin.ar:post')
  @ApiOperation({ summary: 'Post draft Customer Receipt to GL & settle allocated invoices' })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPostReceipt(id, user);
  }

  @Post('receipts/:id/allocate')
  @FinPermissions('fin.ar:write', 'fin.ar:post')
  @ApiOperation({ summary: 'Allocate unallocated Customer Advance Receipt against open AR invoices' })
  allocateAdvance(
    @Param('id') id: string,
    @Body() dto: AllocateCustomerAdvanceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.allocateAdvanceReceipt(id, dto, user);
  }

  @Post('receipts/:id/reverse')
  @FinPermissions('fin.ar:post', 'fin.journal:reverse')
  @ApiOperation({ summary: 'Reverse posted Customer Receipt & restore open Receivable invoice balances' })
  reverseReceipt(
    @Param('id') id: string,
    @Body() dto: ReverseArReceiptDto,
    @CurrentUser() user: any,
  ) {
    return this.service.reverseReceipt(id, dto, user);
  }

  @Get('ageing')
  @FinPermissions('fin.ar:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Generate Customer Receivable Ageing & Overdue Payments Report' })
  getAgeing(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getReceivableAgeing(query, user);
  }
}
