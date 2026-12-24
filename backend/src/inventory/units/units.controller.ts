import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { InvUnitsService } from './units.service';
import { ConvertUnitDto, CreateInvUnitDto, UpdateInvUnitDto } from './dto/unit.dto';

@ApiTags('Inventory - Units of Measurement')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/units')
export class InvUnitsController {
  constructor(private readonly service: InvUnitsService) {}

  @Get()
  @InvPermissions('inv.catalog:manage', 'inv.products:read')
  @ApiOperation({ summary: 'List configurable Units of Measurement' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Create Unit of Measurement with conversion factor' })
  create(@Body() dto: CreateInvUnitDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post('convert')
  @InvPermissions('inv.catalog:manage', 'inv.products:read', 'inv.stock:read')
  @ApiOperation({ summary: 'Convert quantity between compatible units (rejects incompatible unit types)' })
  convert(@Body() dto: ConvertUnitDto) {
    return this.service.convertQuantity(dto);
  }

  @Patch(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Update Unit of Measurement' })
  update(@Param('id') id: string, @Body() dto: UpdateInvUnitDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Soft-delete unused Unit of Measurement' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
