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

export class SalesReturnItemDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  returnQty: number;

  @ApiProperty({ example: 1500 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitPrice: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  taxAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  batchNumber?: string;
}

export class CreateSalesReturnDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  returnNumber?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  customerId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  salesInvoiceId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  returnDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ enum: ['GOOD', 'DAMAGED', 'EXPIRED'], default: 'GOOD' })
  @IsOptional()
  @IsIn(['GOOD', 'DAMAGED', 'EXPIRED'])
  condition?: 'GOOD' | 'DAMAGED' | 'EXPIRED';

  @ApiPropertyOptional({ enum: ['RESTOCK', 'QUARANTINE_DAMAGED', 'SCRAP'], default: 'RESTOCK' })
  @IsOptional()
  @IsIn(['RESTOCK', 'QUARANTINE_DAMAGED', 'SCRAP'])
  restockDecision?: 'RESTOCK' | 'QUARANTINE_DAMAGED' | 'SCRAP';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  creditNoteNumber?: string;

  @ApiProperty({ type: [SalesReturnItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SalesReturnItemDto)
  items: SalesReturnItemDto[];
}
