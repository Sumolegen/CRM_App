import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsInt,
  IsEmail,
  IsDateString,
  Matches,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class CreateEmployeeDto {
  @ApiPropertyOptional({ example: 'EMP-1005' })
  @IsOptional()
  @IsString()
  employeeNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiProperty({ example: 'Arjun' })
  @IsString()
  firstName: string;

  @ApiPropertyOptional({ example: 'Kumar' })
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiProperty({ example: 'Subramanian' })
  @IsString()
  lastName: string;

  @ApiProperty({ example: 'arjun.s@company.in' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 'arjun.personal@gmail.com' })
  @IsOptional()
  @IsString()
  personalEmail?: string;

  @ApiPropertyOptional({ example: 'arjun.s@company.in' })
  @IsOptional()
  @IsString()
  officialEmail?: string;

  @ApiPropertyOptional({ example: '+91-9840012345' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ example: 'MALE' })
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional({ example: '1994-05-18' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 'MARRIED' })
  @IsOptional()
  @IsString()
  maritalStatus?: string;

  @ApiPropertyOptional({ example: 'O+' })
  @IsOptional()
  @IsString()
  bloodGroup?: string;

  @ApiPropertyOptional({ example: 'Subramanian R' })
  @IsOptional()
  @IsString()
  fatherOrSpouseName?: string;

  @ApiPropertyOptional({ example: 'Indian' })
  @IsOptional()
  @IsString()
  nationality?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  emergencyContactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  emergencyContactRelation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  emergencyContactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  currentAddress?: any;

  @ApiPropertyOptional()
  @IsOptional()
  permanentAddress?: any;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPersonWithDisability?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  disabilityType?: string;

  // Organization & Employment Links
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({ example: 'Engineering' })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  designationId?: string;

  @ApiPropertyOptional({ example: 'Senior Software Engineer' })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  costCenterId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  jobRoleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  jobGradeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  jobGrade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employmentTypeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  employmentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reportingManagerId?: string;

  @ApiPropertyOptional({ example: 'PERMANENT' })
  @IsOptional()
  @IsString()
  employmentCategory?: string;

  @ApiPropertyOptional({ example: 'HIGHLY_SKILLED' })
  @IsOptional()
  @IsString()
  skillCategory?: string;

  @ApiPropertyOptional({ example: 'ACTIVE' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ example: 'PROBATION' })
  @IsOptional()
  @IsString()
  employmentStatusDetail?: string;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @IsDateString()
  joiningDate?: string;

  @ApiPropertyOptional({ example: 6 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(24)
  probationMonths?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  probationEndDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  confirmationDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  contractStartDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  contractEndDate?: string;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(180)
  noticePeriodDays?: number;

  @ApiPropertyOptional({ example: 1200000 })
  @IsOptional()
  @IsNumber()
  salary?: number;

  @ApiPropertyOptional({ example: 'INR' })
  @IsOptional()
  @IsString()
  currency?: string;

  // Statutory Flags & Tax Preference
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  pfApplicable?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  pfOnActualWages?: boolean;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  vpfPercent?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  esiApplicable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  ptApplicable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  lwfApplicable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  gratuityEligible?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  otEligible?: boolean;

  @ApiPropertyOptional({ example: 'NEW' })
  @IsOptional()
  @IsString()
  taxRegimePreference?: string;

  // Sensitive Indian KYC & Bank Fields (Encrypted before DB storage)
  @ApiPropertyOptional({ example: 'ABCDE1234F' })
  @IsOptional()
  @IsString()
  pan?: string;

  @ApiPropertyOptional({ example: '234567890123' })
  @IsOptional()
  @IsString()
  aadhaar?: string;

  @ApiPropertyOptional({ example: '100123456789' })
  @IsOptional()
  @IsString()
  uanNumber?: string;

  @ApiPropertyOptional({ example: 'TNMAS12345670000001234' })
  @IsOptional()
  @IsString()
  pfMemberId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  pfJoiningDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  previousPfAccountNo?: string;

  @ApiPropertyOptional({ example: '5112345678' })
  @IsOptional()
  @IsString()
  esiIpNumber?: string;

  @ApiPropertyOptional({ example: 'Guindy ESIC Dispensary' })
  @IsOptional()
  @IsString()
  esiDispensary?: string;

  @ApiPropertyOptional({ example: 'HDFC Bank' })
  @IsOptional()
  @IsString()
  bankName?: string;

  @ApiPropertyOptional({ example: 'Anna Salai, Chennai' })
  @IsOptional()
  @IsString()
  bankBranch?: string;

  @ApiPropertyOptional({ example: 'Arjun Kumar Subramanian' })
  @IsOptional()
  @IsString()
  accountHolderName?: string;

  @ApiPropertyOptional({ example: '50100123456789' })
  @IsOptional()
  @IsString()
  bankAccountNumber?: string;

  @ApiPropertyOptional({ example: 'HDFC0001234' })
  @IsOptional()
  @Matches(/^[A-Z]{4}0[A-Z0-9]{6}$/i, { message: 'Invalid Indian IFSC code format' })
  ifscCode?: string;
}

export class UpdateEmployeeDto extends PartialType(CreateEmployeeDto) {}

export class CreateNomineeDto {
  @ApiProperty({ example: 'Priya Arjun' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'SPOUSE' })
  @IsString()
  relationship: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'ALL' })
  @IsOptional()
  @IsString()
  nominationFor?: string;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsNumber()
  sharePercentage?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guardianName?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isDependent?: boolean;
}

export class ConfirmEmployeeDto {
  @ApiPropertyOptional({ example: '2027-04-01' })
  @IsOptional()
  @IsDateString()
  confirmationDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}

export class TransferEmployeeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reportingManagerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class PromoteEmployeeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  designationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  jobGradeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  newAnnualCtc?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}
