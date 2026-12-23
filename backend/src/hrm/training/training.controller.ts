import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { HrmTrainingService } from './training.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import {
  CreateTrainingProgramDto,
  EnrollTrainingDto,
  UpdateEnrollmentDto,
} from './dto/training.dto';

@ApiTags('HRM - Training & Compliance Workshops')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/training')
export class HrmTrainingController {
  constructor(private readonly service: HrmTrainingService) {}

  @Get('programs')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List training & mandatory compliance programs' })
  async getPrograms(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getPrograms(query, user);
  }

  @Post('programs')
  @HrmPermissions('hrm.performance:manage')
  @ApiOperation({ summary: 'Create technical or mandatory compliance training program (e.g. POSH)' })
  async createProgram(@Body() dto: CreateTrainingProgramDto, @CurrentUser() user: any) {
    return this.service.createProgram(dto, user);
  }

  @Get('enrollments')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List employee training enrollments, attendance & expenses' })
  async getEnrollments(@Query() query: any) {
    return this.service.listEnrollments(query);
  }

  @Post('enroll')
  @HrmPermissions('hrm.performance:manage')
  @ApiOperation({ summary: 'Enroll employee in training program' })
  async enroll(@Body() dto: EnrollTrainingDto, @CurrentUser() user: any) {
    return this.service.enroll(dto, user);
  }

  @Patch('enrollments/:id')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'Record completion, attendance, expense & feedback for training enrollment' })
  async updateEnrollment(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateEnrollment(id, dto, user);
  }
}
