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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvPurchaseInvoicesService } from './purchase-invoices.service';
import {
  CreatePurchaseInvoiceDto,
  UpdatePurchaseInvoiceDto,
} from './dto/purchase-invoice.dto';

@ApiTags('Inventory - Purchase Invoices')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/purchase-invoices')
export class InvPurchaseInvoicesController {
  constructor(private readonly service: InvPurchaseInvoicesService) {}

  @Get()
  @InvPermissions('inv.purchase:read', 'inv.purchase:invoice')
  @ApiOperation({ summary: 'List Supplier Purchase Invoices (excludes duplicate stock posting)' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Public()
  @Get('attachments/:fileName')
  @ApiOperation({ summary: 'Download/view supplier purchase invoice attachment' })
  serveAttachment(@Param('fileName') fileName: string, @Res() res: Response) {
    const fullPath = this.service.getAttachmentPath(fileName);
    return res.sendFile(fullPath);
  }

  @Get(':id')
  @InvPermissions('inv.purchase:read', 'inv.purchase:invoice')
  @ApiOperation({ summary: 'Get Purchase Invoice details' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @InvPermissions('inv.purchase:invoice')
  @ApiOperation({
    summary: 'Record Supplier Purchase Invoice (validates duplicate vendor invoice #; never double-posts stock)',
  })
  create(@Body() dto: CreatePurchaseInvoiceDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @InvPermissions('inv.purchase:invoice')
  @ApiOperation({ summary: 'Update Purchase Invoice due date or notes' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseInvoiceDto,
    @CurrentUser() user: any,
  ) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/payment-status')
  @InvPermissions('inv.purchase:invoice')
  @ApiOperation({ summary: 'Update supplier invoice payment status (UNPAID / PARTIAL / PAID)' })
  updatePaymentStatus(
    @Param('id') id: string,
    @Body('paymentStatus') paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID',
    @CurrentUser() user: any,
  ) {
    return this.service.updatePaymentStatus(id, paymentStatus || 'PAID', user);
  }

  @Post(':id/attachment')
  @InvPermissions('inv.purchase:invoice')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload supplier invoice PDF/image attachment' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadAttachment(
    @Param('id') id: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    @CurrentUser() user: any,
  ) {
    return this.service.uploadAttachment(id, file, user);
  }
}
