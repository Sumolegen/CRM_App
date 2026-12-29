import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinGeneralLedgerService } from './general-ledger.service';

@ApiTags('Finance - General Ledger & Trial Balance')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/general-ledger')
export class FinGeneralLedgerController {
  constructor(private readonly service: FinGeneralLedgerService) {}

  @Get('overview')
  @FinPermissions('fin.dashboard:read', 'fin.journal:read')
  @ApiOperation({ summary: 'Get real-time Accounting & Ledger KPI overview from posted journals' })
  getOverview(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getAccountingOverview(query, user);
  }

  @Get('trial-balance')
  @FinPermissions('fin.journal:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Generate exact balanced Trial Balance from Opening Balances + Posted GL' })
  getTrialBalance(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getTrialBalance(query, user);
  }

  @Get('account/:accountId')
  @FinPermissions('fin.journal:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Get chronological General Ledger for an account with running balance' })
  getAccountLedger(
    @Param('accountId') accountId: string,
    @Query() query: any,
    @CurrentUser() user: any,
  ) {
    return this.service.getAccountLedger(accountId, query, user);
  }
}
