import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { hasHrmPermission } from '../common/hrm-rbac';
import { encryptSensitive, decryptSensitive } from '../common/encryption.util';
import {
  AddPoshLogDto,
  AddPoshMemberDto,
  RegisterPoshComplaintDto,
  UpdatePoshComplaintDto,
} from './dto/operations.dto';

@Injectable()
export class HrmPoshService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private resolveActorUserId(user: any): string | null {
    return user?.userId || user?.id || null;
  }

  private async hasIcAccess(user: any): Promise<boolean> {
    if (hasHrmPermission(user, 'hrm.posh:ic_access')) return true;
    const uid = this.resolveActorUserId(user);
    if (!uid) return false;
    const member = await this.prisma.hrmPoshCommitteeMember.findFirst({
      where: { userId: uid, isActive: true },
      select: { id: true },
    });
    return Boolean(member);
  }

  private async assertIcAccess(user: any) {
    const allowed = await this.hasIcAccess(user);
    if (!allowed) {
      throw new ForbiddenException(
        'Confidentiality Barrier (POSH Act Section 16): Restricted strictly to active Internal Committee (IC) members or Compliance Officers.',
      );
    }
  }

  // ==================== INTERNAL COMMITTEE (PUBLIC NOTICE DIRECTORY) ====================

  async listCommitteeMembers(currentUser: any) {
    const where: any = { isActive: true };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }
    const members = await this.prisma.hrmPoshCommitteeMember.findMany({
      where,
      include: { branch: { select: { id: true, name: true, state: true } } },
      orderBy: [{ role: 'asc' }, { appointedAt: 'desc' }],
    });

    const hasPresidingOfficer = members.some((m) => m.role === 'PRESIDING_OFFICER');
    const hasExternalNgo = members.some((m) => m.role === 'EXTERNAL_NGO_MEMBER');

    return {
      data: members,
      icStatutoryCompliance: {
        totalActive: members.length,
        hasPresidingOfficer,
        hasExternalNgo,
        isQuorumCompliant: hasPresidingOfficer && hasExternalNgo && members.length >= 4,
      },
    };
  }

  async addCommitteeMember(dto: AddPoshMemberDto, currentUser: any) {
    await this.assertIcAccess(currentUser);

    let resolvedUserId = dto.userId ?? null;
    if (!resolvedUserId && dto.employeeId) {
      const emp = await this.prisma.hrmEmployee.findUnique({
        where: { id: dto.employeeId },
        select: { userId: true },
      });
      resolvedUserId = emp?.userId ?? null;
    }

    const member = await this.prisma.hrmPoshCommitteeMember.create({
      data: {
        branchId: dto.branchId ?? null,
        userId: resolvedUserId,
        employeeId: dto.employeeId ?? null,
        name: dto.name,
        email: dto.email ?? null,
        role: dto.role,
        designation: dto.designation ?? null,
        termEndDate: dto.termEndDate ? new Date(dto.termEndDate) : null,
        isActive: true,
        workspaceId: currentUser?.activeWorkspaceId || null,
      },
      include: { branch: { select: { id: true, name: true } } },
    });

    await this.auditHelper.logAction({
      action: 'POSH_IC_MEMBER_APPOINTED',
      entityType: 'HrmPoshCommitteeMember',
      entityId: member.id,
      entityName: member.name,
      user: currentUser,
      workspaceId: member.workspaceId ?? undefined,
      details: { role: member.role, branchId: member.branchId },
    });

    return member;
  }

  async removeCommitteeMember(id: string, currentUser: any) {
    await this.assertIcAccess(currentUser);
    const existing = await this.prisma.hrmPoshCommitteeMember.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Committee member not found');

    return this.prisma.hrmPoshCommitteeMember.update({
      where: { id },
      data: { isActive: false },
    });
  }

  // ==================== CONFIDENTIAL COMPLAINTS ====================

  async registerComplaint(dto: RegisterPoshComplaintDto, currentUser: any) {
    const year = new Date().getFullYear();
    const randomSeq = String(Math.floor(1000 + Math.random() * 9000));
    const caseNumber = `POSH-${year}-${randomSeq}`;

    const actorId = this.resolveActorUserId(currentUser);
    let complainantEmployeeId = dto.complainantEmployeeId ?? null;
    if (!complainantEmployeeId && (actorId || currentUser?.email)) {
      const orFilters: any[] = [];
      if (actorId) orFilters.push({ userId: actorId });
      if (currentUser?.email) orFilters.push({ email: currentUser.email });
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, OR: orFilters },
        select: { id: true },
      });
      complainantEmployeeId = emp?.id ?? null;
    }

    const reportedDate = new Date();
    const inquiryDeadline = new Date(reportedDate);
    inquiryDeadline.setDate(inquiryDeadline.getDate() + 90); // POSH Act Sec 11(4): 90 days

    const complaint = await this.prisma.hrmPoshComplaint.create({
      data: {
        caseNumber,
        complainantUserId: actorId,
        complainantEmployeeId,
        complainantAlias: dto.complainantAlias?.trim() || `Protected Complainant #${randomSeq}`,
        respondentDetailsEncrypted: encryptSensitive(dto.respondentDetails) || '',
        branchId: dto.branchId ?? null,
        incidentDate: new Date(dto.incidentDate),
        reportedDate,
        descriptionEncrypted: encryptSensitive(dto.description) || '',
        conciliationRequested: Boolean(dto.conciliationRequested),
        inquiryDeadline,
        status: dto.conciliationRequested ? 'CONCILIATION' : 'REGISTERED',
        isConfidential: true,
        workspaceId: currentUser?.activeWorkspaceId || null,
      },
    });

    await this.auditHelper.logAction({
      action: 'POSH_COMPLAINT_REGISTERED',
      entityType: 'HrmPoshComplaint',
      entityId: complaint.id,
      entityName: caseNumber,
      user: currentUser,
      workspaceId: complaint.workspaceId ?? undefined,
      details: {
        caseNumber,
        inquiryDeadline: inquiryDeadline.toISOString(),
        confidential: true,
      },
    });

    return {
      id: complaint.id,
      caseNumber: complaint.caseNumber,
      complainantAlias: complaint.complainantAlias,
      reportedDate: complaint.reportedDate,
      inquiryDeadline: complaint.inquiryDeadline,
      status: complaint.status,
      isConfidential: complaint.isConfidential,
    };
  }

  async listComplaints(currentUser: any) {
    const isIc = await this.hasIcAccess(currentUser);
    const where: any = {};
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (!isIc) {
      const actorId = this.resolveActorUserId(currentUser);
      if (!actorId) {
        throw new ForbiddenException('Access denied to confidential POSH records.');
      }
      where.complainantUserId = actorId;
    }

    const complaints = await this.prisma.hrmPoshComplaint.findMany({
      where,
      include: {
        investigations: { orderBy: { eventDate: 'desc' } },
      },
      orderBy: { reportedDate: 'desc' },
    });

    const branchIds = complaints.map((c) => c.branchId).filter(Boolean) as string[];
    const branches = branchIds.length
      ? await this.prisma.hrmBranch.findMany({
          where: { id: { in: branchIds } },
          select: { id: true, name: true, state: true },
        })
      : [];
    const branchMap = new Map(branches.map((b) => [b.id, b]));

    const now = Date.now();
    return {
      accessLevel: isIc ? 'IC_COMMITTEE' : 'COMPLAINANT_OWN',
      data: complaints.map((c) => {
        const daysRemaining = c.inquiryDeadline
          ? Math.ceil((new Date(c.inquiryDeadline).getTime() - now) / (1000 * 60 * 60 * 24))
          : null;
        return {
          id: c.id,
          caseNumber: c.caseNumber,
          complainantAlias: c.complainantAlias,
          branchId: c.branchId,
          branch: c.branchId ? branchMap.get(c.branchId) || null : null,
          incidentDate: c.incidentDate,
          reportedDate: c.reportedDate,
          inquiryDeadline: c.inquiryDeadline,
          daysRemaining,
          conciliationRequested: c.conciliationRequested,
          interimReliefGranted: c.interimReliefGranted,
          status: c.status,
          actionRecommended: c.actionRecommended,
          actionTaken: c.actionTaken,
          closedAt: c.closedAt,
          isConfidential: c.isConfidential,
          respondentDetails: decryptSensitive(c.respondentDetailsEncrypted),
          description: decryptSensitive(c.descriptionEncrypted),
          findingSummary: decryptSensitive(c.findingSummaryEncrypted),
          logs: isIc
            ? c.investigations.map((l) => ({
                id: l.id,
                eventType: l.eventType,
                eventDate: l.eventDate,
                notes: decryptSensitive(l.notesEncrypted),
              }))
            : [],
        };
      }),
    };
  }

  async updateComplaint(id: string, dto: UpdatePoshComplaintDto, currentUser: any) {
    await this.assertIcAccess(currentUser);
    const existing = await this.prisma.hrmPoshComplaint.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('POSH complaint record not found');

    const isClosing =
      dto.status === 'CLOSED' || dto.status === 'ACTION_TAKEN';

    const updated = await this.prisma.hrmPoshComplaint.update({
      where: { id },
      data: {
        status: dto.status ?? existing.status,
        conciliationRequested:
          dto.conciliationRequested !== undefined
            ? dto.conciliationRequested
            : existing.conciliationRequested,
        interimReliefGranted:
          dto.interimReliefGranted !== undefined
            ? dto.interimReliefGranted
            : existing.interimReliefGranted,
        findingSummaryEncrypted:
          dto.findingSummary !== undefined
            ? encryptSensitive(dto.findingSummary)
            : existing.findingSummaryEncrypted,
        actionRecommended: dto.actionRecommended ?? existing.actionRecommended,
        actionTaken: dto.actionTaken ?? existing.actionTaken,
        closedAt: isClosing ? existing.closedAt || new Date() : existing.closedAt,
      },
    });

    await this.auditHelper.logAction({
      action: 'POSH_COMPLAINT_UPDATED',
      entityType: 'HrmPoshComplaint',
      entityId: updated.id,
      entityName: updated.caseNumber,
      user: currentUser,
      workspaceId: updated.workspaceId ?? undefined,
      details: { status: updated.status },
    });

    return {
      id: updated.id,
      caseNumber: updated.caseNumber,
      status: updated.status,
      actionRecommended: updated.actionRecommended,
      actionTaken: updated.actionTaken,
      closedAt: updated.closedAt,
    };
  }

  async addInvestigationLog(id: string, dto: AddPoshLogDto, currentUser: any) {
    await this.assertIcAccess(currentUser);
    const existing = await this.prisma.hrmPoshComplaint.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('POSH complaint record not found');

    const log = await this.prisma.hrmPoshInvestigationLog.create({
      data: {
        complaintId: id,
        eventType: dto.eventType,
        eventDate: dto.eventDate ? new Date(dto.eventDate) : new Date(),
        recordedByUserId: this.resolveActorUserId(currentUser) || 'SYSTEM',
        notesEncrypted: encryptSensitive(dto.notes) || '',
        workspaceId: existing.workspaceId,
      },
    });

    return {
      id: log.id,
      complaintId: log.complaintId,
      eventType: log.eventType,
      eventDate: log.eventDate,
      notes: dto.notes,
    };
  }

  async getAnnualReport(year: number, currentUser: any) {
    await this.assertIcAccess(currentUser);

    const start = new Date(year, 0, 1);
    const end = new Date(year, 11, 31, 23, 59, 59);
    const wsFilter = currentUser?.activeWorkspaceId
      ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
      : {};

    const complaints = await this.prisma.hrmPoshComplaint.findMany({
      where: {
        reportedDate: { gte: start, lte: end },
        ...wsFilter,
      },
    });

    const poshPrograms = await this.prisma.hrmTrainingProgram.count({
      where: {
        isDeleted: false,
        ...wsFilter,
        OR: [
          { category: { in: ['POSH', 'POSH_AWARENESS'] } },
          { complianceType: { contains: 'POSH', mode: 'insensitive' } },
          { title: { contains: 'POSH', mode: 'insensitive' } },
        ],
      },
    });

    const activeIcMembers = await this.prisma.hrmPoshCommitteeMember.count({
      where: { isActive: true, ...wsFilter },
    });

    const now = new Date();
    const complaintsReceived = complaints.length;
    const complaintsDisposed = complaints.filter(
      (c) => c.status === 'CLOSED' || c.status === 'ACTION_TAKEN',
    ).length;
    const casesPendingOver90Days = complaints.filter(
      (c) =>
        c.status !== 'CLOSED' &&
        c.status !== 'ACTION_TAKEN' &&
        c.inquiryDeadline &&
        new Date(c.inquiryDeadline) < now,
    ).length;
    const conciliatedCases = complaints.filter((c) => c.conciliationRequested).length;

    return {
      year,
      sectionRef: 'POSH Act 2013 - Section 21 Annual Report',
      complaintsReceived,
      complaintsDisposed,
      casesPendingOver90Days,
      conciliatedCases,
      workshopsConducted: poshPrograms,
      activeCommitteeMembers: activeIcMembers,
    };
  }
}
