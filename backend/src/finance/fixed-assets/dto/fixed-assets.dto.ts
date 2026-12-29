import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertAssetCategoryDto {
  @ApiProperty({ example: 'COMP' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Computers & IT Equipment' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ enum: ['SLM', 'WDV'] })
  @IsOptional()
  @IsIn(['SLM', 'WDV'])
  bookMethod?: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  defaultUsefulLifeYr?: number;

  @ApiPropertyOptional({ example: 31.67 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultBookRatePct?: number;

  @ApiPropertyOptional({ example: 'Block IV - Computers & Software (40%)' })
  @IsOptional()
  @IsString()
  taxBlockName?: string;

  @ApiPropertyOptional({ example: 40 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultTaxRatePct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assetAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  depExpenseAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  accumDepAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AcquireFixedAssetDto {
  @ApiPropertyOptional({ example: 'FA-COMP-0001' })
  @IsOptional()
  @IsString()
  assetCode?: string;

  @ApiProperty({ example: 'MacBook Pro 16" Workstation' })
  @IsString()
  assetName: string;

  @ApiProperty()
  @IsString()
  categoryId: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsDateString()
  purchaseDate: string;

  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @IsDateString()
  putToUseDate?: string;

  @ApiProperty({ example: 240000 })
  @IsNumber()
  @Min(1)
  purchaseCost: number;

  @ApiPropertyOptional({ example: 12000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  salvageValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  invoiceRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  usefulLifeYears?: number;

  @ApiPropertyOptional({ enum: ['SLM', 'WDV'] })
  @IsOptional()
  @IsIn(['SLM', 'WDV'])
  depreciationMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  depreciationRatePct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  taxDepreciationRatePct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedEmployeeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postAcquisitionJournal?: boolean;

  @ApiPropertyOptional({ description: 'AP or Bank COA account for acquisition credit' })
  @IsOptional()
  @IsString()
  settlementAccountId?: string;
}

export class TransferFixedAssetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedEmployeeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class RunDepreciationDto {
  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  depreciationDate: string;

  @ApiProperty({ example: '2026-12' })
  @IsString()
  periodCode: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assetIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  postJournal?: boolean;

  @ApiPropertyOptional({ description: 'Apply Income-tax Act <180 days 50% rate rule when applicable' })
  @IsOptional()
  @IsBoolean()
  applyHalfYearTaxRule?: boolean;
}

export class SubmitDisposalDto {
  @ApiProperty({ enum: ['SALE', 'WRITE_OFF', 'SCRAP'] })
  @IsIn(['SALE', 'WRITE_OFF', 'SCRAP'])
  disposalType: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  disposalDate: string;

  @ApiProperty({ example: 45000 })
  @IsNumber()
  @Min(0)
  proceedsAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class ApproveDisposalDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankAccountId?: string;
}
