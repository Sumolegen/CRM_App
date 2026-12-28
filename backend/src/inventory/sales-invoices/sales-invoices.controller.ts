import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvSalesInvoicesService } from './sales-invoices.service';
import { CreateSalesInvoiceDto } from './dto/sales-invoice.dto';

@ApiTags('Inventory - Sales Invoices')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/sales-invoices')
export class InvSalesInvoicesController {
  constructor(private readonly service: InvSalesInvoicesService) {}

  @Get()
  @InvPermissions('inv.sales:read', 'inv.sales:invoice')
  @ApiOperation({ summary: 'List Customer GST Sales Invoices with payment & E-Way tracking' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.sales:read', 'inv.sales:invoice')
  @ApiOperation({ summary: 'Get Sales Invoice details' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.sales:invoice')
  @ApiOperation({
    summary: 'Generate Indian GST Sales Invoice (CGST+SGST vs IGST breakup; links SO/Delivery Challan cleanly)',
  })
  create(@Body() dto: CreateSalesInvoiceDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id/payment-status')
  @InvPermissions('inv.sales:invoice')
  @ApiOperation({ summary: 'Update customer invoice payment status (UNPAID / PARTIAL / PAID)' })
  updatePaymentStatus(
    @Param('id') id: string,
    @Body('paymentStatus') paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID',
    @CurrentUser() user: any,
  ) {
    return this.service.updatePaymentStatus(id, paymentStatus || 'PAID', user);
  }
}
