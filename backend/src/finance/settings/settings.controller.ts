import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinSettingsService } from './settings.service';
import { UpdateFinSettingsDto } from './dto/settings.dto';

@ApiTags('Finance - Settings & Audit Trail')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/settings')
export class FinSettingsController {
  constructor(private readonly service: FinSettingsService) {}

  @Get()
  @FinPermissions('fin.dashboard:read', 'fin.settings:configure', 'fin.coa:read')
  @ApiOperation({ summary: 'Get Finance settings, tax IDs, control accounts & workflow rules' })
  getSettings(@CurrentUser() user: any) {
    return this.service.getSettings(user);
  }

  @Patch()
  @FinPermissions('fin.settings:configure')
  @ApiOperation({ summary: 'Update Finance settings, GSTIN/PAN/TAN, numbering & workflows' })
  updateSettings(@Body() dto: UpdateFinSettingsDto, @CurrentUser() user: any) {
    return this.service.updateSettings(dto, user);
  }

  @Get('rbac')
  @FinPermissions('fin.dashboard:read', 'fin.settings:configure')
  @ApiOperation({ summary: 'Get Finance role-based access control permissions & roles matrix' })
  getRbacMatrix() {
    return this.service.getRbacMatrix();
  }

  @Get('lookups')
  @FinPermissions('fin.dashboard:read', 'fin.coa:read')
  @ApiOperation({ summary: 'Get shared CRM/HRM Branches, Departments & Cost Centres for Finance' })
  getSharedLookups(@CurrentUser() user: any) {
    return this.service.getSharedLookups(user);
  }

  @Get('audit-logs')
  @FinPermissions('fin.audit:read', 'fin.settings:configure')
  @ApiOperation({ summary: 'Get immutable financial audit trail entries' })
  getAuditLogs(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getAuditLogs(query, user);
  }
}
