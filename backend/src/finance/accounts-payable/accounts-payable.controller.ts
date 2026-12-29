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
import { FinAccountsPayableService } from './accounts-payable.service';
import {
  AllocateSupplierAdvanceDto,
  CreateSupplierCreditNoteDto,
  CreateSupplierPaymentDto,
  PostPurchaseInvoiceToFinanceDto,
  ReverseApPaymentDto,
} from './dto/ap.dto';

@ApiTags('Finance - Accounts Payable (AP)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/ap')
export class FinAccountsPayableController {
  constructor(private readonly service: FinAccountsPayableService) {}

  @Get('inventory-invoices')
  @FinPermissions('fin.ap:read')
  @ApiOperation({ summary: 'List Inventory Purchase Invoices & their Finance posting status' })
  listInventoryInvoices(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listInventoryPurchaseInvoices(query, user);
  }

  @Post('post-purchase-invoice/:invoiceId')
  @FinPermissions('fin.ap:post', 'fin.integration:post')
  @ApiOperation({ summary: 'Post Inventory Purchase Invoice into GL & Accounts Payable sub-ledger' })
  postPurchaseInvoice(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: PostPurchaseInvoiceToFinanceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.postPurchaseInvoiceToFinance(invoiceId, dto, user);
  }

  @Get('outstanding')
  @FinPermissions('fin.ap:read')
  @ApiOperation({ summary: 'Get Supplier Outstanding summary (Payables - Credit Notes - Advances)' })
  getOutstanding(@CurrentUser() user: any) {
    return this.service.getSupplierOutstanding(user);
  }

  @Get('payables')
  @FinPermissions('fin.ap:read')
  @ApiOperation({ summary: 'List Accounts Payable invoices & supplier credit notes' })
  listPayables(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listPayables(query, user);
  }

  @Post('credit-notes')
  @FinPermissions('fin.ap:write', 'fin.ap:post')
  @ApiOperation({ summary: 'Record & post Supplier Credit Note (Vendor Return / Allowance)' })
  createCreditNote(@Body() dto: CreateSupplierCreditNoteDto, @CurrentUser() user: any) {
    return this.service.createSupplierCreditNote(dto, user);
  }

  @Get('payments')
  @FinPermissions('fin.ap:read')
  @ApiOperation({ summary: 'List Supplier Payments & Advance Payments' })
  listPayments(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listPayments(query, user);
  }

  @Post('payments')
  @FinPermissions('fin.ap:write')
  @ApiOperation({ summary: 'Create Supplier Payment / Advance with optional Multi-Invoice Allocation & TDS' })
  createPayment(@Body() dto: CreateSupplierPaymentDto, @CurrentUser() user: any) {
    return this.service.createPayment(dto, user);
  }

  @Post('payments/:id/approve-post')
  @FinPermissions('fin.ap:approve', 'fin.ap:post')
  @ApiOperation({ summary: 'Approve & post pending Supplier Payment to GL' })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPostPayment(id, user);
  }

  @Post('payments/:id/allocate')
  @FinPermissions('fin.ap:write', 'fin.ap:post')
  @ApiOperation({ summary: 'Allocate unallocated Advance Payment against open Payable invoices' })
  allocateAdvance(
    @Param('id') id: string,
    @Body() dto: AllocateSupplierAdvanceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.allocateAdvancePayment(id, dto, user);
  }

  @Post('payments/:id/reverse')
  @FinPermissions('fin.ap:post', 'fin.journal:reverse')
  @ApiOperation({ summary: 'Reverse posted Supplier Payment & restore open Payable invoice balances' })
  reversePayment(
    @Param('id') id: string,
    @Body() dto: ReverseApPaymentDto,
    @CurrentUser() user: any,
  ) {
    return this.service.reversePayment(id, dto, user);
  }

  @Get('ageing')
  @FinPermissions('fin.ap:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Generate Accounts Payable Ageing Report (Current, 1-30, 31-60, 61-90, 90+ days)' })
  getAgeing(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getPayableAgeing(query, user);
  }
}
