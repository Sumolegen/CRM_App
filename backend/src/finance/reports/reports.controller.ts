import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinReportsService } from './reports.service';

@ApiTags('Finance - Financial Statements, Analytics & Reports')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/reports')
export class FinReportsController {
  constructor(private readonly service: FinReportsService) {}

  @Get('dashboard')
  @FinPermissions('fin.dashboard:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Live Enterprise Finance Dashboard (12 KPIs, P&L/CashFlow trends, AP/AR/GST/TDS & Due Dates)' })
  getEnterpriseDashboard(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getEnterpriseDashboard(query, user);
  }

  @Get('profit-and-loss')
  @FinPermissions('fin.reports:read')
  @ApiOperation({ summary: 'Indian Schedule III Profit & Loss Statement from Posted General Ledger' })
  getProfitAndLoss(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getProfitAndLoss(query, user);
  }

  @Get('balance-sheet')
  @FinPermissions('fin.reports:read')
  @ApiOperation({ summary: 'Indian Schedule III Balance Sheet (Assets === Liabilities + Equity + P&L Surplus)' })
  getBalanceSheet(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getBalanceSheet(query, user);
  }

  @Get('cash-flow')
  @FinPermissions('fin.reports:read')
  @ApiOperation({ summary: 'AS-3 / Ind AS 7 Cash Flow Statement (Operating, Investing & Financing Activities)' })
  getCashFlow(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getCashFlowStatement(query, user);
  }

  @Get('registers')
  @FinPermissions('fin.reports:read', 'fin.journal:read')
  @ApiOperation({ summary: 'Journal Register, Payment Register & Receipt Register' })
  getRegisters(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getRegisters(query, user);
  }
}
