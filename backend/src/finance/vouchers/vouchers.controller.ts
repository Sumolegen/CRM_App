import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinVouchersService } from './vouchers.service';
import { CreateVoucherDto, ReverseVoucherDto } from './dto/voucher.dto';

@ApiTags('Finance - Accounting Vouchers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/vouchers')
export class FinVouchersController {
  constructor(private readonly service: FinVouchersService) {}

  @Get()
  @FinPermissions('fin.voucher:read')
  @ApiOperation({ summary: 'List Payment, Receipt, Contra, Debit Note & Credit Note Vouchers' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @FinPermissions('fin.voucher:read')
  @ApiOperation({ summary: 'Get voucher details & linked GL journal entries' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @FinPermissions('fin.voucher:create')
  @ApiOperation({ summary: 'Create Payment, Receipt, Contra, Debit Note or Credit Note Voucher' })
  create(@Body() dto: CreateVoucherDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/approve-post')
  @FinPermissions('fin.voucher:approve', 'fin.voucher:post')
  @ApiOperation({ summary: 'Approve and post Voucher atomically into General Ledger' })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPost(id, user);
  }

  @Post(':id/reverse')
  @FinPermissions('fin.voucher:reverse')
  @ApiOperation({ summary: 'Reverse a posted accounting voucher & its linked GL journal' })
  reverse(
    @Param('id') id: string,
    @Body() dto: ReverseVoucherDto,
    @CurrentUser() user: any,
  ) {
    return this.service.reverse(id, dto, user);
  }
}
