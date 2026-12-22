import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDateString,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const STATUTORY_CATEGORIES = [
  'EPF',
  'EPS',
  'EDLI',
  'ESI',
  'PT',
  'LWF',
  'TDS_SLAB',
  'TDS_EXEMPTION',
  'GRATUITY',
  'BONUS',
  'MINIMUM_WAGE',
  'OVERTIME',
  'MATERNITY',
  'WAGE_CODE',
] as const;

export class CreateStatutoryRuleDto {
  @ApiProperty({ example: 'PT_TAMIL_NADU' })
  @IsString()
  ruleCode: string;

  @ApiProperty({ example: 'Tamil Nadu Professional Tax Half-Yearly Slabs' })
  @IsString()
  ruleName: string;

  @ApiProperty({ enum: STATUTORY_CATEGORIES, example: 'PT' })
  @IsIn(STATUTORY_CATEGORIES as unknown as string[])
  statutoryCategory: string;

  @ApiPropertyOptional({ example: 'Tamil Nadu' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'ALL' })
  @IsOptional()
  @IsString()
  establishmentType?: string;

  @ApiPropertyOptional({ example: 'ALL' })
  @IsOptional()
  @IsString()
  employeeCategory?: string;

  @ApiPropertyOptional({ example: 'Information Technology' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional({ example: 'SKILLED' })
  @IsOptional()
  @IsString()
  skillCategory?: string;

  @ApiPropertyOptional({ example: '2026-27' })
  @IsOptional()
  @IsString()
  financialYear?: string;

  @ApiPropertyOptional({ example: 0.12 })
  @IsOptional()
  @IsNumber()
  contributionRateEmployee?: number;

  @ApiPropertyOptional({ example: 0.12 })
  @IsOptional()
  @IsNumber()
  contributionRateEmployer?: number;

  @ApiPropertyOptional({ example: 0.0833 })
  @IsOptional()
  @IsNumber()
  epsRate?: number;

  @ApiPropertyOptional({ example: 0.005 })
  @IsOptional()
  @IsNumber()
  edliRate?: number;

  @ApiPropertyOptional({ example: 0.005 })
  @IsOptional()
  @IsNumber()
  adminChargeRate?: number;

  @ApiPropertyOptional({ example: 25000 })
  @IsOptional()
  @IsNumber()
  wageCeiling?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  minimumLimit?: number;

  @ApiPropertyOptional({ example: 25000 })
  @IsOptional()
  @IsNumber()
  maximumLimit?: number;

  @ApiPropertyOptional({ description: 'JSON array of structured rate/income slabs' })
  @IsOptional()
  slabs?: any;

  @ApiPropertyOptional({ description: 'JSON eligibility conditions' })
  @IsOptional()
  eligibilityConditions?: any;

  @ApiPropertyOptional({ description: 'JSON calculation parameters' })
  @IsOptional()
  formulaConfig?: any;

  @ApiProperty({ example: '2026-09-17' })
  @IsDateString()
  effectiveFrom: string;

  @ApiPropertyOptional({ example: '2027-03-31' })
  @IsOptional()
  @IsDateString()
  effectiveUntil?: string | null;

  @ApiPropertyOptional({ example: 'S.O. 5109(E) dated 17-09-2026' })
  @IsOptional()
  @IsString()
  governmentNotificationRef?: string;

  @ApiPropertyOptional({ example: 'https://www.epfindia.gov.in/' })
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateStatutoryRuleVersionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ruleName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  contributionRateEmployee?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  contributionRateEmployer?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  epsRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  edliRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  adminChargeRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  wageCeiling?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  minimumLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  maximumLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  slabs?: any;

  @ApiPropertyOptional()
  @IsOptional()
  eligibilityConditions?: any;

  @ApiPropertyOptional()
  @IsOptional()
  formulaConfig?: any;

  @ApiProperty({ example: '2027-04-01' })
  @IsDateString()
  effectiveFrom: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effectiveUntil?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  governmentNotificationRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  closePreviousVersion?: boolean;
}

export class StatutoryRuleQueryDto {
  @IsOptional()
  @IsString()
  statutoryCategory?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  financialYear?: string;

  @IsOptional()
  @IsString()
  approvalStatus?: string;

  @IsOptional()
  @IsString()
  activeOnly?: string;
}

export class ResolveStatutoryRuleDto {
  @ApiProperty({ example: 'EPF' })
  @IsString()
  statutoryCategory: string;

  @ApiPropertyOptional({ example: 'Tamil Nadu' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'SHOPS_AND_ESTABLISHMENT' })
  @IsOptional()
  @IsString()
  establishmentType?: string;

  @ApiPropertyOptional({ example: 'ALL' })
  @IsOptional()
  @IsString()
  employeeCategory?: string;

  @ApiPropertyOptional({ example: 'SKILLED' })
  @IsOptional()
  @IsString()
  skillCategory?: string;

  @ApiPropertyOptional({ example: '2026-27' })
  @IsOptional()
  @IsString()
  financialYear?: string;

  @ApiPropertyOptional({ example: '2026-10-15' })
  @IsOptional()
  @IsDateString()
  asOfDate?: string;
}
