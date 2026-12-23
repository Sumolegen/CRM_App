import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateGoalDto {
  @IsString()
  employeeId: string;

  @IsString()
  cycleName: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  kpiMetric?: string;

  @IsOptional()
  @IsString()
  targetValue?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  weightagePercent?: number;
}

export class UpdateGoalProgressDto {
  @IsOptional()
  @IsString()
  achievedValue?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  progressPercent?: number;

  @IsOptional()
  @IsIn(['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: string;
}

export class CreateReviewDto {
  @IsString()
  employeeId: string;

  @IsOptional()
  @IsString()
  cycleName?: string;

  @IsOptional()
  @IsString()
  reviewPeriod?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  selfRating?: number;

  @IsOptional()
  @IsString()
  selfAssessmentNotes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  managerRating?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  reviewNotes?: string;

  @IsOptional()
  @IsString()
  feedback?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  incrementRecommendPct?: number;

  @IsOptional()
  @IsBoolean()
  promotionRecommended?: boolean;

  @IsOptional()
  @IsString()
  recommendedDesignation?: string;

  @IsOptional()
  @IsBoolean()
  isPipRecommended?: boolean;

  @IsOptional()
  @IsObject()
  pipDetails?: Record<string, any>;

  @IsOptional()
  @IsIn(['DRAFT', 'SELF_SUBMITTED', 'MANAGER_REVIEWED', 'COMPLETED'])
  status?: string;
}

export class SubmitSelfAssessmentDto {
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  selfRating: number;

  @IsString()
  selfAssessmentNotes: string;
}
