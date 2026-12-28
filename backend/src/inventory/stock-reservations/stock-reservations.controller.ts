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
import { InvStockReservationsService } from './stock-reservations.service';
import {
  CreateStockReservationDto,
  ReleaseStockReservationDto,
} from './dto/stock-reservation.dto';

@ApiTags('Inventory - Stock Reservations')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/stock-reservations')
export class InvStockReservationsController {
  constructor(private readonly service: InvStockReservationsService) {}

  @Get()
  @InvPermissions('inv.stock:read')
  @ApiOperation({ summary: 'List Stock Reservations & active reserved quantities' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.stock:reserve')
  @ApiOperation({
    summary: 'Reserve stock against an order or allocation (Available = Physical - Reserved; prevents over-reservation)',
  })
  reserve(@Body() dto: CreateStockReservationDto, @CurrentUser() user: any) {
    return this.service.reserve(dto, user);
  }

  @Post(':id/release')
  @InvPermissions('inv.stock:reserve')
  @ApiOperation({ summary: 'Release reserved stock back to Available Stock' })
  release(
    @Param('id') id: string,
    @Body() dto: ReleaseStockReservationDto,
    @CurrentUser() user: any,
  ) {
    return this.service.release(id, dto, user);
  }
}
