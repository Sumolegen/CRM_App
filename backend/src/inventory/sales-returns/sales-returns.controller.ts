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
import { InvSalesReturnsService } from './sales-returns.service';
import { CreateSalesReturnDto } from './dto/sales-return.dto';

@ApiTags('Inventory - Sales Returns & Credit Notes')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/sales-returns')
export class InvSalesReturnsController {
  constructor(private readonly service: InvSalesReturnsService) {}

  @Get()
  @InvPermissions('inv.sales:read')
  @ApiOperation({ summary: 'List Sales Returns / Credit Notes with restock disposition' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post()
  @InvPermissions('inv.sales:return')
  @ApiOperation({ summary: 'Create Sales Return draft with condition & restocking decision' })
  create(@Body() dto: CreateSalesReturnDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/post')
  @InvPermissions('inv.sales:approve', 'inv.sales:return')
  @ApiOperation({
    summary: 'Accept & post Sales Return: restocks saleable stock or quarantines damaged goods without corrupting available stock',
  })
  approveAndPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveAndPost(id, user);
  }

  @Post(':id/reject')
  @InvPermissions('inv.sales:approve', 'inv.sales:return')
  @ApiOperation({ summary: 'Reject DRAFT Sales Return' })
  reject(@Param('id') id: string) {
    return this.service.reject(id);
  }
}
