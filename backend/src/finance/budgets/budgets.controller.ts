import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinBudgetsService } from './budgets.service';
import { CreateBudgetDto, RejectBudgetDto, ReviseBudgetDto } from './dto/budgets.dto';

@ApiTags('Finance - Budget Management & Variance Analytics')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/budgets')
export class FinBudgetsController {
  constructor(private readonly service: FinBudgetsService) {}

  @Get()
  @FinPermissions('fin.budget:read')
  @ApiOperation({ summary: 'List Annual, Department, Branch & Cost-Centre Budgets' })
  listBudgets(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listBudgets(query, user);
  }

  @Post()
  @FinPermissions('fin.budget:write')
  @ApiOperation({ summary: 'Create budget with COA & optional monthly period allocations' })
  createBudget(@Body() dto: CreateBudgetDto, @CurrentUser() user: any) {
    return this.service.createBudget(dto, user);
  }

  @Put(':id/revise')
  @FinPermissions('fin.budget:write')
  @ApiOperation({ summary: 'Revise budget allocations (increments revisionNumber with audit trail)' })
  reviseBudget(@Param('id') id: string, @Body() dto: ReviseBudgetDto, @CurrentUser() user: any) {
    return this.service.reviseBudget(id, dto, user);
  }

  @Post(':id/approve')
  @FinPermissions('fin.budget:approve')
  @ApiOperation({ summary: 'Approve & activate budget (with Maker-Checker validation)' })
  approveBudget(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveBudget(id, user);
  }

  @Post(':id/reject')
  @FinPermissions('fin.budget:approve')
  @ApiOperation({ summary: 'Reject budget' })
  rejectBudget(@Param('id') id: string, @Body() dto: RejectBudgetDto, @CurrentUser() user: any) {
    return this.service.rejectBudget(id, dto.reason, user);
  }

  @Get(':id/variance')
  @FinPermissions('fin.budget:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Compute live Budget vs Actual & Utilization % from posted General Ledger' })
  getVariance(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.getBudgetVariance(id, user);
  }
}
