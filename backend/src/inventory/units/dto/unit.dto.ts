import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateInvUnitDto {
  @ApiProperty({ example: 'Kilograms' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Kg' })
  @IsString()
  @IsNotEmpty()
  symbol: string;

  @ApiProperty({ enum: ['COUNT', 'WEIGHT', 'VOLUME', 'LENGTH', 'PACK'], example: 'WEIGHT' })
  @IsIn(['COUNT', 'WEIGHT', 'VOLUME', 'LENGTH', 'PACK'])
  unitType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  baseUnitId?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.0001)
  conversionFactor?: number;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: string;
}

export class UpdateInvUnitDto extends PartialType(CreateInvUnitDto) {}

export class ConvertUnitDto {
  @ApiProperty()
  @IsString()
  fromUnitId: string;

  @ApiProperty()
  @IsString()
  toUnitId: string;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  quantity: number;
}
