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

export class UpsertFinTaxRateDto {
  @ApiProperty({ example: 'GST-18' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Standard GST 18% (CGST 9% + SGST 9%)' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ enum: ['GST', 'CESS'] })
  @IsOptional()
  @IsIn(['GST', 'CESS'])
  taxType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  hsnSacCode?: string;

  @ApiProperty({ example: 18 })
  @IsNumber()
  @Min(0)
  ratePercent: number;

  @ApiPropertyOptional({ example: 9 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cgstRate?: number;

  @ApiPropertyOptional({ example: 9 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  sgstRate?: number;

  @ApiPropertyOptional({ example: 18 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  igstRate?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cessRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isReverseChargeEligible?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  itcEligible?: boolean;

  @ApiPropertyOptional({ enum: ['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'] })
  @IsOptional()
  @IsIn(['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'])
  supplyCategory?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateGstTransactionDto {
  @ApiProperty({ enum: ['INPUT', 'OUTPUT'] })
  @IsIn(['INPUT', 'OUTPUT'])
  direction: string;

  @ApiProperty({
    enum: ['B2B', 'B2C', 'EXPORT', 'EXEMPT', 'NIL_RATED', 'NON_GST', 'RCM', 'CREDIT_NOTE', 'DEBIT_NOTE'],
  })
  @IsIn(['B2B', 'B2C', 'EXPORT', 'EXEMPT', 'NIL_RATED', 'NON_GST', 'RCM', 'CREDIT_NOTE', 'DEBIT_NOTE'])
  supplyType: string;

  @ApiProperty()
  @IsString()
  documentNumber: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  documentDate: string;

  @ApiProperty()
  @IsString()
  partyName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partyGstin?: string;

  @ApiProperty({ example: '33' })
  @IsString()
  placeOfSupplyCode: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  hsnSacCode?: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  gstRate: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  taxableValue: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  cessAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isReverseCharge?: boolean;

  @ApiPropertyOptional({ enum: ['ELIGIBLE', 'INELIGIBLE', 'REVERSED', 'NOT_APPLICABLE'] })
  @IsOptional()
  @IsIn(['ELIGIBLE', 'INELIGIBLE', 'REVERSED', 'NOT_APPLICABLE'])
  itcEligibility?: string;
}

export class UpdateItcStatusDto {
  @ApiProperty({ enum: ['ELIGIBLE', 'INELIGIBLE', 'REVERSED'] })
  @IsIn(['ELIGIBLE', 'INELIGIBLE', 'REVERSED'])
  itcEligibility: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  itcReversedAmount?: number;

  @ApiPropertyOptional({ description: 'Optionally post GL reversal entry (Dr Expense / Cr Input GST)' })
  @IsOptional()
  @IsBoolean()
  postReversalJournal?: boolean;
}

export class Gstr2bPortalRowDto {
  @ApiProperty()
  @IsString()
  partyGstin: string;

  @ApiProperty()
  @IsString()
  documentNumber: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  taxableValue: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  totalTaxAmount: number;
}

export class ReconcileGstr2bDto {
  @ApiProperty({ example: '122026', description: 'MMYYYY GST return period' })
  @IsString()
  returnPeriod: string;

  @ApiProperty({ type: [Gstr2bPortalRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Gstr2bPortalRowDto)
  portalRows: Gstr2bPortalRowDto[];

  @ApiPropertyOptional({ description: 'Only populate upon verified GSTN portal acknowledgement' })
  @IsOptional()
  @IsString()
  portalAckNumber?: string;
}

export class UpsertEInvoiceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  salesInvoiceId?: string;

  @ApiProperty()
  @IsString()
  invoiceNumber: string;

  @ApiPropertyOptional({ description: 'Official IRP IRN (recorded ONLY when issued via verified IRP integration)' })
  @IsOptional()
  @IsString()
  irn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ackNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  ackDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  signedInvoiceRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  qrCodeRef?: string;
}

export class UpsertEWayBillDto {
  @ApiProperty()
  @IsString()
  ewayBillNumber: string;

  @ApiProperty()
  @IsString()
  documentNumber: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  transporterName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  transporterId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vehicleNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dispatchFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliverTo?: string;
}
