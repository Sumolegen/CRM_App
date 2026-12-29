import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinCoaService } from './coa.service';
import {
  CreateAccountGroupDto,
  CreateChartOfAccountDto,
  SaveOpeningBalancesDto,
  UpdateChartOfAccountDto,
  UpsertCostCenterDto,
} from './dto/coa.dto';

@ApiTags('Finance - Chart of Accounts, Cost Centres & Opening Balances')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/coa')
export class FinCoaController {
  constructor(private readonly service: FinCoaService) {}

  @Get('groups')
  @FinPermissions('fin.coa:read')
  @ApiOperation({ summary: 'List Indian Schedule III Account Groups' })
  listGroups(@CurrentUser() user: any) {
    return this.service.listGroups(user);
  }

  @Post('groups')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Create hierarchical Account Group' })
  createGroup(@Body() dto: CreateAccountGroupDto, @CurrentUser() user: any) {
    return this.service.createGroup(dto, user);
  }

  @Get('cost-centres')
  @FinPermissions('fin.coa:read')
  @ApiOperation({ summary: 'List organizational Cost Centres (reusing CRM/HRM HrmCostCenter)' })
  listCostCenters(@CurrentUser() user: any) {
    return this.service.listCostCenters(user);
  }

  @Post('cost-centres')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Create Cost Centre integrated with CRM Branches & Departments' })
  createCostCenter(@Body() dto: UpsertCostCenterDto, @CurrentUser() user: any) {
    return this.service.createCostCenter(dto, user);
  }

  @Patch('cost-centres/:id')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Update Cost Centre' })
  updateCostCenter(
    @Param('id') id: string,
    @Body() dto: Partial<UpsertCostCenterDto>,
    @CurrentUser() user: any,
  ) {
    return this.service.updateCostCenter(id, dto, user);
  }

  @Get('opening-balances')
  @FinPermissions('fin.coa:read')
  @ApiOperation({ summary: 'Get Fiscal Year Opening Balances with balanced trial check' })
  getOpeningBalances(@Query('fiscalYearId') fiscalYearId: string, @CurrentUser() user: any) {
    return this.service.getOpeningBalances(fiscalYearId, user);
  }

  @Post('opening-balances')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Save balanced Opening Balances for an Indian Financial Year' })
  saveOpeningBalances(@Body() dto: SaveOpeningBalancesDto, @CurrentUser() user: any) {
    return this.service.saveOpeningBalances(dto, user);
  }

  @Get()
  @FinPermissions('fin.coa:read')
  @ApiOperation({ summary: 'List Chart of Accounts with live GL closing balances' })
  listAccounts(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listAccounts(query, user);
  }

  @Post()
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Create a Chart of Accounts ledger' })
  createAccount(@Body() dto: CreateChartOfAccountDto, @CurrentUser() user: any) {
    return this.service.createAccount(dto, user);
  }

  @Patch(':id')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Update a Chart of Accounts ledger' })
  updateAccount(
    @Param('id') id: string,
    @Body() dto: UpdateChartOfAccountDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateAccount(id, dto, user);
  }

  @Delete(':id')
  @FinPermissions('fin.coa:write')
  @ApiOperation({ summary: 'Soft-delete an unused non-system Chart of Accounts ledger' })
  deleteAccount(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.deleteAccount(id, user);
  }
}
