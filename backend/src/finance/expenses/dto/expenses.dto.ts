import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertExpenseCategoryDto {
  @ApiProperty({ example: 'EXP-TRAVEL' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Travel & Conveyance' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coaAccountId?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultGstRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateExpenseDto {
  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  expenseDate: string;

  @ApiProperty()
  @IsString()
  categoryId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coaAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string;

  @ApiProperty({ example: 15000 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ example: 2700 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  gstAmount?: number;

  @ApiPropertyOptional({ example: 1500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsAmount?: number;

  @ApiPropertyOptional({ enum: ['BANK_TRANSFER', 'CASH', 'CHEQUE', 'UPI', 'CORPORATE_CARD', 'PAYABLE'] })
  @IsOptional()
  @IsIn(['BANK_TRANSFER', 'CASH', 'CHEQUE', 'UPI', 'CORPORATE_CARD', 'PAYABLE'])
  paymentMethod?: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billAttachmentUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean;

  @ApiPropertyOptional({ enum: ['MONTHLY', 'QUARTERLY', 'YEARLY'] })
  @IsOptional()
  @IsIn(['MONTHLY', 'QUARTERLY', 'YEARLY'])
  recurringFrequency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  nextDueDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  submitForApproval?: boolean;
}

export class ApprovePostExpenseDto {
  @ApiPropertyOptional({ description: 'FinBankAccount id if settled directly via Bank' })
  @IsOptional()
  @IsString()
  bankAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}

export class CreateExpenseClaimDto {
  @ApiProperty()
  @IsString()
  employeeId: string;

  @ApiPropertyOptional({ enum: ['TRAVEL', 'BUSINESS', 'REIMBURSEMENT'] })
  @IsOptional()
  @IsIn(['TRAVEL', 'BUSINESS', 'REIMBURSEMENT'])
  claimType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  claimDate?: string;

  @ApiProperty({ example: 8500 })
  @IsNumber()
  @Min(0.01)
  claimedAmount: number;

  @ApiPropertyOptional({ example: 2000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  advanceAdjustedAmt?: number;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiptUrl?: string;
}

export class ReimburseClaimDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  paymentDate?: string;
}

export class RejectExpenseDto {
  @ApiProperty()
  @IsString()
  reason: string;
}
