import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';
import { HrmStatutoryRulesService } from './statutory-rules.service';
import {
  CreateStatutoryRuleDto,
  CreateStatutoryRuleVersionDto,
  ResolveStatutoryRuleDto,
  StatutoryRuleQueryDto,
} from './dto/statutory-rule.dto';

@ApiTags('HRM - Central Statutory Rule Engine')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/statutory-rules')
export class HrmStatutoryRulesController {
  constructor(private readonly service: HrmStatutoryRulesService) {}

  @Get()
  @HrmPermissions('hrm.statutory_rules:read')
  @ApiOperation({ summary: 'List all database-driven Indian statutory rules and historical versions' })
  async findAll(@Query() query: StatutoryRuleQueryDto, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Post('resolve')
  @HrmPermissions('hrm.statutory_rules:read')
  @ApiOperation({ summary: 'Resolve applicable statutory rule for date, state, establishment and category' })
  async resolve(@Body() dto: ResolveStatutoryRuleDto, @CurrentUser() user: any) {
    return this.service.resolveRule(dto, user?.activeWorkspaceId);
  }

  @Post('seed')
  @HrmPermissions('hrm.statutory_rules:manage')
  @ApiOperation({ summary: 'Idempotently seed official Indian statutory default rules' })
  async seedDefaults() {
    return this.service.seedDefaultRules();
  }

  @Get(':id')
  @HrmPermissions('hrm.statutory_rules:read')
  @ApiOperation({ summary: 'Get statutory rule by ID' })
  @ApiParam({ name: 'id', description: 'Rule UUID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @HrmPermissions('hrm.statutory_rules:manage')
  @ApiOperation({ summary: 'Create a new database-driven statutory rule (starts in DRAFT)' })
  async create(@Body() dto: CreateStatutoryRuleDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Post(':id/version')
  @HrmPermissions('hrm.statutory_rules:manage')
  @ApiOperation({ summary: 'Publish a new version of an existing statutory rule without altering historical runs' })
  async createVersion(
    @Param('id') id: string,
    @Body() dto: CreateStatutoryRuleVersionDto,
    @CurrentUser() user: any,
  ) {
    return this.service.createNewVersion(id, dto, user);
  }

  @Patch(':id/approve')
  @HrmPermissions('hrm.statutory_rules:manage')
  @ApiOperation({ summary: 'Approve a statutory rule version so calculations can apply it' })
  async approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user);
  }

  @Patch(':id/archive')
  @HrmPermissions('hrm.statutory_rules:manage')
  @ApiOperation({ summary: 'Archive/deactivate a statutory rule without deleting historical audit trail' })
  async archive(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.archiveRule(id, user);
  }
}
