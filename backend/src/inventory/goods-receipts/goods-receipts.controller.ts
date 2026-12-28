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
import { InvGoodsReceiptsService } from './goods-receipts.service';
import { CreateGrnDto, PostGrnDto, UpdateGrnDto } from './dto/grn.dto';

@ApiTags('Inventory - Goods Receipt Notes (GRN)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/goods-receipts')
export class InvGoodsReceiptsController {
  constructor(private readonly service: InvGoodsReceiptsService) {}

  @Get()
  @InvPermissions('inv.purchase:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List Goods Receipt Notes with PO, supplier & warehouse filters' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.purchase:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Get single GRN with QC items, batches & serials' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.purchase:create', 'inv.purchase:grn_post')
  @ApiOperation({ summary: 'Create Goods Receipt Note (supports partial PO deliveries)' })
  create(@Body() dto: CreateGrnDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.purchase:create', 'inv.purchase:grn_post')
  @ApiOperation({ summary: 'Update DRAFT Goods Receipt Note' })
  update(@Param('id') id: string, @Body() dto: UpdateGrnDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/post')
  @InvPermissions('inv.purchase:grn_post')
  @ApiOperation({
    summary: 'Atomically inspect, approve & post GRN to warehouse stock, valuation layers, ledger & PO status',
  })
  approveAndPost(
    @Param('id') id: string,
    @Body() dto: PostGrnDto,
    @CurrentUser() user: any,
  ) {
    return this.service.approveAndPost(id, dto, user);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.purchase:grn_post')
  @ApiOperation({ summary: 'Cancel DRAFT GRN (blocked after stock posting)' })
  cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.cancel(id, user);
  }
}
