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

export class PostSalesInvoiceToFinanceDto {
  @ApiPropertyOptional({ description: 'Override Sales Revenue COA Account ID' })
  @IsOptional()
  @IsString()
  creditAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string | null;

  @ApiPropertyOptional({ description: 'TDS Receivable deducted by B2B customer on invoice booking' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsReceivable?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateCustomerCreditNoteDto {
  @ApiProperty()
  @IsString()
  customerId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  salesInvoiceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  applyToReceivableId?: string;

  @ApiProperty()
  @IsString()
  documentNumber: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  documentDate: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  taxableAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  cgstAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  sgstAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  igstAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReceiptAllocationItemDto {
  @ApiProperty()
  @IsString()
  receivableId: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  allocatedAmount: number;
}

export class CreateCustomerReceiptDto {
  @ApiProperty()
  @IsString()
  customerId: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  receiptDate: string;

  @ApiProperty({ enum: ['CASH', 'NEFT', 'RTGS', 'IMPS', 'UPI', 'CHEQUE', 'BANK_TRANSFER'] })
  @IsIn(['CASH', 'NEFT', 'RTGS', 'IMPS', 'UPI', 'CHEQUE', 'BANK_TRANSFER'])
  paymentMode: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cashAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coaAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isAdvance?: boolean;

  @ApiProperty({ description: 'Gross receivable settlement before TDS deducted by customer' })
  @IsNumber()
  @Min(0.01)
  grossAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsDeductedByCust?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  chequeNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  chequeDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  narration?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postImmediately?: boolean;

  @ApiPropertyOptional({ type: [ReceiptAllocationItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiptAllocationItemDto)
  allocations?: ReceiptAllocationItemDto[];
}

export class AllocateCustomerAdvanceDto {
  @ApiProperty({ type: [ReceiptAllocationItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiptAllocationItemDto)
  allocations: ReceiptAllocationItemDto[];
}

export class ReverseArReceiptDto {
  @ApiProperty()
  @IsString()
  reason: string;
}
