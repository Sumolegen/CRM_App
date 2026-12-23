import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsInt,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBranchDto {
  @ApiProperty({ example: 'Chennai Head Office' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'TN-CHE-HQ' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty({ example: 'Tamil Nadu' })
  @IsString()
  state: string;

  @ApiPropertyOptional({ example: 'Chennai' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: '120 Anna Salai, Guindy' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: '600032' })
  @IsOptional()
  @IsString()
  pinCode?: string;

  @ApiPropertyOptional({ example: 'SHOPS_AND_ESTABLISHMENT' })
  @IsOptional()
  @IsString()
  establishmentType?: string;

  @ApiPropertyOptional({ example: 'Information Technology' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional({ example: 'CHET12345A' })
  @IsOptional()
  @IsString()
  tanNumber?: string;

  @ApiPropertyOptional({ example: 'AABCC1234D' })
  @IsOptional()
  @IsString()
  panNumber?: string;

  @ApiPropertyOptional({ example: '33AABCC1234D1Z5' })
  @IsOptional()
  @IsString()
  gstin?: string;

  @ApiPropertyOptional({ example: 'TNMAS1234567000' })
  @IsOptional()
  @IsString()
  epfEstablishmentCode?: string;

  @ApiPropertyOptional({ example: '51001234560001001' })
  @IsOptional()
  @IsString()
  esicEmployerCode?: string;

  @ApiPropertyOptional({ example: 'TN/PT/2026/001' })
  @IsOptional()
  @IsString()
  ptRegistrationNumber?: string;

  @ApiPropertyOptional({ example: 'TN/LWF/2026/001' })
  @IsOptional()
  @IsString()
  lwfRegistrationNumber?: string;

  @ApiPropertyOptional({ example: '1234567890' })
  @IsOptional()
  @IsString()
  linNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  weeklyOffPattern?: any;

  @ApiPropertyOptional({ example: 8.0 })
  @IsOptional()
  @IsNumber()
  standardWorkHours?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  workingDaysPerWeek?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isHeadquarters?: boolean;

  @ApiPropertyOptional({ example: 'ACTIVE' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class CreateCostCenterDto {
  @ApiProperty({ example: 'CC-ENG-01' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Product Engineering R&D' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({ example: 5000000 })
  @IsOptional()
  @IsNumber()
  budgetAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class CreateJobRoleDto {
  @ApiPropertyOptional({ example: 'ROLE-SDE' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty({ example: 'Backend Software Engineer' })
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}
