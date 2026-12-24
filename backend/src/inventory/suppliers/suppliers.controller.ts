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
import { InvSuppliersService } from './suppliers.service';
import { CreateInvSupplierDto, UpdateInvSupplierDto } from './dto/supplier.dto';

@ApiTags('Inventory - Suppliers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/suppliers')
export class InvSuppliersController {
  constructor(private readonly service: InvSuppliersService) {}

  @Get()
  @InvPermissions('inv.suppliers:read', 'inv.purchase:read')
  @ApiOperation({ summary: 'List suppliers with computed outstanding payable balance' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.suppliers:read', 'inv.purchase:read')
  @ApiOperation({ summary: 'Get supplier details, POs, GRNs, invoices & returns history' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.suppliers:manage')
  @ApiOperation({ summary: 'Create supplier with GSTIN/PAN validation' })
  create(@Body() dto: CreateInvSupplierDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.suppliers:manage')
  @ApiOperation({ summary: 'Update supplier' })
  update(@Param('id') id: string, @Body() dto: UpdateInvSupplierDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @InvPermissions('inv.suppliers:manage')
  @ApiOperation({ summary: 'Soft-delete supplier' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
