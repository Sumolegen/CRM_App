import { IsArray, IsDateString, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PostPayrollRunToFinanceDto {
  @ApiPropertyOptional({ description: 'Override COA account for Salary & Loan Advance Recovery' })
  @IsOptional()
  @IsString()
  advanceRecoveryAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  postingDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  narration?: string;
}

export class RecordPayrollPaymentDto {
  @ApiPropertyOptional({ description: 'FinBankAccount id used to disburse Net Salaries' })
  @IsOptional()
  @IsString()
  bankAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @ApiPropertyOptional({ example: 'NEFT-PAY-DEC2026' })
  @IsOptional()
  @IsString()
  paymentReference?: string;
}

export class PostInventoryCogsDto {
  @ApiProperty({ example: '2026-12', description: 'Unique batch/period identifier to prevent duplicate COGS posting' })
  @IsString()
  periodCode: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  postingDate: string;

  @ApiPropertyOptional({ type: [String], description: 'Optional specific SALES_DISPATCH_OUT InvStockLedger IDs to settle' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ledgerIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  warehouseId?: string;
}
