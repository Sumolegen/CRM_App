import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLeaveTypeDto {
  @IsString()
  code: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  stateCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  annualQuota?: number;

  @IsOptional()
  @IsString()
  accrualFrequency?: string;

  @IsOptional()
  @IsBoolean()
  carryForwardAllowed?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxCarryForwardDays?: number;

  @IsOptional()
  @IsBoolean()
  encashmentAllowed?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxEncashmentDays?: number;

  @IsOptional()
  @IsBoolean()
  isPaid?: boolean;

  @IsOptional()
  @IsString()
  applicableGender?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minServiceDaysRequired?: number;

  @IsOptional()
  @IsBoolean()
  isStatutory?: boolean;
}

export class UpdateLeaveTypeDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  stateCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  annualQuota?: number;

  @IsOptional()
  @IsString()
  accrualFrequency?: string;

  @IsOptional()
  @IsBoolean()
  carryForwardAllowed?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxCarryForwardDays?: number;

  @IsOptional()
  @IsBoolean()
  encashmentAllowed?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxEncashmentDays?: number;

  @IsOptional()
  @IsBoolean()
  isPaid?: boolean;

  @IsOptional()
  @IsString()
  applicableGender?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class AllocateLeaveBalanceDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  leaveTypeId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  year: number;
}

export class AccrueLeaveDto {
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  year: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  month?: number;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class CarryForwardLeaveDto {
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  fromYear: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  toYear: number;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class EncashLeaveDto {
  @IsString()
  employeeId: string;

  @IsString()
  leaveTypeId: string;

  @Type(() => Number)
  @IsInt()
  year: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  days: number;
}

export class CreateLeaveRequestDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  leaveTypeId?: string;

  @IsOptional()
  @IsString()
  leaveType?: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsBoolean()
  isHalfDay?: boolean;

  @IsOptional()
  @IsString()
  halfDaySession?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateHolidayDto {
  @IsString()
  name: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  holidayType?: string;

  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}

export class SeedHolidaysDto {
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  year: number;

  @IsOptional()
  @IsString()
  state?: string;
}
