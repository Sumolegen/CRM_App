import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { InvCustomersService } from './customers.service';
import { CreateInvCustomerDto, UpdateInvCustomerDto } from './dto/customer.dto';

@ApiTags('Inventory - Customers (CRM Linked)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/customers')
export class InvCustomersController {
  constructor(private readonly service: InvCustomersService) {}

  @Get('crm-contacts')
  @InvPermissions('inv.customers:read', 'inv.customers:manage')
  @ApiOperation({ summary: 'List existing CRM contacts available to link for GST billing/inventory' })
  listCrmContacts(@Query('search') search?: string) {
    return this.service.listAvailableCrmContacts(search);
  }

  @Get()
  @InvPermissions('inv.customers:read', 'inv.sales:read')
  @ApiOperation({ summary: 'List inventory customers integrated with CRM Contacts/Accounts' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.customers:read', 'inv.sales:read')
  @ApiOperation({ summary: 'Get customer profile, orders, invoices & returns' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.customers:manage')
  @ApiOperation({ summary: 'Link existing CRM Contact or create Contact + Inventory GST Customer profile' })
  create(@Body() dto: CreateInvCustomerDto, @CurrentUser() user: any) {
    return this.service.createOrLink(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.customers:manage')
  @ApiOperation({ summary: 'Update customer GST/credit terms/addresses' })
  update(@Param('id') id: string, @Body() dto: UpdateInvCustomerDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @InvPermissions('inv.customers:manage')
  @ApiOperation({ summary: 'Deactivate customer inventory profile without deleting CRM Contact' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
