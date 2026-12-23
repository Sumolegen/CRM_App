import { IsBoolean, IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateOnboardingTaskDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsString()
  taskName: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  assignedTo?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}
