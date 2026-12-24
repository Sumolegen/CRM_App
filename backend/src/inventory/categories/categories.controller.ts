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
import { InvCategoriesService } from './categories.service';
import { CreateInvCategoryDto, UpdateInvCategoryDto } from './dto/category.dto';

@ApiTags('Inventory - Categories & Brands')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/categories')
export class InvCategoriesController {
  constructor(private readonly service: InvCategoriesService) {}

  @Get()
  @InvPermissions('inv.catalog:manage', 'inv.products:read')
  @ApiOperation({ summary: 'List hierarchical inventory product categories' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Create product category or subcategory' })
  create(@Body() dto: CreateInvCategoryDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Update product category' })
  update(@Param('id') id: string, @Body() dto: UpdateInvCategoryDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @InvPermissions('inv.catalog:manage')
  @ApiOperation({ summary: 'Soft-delete unused product category' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
