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

export class PostPurchaseInvoiceToFinanceDto {
  @ApiPropertyOptional({ description: 'Override Purchase / Inventory Expense COA Account ID' })
  @IsOptional()
  @IsString()
  debitAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string | null;

  @ApiPropertyOptional({ description: 'Optional TDS section deducted on booking' })
  @IsOptional()
  @IsString()
  tdsSection?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsDeducted?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateSupplierCreditNoteDto {
  @ApiProperty()
  @IsString()
  supplierId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  purchaseInvoiceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  applyToPayableId?: string;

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

export class PaymentAllocationItemDto {
  @ApiProperty()
  @IsString()
  payableId: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  allocatedAmount: number;
}

export class CreateSupplierPaymentDto {
  @ApiProperty()
  @IsString()
  supplierId: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  paymentDate: string;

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

  @ApiPropertyOptional({ description: 'Explicit Bank/Cash COA ledger ID fallback if FinBankAccount is not linked yet' })
  @IsOptional()
  @IsString()
  coaAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isAdvance?: boolean;

  @ApiProperty({ description: 'Gross payable settlement amount before TDS (must >= total allocations)' })
  @IsNumber()
  @Min(0.01)
  grossAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tdsSection?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsDeducted?: number;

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

  @ApiPropertyOptional({ type: [PaymentAllocationItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationItemDto)
  allocations?: PaymentAllocationItemDto[];
}

export class AllocateSupplierAdvanceDto {
  @ApiProperty({ type: [PaymentAllocationItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationItemDto)
  allocations: PaymentAllocationItemDto[];
}

export class ReverseApPaymentDto {
  @ApiProperty()
  @IsString()
  reason: string;
}
