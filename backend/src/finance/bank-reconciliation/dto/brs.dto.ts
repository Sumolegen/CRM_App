import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StatementLineInputDto {
  @ApiProperty({ example: '2026-12-15' })
  @IsDateString()
  txnDate: string;

  @ApiProperty({ example: 'NEFT CR ABC TECHNOLOGIES' })
  @IsString()
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  debitAmount: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  creditAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  balance?: number;
}

export class CreateBankReconciliationDto {
  @ApiProperty()
  @IsString()
  bankAccountId: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsDateString()
  statementFromDate: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  statementToDate: string;

  @ApiProperty({ example: 150000 })
  @IsNumber()
  statementClosingBal: number;

  @ApiPropertyOptional({ description: 'Optional raw CSV text (date,description,reference,debit,credit,balance)' })
  @IsOptional()
  @IsString()
  csvText?: string;

  @ApiPropertyOptional({ type: [StatementLineInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StatementLineInputDto)
  lines?: StatementLineInputDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoMatchSuggestions?: boolean;
}

export class MatchStatementLineDto {
  @ApiProperty()
  @IsString()
  statementLineId: string;

  @ApiProperty()
  @IsString()
  bankTransactionId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UnmatchStatementLineDto {
  @ApiProperty()
  @IsString()
  statementLineId: string;
}

export class LogBrsBankChargeDto {
  @ApiProperty()
  @IsString()
  statementLineId: string;

  @ApiProperty({ enum: ['BANK_CHARGES', 'INTEREST_RECEIVED', 'INTEREST_PAID'] })
  @IsIn(['BANK_CHARGES', 'INTEREST_RECEIVED', 'INTEREST_PAID'])
  transactionType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  counterAccountId?: string;
}
