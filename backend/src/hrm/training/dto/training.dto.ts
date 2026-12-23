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

export class CreateTrainingProgramDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(['TECHNICAL', 'COMPLIANCE', 'POSH', 'SAFETY', 'LEADERSHIP'])
  category?: string;

  @IsOptional()
  @IsBoolean()
  isMandatoryCompliance?: boolean;

  @IsOptional()
  @IsString()
  complianceType?: string;

  @IsOptional()
  @IsString()
  trainer?: string;

  @IsOptional()
  @IsString()
  instructor?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  costPerSeat?: number;

  @IsOptional()
  @IsIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'])
  status?: string;
}

export class EnrollTrainingDto {
  @IsString()
  programId: string;

  @IsString()
  employeeId: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  trainingExpenseAmt?: number;
}

export class UpdateEnrollmentDto {
  @IsIn(['ENROLLED', 'ATTENDED', 'COMPLETED', 'ABSENT'])
  attendanceStatus: 'ENROLLED' | 'ATTENDED' | 'COMPLETED' | 'ABSENT';

  @IsOptional()
  @IsString()
  certificateUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  trainingExpenseAmt?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  feedbackRating?: number;

  @IsOptional()
  @IsString()
  feedbackNotes?: string;
}
