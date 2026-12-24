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
import { InvBrandsService } from './brands.service';
import { CreateInvBrandDto, UpdateInvBrandDto } from './dto/brand.dto';

@ApiTags('Inventory - Categories & Brands')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/brands')
export class InvBrandsController {
  constructor(private readonly service: InvBrandsService) {}

  @Get()
  @InvPermissions('inv.catalog:manage', 'inv.products:read')
  @ApiOperation({ summary: 'List product brands' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Create product brand' })
  create(@Body() dto: CreateInvBrandDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Update product brand' })
  update(@Param('id') id: string, @Body() dto: UpdateInvBrandDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Soft-delete unused brand' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
