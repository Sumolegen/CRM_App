import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateFinSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  companyLegalName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gstin?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  panNumber?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tanNumber?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stateCode?: string;

  @ApiPropertyOptional({ enum: ['IND_AS', 'AS_IGAAP'] })
  @IsOptional()
  @IsString()
  accountingStandard?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currencyCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStartMonth?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currentFiscalYearCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowBackdatedPosting?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireJournalApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requirePaymentApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireExpenseApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireBudgetApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enforceMakerChecker?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  journalPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentVoucherPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiptVoucherPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contraVoucherPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  debitNotePrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  creditNotePrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payablePaymentPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receivableReceiptPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  expensePrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assetPrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  budgetPrefix?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() defaultCashAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultBankAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultArAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultApAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultSalesAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultPurchaseAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultCogsAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultInventoryAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultInputCgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultInputSgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultInputIgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultOutputCgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultOutputSgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultOutputIgstAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultTdsPayableAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultTdsReceivableAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultTcsPayableAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultSalaryExpenseAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultSalaryPayableAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultEmployerStatAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultStatPayableAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultRetainedEarningsAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultDepExpenseAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultAccumDepAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultFixedAssetAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultBankChargesAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultInterestIncomeAccountId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() defaultRoundOffAccountId?: string | null;
}
