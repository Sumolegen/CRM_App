import {
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateJobPostingDto {
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  departmentId?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  jobGrade?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  openingsCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  openings?: number;

  @IsOptional()
  @IsString()
  employmentType?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  hiringManager?: string;

  @IsOptional()
  @IsIn(['OPEN', 'CLOSED', 'ON_HOLD'])
  status?: string;
}

export class CreateCandidateDto {
  @IsOptional()
  @IsString()
  jobId?: string;

  @IsString()
  fullName: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  resumeUrl?: string;

  @IsOptional()
  @IsString()
  currentCompany?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  experienceYears?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  expectedCtc?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  noticePeriodDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;
}

export class ScheduleInterviewDto {
  @IsString()
  candidateId: string;

  @IsOptional()
  @IsString()
  roundName?: string;

  @IsOptional()
  @IsString()
  interviewerName?: string;

  @IsOptional()
  @IsString()
  interviewerId?: string;

  @IsDateString()
  scheduledAt: string;

  @IsOptional()
  @IsString()
  meetingLink?: string;
}

export class SubmitInterviewFeedbackDto {
  @IsString()
  feedback: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  score?: number;

  @IsIn(['STRONG_HIRE', 'HIRE', 'HOLD', 'NO_HIRE'])
  recommendation: 'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE';

  @IsOptional()
  @IsIn(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'])
  status?: string;
}

export class CreateOfferLetterDto {
  @IsString()
  candidateId: string;

  @IsOptional()
  @IsString()
  jobId?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  offeredCtc: number;

  @IsString()
  designation: string;

  @IsOptional()
  @IsDateString()
  joiningDate?: string;

  @IsOptional()
  @IsIn(['OFFER_LETTER', 'APPOINTMENT_LETTER'])
  letterType?: string;

  @IsOptional()
  @IsString()
  letterContent?: string;
}

export class ConvertCandidateToEmployeeDto {
  @IsOptional()
  @IsDateString()
  joiningDate?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  departmentId?: string;

  @IsOptional()
  @IsString()
  employmentCategory?: string;
}
