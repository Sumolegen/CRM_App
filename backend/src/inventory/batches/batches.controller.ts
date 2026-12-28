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
import { InvBatchesService } from './batches.service';
import { CreateBatchDto, UpdateBatchStatusDto } from './dto/batch.dto';

@ApiTags('Inventory - Batches & FEFO Expiry')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/batches')
export class InvBatchesController {
  constructor(private readonly service: InvBatchesService) {}

  @Get()
  @InvPermissions('inv.batches_serials:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List inventory batches with FEFO sorting & expiry alert metadata' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('alerts')
  @InvPermissions('inv.batches_serials:read', 'inv.dashboard:read')
  @ApiOperation({ summary: 'List expired and near-expiry batches configured by Settings.expiryAlertDays' })
  getAlerts(@CurrentUser() user: any) {
    return this.service.getExpiryAlerts(user);
  }

  @Get('fefo-pick')
  @InvPermissions('inv.batches_serials:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Compute FEFO (First Expiry, First Out) picking plan for a SKU & warehouse' })
  previewFefoPick(
    @Query('productId') productId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('requiredQty') requiredQty: number,
  ) {
    return this.service.previewFefoPick({ productId, warehouseId, requiredQty });
  }

  @Post()
  @InvPermissions('inv.batches_serials:manage')
  @ApiOperation({ summary: 'Register product batch lot with Mfg & Expiry dates' })
  create(@Body() dto: CreateBatchDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post('mark-expired')
  @InvPermissions('inv.batches_serials:manage')
  @ApiOperation({ summary: 'Scan and flag overdue lots as EXPIRED' })
  markExpired(@CurrentUser() user: any) {
    return this.service.markExpiredBatches(user);
  }

  @Patch(':id/status')
  @InvPermissions('inv.batches_serials:manage')
  @ApiOperation({ summary: 'Update batch status (ACTIVE, QUARANTINE, EXPIRED, DEPLETED)' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBatchStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateStatus(id, dto, user);
  }
}
