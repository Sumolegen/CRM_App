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

export class UpsertTdsRuleDto {
  @ApiProperty({ example: 'TDS-PROF-2025ACT' })
  @IsString()
  ruleCode: string;

  @ApiPropertyOptional({ example: 'Income-tax Act, 2025' })
  @IsOptional()
  @IsString()
  actReference?: string;

  @ApiProperty({ example: 'Configurable Statutory Provision Ref (IT Act 2025)' })
  @IsString()
  provisionRef: string;

  @ApiProperty({
    enum: [
      'CONTRACTOR',
      'PROFESSIONAL_FEES',
      'RENT',
      'COMMISSION',
      'INTEREST',
      'PURCHASE_GOODS',
      'SALARY',
      'OTHER',
    ],
  })
  @IsIn([
    'CONTRACTOR',
    'PROFESSIONAL_FEES',
    'RENT',
    'COMMISSION',
    'INTEREST',
    'PURCHASE_GOODS',
    'SALARY',
    'OTHER',
  ])
  paymentCategory: string;

  @ApiPropertyOptional({
    enum: ['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'],
  })
  @IsOptional()
  @IsIn(['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'])
  deducteeType?: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  ratePercent: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  higherRateNoPan?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  singleTxnThreshold?: number;

  @ApiPropertyOptional({ example: 30000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  annualThreshold?: number;

  @ApiPropertyOptional({ enum: ['TDS', 'TCS'] })
  @IsOptional()
  @IsIn(['TDS', 'TCS'])
  taxType?: string;

  @ApiProperty({ example: '2026-04-01' })
  @IsDateString()
  effectiveFrom: string;

  @ApiPropertyOptional({ example: '2027-03-31' })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  lowerCertAllowed?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CalculateTdsTcsDto {
  @ApiPropertyOptional({ enum: ['TDS', 'TCS'] })
  @IsOptional()
  @IsIn(['TDS', 'TCS'])
  taxType?: string;

  @ApiProperty()
  @IsString()
  paymentCategory: string;

  @ApiPropertyOptional({ enum: ['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'] })
  @IsOptional()
  @IsIn(['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'])
  deducteeType?: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  transactionDate: string;

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cumulativeAnnualAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deducteePan?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lowerCertNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  lowerCertRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ruleId?: string;
}

export class CreateTdsTransactionDto {
  @ApiProperty({ enum: ['PAYABLE', 'RECEIVABLE'] })
  @IsIn(['PAYABLE', 'RECEIVABLE'])
  direction: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ruleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentCategory?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  provisionRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deductorTan?: string;

  @ApiProperty()
  @IsString()
  deducteeName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deducteePan?: string;

  @ApiPropertyOptional({ enum: ['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'] })
  @IsOptional()
  @IsIn(['INDIVIDUAL_HUF', 'COMPANY_FIRM', 'RESIDENT_ALL', 'NON_RESIDENT'])
  deducteeType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lowerCertNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  lowerCertRate?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  paymentAmount: number;

  @ApiPropertyOptional({ description: 'Optional override rate; calculated from effective rule if omitted' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  cumulativeAnnualAmount?: number;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  deductionDate: string;

  @ApiPropertyOptional({ example: '2027-01-07' })
  @IsOptional()
  @IsDateString()
  depositDueDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postJournal?: boolean;

  @ApiPropertyOptional({ description: 'Expense / Counterparty COA account when posting GL journal' })
  @IsOptional()
  @IsString()
  counterAccountId?: string;
}

export class CreateTdsChallanDto {
  @ApiProperty({ example: 'ITNS281-2026-0001' })
  @IsString()
  challanNumber: string;

  @ApiPropertyOptional({ example: '0291401' })
  @IsOptional()
  @IsString()
  bsrCode?: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  depositDate: string;

  @ApiProperty({ example: 'Q3' })
  @IsIn(['Q1', 'Q2', 'Q3', 'Q4'])
  quarter: string;

  @ApiProperty({ example: 'FY-2026-27' })
  @IsString()
  fiscalYearCode: string;

  @ApiProperty()
  @IsString()
  provisionRef: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  tdsAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  interestAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  lateFeeAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankReference?: string;

  @ApiPropertyOptional({ description: 'Optional FinBankAccount id to record bank withdrawal & post GL journal' })
  @IsOptional()
  @IsString()
  bankAccountId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  transactionIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postJournal?: boolean;
}

export class PrepareTdsReturnDto {
  @ApiProperty({ enum: ['24Q', '26Q', '27Q', '27EQ'] })
  @IsIn(['24Q', '26Q', '27Q', '27EQ'])
  formType: string;

  @ApiProperty({ enum: ['Q1', 'Q2', 'Q3', 'Q4'] })
  @IsIn(['Q1', 'Q2', 'Q3', 'Q4'])
  quarter: string;

  @ApiProperty({ example: 'FY-2026-27' })
  @IsString()
  fiscalYearCode: string;

  @ApiPropertyOptional({ description: 'Set READY_FOR_FILING only after internal challan verification' })
  @IsOptional()
  @IsIn(['DRAFT_PREPARED', 'READY_FOR_FILING'])
  preparationStatus?: string;
}

export class VerifyTdsReturnDto {
  @ApiProperty({ description: 'Verified TRACES / NSDL Provisional Receipt Token Number' })
  @IsString()
  provisionalToken: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  filedAt?: string;
}

export class IssueTdsCertificateDto {
  @ApiProperty({ example: 'CERT-16A-2026-0001' })
  @IsString()
  certificateRef: string;
}

export class CreateTcsTransactionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ruleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  provisionRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentCategory?: string;

  @ApiProperty()
  @IsString()
  buyerName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  buyerPan?: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  taxableValue: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  tcsRate?: number;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  collectionDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  depositDueDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceDocumentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postJournal?: boolean;
}

export class DepositTcsDto {
  @ApiProperty()
  @IsString()
  challanRef: string;
}

export class BatchCalculateTdsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CalculateTdsTcsDto)
  items: CalculateTdsTcsDto[];
}
