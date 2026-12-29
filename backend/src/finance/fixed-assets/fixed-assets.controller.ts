import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinFixedAssetsService } from './fixed-assets.service';
import {
  AcquireFixedAssetDto,
  ApproveDisposalDto,
  RunDepreciationDto,
  SubmitDisposalDto,
  TransferFixedAssetDto,
  UpsertAssetCategoryDto,
} from './dto/fixed-assets.dto';

@ApiTags('Finance - Fixed Assets & Dual Depreciation (Book vs Income-Tax Act)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/fixed-assets')
export class FinFixedAssetsController {
  constructor(private readonly service: FinFixedAssetsService) {}

  @Get('categories')
  @FinPermissions('fin.assets:read')
  @ApiOperation({ summary: 'List Fixed Asset Categories with separate Book (SLM/WDV) & Income-Tax Block rates' })
  listCategories(@CurrentUser() user: any) {
    return this.service.listCategories(user);
  }

  @Post('categories')
  @FinPermissions('fin.settings:configure', 'fin.assets:manage')
  @ApiOperation({ summary: 'Create or update Fixed Asset Category' })
  upsertCategory(@Body() dto: UpsertAssetCategoryDto, @CurrentUser() user: any) {
    return this.service.upsertCategory(dto, user);
  }

  @Get('reports')
  @FinPermissions('fin.assets:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Fixed Asset Register & Book vs Tax WDV Valuation Summary' })
  getReports(@CurrentUser() user: any) {
    return this.service.getAssetReports(user);
  }

  @Get('depreciation')
  @FinPermissions('fin.assets:read')
  @ApiOperation({ summary: 'List monthly Book vs Income-tax Depreciation ledger entries' })
  listDepreciations(@Query() query: any) {
    return this.service.listDepreciations(query);
  }

  @Post('depreciation/run')
  @FinPermissions('fin.assets:manage')
  @ApiOperation({ summary: 'Run periodic SLM/WDV Book Depreciation & separate Tax WDV block calculation' })
  runDepreciation(@Body() dto: RunDepreciationDto, @CurrentUser() user: any) {
    return this.service.runDepreciation(dto, user);
  }

  @Get('disposals')
  @FinPermissions('fin.assets:read')
  @ApiOperation({ summary: 'List Fixed Asset Disposals & Write-Off requests' })
  listDisposals() {
    return this.service.listDisposals();
  }

  @Post('disposals/:id/approve-post')
  @FinPermissions('fin.assets:dispose')
  @ApiOperation({ summary: 'Approve Asset Disposal (Maker-Checker) & post Gain/Loss GL entry' })
  approveDisposal(@Param('id') id: string, @Body() dto: ApproveDisposalDto, @CurrentUser() user: any) {
    return this.service.approveAndPostDisposal(id, dto, user);
  }

  @Get()
  @FinPermissions('fin.assets:read')
  @ApiOperation({ summary: 'List Fixed Asset Register' })
  listAssets(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listAssets(query, user);
  }

  @Post()
  @FinPermissions('fin.assets:manage')
  @ApiOperation({ summary: 'Acquire / Capitalise new Fixed Asset (linked to Supplier, Branch & HRM Employee)' })
  acquireAsset(@Body() dto: AcquireFixedAssetDto, @CurrentUser() user: any) {
    return this.service.acquireAsset(dto, user);
  }

  @Post(':id/transfer')
  @FinPermissions('fin.assets:manage')
  @ApiOperation({ summary: 'Allocate or transfer Fixed Asset across Branches & HRM Employees' })
  transferAsset(@Param('id') id: string, @Body() dto: TransferFixedAssetDto, @CurrentUser() user: any) {
    return this.service.transferOrAllocateAsset(id, dto, user);
  }

  @Post(':id/dispose')
  @FinPermissions('fin.assets:manage', 'fin.assets:dispose')
  @ApiOperation({ summary: 'Submit Fixed Asset Sale / Write-off / Scrap request for approval' })
  submitDisposal(@Param('id') id: string, @Body() dto: SubmitDisposalDto, @CurrentUser() user: any) {
    return this.service.submitDisposal(id, dto, user);
  }
}
