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
import { InvPurchaseOrdersService } from './purchase-orders.service';
import { CreatePurchaseOrderDto, UpdatePurchaseOrderDto } from './dto/purchase-order.dto';

@ApiTags('Inventory - Purchase Orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/purchase-orders')
export class InvPurchaseOrdersController {
  constructor(private readonly service: InvPurchaseOrdersService) {}

  @Get()
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'List Purchase Orders with supplier/warehouse/status filters' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'Get Purchase Order details, line items, GRNs & invoices' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Create Purchase Order with automatic CGST/SGST vs IGST breakup' })
  create(@Body() dto: CreatePurchaseOrderDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Edit DRAFT or PENDING_APPROVAL Purchase Order' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseOrderDto,
    @CurrentUser() user: any,
  ) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/submit')
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Submit Draft Purchase Order for approval' })
  submit(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.submitForApproval(id, user);
  }

  @Post(':id/approve')
  @InvPermissions('inv.purchase:approve')
  @ApiOperation({ summary: 'Approve Purchase Order' })
  approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.purchase:approve', 'inv.purchase:create')
  @ApiOperation({ summary: 'Cancel Purchase Order (blocked once goods received)' })
  cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.cancel(id, user);
  }

  @Post(':id/close')
  @InvPermissions('inv.purchase:approve')
  @ApiOperation({ summary: 'Close Purchase Order' })
  close(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.close(id, user);
  }
}
