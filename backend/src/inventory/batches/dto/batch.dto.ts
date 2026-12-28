import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateBatchDto {
  @ApiProperty({ example: 'BATCH-2026-09A' })
  @IsString()
  @IsNotEmpty()
  batchNumber: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  mfgDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @ApiProperty({ example: 50 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  receivedQty: number;

  @ApiPropertyOptional({ example: 420 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitCost?: number;
}

export class UpdateBatchStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'EXPIRED', 'DEPLETED', 'QUARANTINE'] })
  @IsIn(['ACTIVE', 'EXPIRED', 'DEPLETED', 'QUARANTINE'])
  status: 'ACTIVE' | 'EXPIRED' | 'DEPLETED' | 'QUARANTINE';
}
