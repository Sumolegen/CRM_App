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
import { FinExpensesService } from './expenses.service';
import {
  ApprovePostExpenseDto,
  CreateExpenseClaimDto,
  CreateExpenseDto,
  ReimburseClaimDto,
  RejectExpenseDto,
  UpsertExpenseCategoryDto,
} from './dto/expenses.dto';

@ApiTags('Finance - Expense Management & Employee Claims')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, FinPermissionsGuard)
@Controller('finance/expenses')
export class FinExpensesController {
  constructor(private readonly service: FinExpensesService) {}

  @Get('categories')
  @FinPermissions('fin.expense:read')
  @ApiOperation({ summary: 'List expense categories mapped to Chart of Accounts' })
  listCategories(@CurrentUser() user: any) {
    return this.service.listCategories(user);
  }

  @Post('categories')
  @FinPermissions('fin.settings:configure', 'fin.expense:create')
  @ApiOperation({ summary: 'Create or update expense category' })
  upsertCategory(@Body() dto: UpsertExpenseCategoryDto, @CurrentUser() user: any) {
    return this.service.upsertCategory(dto, user);
  }

  @Get('reports')
  @FinPermissions('fin.expense:read', 'fin.reports:read')
  @ApiOperation({ summary: 'Get category-wise Expense & Employee Claim analytical report' })
  getReport(@CurrentUser() user: any) {
    return this.service.getExpenseReport(user);
  }

  @Get('claims')
  @FinPermissions('fin.expense:read')
  @ApiOperation({ summary: 'List employee travel, business & reimbursement claims (integrated with HRM)' })
  listClaims(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listClaims(query, user);
  }

  @Post('claims/sync-hrm')
  @FinPermissions('fin.expense:create', 'fin.integration:post')
  @ApiOperation({ summary: 'Sync pending/approved employee expenses from HRM module without duplicating' })
  syncFromHrm(@CurrentUser() user: any) {
    return this.service.syncFromHrmExpenses(user);
  }

  @Post('claims')
  @FinPermissions('fin.expense:create')
  @ApiOperation({ summary: 'Submit employee expense reimbursement claim with optional advance adjustment' })
  createClaim(@Body() dto: CreateExpenseClaimDto, @CurrentUser() user: any) {
    return this.service.createClaim(dto, user);
  }

  @Post('claims/:id/approve')
  @FinPermissions('fin.expense:approve')
  @ApiOperation({ summary: 'Approve employee expense claim (with Maker-Checker validation)' })
  approveClaim(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.approveClaim(id, user);
  }

  @Post('claims/:id/reject')
  @FinPermissions('fin.expense:approve')
  @ApiOperation({ summary: 'Reject employee expense claim' })
  rejectClaim(@Param('id') id: string, @Body() dto: RejectExpenseDto, @CurrentUser() user: any) {
    return this.service.rejectClaim(id, dto.reason, user);
  }

  @Post('claims/:id/reimburse')
  @FinPermissions('fin.expense:post')
  @ApiOperation({ summary: 'Disburse reimbursement & post balanced GL entry' })
  reimburseClaim(@Param('id') id: string, @Body() dto: ReimburseClaimDto, @CurrentUser() user: any) {
    return this.service.reimburseClaim(id, dto, user);
  }

  @Get()
  @FinPermissions('fin.expense:read')
  @ApiOperation({ summary: 'List direct business & recurring expenses' })
  listExpenses(@Query() query: any, @CurrentUser() user: any) {
    return this.service.listExpenses(query, user);
  }

  @Post()
  @FinPermissions('fin.expense:create')
  @ApiOperation({ summary: 'Record direct expense (with GST, TDS & recurring schedule)' })
  createExpense(@Body() dto: CreateExpenseDto, @CurrentUser() user: any) {
    return this.service.createExpense(dto, user);
  }

  @Post(':id/approve-post')
  @FinPermissions('fin.expense:approve', 'fin.expense:post')
  @ApiOperation({ summary: 'Approve expense (Maker-Checker) & post balanced GL journal' })
  approveAndPost(@Param('id') id: string, @Body() dto: ApprovePostExpenseDto, @CurrentUser() user: any) {
    return this.service.approveAndPostExpense(id, dto, user);
  }

  @Post(':id/reject')
  @FinPermissions('fin.expense:approve')
  @ApiOperation({ summary: 'Reject pending expense bill' })
  rejectExpense(@Param('id') id: string, @Body() dto: RejectExpenseDto, @CurrentUser() user: any) {
    return this.service.rejectExpense(id, dto.reason, user);
  }

  @Post(':id/generate-recurring')
  @FinPermissions('fin.expense:create')
  @ApiOperation({ summary: 'Generate next due recurring expense entry & advance schedule' })
  generateRecurring(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.generateRecurringInstance(id, user);
  }
}
