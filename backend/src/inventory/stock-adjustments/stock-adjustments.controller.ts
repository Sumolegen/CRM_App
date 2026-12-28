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
import { InvStockAdjustmentsService } from './stock-adjustments.service';
import { CreateStockAdjustmentDto } from './dto/stock-adjustment.dto';

@ApiTags('Inventory - Stock Adjustments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/stock-adjustments')
export class InvStockAdjustmentsController {
  constructor(private readonly service: InvStockAdjustmentsService) {}

  @Get()
  @InvPermissions('inv.stock:read')
  @ApiOperation({ summary: 'List Stock Adjustments (physical count, excess, shortage, damaged, expired, correction)' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.stock:adjust', 'inv.stock:move')
  @ApiOperation({ summary: 'Submit Stock Adjustment for approval with mandatory reason' })
  create(@Body() dto: CreateStockAdjustmentDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/approve-post')
  @InvPermissions('inv.stock:adjust')
  @ApiOperation({
    summary: 'Approve & post Stock Adjustment: updates warehouse stock, damaged qty & appends immutable ledger',
  })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPost(id, user);
  }

  @Post(':id/reject')
  @InvPermissions('inv.stock:adjust')
  @ApiOperation({ summary: 'Reject pending Stock Adjustment' })
  reject(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.reject(id, user);
  }
}
