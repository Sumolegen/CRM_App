import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class StockAdjustmentItemDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiPropertyOptional({ description: 'Actual physical count (computes varianceQty = countedQty - systemQty)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  countedQty?: number;

  @ApiPropertyOptional({ description: 'Signed variance (+ for excess/inward, - for shortage/damaged)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  varianceQty?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitCost?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  batchNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateStockAdjustmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  adjustmentNumber?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  adjustmentDate?: string;

  @ApiProperty({
    enum: ['PHYSICAL_COUNT', 'EXCESS', 'SHORTAGE', 'DAMAGED', 'EXPIRED', 'CORRECTION'],
  })
  @IsIn(['PHYSICAL_COUNT', 'EXCESS', 'SHORTAGE', 'DAMAGED', 'EXPIRED', 'CORRECTION'])
  adjustmentType: 'PHYSICAL_COUNT' | 'EXCESS' | 'SHORTAGE' | 'DAMAGED' | 'EXPIRED' | 'CORRECTION';

  @ApiProperty({ example: 'Q4 cycle count reconciliation' })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiProperty({ type: [StockAdjustmentItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockAdjustmentItemDto)
  items: StockAdjustmentItemDto[];
}
