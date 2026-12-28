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
import { InvStockTransfersService } from './stock-transfers.service';
import { CreateStockTransferDto } from './dto/stock-transfer.dto';

@ApiTags('Inventory - Stock Transfers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/stock-transfers')
export class InvStockTransfersController {
  constructor(private readonly service: InvStockTransfersService) {}

  @Get()
  @InvPermissions('inv.stock:read')
  @ApiOperation({ summary: 'List inter-warehouse Stock Transfers with In-Transit status' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({ summary: 'Create inter-warehouse Stock Transfer draft' })
  create(@Body() dto: CreateStockTransferDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/submit')
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({ summary: 'Submit Stock Transfer for approval' })
  submit(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.submitForApproval(id, user);
  }

  @Post(':id/approve')
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({ summary: 'Approve Stock Transfer' })
  approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Post(':id/dispatch')
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({
    summary: 'Dispatch transfer from source warehouse (deducts source balance & tracks In-Transit at destination)',
  })
  dispatch(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.dispatch(id, user);
  }

  @Post(':id/receive')
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({
    summary: 'Receive transfer at destination warehouse (clears In-Transit & adds destination stock + ledger)',
  })
  receive(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.receive(id, user);
  }

  @Post(':id/cancel')
  @InvPermissions('inv.stock:transfer')
  @ApiOperation({ summary: 'Cancel non-dispatched Stock Transfer' })
  cancel(@Param('id') id: string) {
    return this.service.cancel(id);
  }
}
