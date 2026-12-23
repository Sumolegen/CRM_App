import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery, ApiBody } from '@nestjs/swagger';
import { HrmOnboardingService } from './onboarding.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';
import { CreateOnboardingTaskDto } from './dto/onboarding.dto';

@ApiTags('HRM - Onboarding')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/onboarding')
export class HrmOnboardingController {
  constructor(private readonly service: HrmOnboardingService) {}

  @Get('tasks')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List onboarding orientation, KYC & IT setup tasks' })
  @ApiQuery({ name: 'employeeId', required: false })
  async getTasks(@Query('employeeId') employeeId?: string, @CurrentUser() user?: any) {
    return this.service.getTasks(employeeId, user);
  }

  @Get('progress/:employeeId')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Calculate completion percentage for new hire onboarding' })
  @ApiParam({ name: 'employeeId', description: 'Employee UUID or Employee Number' })
  async getProgress(@Param('employeeId') employeeId: string) {
    return this.service.getProgress(employeeId);
  }

  @Post('tasks')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Assign a new onboarding checklist task' })
  async createTask(@Body() body: CreateOnboardingTaskDto, @CurrentUser() user: any) {
    return this.service.createTask(body, user);
  }

  @Post('generate/:employeeId')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Auto-generate Indian KYC, Statutory & IT onboarding checklist for employee' })
  async generateChecklist(@Param('employeeId') employeeId: string, @CurrentUser() user: any) {
    return this.service.generateIndianChecklist(employeeId, user);
  }

  @Patch('tasks/:id/status')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Update onboarding task status' })
  @ApiParam({ name: 'id', description: 'Task ID' })
  @ApiBody({ schema: { type: 'object', properties: { status: { type: 'string', example: 'COMPLETED' } } } })
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @CurrentUser() user: any,
  ) {
    return this.service.updateTaskStatus(id, status, user);
  }

  @Post('tasks/:id/complete')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Mark onboarding task as completed' })
  @ApiParam({ name: 'id', description: 'Task ID' })
  async completeTask(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.updateTaskStatus(id, 'COMPLETED', user);
  }

  @Delete('tasks/:id')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Delete an onboarding task' })
  async deleteTask(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.deleteTask(id, user);
  }
}
