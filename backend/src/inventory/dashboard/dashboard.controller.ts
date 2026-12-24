import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvDashboardService } from './dashboard.service';

@ApiTags('Inventory - Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/dashboard')
export class InvDashboardController {
  constructor(private readonly service: InvDashboardService) {}

  @Get()
  @InvPermissions('inv.dashboard:read')
  @ApiOperation({ summary: 'Get real-time database Inventory KPI cards, analytics charts & alerts' })
  @ApiQuery({ name: 'warehouseId', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  getSummary(
    @Query('warehouseId') warehouseId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.service.getSummary({ warehouseId, fromDate, toDate });
  }
}
