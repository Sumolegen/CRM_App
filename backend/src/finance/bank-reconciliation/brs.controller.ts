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
import { FinBrsService } from './brs.service';
import {
  CreateBankReconciliationDto,
  LogBrsBankChargeDto,
  MatchStatementLineDto,
  UnmatchStatementLineDto,
} from './dto/brs.dto';

@ApiTags('Finance - Bank Reconciliation (BRS)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/reconciliation')
export class FinBrsController {
  constructor(private readonly service: FinBrsService) {}

  @Get()
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'List Bank Reconciliation Statement (BRS) history' })
  list(@Query('bankAccountId') bankAccountId: string, @CurrentUser() user: any) {
    return this.service.listReconciliations(bankAccountId, user);
  }

  @Get(':id')
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'Get BRS statement lines, auto-match suggestions & unreconciled book txns' })
  getDetail(@Param('id') id: string) {
    return this.service.getReconciliationDetail(id);
  }

  @Post()
  @FinPermissions('fin.banking:reconcile')
  @ApiOperation({ summary: 'Import CSV/structured Bank Statement & run BRS matching suggestions' })
  create(@Body() dto: CreateBankReconciliationDto, @CurrentUser() user: any) {
    return this.service.createReconciliation(dto, user);
  }

  @Post(':id/match')
  @FinPermissions('fin.banking:reconcile')
  @ApiOperation({ summary: 'Manually match a statement line with a book bank transaction' })
  match(
    @Param('id') id: string,
    @Body() dto: MatchStatementLineDto,
    @CurrentUser() user: any,
  ) {
    return this.service.matchLine(id, dto, user);
  }

  @Post(':id/unmatch')
  @FinPermissions('fin.banking:reconcile')
  @ApiOperation({ summary: 'Unmatch a reconciled statement line' })
  unmatch(@Param('id') id: string, @Body() dto: UnmatchStatementLineDto) {
    return this.service.unmatchLine(id, dto);
  }

  @Post(':id/log-adjustment')
  @FinPermissions('fin.banking:reconcile', 'fin.banking:write')
  @ApiOperation({ summary: 'Explicitly record unrecorded Bank Charge/Interest as audited GL entry & match' })
  logAdjustment(
    @Param('id') id: string,
    @Body() dto: LogBrsBankChargeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.logBankAdjustmentFromStatement(id, dto, user);
  }

  @Post(':id/complete')
  @FinPermissions('fin.banking:reconcile')
  @ApiOperation({ summary: 'Finalize BRS & mark matched book entries reconciled without altering GL' })
  complete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.completeReconciliation(id, user);
  }
}
