import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  ConvertCandidateToEmployeeDto,
  CreateCandidateDto,
  CreateJobPostingDto,
  CreateOfferLetterDto,
  ScheduleInterviewDto,
  SubmitInterviewFeedbackDto,
} from './dto/recruitment.dto';

const ONBOARDING_KYC_SEED = [
  { taskName: 'Collect & Verify PAN Card (IT Act / Form 16)', category: 'STATUTORY_KYC', offsetDays: 2 },
  { taskName: 'Verify Masked Aadhaar & Address Proof (UIDAI)', category: 'STATUTORY_KYC', offsetDays: 3 },
  { taskName: 'EPFO UAN Activation & e-Nomination (Form 2 / Form 11)', category: 'STATUTORY_KYC', offsetDays: 5 },
  { taskName: 'Bank Account & Cancelled Cheque IFSC Verification', category: 'STATUTORY_KYC', offsetDays: 3 },
  { taskName: 'Select Tax Regime (Sec 202 New / Old) & Form 12BB', category: 'STATUTORY_KYC', offsetDays: 7 },
  { taskName: 'Sign Appointment Letter, NDA & Code of Conduct', category: 'DOCUMENTATION', offsetDays: 1 },
  { taskName: 'Complete POSH & Workplace Safety Orientation', category: 'TRAINING', offsetDays: 14 },
];

@Injectable()
export class HrmRecruitmentService {
  private readonly resumeRoot = path.resolve(process.cwd(), 'uploads', 'hrm-resumes');

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {
    if (!fs.existsSync(this.resumeRoot)) {
      fs.mkdirSync(this.resumeRoot, { recursive: true });
    }
  }

  // ==================== JOB POSTINGS ====================

  async getJobs(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const dbJobs = await this.prisma.hrmJobPosting.findMany({
      where,
      include: {
        department: true,
        _count: { select: { candidates: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: dbJobs.map((j) => ({
        ...j,
        title: j.jobTitle,
        department: j.department?.name || null,
        openings: j.openingsCount,
        postedAt: j.createdAt.toISOString().split('T')[0],
        applicantsCount: j._count?.candidates || 0,
      })),
      meta: { total: dbJobs.length },
    };
  }

  async createJob(dto: CreateJobPostingDto, user?: any) {
    const jobTitle = (dto.title || dto.jobTitle || '').trim();
    if (!jobTitle) throw new BadRequestException('jobTitle is required');

    let departmentId = dto.departmentId || null;
    if (!departmentId && dto.department) {
      const dept = await this.prisma.hrmDepartment.findFirst({
        where: { isDeleted: false, OR: [{ name: dto.department }, { code: dto.department }] },
      });
      if (dept) departmentId = dept.id;
    }

    const created = await this.prisma.hrmJobPosting.create({
      data: {
        jobTitle,
        departmentId,
        jobGrade: dto.jobGrade || null,
        openingsCount: dto.openingsCount || dto.openings || 1,
        employmentType: dto.employmentType || 'Permanent',
        location: dto.location || null,
        description: dto.description || null,
        hiringManager: dto.hiringManager || null,
        status: dto.status || 'OPEN',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { department: true },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmJobPosting',
      entityId: created.id,
      entityName: created.jobTitle,
      user,
    });

    return {
      ...created,
      title: created.jobTitle,
      department: created.department?.name || null,
      openings: created.openingsCount,
      postedAt: created.createdAt.toISOString().split('T')[0],
      applicantsCount: 0,
    };
  }

  async updateJob(id: string, data: Partial<CreateJobPostingDto>, user?: any) {
    const existing = await this.prisma.hrmJobPosting.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException(`Job posting ${id} not found`);

    const updated = await this.prisma.hrmJobPosting.update({
      where: { id },
      data: {
        ...(data.jobTitle || data.title ? { jobTitle: data.jobTitle || data.title } : {}),
        ...(data.openingsCount || data.openings ? { openingsCount: data.openingsCount || data.openings } : {}),
        ...(data.employmentType ? { employmentType: data.employmentType } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status ? { status: data.status } : {}),
      },
      include: { department: true },
    });
    await this.auditHelper.logAction({ action: 'UPDATE', entityType: 'HrmJobPosting', entityId: id, user });
    return { ...updated, title: updated.jobTitle, department: updated.department?.name || null, openings: updated.openingsCount };
  }

  // ==================== CANDIDATES & RESUMES ====================

  async getCandidates(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.jobId) where.jobId = query.jobId;
    if (query?.stage && query.stage !== 'ALL') where.currentStage = query.stage;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const candidates = await this.prisma.hrmCandidate.findMany({
      where,
      include: {
        jobPosting: { select: { id: true, jobTitle: true, department: { select: { name: true } } } },
        interviews: { orderBy: { scheduledAt: 'desc' } },
        offers: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: candidates.map((c) => ({
        ...c,
        name: c.fullName,
        jobTitle: c.jobPosting?.jobTitle || null,
        appliedDate: c.createdAt.toISOString().split('T')[0],
      })),
      meta: { total: candidates.length },
    };
  }

  async createCandidate(dto: CreateCandidateDto, user?: any) {
    const created = await this.prisma.hrmCandidate.create({
      data: {
        jobId: dto.jobId || null,
        fullName: dto.fullName.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone || null,
        resumeUrl: dto.resumeUrl || null,
        currentCompany: dto.currentCompany || null,
        experienceYears: dto.experienceYears ?? 0,
        expectedCtc: dto.expectedCtc ?? null,
        noticePeriodDays: dto.noticePeriodDays ?? 30,
        rating: dto.rating ?? 0,
        currentStage: 'APPLIED',
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { jobPosting: { select: { jobTitle: true } } },
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmCandidate',
      entityId: created.id,
      entityName: created.fullName,
      user,
    });

    return {
      ...created,
      name: created.fullName,
      jobTitle: created.jobPosting?.jobTitle || null,
      appliedDate: created.createdAt.toISOString().split('T')[0],
    };
  }

  async uploadCandidateResume(
    candidateId: string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    user?: any,
  ) {
    if (!file) throw new BadRequestException('Resume file is required');
    const cand = await this.prisma.hrmCandidate.findUnique({ where: { id: candidateId } });
    if (!cand) throw new NotFoundException(`Candidate ${candidateId} not found`);

    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = `${cand.id}-${Date.now()}-${safeName}`;
    const dest = path.join(this.resumeRoot, fileName);
    fs.writeFileSync(dest, file.buffer);

    await this.prisma.fileRecord.create({
      data: {
        originalName: file.originalname,
        fileName,
        mimeType: file.mimetype,
        size: file.size,
        path: dest,
        uploadedById: user?.id ?? null,
      },
    });

    const updated = await this.prisma.hrmCandidate.update({
      where: { id: candidateId },
      data: { resumeUrl: `/uploads/hrm-resumes/${fileName}` },
    });
    return updated;
  }

  async updateCandidateStage(id: string, stage: string, user?: any) {
    const existing = await this.prisma.hrmCandidate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Candidate not found');

    const updated = await this.prisma.hrmCandidate.update({
      where: { id },
      data: { currentStage: stage.toUpperCase() },
    });
    await this.auditHelper.logAction({
      action: 'STAGE_CHANGE',
      entityType: 'HrmCandidate',
      entityId: id,
      details: { from: existing.currentStage, to: updated.currentStage },
      user,
    });
    return { ...updated, name: updated.fullName };
  }

  // ==================== INTERVIEWS ====================

  async listInterviews(candidateId?: string) {
    const items = await this.prisma.hrmInterview.findMany({
      where: candidateId ? { candidateId } : undefined,
      include: {
        candidate: { select: { id: true, fullName: true, email: true, jobPosting: { select: { jobTitle: true } } } },
      },
      orderBy: { scheduledAt: 'desc' },
    });
    return {
      data: items.map((i) => ({
        ...i,
        candidateName: i.candidate.fullName,
        jobTitle: i.candidate.jobPosting?.jobTitle || null,
      })),
      meta: { total: items.length },
    };
  }

  async scheduleInterview(dto: ScheduleInterviewDto, user?: any) {
    const cand = await this.prisma.hrmCandidate.findUnique({ where: { id: dto.candidateId } });
    if (!cand) throw new NotFoundException(`Candidate ${dto.candidateId} not found`);

    const interview = await this.prisma.$transaction(async (tx) => {
      const iv = await tx.hrmInterview.create({
        data: {
          candidateId: cand.id,
          roundName: dto.roundName || 'Technical Round 1',
          interviewerName: dto.interviewerName || null,
          interviewerId: dto.interviewerId || null,
          scheduledAt: new Date(dto.scheduledAt),
          meetingLink: dto.meetingLink || null,
          status: 'SCHEDULED',
          workspaceId: user?.activeWorkspaceId ?? cand.workspaceId ?? null,
        },
      });
      if (cand.currentStage === 'APPLIED' || cand.currentStage === 'SCREENING') {
        await tx.hrmCandidate.update({
          where: { id: cand.id },
          data: { currentStage: 'INTERVIEW' },
        });
      }
      return iv;
    });

    await this.auditHelper.logAction({
      action: 'SCHEDULE_INTERVIEW',
      entityType: 'HrmInterview',
      entityId: interview.id,
      entityName: `${cand.fullName} - ${interview.roundName}`,
      user,
    });
    return interview;
  }

  async submitInterviewFeedback(id: string, dto: SubmitInterviewFeedbackDto, user?: any) {
    const iv = await this.prisma.hrmInterview.findUnique({ where: { id } });
    if (!iv) throw new NotFoundException(`Interview ${id} not found`);

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.hrmInterview.update({
        where: { id },
        data: {
          feedback: dto.feedback,
          score: dto.score ?? iv.score,
          recommendation: dto.recommendation,
          status: dto.status || 'COMPLETED',
        },
      });

      if (dto.score) {
        await tx.hrmCandidate.update({
          where: { id: iv.candidateId },
          data: {
            rating: dto.score,
            ...(dto.recommendation === 'STRONG_HIRE' || dto.recommendation === 'HIRE'
              ? { currentStage: 'SELECTED' }
              : dto.recommendation === 'NO_HIRE'
                ? { currentStage: 'REJECTED' }
                : {}),
          },
        });
      }
      return res;
    });

    await this.auditHelper.logAction({
      action: 'INTERVIEW_FEEDBACK',
      entityType: 'HrmInterview',
      entityId: id,
      details: { recommendation: dto.recommendation, score: dto.score },
      user,
    });
    return updated;
  }

  // ==================== OFFER / APPOINTMENT LETTERS & EMPLOYEE CONVERSION ====================

  async listOffers(candidateId?: string) {
    const offers = await this.prisma.hrmOfferLetter.findMany({
      where: candidateId ? { candidateId } : undefined,
      include: {
        candidate: { select: { id: true, fullName: true, email: true, convertedEmployeeId: true } },
        jobPosting: { select: { jobTitle: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: offers.map((o) => ({
        ...o,
        candidateName: o.candidate.fullName,
        candidateEmail: o.candidate.email,
        convertedEmployeeId: o.candidate.convertedEmployeeId,
        jobTitle: o.jobPosting?.jobTitle || o.designation,
      })),
      meta: { total: offers.length },
    };
  }

  async createOfferLetter(dto: CreateOfferLetterDto, user?: any) {
    const cand = await this.prisma.hrmCandidate.findUnique({ where: { id: dto.candidateId } });
    if (!cand) throw new NotFoundException(`Candidate ${dto.candidateId} not found`);

    const count = await this.prisma.hrmOfferLetter.count();
    const letterType = dto.letterType || 'OFFER_LETTER';
    const prefix = letterType === 'APPOINTMENT_LETTER' ? 'APPT' : 'OFR';
    const letterNumber = `${prefix}-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const joinText = dto.joiningDate ? new Date(dto.joiningDate).toLocaleDateString('en-IN') : 'TBD';
    const defaultContent =
      dto.letterContent ||
      `Dear ${cand.fullName},\n\nWe are pleased to extend this ${letterType.replace(/_/g, ' ')} (${letterNumber}) for the position of ${dto.designation} with an Annual Cost to Company (CTC) of ₹${Number(dto.offeredCtc).toLocaleString('en-IN')}.\n\nProposed Date of Joining: ${joinText}.\nStatutory Benefits: EPF, Gratuity (Code on Social Security, 2020), and applicable ESIC/PT/TDS deductions as per Indian law.\n\nWelcome aboard!`;

    const offer = await this.prisma.$transaction(async (tx) => {
      const created = await tx.hrmOfferLetter.create({
        data: {
          candidateId: cand.id,
          jobId: dto.jobId || cand.jobId || null,
          offeredCtc: dto.offeredCtc,
          designation: dto.designation,
          joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : null,
          letterType,
          letterNumber,
          letterContent: defaultContent,
          status: 'SENT',
          sentAt: new Date(),
          workspaceId: user?.activeWorkspaceId ?? cand.workspaceId ?? null,
        },
      });
      await tx.hrmCandidate.update({
        where: { id: cand.id },
        data: { currentStage: 'OFFER_EXTENDED' },
      });
      return created;
    });

    await this.auditHelper.logAction({
      action: 'CREATE_OFFER',
      entityType: 'HrmOfferLetter',
      entityId: offer.id,
      entityName: `${letterNumber} - ${cand.fullName}`,
      user,
    });
    return offer;
  }

  async respondOffer(id: string, status: 'ACCEPTED' | 'DECLINED', user?: any) {
    const existing = await this.prisma.hrmOfferLetter.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Offer letter ${id} not found`);

    const updated = await this.prisma.$transaction(async (tx) => {
      const off = await tx.hrmOfferLetter.update({
        where: { id },
        data: { status, respondedAt: new Date() },
      });
      await tx.hrmCandidate.update({
        where: { id: existing.candidateId },
        data: { currentStage: status === 'ACCEPTED' ? 'HIRED' : 'REJECTED' },
      });
      return off;
    });

    await this.auditHelper.logAction({ action: `OFFER_${status}`, entityType: 'HrmOfferLetter', entityId: id, user });
    return updated;
  }

  async convertCandidateToEmployee(
    candidateId: string,
    dto: ConvertCandidateToEmployeeDto,
    user?: any,
  ) {
    const cand = await this.prisma.hrmCandidate.findUnique({
      where: { id: candidateId },
      include: {
        jobPosting: true,
        offers: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!cand) throw new NotFoundException(`Candidate ${candidateId} not found`);
    if (cand.convertedEmployeeId) {
      throw new BadRequestException('Candidate is already converted to an active employee');
    }

    const parts = cand.fullName.trim().split(/\s+/);
    const firstName = parts[0] || cand.fullName;
    const lastName = parts.slice(1).join(' ') || '-';
    const latestOffer = cand.offers?.[0];
    const joiningDate = dto.joiningDate
      ? new Date(dto.joiningDate)
      : latestOffer?.joiningDate || new Date();

    const defaultBranch = dto.branchId
      ? await this.prisma.hrmBranch.findUnique({ where: { id: dto.branchId } })
      : await this.prisma.hrmBranch.findFirst({ where: { isDeleted: false }, orderBy: { isHeadquarters: 'desc' } });

    const created = await this.prisma.$transaction(async (tx) => {
      const empCount = await tx.hrmEmployee.count();
      const empNumber = `EMP-${String(empCount + 101).padStart(4, '0')}`;

      const emp = await tx.hrmEmployee.create({
        data: {
          employeeNumber: empNumber,
          firstName,
          lastName,
          email: cand.email,
          officialEmail: cand.email,
          phone: cand.phone || null,
          branchId: defaultBranch?.id || null,
          departmentId: dto.departmentId || cand.jobPosting?.departmentId || null,
          employmentCategory: dto.employmentCategory || 'PERMANENT',
          status: 'ACTIVE',
          employmentStatusDetail: 'PROBATION',
          joiningDate,
          salary: latestOffer?.offeredCtc || cand.expectedCtc || null,
          currency: 'INR',
          workspaceId: user?.activeWorkspaceId ?? cand.workspaceId ?? null,
        },
      });

      await tx.hrmCandidate.update({
        where: { id: cand.id },
        data: { currentStage: 'HIRED', convertedEmployeeId: emp.id },
      });

      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'JOINED',
          description: `Hired & converted from Candidate ${cand.fullName}`,
          newValue: latestOffer?.designation || cand.jobPosting?.jobTitle || 'New Hire',
          effectiveDate: joiningDate,
          changedByUserId: user?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });

      for (const item of ONBOARDING_KYC_SEED) {
        const dueDate = new Date(joiningDate);
        dueDate.setDate(dueDate.getDate() + item.offsetDays);
        await tx.hrmOnboardingTask.create({
          data: {
            employeeId: emp.id,
            taskName: item.taskName,
            category: item.category,
            dueDate,
            assignedTo: 'HR Team',
            workspaceId: emp.workspaceId,
          },
        });
      }

      return emp;
    });

    await this.auditHelper.logAction({
      action: 'CONVERT_CANDIDATE',
      entityType: 'HrmEmployee',
      entityId: created.id,
      entityName: `${created.employeeNumber} (${cand.fullName})`,
      user,
    });

    return created;
  }
}
