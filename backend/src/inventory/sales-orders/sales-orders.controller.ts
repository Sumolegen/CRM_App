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
import { InvSalesOrdersService } from './sales-orders.service';
import { CreateSalesOrderDto, UpdateSalesOrderDto } from './dto/sales-order.dto';

@ApiTags('Inventory - Sales Orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/sales-orders')
export class InvSalesOrdersController {
  constructor(private readonly service: InvSalesOrdersService) {}

  @Get()
  @InvPermissions('inv.sales:read')
  @ApiOperation({ summary: 'List Sales Orders with customer, warehouse & status filters' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.sales:read')
  @ApiOperation({ summary: 'Get Sales Order details, items, delivery challans & invoices' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.sales:create')
  @ApiOperation({ summary: 'Create Sales Order with GST split (CGST+SGST vs IGST)' })
  create(@Body() dto: CreateSalesOrderDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.sales:create')
  @ApiOperation({ summary: 'Edit DRAFT or PENDING_APPROVAL Sales Order' })
  update(@Param('id') id: string, @Body() dto: UpdateSalesOrderDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/submit')
  @InvPermissions('inv.sales:create')
  @ApiOperation({ summary: 'Submit Draft Sales Order for approval' })
  submit(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.submitForApproval(id, user);
  }

  @Post(':id/approve')
  @InvPermissions('inv.sales:approve')
  @ApiOperation({
    summary: 'Approve Sales Order and automatically reserve warehouse stock',
  })
  approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndReserve(id, user);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.sales:approve', 'inv.sales:create')
  @ApiOperation({ summary: 'Cancel Sales Order and automatically release reserved stock' })
  cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.cancel(id, user);
  }

  @Post(':id/close')
  @InvPermissions('inv.sales:approve')
  @ApiOperation({ summary: 'Close Sales Order' })
  close(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.close(id, user);
  }
}
