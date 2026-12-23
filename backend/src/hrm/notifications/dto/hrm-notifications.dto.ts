import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class ScanHrmAlertsDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  sendEmails?: boolean;
}
