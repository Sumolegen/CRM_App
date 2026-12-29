import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FinPermissions, FinPermissionsGuard } from '../common';
import { FinJournalsService } from './journals.service';
import {
  CreateJournalDto,
  RejectJournalDto,
  ReverseJournalDto,
  UpdateDraftJournalDto,
} from './dto/journal.dto';

@ApiTags('Finance - Double-Entry Journal Entries')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/journals')
export class FinJournalsController {
  constructor(private readonly service: FinJournalsService) {}

  @Get()
  @FinPermissions('fin.journal:read')
  @ApiOperation({ summary: 'Search and filter Journal Entries across Fiscal Years & Branches' })
  findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @FinPermissions('fin.journal:read')
  @ApiOperation({ summary: 'Get Journal Entry detail with balanced lines and audit trail' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @FinPermissions('fin.journal:create')
  @ApiOperation({ summary: 'Create balanced Journal Entry (Draft, Pending Approval or Post)' })
  create(@Body() dto: CreateJournalDto, @CurrentUser() user: any, @Req() req: any) {
    return this.service.create(dto, user, req?.ip);
  }

  @Patch(':id')
  @FinPermissions('fin.journal:create')
  @ApiOperation({ summary: 'Edit DRAFT/REJECTED Journal Entry (posted journals are immutable)' })
  updateDraft(
    @Param('id') id: string,
    @Body() dto: UpdateDraftJournalDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateDraft(id, dto, user);
  }

  @Post(':id/submit')
  @FinPermissions('fin.journal:create')
  @ApiOperation({ summary: 'Submit draft journal for Maker-Checker approval' })
  submit(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.submit(id, user);
  }

  @Post(':id/approve')
  @FinPermissions('fin.journal:approve')
  @ApiOperation({ summary: 'Approve (and post) pending Journal Entry with Maker-Checker verification' })
  approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approve(id, user, true);
  }

  @Post(':id/reject')
  @FinPermissions('fin.journal:approve')
  @ApiOperation({ summary: 'Reject pending Journal Entry with reason' })
  reject(@Param('id') id: string, @Body() dto: RejectJournalDto, @CurrentUser() user: any) {
    return this.service.reject(id, dto, user);
  }

  @Post(':id/post')
  @FinPermissions('fin.journal:post')
  @ApiOperation({ summary: 'Post approved Journal Entry atomically to the General Ledger' })
  post(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.post(id, user);
  }

  @Post(':id/reverse')
  @FinPermissions('fin.journal:reverse')
  @ApiOperation({ summary: 'Create counter-reversal journal entry for an immutable posted journal' })
  reverse(@Param('id') id: string, @Body() dto: ReverseJournalDto, @CurrentUser() user: any) {
    return this.service.reverse(id, dto, user);
  }

  @Delete(':id')
  @FinPermissions('fin.journal:create')
  @ApiOperation({ summary: 'Delete only unposted DRAFT journals (posted history cannot be deleted)' })
  deleteDraft(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.deleteDraft(id, user);
  }
}
