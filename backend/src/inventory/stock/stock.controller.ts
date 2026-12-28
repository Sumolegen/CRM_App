import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvStockService } from './stock.service';
import { RecordStockInwardDto, RecordStockOutwardDto } from './dto/stock.dto';

@ApiTags('Inventory - Core Stock & Immutable Ledger')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/stock')
export class InvStockController {
  constructor(private readonly service: InvStockService) {}

  @Get('balances')
  @InvPermissions('inv.stock:read')
  @ApiOperation({
    summary: 'Warehouse-wise stock overview (opening, inward, outward, reserved, available, in-transit, damaged)',
  })
  getBalances(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getBalances(query, user);
  }

  @Get('location-balances')
  @InvPermissions('inv.stock:read', 'inv.warehouses:read')
  @ApiOperation({ summary: 'Bin/location-wise stock balances' })
  getLocationBalances(@Query() query: any) {
    return this.service.getLocationBalances(query);
  }

  @Post('inward')
  @InvPermissions('inv.stock:move')
  @ApiOperation({ summary: 'Record Opening Stock or authorized manual Stock Inward' })
  recordInward(@Body() dto: RecordStockInwardDto, @CurrentUser() user: any) {
    return this.service.recordInward(dto, user);
  }

  @Post('outward')
  @InvPermissions('inv.stock:move')
  @ApiOperation({ summary: 'Record authorized manual Stock Outward (prevents negative stock)' })
  recordOutward(@Body() dto: RecordStockOutwardDto, @CurrentUser() user: any) {
    return this.service.recordOutward(dto, user);
  }

  @Get('ledger')
  @InvPermissions('inv.stock:read')
  @ApiOperation({
    summary: 'Query immutable Stock Transaction Ledger with running balances (append-only)',
  })
  getLedger(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getLedger(query, user);
  }

  @Get('ledger/export')
  @InvPermissions('inv.stock:read', 'inv.reports:export')
  @ApiOperation({ summary: 'Export Stock Ledger entries to CSV' })
  async exportLedger(
    @Query() query: any,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const file = await this.service.exportLedgerCsv(query, user);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return res.send(file.content);
  }
}
