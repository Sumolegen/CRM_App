import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BudgetLineInputDto {
  @ApiProperty()
  @IsString()
  accountId: string;

  @ApiPropertyOptional({ description: 'Optional 1..12 accounting period number for monthly budget' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  periodNumber?: number;

  @ApiProperty({ example: 500000 })
  @IsNumber()
  @Min(0)
  allocatedAmt: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  revisedAmt?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateBudgetDto {
  @ApiPropertyOptional({ example: 'BDG-FY2627-OPS' })
  @IsOptional()
  @IsString()
  budgetCode?: string;

  @ApiProperty({ example: 'FY 2026-27 Operations Expense Budget' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ enum: ['ANNUAL', 'MONTHLY', 'DEPARTMENT', 'BRANCH', 'COST_CENTRE'] })
  @IsOptional()
  @IsIn(['ANNUAL', 'MONTHLY', 'DEPARTMENT', 'BRANCH', 'COST_CENTRE'])
  budgetScope?: string;

  @ApiPropertyOptional({ enum: ['INCOME', 'EXPENSE', 'COMBINED'] })
  @IsOptional()
  @IsIn(['INCOME', 'EXPENSE', 'COMBINED'])
  budgetType?: string;

  @ApiProperty()
  @IsString()
  fiscalYearId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  submitForApproval?: boolean;

  @ApiProperty({ type: [BudgetLineInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BudgetLineInputDto)
  entries: BudgetLineInputDto[];
}

export class ReviseBudgetDto {
  @ApiProperty({ type: [BudgetLineInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BudgetLineInputDto)
  entries: BudgetLineInputDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectBudgetDto {
  @ApiProperty()
  @IsString()
  reason: string;
}
