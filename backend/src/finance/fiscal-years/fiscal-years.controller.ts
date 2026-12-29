import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinFiscalYearsService } from './fiscal-years.service';
import {
  CloseFiscalYearDto,
  CreateFiscalYearDto,
  ReopenPeriodDto,
} from './dto/fiscal-year.dto';

@ApiTags('Finance - Financial Years & Accounting Periods')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/fiscal-years')
export class FinFiscalYearsController {
  constructor(private readonly service: FinFiscalYearsService) {}

  @Get()
  @FinPermissions('fin.fiscal:read')
  @ApiOperation({ summary: 'List Indian Financial Years (1 Apr - 31 Mar) & monthly periods' })
  findAll(@CurrentUser() user: any) {
    return this.service.findAll(user);
  }

  @Post()
  @FinPermissions('fin.fiscal:manage')
  @ApiOperation({ summary: 'Create Indian Financial Year & auto-generate 12 monthly periods' })
  create(@Body() dto: CreateFiscalYearDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/set-current')
  @FinPermissions('fin.fiscal:manage')
  @ApiOperation({ summary: 'Mark a Fiscal Year as current active FY' })
  setCurrent(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.setCurrent(id, user);
  }

  @Post('periods/:periodId/lock')
  @FinPermissions('fin.fiscal:manage')
  @ApiOperation({ summary: 'Lock an accounting period to block new or backdated postings' })
  lockPeriod(@Param('periodId') periodId: string, @CurrentUser() user: any) {
    return this.service.lockPeriod(periodId, user);
  }

  @Post('periods/:periodId/reopen')
  @FinPermissions('fin.fiscal:reopen')
  @ApiOperation({ summary: 'Reopen a locked accounting period with authorized reason' })
  reopenPeriod(
    @Param('periodId') periodId: string,
    @Body() dto: ReopenPeriodDto,
    @CurrentUser() user: any,
  ) {
    return this.service.reopenPeriod(periodId, dto, user);
  }

  @Post(':id/close')
  @FinPermissions('fin.fiscal:manage')
  @ApiOperation({ summary: 'Run Year-End Closing, transfer Retained Earnings & carry forward balances' })
  closeFiscalYear(
    @Param('id') id: string,
    @Body() dto: CloseFiscalYearDto,
    @CurrentUser() user: any,
  ) {
    return this.service.closeFiscalYear(id, dto, user);
  }
}
