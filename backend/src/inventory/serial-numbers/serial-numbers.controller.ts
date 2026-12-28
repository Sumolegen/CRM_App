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
import { InvSerialNumbersService } from './serial-numbers.service';
import {
  RegisterSerialNumbersDto,
  UpdateSerialStatusDto,
} from './dto/serial-number.dto';

@ApiTags('Inventory - Serial Numbers & Warranty')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/serial-numbers')
export class InvSerialNumbersController {
  constructor(private readonly service: InvSerialNumbersService) {}

  @Get()
  @InvPermissions('inv.batches_serials:read', 'inv.stock:read')
  @ApiOperation({ summary: 'List serialized units with warehouse, sale/purchase refs & warranty tracking' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('lookup/:serial')
  @InvPermissions('inv.batches_serials:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Instant lookup by serial number for traceability & warranty check' })
  lookup(@Param('serial') serial: string) {
    return this.service.lookup(serial);
  }

  @Post('bulk')
  @InvPermissions('inv.batches_serials:manage')
  @ApiOperation({ summary: 'Bulk register serial numbers with warranty expiry' })
  bulkRegister(@Body() dto: RegisterSerialNumbersDto, @CurrentUser() user: any) {
    return this.service.bulkRegister(dto, user);
  }

  @Patch(':id/status')
  @InvPermissions('inv.batches_serials:manage')
  @ApiOperation({ summary: 'Update serial lifecycle state (IN_STOCK, RESERVED, SOLD, RETURNED, DAMAGED)' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSerialStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateStatus(id, dto, user);
  }
}
