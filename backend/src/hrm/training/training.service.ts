import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  CreateTrainingProgramDto,
  EnrollTrainingDto,
  UpdateEnrollmentDto,
} from './dto/training.dto';

@Injectable()
export class HrmTrainingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async getPrograms(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.category && query.category !== 'ALL') where.category = query.category;
    if (query?.isMandatoryCompliance === 'true') where.isMandatoryCompliance = true;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbPrograms = await this.prisma.hrmTrainingProgram.findMany({
      where,
      include: {
        enrollments: { select: { id: true, attendanceStatus: true, trainingExpenseAmt: true } },
      },
      orderBy: [{ isMandatoryCompliance: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: dbPrograms.map((p) => {
        const total = p.enrollments.length;
        const completed = p.enrollments.filter((e) => e.attendanceStatus === 'COMPLETED').length;
        return {
          ...p,
          instructor: p.trainer,
          enrolledCount: total,
          completedCount: completed,
          completionRate: total > 0 ? Number(((completed / total) * 100).toFixed(1)) : 0,
          totalSpend: p.enrollments.reduce((s, e) => s + (e.trainingExpenseAmt || 0), 0),
        };
      }),
      meta: { total: dbPrograms.length },
    };
  }

  async createProgram(dto: CreateTrainingProgramDto, user?: any) {
    const created = await this.prisma.hrmTrainingProgram.create({
      data: {
        title: dto.title.trim(),
        description: dto.description || null,
        category: dto.category || 'TECHNICAL',
        isMandatoryCompliance: Boolean(dto.isMandatoryCompliance),
        complianceType: dto.complianceType || null,
        trainer: dto.trainer || dto.instructor || null,
        startDate: dto.startDate ? new Date(dto.startDate) : new Date(),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        capacity: dto.capacity ?? 30,
        costPerSeat: dto.costPerSeat ?? 0,
        status: dto.status || 'SCHEDULED',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
    await this.auditHelper.logAction({
      action: 'CREATE_TRAINING',
      entityType: 'HrmTrainingProgram',
      entityId: created.id,
      entityName: created.title,
      user,
    });
    return { ...created, instructor: created.trainer, enrolledCount: 0, completionRate: 0 };
  }

  async listEnrollments(query?: any) {
    const where: any = {};
    if (query?.programId) where.programId = query.programId;
    if (query?.employeeId) where.employeeId = query.employeeId;

    const rows = await this.prisma.hrmTrainingEnrollment.findMany({
      where,
      include: {
        program: { select: { id: true, title: true, category: true, isMandatoryCompliance: true } },
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: rows.map((e) => ({
        ...e,
        programTitle: e.program.title,
        category: e.program.category,
        isMandatoryCompliance: e.program.isMandatoryCompliance,
        employeeName: `${e.employee.firstName} ${e.employee.lastName}`.trim(),
        employeeNumber: e.employee.employeeNumber,
      })),
      meta: { total: rows.length },
    };
  }

  async enroll(dto: EnrollTrainingDto, user?: any) {
    const program = await this.prisma.hrmTrainingProgram.findUnique({ where: { id: dto.programId } });
    if (!program) throw new NotFoundException(`Training program ${dto.programId} not found`);

    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: [{ id: dto.employeeId }, { employeeNumber: dto.employeeId }] },
    });
    if (!emp) throw new NotFoundException(`Employee ${dto.employeeId} not found`);

    const existing = await this.prisma.hrmTrainingEnrollment.findUnique({
      where: { programId_employeeId: { programId: program.id, employeeId: emp.id } },
    });
    if (existing) throw new ConflictException('Employee is already enrolled in this training program');

    const created = await this.prisma.hrmTrainingEnrollment.create({
      data: {
        programId: program.id,
        employeeId: emp.id,
        attendanceStatus: 'ENROLLED',
        trainingExpenseAmt: dto.trainingExpenseAmt ?? program.costPerSeat ?? 0,
        workspaceId: user?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
    });
    await this.auditHelper.logAction({
      action: 'ENROLL_TRAINING',
      entityType: 'HrmTrainingEnrollment',
      entityId: created.id,
      entityName: `${emp.employeeNumber} -> ${program.title}`,
      user,
    });
    return created;
  }

  async updateEnrollment(id: string, dto: UpdateEnrollmentDto, user?: any) {
    const existing = await this.prisma.hrmTrainingEnrollment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Enrollment ${id} not found`);

    const updated = await this.prisma.hrmTrainingEnrollment.update({
      where: { id },
      data: {
        attendanceStatus: dto.attendanceStatus,
        completionDate: dto.attendanceStatus === 'COMPLETED' ? new Date() : existing.completionDate,
        certificateUrl: dto.certificateUrl ?? existing.certificateUrl,
        trainingExpenseAmt: dto.trainingExpenseAmt ?? existing.trainingExpenseAmt,
        feedbackRating: dto.feedbackRating ?? existing.feedbackRating,
        feedbackNotes: dto.feedbackNotes ?? existing.feedbackNotes,
      },
    });
    await this.auditHelper.logAction({
      action: 'UPDATE_TRAINING_ENROLLMENT',
      entityType: 'HrmTrainingEnrollment',
      entityId: id,
      details: { attendanceStatus: dto.attendanceStatus },
      user,
    });
    return updated;
  }
}
