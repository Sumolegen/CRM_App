import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class RegisterSerialNumbersDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  batchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  purchaseRef?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  warrantyMonths?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  warrantyExpiryDate?: string;

  @ApiProperty({ type: [String], example: ['SN-1001', 'SN-1002'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  serialNumbers: string[];
}

export class UpdateSerialStatusDto {
  @ApiProperty({ enum: ['IN_STOCK', 'RESERVED', 'SOLD', 'RETURNED', 'DAMAGED'] })
  @IsIn(['IN_STOCK', 'RESERVED', 'SOLD', 'RETURNED', 'DAMAGED'])
  status: 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'RETURNED' | 'DAMAGED';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  saleRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  warrantyExpiryDate?: string;
}
