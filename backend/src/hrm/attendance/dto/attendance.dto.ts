import {
  IsString,
  IsOptional,
  IsDateString,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckInDto {
  @ApiProperty({ example: 'EMP-1001' })
  @IsString()
  employeeId: string;

  @ApiPropertyOptional({ example: 'WEB_PORTAL' })
  @IsOptional()
  @IsString()
  method?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateRegularizationDto {
  @ApiProperty({ example: 'EMP-1001' })
  @IsString()
  employeeId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  attendanceId?: string;

  @ApiProperty({ example: '2026-12-20' })
  @IsDateString()
  attendanceDate: string;

  @ApiProperty({ example: 'MISSED_PUNCH' })
  @IsString()
  requestType: string;

  @ApiPropertyOptional({ example: '2026-12-20T09:30:00.000Z' })
  @IsOptional()
  @IsDateString()
  requestedClockIn?: string;

  @ApiPropertyOptional({ example: '2026-12-20T18:30:00.000Z' })
  @IsOptional()
  @IsDateString()
  requestedClockOut?: string;

  @ApiProperty({ example: 'Biometric scanner offline at gate 2' })
  @IsString()
  reason: string;
}

export class BiometricPunchItemDto {
  @ApiProperty({ example: 'EMP-1001' })
  @IsString()
  employeeNumber: string;

  @ApiProperty({ example: '2026-12-22T09:28:00.000Z' })
  @IsDateString()
  punchTime: string;

  @ApiPropertyOptional({ example: 'IN' })
  @IsOptional()
  @IsString()
  direction?: 'IN' | 'OUT';

  @ApiPropertyOptional({ example: 'BIO-DEV-TN-01' })
  @IsOptional()
  @IsString()
  biometricDeviceId?: string;
}

export class BiometricSyncDto {
  @ApiProperty({ type: [BiometricPunchItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BiometricPunchItemDto)
  punches: BiometricPunchItemDto[];
}

export class CreateOvertimeDto {
  @ApiProperty({ example: 'EMP-1001' })
  @IsString()
  employeeId: string;

  @ApiProperty({ example: '2026-12-21' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: 3.5 })
  @IsNumber()
  overtimeHours: number;

  @ApiPropertyOptional({ example: 'WEEKDAY' })
  @IsOptional()
  @IsString()
  overtimeType?: 'WEEKDAY' | 'WEEKLY_OFF' | 'HOLIDAY' | 'NIGHT';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
