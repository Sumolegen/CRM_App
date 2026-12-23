import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

export interface UploadedHrmFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const ALLOWED_INDIAN_DOC_TYPES = [
  'RESUME',
  'EDUCATION_CERT',
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'PAN_CARD',
  'BANK_PROOF',
  'OFFER_LETTER',
  'APPOINTMENT_LETTER',
  'EXPERIENCE_CERT',
  'RELIEVING_LETTER',
  'MATERNITY_CERT',
  'PASSPORT',
  'ID_CARD',
  'CONTRACT',
  'CERTIFICATE',
  'TAX_FORM',
  'OTHER',
] as const;

@Injectable()
export class HrmEmployeeDocumentsService {
  private readonly uploadRoot = path.resolve(process.cwd(), 'uploads', 'hrm-documents');

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {
    if (!fs.existsSync(this.uploadRoot)) {
      fs.mkdirSync(this.uploadRoot, { recursive: true });
    }
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (query?.documentType) where.documentType = query.documentType;
    if (query?.verificationStatus) where.verificationStatus = query.verificationStatus;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbItems = await this.prisma.hrmEmployeeDocument.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = dbItems.map((d) => ({
      ...d,
      employeeName: d.employee ? `${d.employee.firstName} ${d.employee.lastName}`.trim() : null,
      employeeNumber: d.employee?.employeeNumber || null,
    }));

    return { data: formatted, meta: { total: formatted.length } };
  }

  async findOne(id: string) {
    const item = await this.prisma.hrmEmployeeDocument.findFirst({
      where: { id, isDeleted: false },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true },
        },
      },
    });
    if (!item) throw new NotFoundException(`Document with ID ${id} not found`);
    return {
      ...item,
      employeeName: item.employee ? `${item.employee.firstName} ${item.employee.lastName}`.trim() : null,
    };
  }

  async uploadDocumentFile(
    file: UploadedHrmFile,
    data: any,
    user?: any,
  ) {
    if (!file) throw new BadRequestException('File upload is required');
    const emp = await this.resolveEmployee(data.employeeId);

    const safeOriginal = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = `${emp.employeeNumber}-${Date.now()}-${safeOriginal}`;
    const destPath = path.join(this.uploadRoot, fileName);
    fs.writeFileSync(destPath, file.buffer);

    const fileRecord = await this.prisma.fileRecord.create({
      data: {
        originalName: file.originalname,
        fileName,
        mimeType: file.mimetype,
        size: file.size,
        path: destPath,
        uploadedById: user?.id ?? null,
      },
    });

    const created = await this.prisma.hrmEmployeeDocument.create({
      data: {
        employeeId: emp.id,
        title: data.title || file.originalname,
        documentType: data.documentType || 'OTHER',
        documentNumber: data.documentNumber || null,
        fileUrl: `/hrm/employee-documents/${fileRecord.id}/file`,
        fileRecordId: fileRecord.id,
        verificationStatus: 'PENDING',
        isConfidential: Boolean(data.isConfidential),
        issueDate: data.issueDate ? new Date(data.issueDate) : null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
      include: { employee: true },
    });

    // Update download URL to reference doc id cleanly
    const updated = await this.prisma.hrmEmployeeDocument.update({
      where: { id: created.id },
      data: { fileUrl: `/hrm/employee-documents/${created.id}/download` },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_DOCUMENT_UPLOAD',
      entityId: updated.id,
      entityName: `${emp.employeeNumber} - ${updated.documentType}`,
      user,
    });

    return {
      ...updated,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
    };
  }

  async getDownloadInfo(id: string) {
    const doc = await this.findOne(id);
    if (!doc.fileRecordId) {
      throw new NotFoundException('No binary file uploaded for this document record');
    }
    const record = await this.prisma.fileRecord.findUnique({
      where: { id: doc.fileRecordId },
    });
    if (!record || !fs.existsSync(record.path)) {
      throw new NotFoundException('Stored file missing on server');
    }
    return { record, doc };
  }

  private async resolveEmployee(employeeId: string) {
    if (!employeeId) throw new BadRequestException('employeeId is required');
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id: employeeId }, { employeeNumber: employeeId }], isDeleted: false },
    });
    if (!emp) throw new NotFoundException(`Employee ${employeeId} not found`);
    return emp;
  }

  async create(data: any, user?: any) {
    const emp = await this.resolveEmployee(data.employeeId);
    const created = await this.prisma.hrmEmployeeDocument.create({
      data: {
        employeeId: emp.id,
        title: data.title || data.documentName || data.documentType || 'Employee Document',
        documentType: data.documentType || 'OTHER',
        documentNumber: data.documentNumber || null,
        fileUrl: data.fileUrl || '',
        verificationStatus: 'PENDING',
        isConfidential: Boolean(data.isConfidential),
        issueDate: data.issueDate ? new Date(data.issueDate) : null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_DOCUMENT',
      entityId: created.id,
      entityName: `${emp.employeeNumber} - ${created.documentType}`,
      user,
    });

    return {
      ...created,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
    };
  }

  async verifyDocument(
    id: string,
    payload: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string },
    user?: any,
  ) {
    const doc = await this.findOne(id);
    if (!['VERIFIED', 'REJECTED'].includes(payload.status)) {
      throw new BadRequestException('Verification status must be VERIFIED or REJECTED');
    }

    const updated = await this.prisma.hrmEmployeeDocument.update({
      where: { id: doc.id },
      data: {
        verificationStatus: payload.status,
        verifiedByUserId: user?.id ?? null,
        verifiedAt: new Date(),
        rejectionReason: payload.status === 'REJECTED' ? payload.rejectionReason || 'Rejected by HR' : null,
      },
      include: { employee: true },
    });

    await this.auditHelper.logAction({
      action: 'STATUS_CHANGE',
      entityType: 'HRM_DOCUMENT_VERIFICATION',
      entityId: updated.id,
      entityName: updated.title || updated.documentType,
      user,
      details: { verificationStatus: payload.status, rejectionReason: payload.rejectionReason },
    });

    return updated;
  }

  async update(id: string, data: any) {
    await this.findOne(id);
    return this.prisma.hrmEmployeeDocument.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.documentType ? { documentType: data.documentType } : {}),
        ...(data.documentNumber !== undefined ? { documentNumber: data.documentNumber } : {}),
        ...(data.fileUrl ? { fileUrl: data.fileUrl } : {}),
        ...(data.issueDate ? { issueDate: new Date(data.issueDate) } : {}),
        ...(data.expiryDate ? { expiryDate: new Date(data.expiryDate) } : {}),
      },
    });
  }

  async remove(id: string, user?: any) {
    const doc = await this.findOne(id);
    const deleted = await this.prisma.hrmEmployeeDocument.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });
    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_DOCUMENT',
      entityId: doc.id,
      entityName: doc.title || doc.documentType,
      user,
    });
    return { message: 'Document archived', item: deleted };
  }
}
