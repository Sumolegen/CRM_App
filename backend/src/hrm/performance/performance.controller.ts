import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { HrmPerformanceService } from './performance.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import {
  CreateGoalDto,
  CreateReviewDto,
  SubmitSelfAssessmentDto,
  UpdateGoalProgressDto,
} from './dto/performance.dto';

@ApiTags('HRM - Performance, Goals & Appraisals')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/performance')
export class HrmPerformanceController {
  constructor(private readonly service: HrmPerformanceService) {}

  @Get('goals')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List employee KPIs and goals (role-scoped)' })
  async getGoals(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getGoals(query, user);
  }

  @Post('goals')
  @HrmPermissions('hrm.performance:manage')
  @ApiOperation({ summary: 'Create KPI / performance goal for an employee' })
  async createGoal(@Body() dto: CreateGoalDto, @CurrentUser() user: any) {
    return this.service.createGoal(dto, user);
  }

  @Patch('goals/:id')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'Update goal progress percentage and achieved value' })
  async updateGoal(
    @Param('id') id: string,
    @Body() dto: UpdateGoalProgressDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateGoalProgress(id, dto, user);
  }

  @Get('reviews')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List appraisal reviews (role-scoped)' })
  async getReviews(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getReviews(query, user);
  }

  @Get('reviews/:id')
  @HrmPermissions('hrm.performance:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'Get appraisal details' })
  @ApiParam({ name: 'id', description: 'Review ID' })
  async getReview(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.getReview(id, user);
  }

  @Post('reviews')
  @HrmPermissions('hrm.performance:manage')
  @ApiOperation({ summary: 'Create appraisal cycle review (with increment, promotion, PIP support)' })
  async createReview(@Body() dto: CreateReviewDto, @CurrentUser() user: any) {
    return this.service.createReview(dto, user);
  }

  @Post('reviews/:id/self-assessment')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Employee submits appraisal self-assessment rating and notes' })
  async selfAssess(
    @Param('id') id: string,
    @Body() dto: SubmitSelfAssessmentDto,
    @CurrentUser() user: any,
  ) {
    return this.service.submitSelfAssessment(id, dto, user);
  }

  @Patch('reviews/:id/complete')
  @HrmPermissions('hrm.performance:manage')
  @ApiOperation({ summary: 'Manager/HR finalizes calibrated rating, increment %, promotion or PIP' })
  async completeReview(
    @Param('id') id: string,
    @Body() dto: CreateReviewDto,
    @CurrentUser() user: any,
  ) {
    return this.service.completeManagerAppraisal(id, dto, user);
  }
}
