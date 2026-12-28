import {
  Controller,
  Get,
  Post,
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
import { InvDeliveryChallansService } from './delivery-challans.service';
import { CreateDeliveryChallanDto } from './dto/delivery-challan.dto';

@ApiTags('Inventory - Delivery Challans')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/delivery-challans')
export class InvDeliveryChallansController {
  constructor(private readonly service: InvDeliveryChallansService) {}

  @Get()
  @InvPermissions('inv.sales:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List Delivery Challans with transport, vehicle & E-Way bill info' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.sales:create', 'inv.sales:dispatch')
  @ApiOperation({ summary: 'Create Delivery Challan draft (optionally linked to Sales Order)' })
  create(@Body() dto: CreateDeliveryChallanDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/dispatch')
  @InvPermissions('inv.sales:dispatch')
  @ApiOperation({
    summary: 'Atomically post Delivery Challan: settles SO reservations, picks FEFO batches, deducts stock & logs ledger',
  })
  dispatch(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.dispatch(id, user);
  }

  @Post(':id/deliver')
  @InvPermissions('inv.sales:dispatch')
  @ApiOperation({ summary: 'Mark dispatched Delivery Challan as DELIVERED' })
  deliver(@Param('id') id: string) {
    return this.service.markDelivered(id);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.sales:dispatch')
  @ApiOperation({ summary: 'Cancel DRAFT Delivery Challan' })
  cancel(@Param('id') id: string) {
    return this.service.cancel(id);
  }
}
