import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateStockReservationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @ApiPropertyOptional({ default: 'MANUAL' })
  @IsOptional()
  @IsString()
  referenceType?: string;

  @ApiProperty({ example: 'SO-2026-1001' })
  @IsString()
  @IsNotEmpty()
  referenceId: string;

  @ApiProperty({ example: 10 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  reservedQty: number;
}

export class ReleaseStockReservationDto {
  @ApiPropertyOptional({ description: 'Optional partial quantity to release; omits for full remaining release' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  releaseQty?: number;
}
