import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvValuationService } from './valuation.service';

@ApiTags('Inventory - Barcode, QR & Stock Valuation')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/valuation')
export class InvValuationController {
  constructor(private readonly service: InvValuationService) {}

  @Get('scan')
  @InvPermissions('inv.products:read', 'inv.batches_serials:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Scan Barcode, QR JSON, SKU, Batch #, or Serial # cleanly' })
  scan(@Query('code') code: string) {
    return this.service.unifiedScan(code);
  }

  @Post('generate-barcode/:productId')
  @InvPermissions('inv.products:write')
  @ApiOperation({ summary: 'Generate GS1-India EAN-13 barcode & QR payload for a product' })
  generateBarcode(@Param('productId') productId: string, @CurrentUser() user: any) {
    return this.service.generateProductBarcodeAndQr(productId, user);
  }

  @Get('layers')
  @InvPermissions('inv.reports:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Audit immutable FIFO / Weighted-Average cost valuation layers' })
  getLayers(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getValuationLayers(query, user);
  }

  @Get('summary')
  @InvPermissions('inv.reports:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Compare FIFO vs Weighted Average inventory valuation across SKUs & warehouses' })
  getSummary(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getValuationSummary(query, user);
  }
}
