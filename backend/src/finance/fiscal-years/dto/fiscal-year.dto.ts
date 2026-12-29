import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFiscalYearDto {
  @ApiProperty({ example: 2026, description: 'Starting calendar year of Indian FY (April 1 startYear to March 31 startYear+1)' })
  @IsInt()
  @Min(2000)
  @Max(2100)
  startYear: number;

  @ApiPropertyOptional({ example: 'FY-2026-27' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ example: 'FY 2026-27' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}

export class ReopenPeriodDto {
  @ApiProperty({ example: 'Audit adjustment for March depreciation & accrued expenses' })
  @IsString()
  reason: string;
}

export class CloseFiscalYearDto {
  @ApiPropertyOptional({ description: 'Optional Retained Earnings COA account override' })
  @IsOptional()
  @IsString()
  retainedEarningsAccountId?: string;

  @ApiPropertyOptional({ description: 'Automatically carry forward Asset, Liability & Equity balances into next FY opening balances' })
  @IsOptional()
  @IsBoolean()
  carryForwardBalances?: boolean;
}
