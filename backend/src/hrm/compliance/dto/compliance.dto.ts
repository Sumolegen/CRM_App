import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GenerateChallanDto {
  @IsIn(['EPF', 'ESI', 'PT', 'LWF', 'TDS'])
  statutoryCategory: 'EPF' | 'ESI' | 'PT' | 'LWF' | 'TDS';

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  periodYear: number;

  @IsOptional()
  @IsString()
  returnFormType?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  interestOrPenaltyAmount?: number;
}

export class RecordChallanPaymentDto {
  @IsString()
  trrnOrChallanNumber: string;

  @IsOptional()
  @IsString()
  bsrCode?: string;

  @IsOptional()
  @IsString()
  acknowledgementNumber?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  totalAmountPaid: number;

  @IsOptional()
  @IsDateString()
  paidDate?: string;

  @IsOptional()
  @IsDateString()
  filedDate?: string;

  @IsOptional()
  @IsIn(['PENDING', 'PARTIAL', 'PAID'])
  paymentStatus?: string;

  @IsOptional()
  @IsIn(['NOT_FILED', 'PREPARED', 'FILED', 'ACKNOWLEDGED'])
  filingStatus?: string;
}

export class UpsertTaxDeclarationDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsString()
  financialYear: string;

  @IsIn(['NEW', 'OLD'])
  regime: 'NEW' | 'OLD';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  hraRentPaidAnnual?: number;

  @IsOptional()
  @IsString()
  landlordName?: string;

  @IsOptional()
  @IsString()
  landlordPan?: string;

  @IsOptional()
  @IsBoolean()
  isMetroCity?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sec80CAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sec80DAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sec80CCD1BAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  homeLoanInterestSec24?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  otherIncome?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  previousEmployerGross?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  previousEmployerTds?: number;

  @IsOptional()
  @IsIn(['DECLARED', 'SUBMITTED'])
  proofStatus?: string;
}

export class VerifyTaxDeclarationDto {
  @IsIn(['VERIFIED', 'REJECTED'])
  status: 'VERIFIED' | 'REJECTED';

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class ComputeGratuityDto {
  @IsString()
  employeeId: string;

  @IsOptional()
  @IsDateString()
  calculationDate?: string;

  @IsOptional()
  @IsDateString()
  exitDate?: string;

  @IsOptional()
  @IsIn(['ACCRUAL', 'RESIGNATION', 'RETIREMENT', 'CONTRACT_END', 'DEATH', 'DISABLEMENT'])
  reason?: 'ACCRUAL' | 'RESIGNATION' | 'RETIREMENT' | 'CONTRACT_END' | 'DEATH' | 'DISABLEMENT';

  @IsOptional()
  @IsBoolean()
  isFiveDayWeek?: boolean;

  @IsOptional()
  @IsBoolean()
  markPayable?: boolean;
}

export class PayGratuityDto {
  @IsString()
  paymentRef: string;

  @IsOptional()
  @IsDateString()
  paidDate?: string;
}

export class ComputeBonusBatchDto {
  @IsString()
  financialYear: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(8.33)
  @Max(20)
  bonusPercentage?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  allocableSurplus?: number;

  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsIn(['STATUTORY_BONUS', 'EX_GRATIA', 'PERFORMANCE_INCENTIVE'])
  bonusType?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class RunMinWageAuditDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;

  @IsOptional()
  @IsString()
  branchId?: string;
}

export class SyncComplianceRegisterDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  year: number;

  @IsOptional()
  @IsString()
  branchId?: string;
}

export class CreateComplianceRecordDto {
  @IsString()
  complianceName: string;

  @IsString()
  complianceCode: string;

  @IsString()
  statutoryCategory: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  establishmentType?: string;

  @IsIn(['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL', 'EVENT_BASED'])
  frequency: string;

  @IsString()
  periodLabel: string;

  @IsDateString()
  dueDate: string;

  @IsOptional()
  @IsString()
  responsiblePersonName?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountPayable?: number;

  @IsOptional()
  @IsString()
  applicabilityReason?: string;
}

export class UpdateComplianceRecordDto {
  @IsOptional()
  @IsIn(['PENDING', 'PAID', 'OVERDUE', 'NOT_APPLICABLE'])
  paymentStatus?: string;

  @IsOptional()
  @IsIn(['PENDING', 'PREPARED', 'FILED', 'ACKNOWLEDGED'])
  filingStatus?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountPayable?: number;

  @IsOptional()
  @IsString()
  challanNumber?: string;

  @IsOptional()
  @IsString()
  acknowledgementNumber?: string;

  @IsOptional()
  supportingDocuments?: any;

  @IsOptional()
  @IsString()
  responsiblePersonName?: string;

  @IsOptional()
  @IsString()
  remarks?: string;
}
