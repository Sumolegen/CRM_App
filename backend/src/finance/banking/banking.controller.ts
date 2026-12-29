import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinBankingService } from './banking.service';
import {
  CreateBankAccountDto,
  CreateCashAccountDto,
  CreateChequeDto,
  RecordBankTransactionDto,
  UpdateChequeStatusDto,
} from './dto/banking.dto';

@ApiTags('Finance - Banking, Cash & Cheque Management')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/banking')
export class FinBankingController {
  constructor(private readonly service: FinBankingService) {}

  @Get('accounts')
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'List masked Bank Accounts with IFSC & live book balances' })
  listBankAccounts(@CurrentUser() user: any) {
    return this.service.listBankAccounts(user);
  }

  @Get('accounts/:id/reveal')
  @FinPermissions('fin.banking:unmask')
  @ApiOperation({ summary: 'Audit-logged unmasking of bank account number (authorized roles only)' })
  revealNumber(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.revealBankAccountNumber(id, user);
  }

  @Post('accounts')
  @FinPermissions('fin.banking:write')
  @ApiOperation({ summary: 'Create Indian Bank Account (IFSC validated, encrypted at rest)' })
  createBankAccount(@Body() dto: CreateBankAccountDto, @CurrentUser() user: any) {
    return this.service.createBankAccount(dto, user);
  }

  @Get('cash-accounts')
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'List Cash Accounts linked to branches & employee custodians' })
  listCashAccounts(@CurrentUser() user: any) {
    return this.service.listCashAccounts(user);
  }

  @Post('cash-accounts')
  @FinPermissions('fin.banking:write')
  @ApiOperation({ summary: 'Create Cash Account / Petty Cash Box' })
  createCashAccount(@Body() dto: CreateCashAccountDto, @CurrentUser() user: any) {
    return this.service.createCashAccount(dto, user);
  }

  @Get('transactions')
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'List Bank Deposits, Withdrawals, Transfers, Charges & Interest' })
  listTransactions(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listBankTransactions(query, user);
  }

  @Post('transactions')
  @FinPermissions('fin.banking:write')
  @ApiOperation({ summary: 'Record Bank Deposit, Withdrawal, Transfer, Charges or Interest & post to GL' })
  recordTransaction(@Body() dto: RecordBankTransactionDto, @CurrentUser() user: any) {
    return this.service.recordTransaction(dto, user);
  }

  @Get('cheques')
  @FinPermissions('fin.banking:read')
  @ApiOperation({ summary: 'List Issued & Received Cheques' })
  listCheques(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listCheques(query, user);
  }

  @Post('cheques')
  @FinPermissions('fin.banking:write')
  @ApiOperation({ summary: 'Record Issued or Received Cheque' })
  createCheque(@Body() dto: CreateChequeDto, @CurrentUser() user: any) {
    return this.service.createCheque(dto, user);
  }

  @Patch('cheques/:id/status')
  @FinPermissions('fin.banking:write')
  @ApiOperation({ summary: 'Update Cheque clearance / bounce / cancellation status' })
  updateChequeStatus(
    @Param('id') id: string,
    @Body() dto: UpdateChequeStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateChequeStatus(id, dto, user);
  }

  @Get('cash-flow')
  @FinPermissions('fin.banking:read', 'fin.dashboard:read')
  @ApiOperation({ summary: 'Get real-time Cash & Bank Cash Flow summary' })
  getCashFlow(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getCashFlowSummary(query, user);
  }
}
