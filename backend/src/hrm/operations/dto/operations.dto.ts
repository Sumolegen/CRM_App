import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDateString,
  Min,
} from 'class-validator';

export class CreateMaternityCaseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiProperty({ example: 'FIRST_TWO_CHILDREN' })
  @IsString()
  claimCategory: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expectedDeliveryDate?: string;

  @ApiProperty()
  @IsDateString()
  leaveStartDate: string;

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  daysWorkedLast12M?: number;

  @ApiPropertyOptional({ example: 3500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  medicalBonusAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  supportingDocuments?: any;
}

export class UpdateMaternityStatusDto {
  @ApiProperty({ example: 'APPROVED' })
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  actualDeliveryDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  leaveEndDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  actualReturnDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class AddPoshMemberDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ example: 'PRESIDING_OFFICER' })
  @IsString()
  role: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  termEndDate?: string;
}

export class RegisterPoshComplaintDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  complainantEmployeeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  complainantAlias?: string;

  @ApiProperty()
  @IsString()
  respondentDetails: string;

  @ApiProperty()
  @IsDateString()
  incidentDate: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  conciliationRequested?: boolean;
}

export class UpdatePoshComplaintDto {
  @ApiPropertyOptional({ example: 'INQUIRY_IN_PROGRESS' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  conciliationRequested?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  interimReliefGranted?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  findingSummary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  actionRecommended?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  actionTaken?: string;
}

export class AddPoshLogDto {
  @ApiProperty({ example: 'HEARING' })
  @IsString()
  eventType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  eventDate?: string;

  @ApiProperty()
  @IsString()
  notes: string;
}

export class SubmitResignationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiProperty()
  @IsDateString()
  resignationDate: string;

  @ApiProperty()
  @IsDateString()
  requestedLastDay: string;

  @ApiPropertyOptional({ example: 'RESIGNATION' })
  @IsOptional()
  @IsString()
  exitType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class ApproveExitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  approvedLastDay?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  noticeWaiverDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  exitInterviewNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateClearanceDto {
  @ApiPropertyOptional({ example: 'CLEARED' })
  @IsOptional()
  @IsString()
  assetClearanceStatus?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  itAccessRevoked?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  exitInterviewNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  relievingLetterUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  experienceCertUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class ComputeFnfDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  workedDaysInFinalMonth?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  bonusPayable?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  reimbursementsPayable?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  otherEarnings?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  otherDeductions?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  overrideNoticeRecovery?: number;
}

export class FinalizeFnfDto {
  @ApiProperty({ example: 'PAID' })
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentReference?: string;
}
