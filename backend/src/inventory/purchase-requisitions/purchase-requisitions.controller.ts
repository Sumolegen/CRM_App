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
import { InvPurchaseRequisitionsService } from './purchase-requisitions.service';
import {
  ConvertRequisitionToPoDto,
  CreatePurchaseRequisitionDto,
  DecideRequisitionDto,
  UpdatePurchaseRequisitionDto,
} from './dto/requisition.dto';

@ApiTags('Inventory - Purchase Requisitions')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/purchase-requisitions')
export class InvPurchaseRequisitionsController {
  constructor(private readonly service: InvPurchaseRequisitionsService) {}

  @Get()
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'List purchase requisitions with pagination and status filtering' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @InvPermissions('inv.purchase:read')
  @ApiOperation({ summary: 'Get single purchase requisition' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Create purchase requisition indent' })
  create(@Body() dto: CreatePurchaseRequisitionDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Update PENDING purchase requisition' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseRequisitionDto,
    @CurrentUser() user: any,
  ) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/decision')
  @InvPermissions('inv.purchase:approve')
  @ApiOperation({ summary: 'Approve or reject purchase requisition' })
  decide(
    @Param('id') id: string,
    @Body() dto: DecideRequisitionDto,
    @CurrentUser() user: any,
  ) {
    return this.service.decide(id, dto, user);
  }

  @Post(':id/convert-to-po')
  @InvPermissions('inv.purchase:create')
  @ApiOperation({ summary: 'Convert approved requisition into a Draft Purchase Order with GST split' })
  convertToPo(
    @Param('id') id: string,
    @Body() dto: ConvertRequisitionToPoDto,
    @CurrentUser() user: any,
  ) {
    return this.service.convertToPurchaseOrder(id, dto, user);
  }
}
