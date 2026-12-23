import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSalaryComponentDto {
  @IsString()
  code: string;

  @IsString()
  name: string;

  @IsIn(['EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION', 'REIMBURSEMENT'])
  componentType: 'EARNING' | 'DEDUCTION' | 'EMPLOYER_CONTRIBUTION' | 'REIMBURSEMENT';

  @IsOptional()
  @IsIn(['FIXED', 'PERCENT_OF_CTC', 'PERCENT_OF_BASIC', 'STATUTORY', 'FORMULA'])
  calculationType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  defaultPercentage?: number;

  @IsOptional()
  @IsBoolean()
  isTaxable?: boolean;

  @IsOptional()
  @IsBoolean()
  isPartOfPfWage?: boolean;

  @IsOptional()
  @IsBoolean()
  isPartOfEsiWage?: boolean;

  @IsOptional()
  @IsBoolean()
  isPartOfPtWage?: boolean;

  @IsOptional()
  @IsBoolean()
  isPartOfGratuityWage?: boolean;

  @IsOptional()
  @IsBoolean()
  isPartOfSocialSecurityWage?: boolean;

  @IsOptional()
  @IsBoolean()
  isStatutory?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;
}

export class SalaryStructureItemInputDto {
  @IsString()
  componentId: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountMonthly: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  percentage?: number;
}

export class CreateSalaryStructureDto {
  @IsString()
  employeeId: string;

  @IsOptional()
  @IsString()
  structureName?: string;

  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @IsOptional()
  @IsBoolean()
  autoComputeBreakup?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  annualCtc?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basicPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  daPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  hraPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  conveyancePay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  medicalPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  specialAllowance?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  otherAllowances?: number;

  @IsOptional()
  @IsString()
  revisionReason?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SalaryStructureItemInputDto)
  items?: SalaryStructureItemInputDto[];
}

export class PreviewCtcBreakupDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  annualCtc?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basicPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  daPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  hraPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  conveyancePay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  medicalPay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  specialAllowance?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  otherAllowances?: number;

  @IsOptional()
  @IsDateString()
  effectiveDate?: string;
}

export class CreateLoanAdvanceDto {
  @IsString()
  employeeId: string;

  @IsOptional()
  @IsIn(['SALARY_ADVANCE', 'LOAN'])
  type?: 'SALARY_ADVANCE' | 'LOAN';

  @Type(() => Number)
  @IsNumber()
  @Min(100)
  principalAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  interestRate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tenureMonths?: number;

  @IsString()
  startMonth: string; // e.g. "2026-12"

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ProcessPayrollDto {
  @IsOptional()
  @IsString()
  month?: string; // e.g. "2026-12" or "December 2026"

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  monthNumber?: number;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  employeeIds?: string[];

  @IsOptional()
  @IsObject()
  adjustments?: Record<
    string,
    {
      bonusAmount?: number;
      arrearsAmount?: number;
      reimbursementsAmount?: number;
      otherDeductions?: number;
      lopOverrideDays?: number;
    }
  >;
}

export class PayrollWorkflowActionDto {
  @IsOptional()
  @IsString()
  remarks?: string;

  @IsOptional()
  @IsString()
  paymentReference?: string;

  @IsOptional()
  @IsDateString()
  paymentDate?: string;
}
