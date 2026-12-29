import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinApprovalsService } from './approvals.service';
import { UpsertApprovalRuleDto } from './dto/approvals.dto';

@ApiTags('Finance - Configurable Approval Workflows (Maker-Checker)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/approvals')
export class FinApprovalsController {
  constructor(private readonly service: FinApprovalsService) {}

  @Get('rules')
  @FinPermissions('fin.dashboard:read', 'fin.settings:configure')
  @ApiOperation({ summary: 'List configurable Maker-Checker approval rules per Finance entity type' })
  listRules(@CurrentUser() user: any) {
    return this.service.listRules(user);
  }

  @Post('rules')
  @FinPermissions('fin.settings:configure')
  @ApiOperation({ summary: 'Create or update Maker-Checker approval threshold rule' })
  upsertRule(@Body() dto: UpsertApprovalRuleDto, @CurrentUser() user: any) {
    return this.service.upsertRule(dto, user);
  }

  @Get('requests')
  @FinPermissions('fin.dashboard:read', 'fin.expense:approve', 'fin.budget:approve', 'fin.journal:approve')
  @ApiOperation({ summary: 'List pending & historical Financial Approval requests across modules' })
  listRequests(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listRequests(query, user);
  }
}
