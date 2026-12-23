import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiQuery } from '@nestjs/swagger';
import { HrmRecruitmentService } from './recruitment.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HrmPermissions, HrmPermissionsGuard } from '../common/hrm-permissions.guard';
import {
  ConvertCandidateToEmployeeDto,
  CreateCandidateDto,
  CreateJobPostingDto,
  CreateOfferLetterDto,
  ScheduleInterviewDto,
  SubmitInterviewFeedbackDto,
} from './dto/recruitment.dto';

@ApiTags('HRM - Recruitment & ATS')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/recruitment')
export class HrmRecruitmentController {
  constructor(private readonly service: HrmRecruitmentService) {}

  @Get('jobs')
  @HrmPermissions('hrm.recruitment:manage', 'hrm.employees:read')
  @ApiOperation({ summary: 'List corporate job openings' })
  async getJobs(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getJobs(query, user);
  }

  @Post('jobs')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Publish new job requisition' })
  async createJob(@Body() dto: CreateJobPostingDto, @CurrentUser() user: any) {
    return this.service.createJob(dto, user);
  }

  @Patch('jobs/:id')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Update job opening' })
  async updateJob(
    @Param('id') id: string,
    @Body() dto: CreateJobPostingDto,
    @CurrentUser() user: any,
  ) {
    return this.service.updateJob(id, dto, user);
  }

  @Get('candidates')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'List candidates with interviews & offer status' })
  @ApiQuery({ name: 'jobId', required: false })
  @ApiQuery({ name: 'stage', required: false })
  async getCandidates(@Query() query: any, @CurrentUser() user: any) {
    return this.service.getCandidates(query, user);
  }

  @Post('candidates')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Register new applicant into ATS pipeline' })
  async createCandidate(@Body() dto: CreateCandidateDto, @CurrentUser() user: any) {
    return this.service.createCandidate(dto, user);
  }

  @Post('candidates/:id/resume')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload candidate resume PDF/DOCX' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async uploadResume(
    @Param('id') id: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    @CurrentUser() user: any,
  ) {
    return this.service.uploadCandidateResume(id, file, user);
  }

  @Patch('candidates/:id/stage')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Advance candidate recruitment stage' })
  async updateStage(
    @Param('id') id: string,
    @Body('stage') stage: string,
    @CurrentUser() user: any,
  ) {
    return this.service.updateCandidateStage(id, stage, user);
  }

  @Post('candidates/:id/convert')
  @HrmPermissions('hrm.recruitment:manage', 'hrm.employees:write')
  @ApiOperation({ summary: 'Convert hired candidate to Employee & auto-seed Indian KYC Onboarding tasks' })
  async convertToEmployee(
    @Param('id') id: string,
    @Body() dto: ConvertCandidateToEmployeeDto,
    @CurrentUser() user: any,
  ) {
    return this.service.convertCandidateToEmployee(id, dto, user);
  }

  @Get('interviews')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'List scheduled and completed interviews' })
  async listInterviews(@Query('candidateId') candidateId?: string) {
    return this.service.listInterviews(candidateId);
  }

  @Post('interviews')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Schedule candidate interview round' })
  async scheduleInterview(@Body() dto: ScheduleInterviewDto, @CurrentUser() user: any) {
    return this.service.scheduleInterview(dto, user);
  }

  @Post('interviews/:id/feedback')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Submit interview scorecard and hiring recommendation' })
  async submitFeedback(
    @Param('id') id: string,
    @Body() dto: SubmitInterviewFeedbackDto,
    @CurrentUser() user: any,
  ) {
    return this.service.submitInterviewFeedback(id, dto, user);
  }

  @Get('offers')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'List Offer & Appointment Letters' })
  async listOffers(@Query('candidateId') candidateId?: string) {
    return this.service.listOffers(candidateId);
  }

  @Post('offers')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Generate & issue Offer / Appointment Letter' })
  async createOffer(@Body() dto: CreateOfferLetterDto, @CurrentUser() user: any) {
    return this.service.createOfferLetter(dto, user);
  }

  @Post('offers/:id/accept')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Mark Offer Letter accepted by candidate' })
  async acceptOffer(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.respondOffer(id, 'ACCEPTED', user);
  }

  @Post('offers/:id/decline')
  @HrmPermissions('hrm.recruitment:manage')
  @ApiOperation({ summary: 'Mark Offer Letter declined' })
  async declineOffer(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.respondOffer(id, 'DECLINED', user);
  }
}
