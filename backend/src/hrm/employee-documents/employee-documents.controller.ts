import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  HrmEmployeeDocumentsService,
  type UploadedHrmFile,
} from './employee-documents.service';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  HrmPermissions,
  HrmPermissionsGuard,
} from '../common/hrm-permissions.guard';

@ApiTags('HRM - Employee Documents')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard, HrmPermissionsGuard)
@Controller('hrm/employee-documents')
export class HrmEmployeeDocumentsController {
  constructor(private readonly service: HrmEmployeeDocumentsService) {}

  @Get()
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'List employee KYC, educational & employment documents' })
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Get EmployeeDocument by ID' })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Get(':id/download')
  @HrmPermissions('hrm.employees:read')
  @ApiOperation({ summary: 'Download uploaded document binary' })
  async download(@Param('id') id: string, @Res() res: Response) {
    const { record } = await this.service.getDownloadInfo(id);
    return res.download(record.path, record.originalName);
  }

  @Post('upload')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Upload an Indian KYC / HR document file securely (PDF/JPG/PNG up to 5MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        employeeId: { type: 'string' },
        documentType: { type: 'string', example: 'PAN_CARD' },
        documentNumber: { type: 'string' },
        title: { type: 'string' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const allowed = [
          'application/pdf',
          'image/jpeg',
          'image/png',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        if (!allowed.includes(file.mimetype)) {
          return cb(
            new BadRequestException('Only PDF, JPG, PNG, and DOC/DOCX files are permitted'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async upload(
    @UploadedFile() file: UploadedHrmFile,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.service.uploadDocumentFile(file, body, user);
  }

  @Post()
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Register an EmployeeDocument metadata record' })
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.service.create(body, user);
  }

  @Patch(':id/verify')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Verify or reject an employee document' })
  async verify(
    @Param('id') id: string,
    @Body() body: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string },
    @CurrentUser() user: any,
  ) {
    return this.service.verifyDocument(id, body, user);
  }

  @Patch(':id')
  @HrmPermissions('hrm.employees:write')
  @ApiOperation({ summary: 'Update an EmployeeDocument' })
  async update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @HrmPermissions('hrm.employees:delete')
  @ApiOperation({ summary: 'Soft-delete an EmployeeDocument' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
