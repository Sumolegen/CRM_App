import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertApprovalRuleDto {
  @ApiProperty({
    enum: ['JOURNAL', 'SUPPLIER_PAYMENT', 'CUSTOMER_CREDIT', 'EXPENSE_CLAIM', 'EXPENSE', 'ASSET_DISPOSAL', 'BUDGET', 'PERIOD_REOPEN'],
  })
  @IsIn(['JOURNAL', 'SUPPLIER_PAYMENT', 'CUSTOMER_CREDIT', 'EXPENSE_CLAIM', 'EXPENSE', 'ASSET_DISPOSAL', 'BUDGET', 'PERIOD_REOPEN'])
  entityType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  thresholdAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enforceMakerCheck?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  approverRoleName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
