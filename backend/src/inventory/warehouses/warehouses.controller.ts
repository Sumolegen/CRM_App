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
import { InvWarehousesService } from './warehouses.service';
import {
  CreateInvLocationDto,
  CreateInvWarehouseDto,
  UpdateInvLocationDto,
  UpdateInvWarehouseDto,
} from './dto/warehouse.dto';

@ApiTags('Inventory - Warehouses & Locations')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory')
export class InvWarehousesController {
  constructor(private readonly service: InvWarehousesService) {}

  @Get('warehouses')
  @InvPermissions('inv.warehouses:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List warehouses with linked CRM branches' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('warehouses/:id')
  @InvPermissions('inv.warehouses:read')
  @ApiOperation({ summary: 'Get warehouse details & bin locations' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('warehouses')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Create warehouse (optionally linked to an existing CRM Branch)' })
  create(@Body() dto: CreateInvWarehouseDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch('warehouses/:id')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Update warehouse' })
  update(@Param('id') id: string, @Body() dto: UpdateInvWarehouseDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete('warehouses/:id')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Soft-delete warehouse' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }

  @Get('warehouse-locations')
  @InvPermissions('inv.warehouses:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List warehouse bin/rack/zone storage locations' })
  listLocations(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listLocations(query, user);
  }

  @Post('warehouse-locations')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Create warehouse storage location (Zone/Rack/Shelf/Bin)' })
  createLocation(@Body() dto: CreateInvLocationDto, @CurrentUser() user: any) {
    return this.service.createLocation(dto, user);
  }

  @Patch('warehouse-locations/:id')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Update warehouse storage location' })
  updateLocation(
    @Param('id') id: string,
    @Body() dto: UpdateInvLocationDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateLocation(id, dto, user);
  }

  @Delete('warehouse-locations/:id')
  @InvPermissions('inv.warehouses:manage')
  @ApiOperation({ summary: 'Delete warehouse storage location' })
  removeLocation(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.removeLocation(id, user);
  }
}
