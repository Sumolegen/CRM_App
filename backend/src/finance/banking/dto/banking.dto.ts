import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBankAccountDto {
  @ApiProperty({ example: 'HDFC Operating Current Account' })
  @IsString()
  accountName: string;

  @ApiProperty({ example: 'HDFC Bank' })
  @IsString()
  bankName: string;

  @ApiProperty({ example: '50200044889912' })
  @IsString()
  accountNumber: string;

  @ApiProperty({ example: 'HDFC0001234' })
  @IsString()
  ifscCode: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankBranch?: string;

  @ApiPropertyOptional({ enum: ['CURRENT', 'SAVINGS', 'OVERDRAFT', 'CASH_CREDIT'] })
  @IsOptional()
  @IsIn(['CURRENT', 'SAVINGS', 'OVERDRAFT', 'CASH_CREDIT'])
  accountType?: string;

  @ApiPropertyOptional({ description: 'COA Bank Ledger ID (defaults to FinSettings.defaultBankAccountId)' })
  @IsOptional()
  @IsString()
  coaAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  openingBalance?: number;
}

export class CreateCashAccountDto {
  @ApiProperty({ example: 'CASH-HQ' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Chennai HQ Petty Cash' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coaAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional({ description: 'Existing HRM Employee ID as Petty Cash Custodian' })
  @IsOptional()
  @IsString()
  custodianEmployeeId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  openingBalance?: number;
}

export class RecordBankTransactionDto {
  @ApiProperty()
  @IsString()
  bankAccountId: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  transactionDate: string;

  @ApiProperty({
    enum: [
      'DEPOSIT',
      'WITHDRAWAL',
      'BANK_TRANSFER',
      'BANK_CHARGES',
      'INTEREST_RECEIVED',
      'INTEREST_PAID',
    ],
  })
  @IsIn([
    'DEPOSIT',
    'WITHDRAWAL',
    'BANK_TRANSFER',
    'BANK_CHARGES',
    'INTEREST_RECEIVED',
    'INTEREST_PAID',
  ])
  transactionType: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Destination Bank Account ID (for BANK_TRANSFER)' })
  @IsOptional()
  @IsString()
  destinationBankAccountId?: string;

  @ApiPropertyOptional({ description: 'Counterparty GL Account ID (e.g. Cash, Expense, Loan)' })
  @IsOptional()
  @IsString()
  counterAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @ApiProperty()
  @IsString()
  description: string;
}

export class CreateChequeDto {
  @ApiProperty()
  @IsString()
  bankAccountId: string;

  @ApiProperty({ enum: ['ISSUED', 'RECEIVED'] })
  @IsIn(['ISSUED', 'RECEIVED'])
  direction: string;

  @ApiProperty({ example: '458901' })
  @IsString()
  chequeNumber: string;

  @ApiPropertyOptional({ enum: ['SUPPLIER', 'CUSTOMER', 'OTHER'] })
  @IsOptional()
  @IsString()
  partyType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partyId?: string;

  @ApiProperty()
  @IsString()
  partyName: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  chequeDate: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class UpdateChequeStatusDto {
  @ApiProperty({ enum: ['ISSUED', 'DEPOSITED', 'CLEARED', 'BOUNCED', 'CANCELLED'] })
  @IsIn(['ISSUED', 'DEPOSITED', 'CLEARED', 'BOUNCED', 'CANCELLED'])
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  clearedDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bounceReason?: string;
}
