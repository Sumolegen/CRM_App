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
import { InvPurchaseReturnsService } from './purchase-returns.service';
import { CreatePurchaseReturnDto } from './dto/purchase-return.dto';

@ApiTags('Inventory - Purchase Returns & Debit Notes')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/purchase-returns')
export class InvPurchaseReturnsController {
  constructor(private readonly service: InvPurchaseReturnsService) {}

  @Get()
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'List Purchase Returns / Debit Notes' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'Get single Purchase Return details' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.purchase:return')
  @ApiOperation({ summary: 'Create Purchase Return draft' })
  create(@Body() dto: CreatePurchaseReturnDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/post')
  @InvPermissions('inv.purchase:return')
  @ApiOperation({
    summary: 'Approve & post Purchase Return: deducts stock, updates batch/valuation layers & appends immutable ledger',
  })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPost(id, user);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.purchase:return')
  @ApiOperation({ summary: 'Cancel DRAFT Purchase Return' })
  cancel(@Param('id') id: string) {
    return this.service.cancel(id);
  }
}
