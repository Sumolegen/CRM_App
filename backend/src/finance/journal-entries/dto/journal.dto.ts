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

export class CreateJournalLineDto {
  @ApiProperty()
  @IsString()
  accountId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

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
  @IsString()
  partyType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  taxComponent?: string;
}

export class CreateJournalDto {
  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  journalDate: string;

  @ApiPropertyOptional({
    enum: ['JOURNAL', 'PAYMENT', 'RECEIPT', 'CONTRA', 'DEBIT_NOTE', 'CREDIT_NOTE'],
  })
  @IsOptional()
  @IsIn(['JOURNAL', 'PAYMENT', 'RECEIPT', 'CONTRA', 'DEBIT_NOTE', 'CREDIT_NOTE'])
  voucherType?: string;

  @ApiProperty({ example: 'Monthly office rent accrual for Chennai HQ' })
  @IsString()
  narration: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  supportingDocUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  submitForApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postImmediately?: boolean;

  @ApiProperty({ type: [CreateJournalLineDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateJournalLineDto)
  lines: CreateJournalLineDto[];
}

export class UpdateDraftJournalDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  journalDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  narration?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional({ type: [CreateJournalLineDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateJournalLineDto)
  lines?: CreateJournalLineDto[];
}

export class ReverseJournalDto {
  @ApiProperty({ example: 'Incorrect expense head — reversing & re-booking' })
  @IsString()
  reason: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  reversalDate?: string;
}

export class RejectJournalDto {
  @ApiProperty({ example: 'Missing supporting bill reference' })
  @IsString()
  reason: string;
}
