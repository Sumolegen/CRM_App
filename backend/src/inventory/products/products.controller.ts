import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvProductsService } from './products.service';
import {
  CreateInvProductDto,
  ImportInvProductsDto,
  UpdateInvProductDto,
} from './dto/product.dto';

@ApiTags('Inventory - Products Catalog')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/products')
export class InvProductsController {
  constructor(private readonly service: InvProductsService) {}

  @Get()
  @InvPermissions('inv.products:read')
  @ApiOperation({ summary: 'List inventory products with pagination, search, sorting & filters' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get('export')
  @InvPermissions('inv.products:import_export', 'inv.products:read')
  @ApiOperation({ summary: 'Export product catalog as CSV or Excel (.xls)' })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'excel'] })
  async exportCatalog(
    @Query('format') format: 'csv' | 'excel',
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const file = await this.service.exportCatalog(format || 'csv', user);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return res.send(file.content);
  }

  @Public()
  @Get('images/:fileName')
  @ApiOperation({ summary: 'Serve uploaded product image' })
  serveImage(@Param('fileName') fileName: string, @Res() res: Response) {
    const fullPath = this.service.getImagePath(fileName);
    return res.sendFile(fullPath);
  }

  @Get(':id')
  @InvPermissions('inv.products:read')
  @ApiOperation({ summary: 'Get product details by ID, SKU, or Product Code' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.products:write')
  @ApiOperation({ summary: 'Create new inventory product (enforces unique SKU/Code/Barcode)' })
  create(@Body() dto: CreateInvProductDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post('import')
  @InvPermissions('inv.products:import_export')
  @ApiOperation({ summary: 'Bulk import products via CSV or Excel-parsed rows' })
  bulkImport(@Body() dto: ImportInvProductsDto, @CurrentUser() user: any) {
    return this.service.bulkImport(dto, user);
  }

  @Post(':id/image')
  @InvPermissions('inv.products:write')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload product image (PNG/JPEG/WEBP/GIF)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadImage(
    @Param('id') id: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    @CurrentUser() user: any,
  ) {
    return this.service.uploadImage(id, file, user);
  }

  @Patch(':id')
  @InvPermissions('inv.products:write')
  @ApiOperation({ summary: 'Update product details' })
  update(@Param('id') id: string, @Body() dto: UpdateInvProductDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/status')
  @InvPermissions('inv.products:delete', 'inv.products:write')
  @ApiOperation({ summary: 'Activate or deactivate a product' })
  toggleStatus(
    @Param('id') id: string,
    @Body('status') status: 'ACTIVE' | 'INACTIVE',
    @CurrentUser() user: any,
  ) {
    return this.service.toggleStatus(id, status || 'INACTIVE', user);
  }
}
