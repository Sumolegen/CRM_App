import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateInvSettingsDto {
  @IsOptional()
  @IsIn(['FIFO', 'WEIGHTED_AVERAGE'])
  valuationMethod?: 'FIFO' | 'WEIGHTED_AVERAGE';

  @IsOptional()
  @IsString()
  defaultWarehouseId?: string | null;

  @IsOptional()
  @IsString()
  defaultUnitId?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  defaultGstRate?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  defaultCompanyState?: string;

  @IsOptional()
  @IsBoolean()
  autoGenerateSku?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  skuPrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  barcodePrefix?: string;

  @IsOptional()
  @IsBoolean()
  allowNegativeStock?: boolean;

  @IsOptional()
  @IsBoolean()
  requirePurchaseApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  requireTransferApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  requireAdjustmentApproval?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  lowStockAlertThresholdPct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(730)
  expiryAlertDays?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  poNumberPrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  grnNumberPrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  soNumberPrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  transferNumberPrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  adjustmentNumberPrefix?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  financialYearStartMonth?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  financialYearLabel?: string;
}
