import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvPermissions, InvPermissionsGuard } from '../common/inv-permissions.guard';
import { InvSettingsService } from './settings.service';
import { UpdateInvSettingsDto } from './dto/settings.dto';

@ApiTags('Inventory - Settings & RBAC')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, InvPermissionsGuard)
@Controller('inventory/settings')
export class InvSettingsController {
  constructor(private readonly service: InvSettingsService) {}

  @Get()
  @InvPermissions('inv.settings:manage', 'inv.dashboard:read', 'inv.products:read')
  @ApiOperation({ summary: 'Get Inventory configuration, valuation policy & document numbering settings' })
  getSettings(@CurrentUser() user: any) {
    return this.service.getSettings(user);
  }

  @Patch()
  @InvPermissions('inv.settings:manage')
  @ApiOperation({ summary: 'Update Inventory configuration settings' })
  updateSettings(@Body() dto: UpdateInvSettingsDto, @CurrentUser() user: any) {
    return this.service.updateSettings(dto, user);
  }

  @Get('rbac-matrix')
  @InvPermissions('inv.settings:manage', 'inv.dashboard:read')
  @ApiOperation({ summary: 'Inspect Inventory role-based permission matrix' })
  getRbacMatrix() {
    return this.service.getRbacMatrix();
  }
}
