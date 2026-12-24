import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { hasHrmPermission } from '../common/hrm-rbac';
import { computeGratuity, roundRupees } from '../common/indian-payroll-calculator';
import {
  ApproveExitDto,
  ComputeFnfDto,
  FinalizeFnfDto,
  SubmitResignationDto,
  UpdateClearanceDto,
} from './dto/operations.dto';

@Injectable()
export class HrmExitFnfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private resolveActorUserId(user: any): string | null {
    return user?.userId || user?.id || null;
  }

  private async resolveOwnEmployee(user: any) {
    const uid = this.resolveActorUserId(user);
    const orFilters: any[] = [];
    if (uid) orFilters.push({ userId: uid });
    if (user?.email) orFilters.push({ email: user.email });
    if (orFilters.length === 0) return null;
    return this.prisma.hrmEmployee.findFirst({
      where: { isDeleted: false, OR: orFilters },
      select: { id: true },
    });
  }

  async listExits(query: any, currentUser: any) {
    const canManage = hasHrmPermission(currentUser, 'hrm.exit:manage');
    const where: any = {};
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (!canManage) {
      const ownEmp = await this.resolveOwnEmployee(currentUser);
      if (!ownEmp) return { data: [] };
      where.employeeId = ownEmp.id;
    }

    const exits = await this.prisma.hrmExitRecord.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            joiningDate: true,
            noticePeriodDays: true,
            employmentCategory: true,
            salary: true,
            department: { select: { id: true, name: true } },
            designation: { select: { id: true, title: true } },
            branch: { select: { id: true, name: true, state: true } },
          },
        },
        settlement: true,
      },
      orderBy: { resignationDate: 'desc' },
    });

    return {
      data: exits.map((e) => ({ ...e, fnfSettlement: e.settlement })),
    };
  }

  async submitResignation(dto: SubmitResignationDto, currentUser: any) {
    const canManage = hasHrmPermission(currentUser, 'hrm.exit:manage');
    let employeeId = dto.employeeId;

    if (!canManage || !employeeId) {
      const ownEmp = await this.resolveOwnEmployee(currentUser);
      if (!employeeId && ownEmp) {
        employeeId = ownEmp.id;
      } else if (employeeId && (!ownEmp || ownEmp.id !== employeeId) && !canManage) {
        throw new ForbiddenException('Only HR/Payroll Managers can initiate exit for another employee.');
      }
    }

    if (!employeeId) throw new BadRequestException('employeeId is required.');

    const employee = await this.prisma.hrmEmployee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new NotFoundException('Employee not found');

    const resDate = new Date(dto.resignationDate);
    const reqLastDay = new Date(dto.requestedLastDay);
    const noticeDays = employee.noticePeriodDays ?? 30;
    const daysServed = Math.max(
      0,
      Math.ceil((reqLastDay.getTime() - resDate.getTime()) / (1000 * 60 * 60 * 24)),
    );
    const shortfall = Math.max(0, noticeDays - daysServed);

    // Code on Wages Sec 17(2) / Settlement statutory timeline (2 working days post LWD)
    const statutoryDueDate = new Date(reqLastDay);
    statutoryDueDate.setDate(statutoryDueDate.getDate() + 2);

    const record = await this.prisma.$transaction(async (tx) => {
      const exitRec = await tx.hrmExitRecord.create({
        data: {
          employeeId: employee.id,
          resignationDate: resDate,
          noticePeriodDays: noticeDays,
          requestedLastDay: reqLastDay,
          approvedLastDay: reqLastDay,
          noticeWaiverDays: 0,
          noticeShortfallDays: shortfall,
          exitType: dto.exitType || 'RESIGNATION',
          reason: dto.reason ?? null,
          status: 'SUBMITTED',
          statutoryDueDate,
          workspaceId: employee.workspaceId || currentUser?.activeWorkspaceId || null,
        },
        include: {
          employee: {
            select: { id: true, employeeNumber: true, firstName: true, lastName: true },
          },
        },
      });

      await tx.hrmEmployee.update({
        where: { id: employee.id },
        data: {
          resignationDate: resDate,
          lastWorkingDate: reqLastDay,
          employmentStatusDetail: 'NOTICE_PERIOD',
        },
      });

      return exitRec;
    });

    await this.auditHelper.logAction({
      action: 'EXIT_RESIGNATION_SUBMITTED',
      entityType: 'HrmExitRecord',
      entityId: record.id,
      entityName: employee.employeeNumber,
      user: currentUser,
      workspaceId: record.workspaceId ?? undefined,
      details: { exitType: record.exitType, requestedLastDay: reqLastDay.toISOString() },
    });

    return record;
  }

  async approveExit(id: string, dto: ApproveExitDto, currentUser: any) {
    if (!hasHrmPermission(currentUser, 'hrm.exit:manage')) {
      throw new ForbiddenException('Only authorised HR/Payroll roles can approve exits.');
    }

    const existing = await this.prisma.hrmExitRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Exit record not found');

    const approvedLastDay = dto.approvedLastDay
      ? new Date(dto.approvedLastDay)
      : existing.requestedLastDay;
    const noticeWaiverDays = Number(dto.noticeWaiverDays ?? existing.noticeWaiverDays ?? 0);
    const daysServed = Math.max(
      0,
      Math.ceil(
        (approvedLastDay.getTime() - new Date(existing.resignationDate).getTime()) /
          (1000 * 60 * 60 * 24),
      ),
    );
    const noticeShortfallDays = Math.max(
      0,
      existing.noticePeriodDays - daysServed - noticeWaiverDays,
    );

    const statutoryDueDate = new Date(approvedLastDay);
    statutoryDueDate.setDate(statutoryDueDate.getDate() + 2);

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.hrmExitRecord.update({
        where: { id },
        data: {
          approvedLastDay,
          noticeWaiverDays,
          noticeShortfallDays,
          exitInterviewNotes: dto.exitInterviewNotes ?? existing.exitInterviewNotes,
          status: dto.status || 'APPROVED',
          approvedByUserId: this.resolveActorUserId(currentUser) || existing.approvedByUserId,
          approvedAt: new Date(),
          statutoryDueDate,
        },
        include: {
          employee: {
            select: { id: true, employeeNumber: true, firstName: true, lastName: true },
          },
          settlement: true,
        },
      });

      await tx.hrmEmployee.update({
        where: { id: existing.employeeId },
        data: { lastWorkingDate: approvedLastDay },
      });

      return saved;
    });

    await this.auditHelper.logAction({
      action: 'EXIT_APPROVED',
      entityType: 'HrmExitRecord',
      entityId: updated.id,
      user: currentUser,
      workspaceId: updated.workspaceId ?? undefined,
      details: { approvedLastDay: approvedLastDay.toISOString(), noticeShortfallDays },
    });

    return updated;
  }

  async updateClearance(id: string, dto: UpdateClearanceDto, currentUser: any) {
    if (!hasHrmPermission(currentUser, 'hrm.exit:manage')) {
      throw new ForbiddenException('Only authorised HR/Payroll roles can update exit clearance.');
    }
    const existing = await this.prisma.hrmExitRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Exit record not found');

    return this.prisma.hrmExitRecord.update({
      where: { id },
      data: {
        assetClearanceStatus: dto.assetClearanceStatus ?? existing.assetClearanceStatus,
        itAccessRevoked:
          dto.itAccessRevoked !== undefined ? dto.itAccessRevoked : existing.itAccessRevoked,
        exitInterviewNotes: dto.exitInterviewNotes ?? existing.exitInterviewNotes,
        relievingLetterUrl: dto.relievingLetterUrl ?? existing.relievingLetterUrl,
        experienceCertUrl: dto.experienceCertUrl ?? existing.experienceCertUrl,
        status: dto.status ?? existing.status,
      },
      include: { settlement: true },
    });
  }

  async computeFnfSettlement(exitId: string, dto: ComputeFnfDto, currentUser: any) {
    if (!hasHrmPermission(currentUser, 'hrm.exit:manage')) {
      throw new ForbiddenException('Only authorised HR/Payroll Officers can compute F&F settlements.');
    }

    const exitRecord = await this.prisma.hrmExitRecord.findUnique({
      where: { id: exitId },
      include: {
        employee: {
          include: {
            salaryStructures: {
              where: { isActive: true },
              orderBy: { effectiveFrom: 'desc' },
              take: 1,
            },
            leaveBalances: {
              include: { leaveType: true },
              orderBy: { year: 'desc' },
            },
            loansAdvances: {
              where: { status: 'ACTIVE', remainingBalance: { gt: 0 } },
            },
            bonusRecords: {
              where: { status: { not: 'PAID' } },
            },
          },
        },
      },
    });
    if (!exitRecord) throw new NotFoundException('Exit record not found');

    const emp = exitRecord.employee;
    const structure = emp.salaryStructures?.[0];
    const lwd = new Date(exitRecord.approvedLastDay || exitRecord.requestedLastDay);
    const daysInFinalMonth = new Date(lwd.getFullYear(), lwd.getMonth() + 1, 0).getDate();
    const workedDaysInFinalMonth = Number(
      dto.workedDaysInFinalMonth ?? Math.min(lwd.getDate(), daysInFinalMonth),
    );

    const monthlyGross =
      structure?.grossSalary || roundRupees((emp.salary || 0) / 12);
    const basicPlusDa =
      (structure?.basicPay || roundRupees(monthlyGross * 0.5)) +
      (structure?.daPay || 0);

    const pendingSalary = roundRupees((monthlyGross / daysInFinalMonth) * workedDaysInFinalMonth);

    // Leave encashment: sum remaining positive balance for encashable leaves (EL/PL)
    const currentYear = lwd.getFullYear();
    const encashableBalances = emp.leaveBalances.filter(
      (b) =>
        b.year === currentYear &&
        b.balance > 0 &&
        (b.leaveType.encashmentAllowed ||
          b.leaveType.code === 'EL' ||
          b.leaveType.code === 'PL'),
    );
    const leaveEncashmentDays = Number(
      encashableBalances.reduce((s, b) => s + Number(b.balance || 0), 0).toFixed(2),
    );
    const leaveEncashmentAmount = roundRupees((basicPlusDa / 26) * leaveEncashmentDays);

    // Code on Social Security, 2020 Gratuity
    let gratuityPayable = 0;
    let gratuityMeta: any = null;
    if (emp.gratuityEligible && emp.joiningDate) {
      gratuityMeta = computeGratuity({
        joiningDate: new Date(emp.joiningDate),
        calculationDate: lwd,
        lastDrawnWages: basicPlusDa,
        employmentCategory: emp.employmentCategory,
        reason: exitRecord.exitType === 'DEATH' ? 'DEATH' : 'RESIGNATION',
      });
      gratuityPayable = gratuityMeta.cappedAmount;
    }

    const unpaidBonusSum = roundRupees(
      emp.bonusRecords.reduce((s, b) => s + Number(b.calculatedAmount || 0), 0),
    );
    const bonusPayable = Number(dto.bonusPayable ?? unpaidBonusSum);
    const reimbursementsPayable = Number(dto.reimbursementsPayable ?? 0);
    const otherEarnings = Number(dto.otherEarnings ?? 0);

    const grossPayable = roundRupees(
      pendingSalary +
        leaveEncashmentAmount +
        gratuityPayable +
        bonusPayable +
        reimbursementsPayable +
        otherEarnings,
    );

    const noticeShortfallRecovery =
      dto.overrideNoticeRecovery !== undefined
        ? Number(dto.overrideNoticeRecovery)
        : exitRecord.noticeShortfallDays > 0
          ? roundRupees((basicPlusDa / 30) * exitRecord.noticeShortfallDays)
          : 0;

    const loanAdvanceRecovery = roundRupees(
      emp.loansAdvances.reduce((s, l) => s + Number(l.remainingBalance || 0), 0),
    );

    // Basic statutory deduction on final pending salary (EPF 12% + PT estimate if > ₹10k)
    const epfFinal = emp.pfApplicable
      ? roundRupees(Math.min(pendingSalary, 15000) * 0.12)
      : 0;
    const ptFinal = emp.ptApplicable && pendingSalary >= 10000 ? 200 : 0;
    const statutoryDeductions = roundRupees(epfFinal + ptFinal);
    const otherDeductions = Number(dto.otherDeductions ?? 0);

    const totalDeductions = roundRupees(
      noticeShortfallRecovery +
        loanAdvanceRecovery +
        statutoryDeductions +
        otherDeductions,
    );
    const netSettlementAmount = roundRupees(grossPayable - totalDeductions);

    const settlementNumber = `FNF-${lwd.getFullYear()}-${emp.employeeNumber}`;

    const calculationSnapshot = {
      computedAt: new Date().toISOString(),
      monthlyGross,
      basicPlusDa,
      daysInFinalMonth,
      workedDaysInFinalMonth,
      leaveEncashmentFormula: '(Basic + DA) / 26 * Leave Days',
      gratuityDetails: gratuityMeta,
      activeLoanIds: emp.loansAdvances.map((l) => l.id),
      unpaidBonusIds: emp.bonusRecords.map((b) => b.id),
      epfFinal,
      ptFinal,
    };

    const settlement = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.hrmFnfSettlement.upsert({
        where: { exitRecordId: exitRecord.id },
        create: {
          exitRecordId: exitRecord.id,
          employeeId: emp.id,
          settlementNumber,
          workedDaysInFinalMonth,
          pendingSalary,
          leaveEncashmentDays,
          leaveEncashmentAmount,
          gratuityPayable,
          bonusPayable,
          reimbursementsPayable,
          otherEarnings,
          grossPayable,
          noticeShortfallRecovery,
          loanAdvanceRecovery,
          statutoryDeductions,
          otherDeductions,
          totalDeductions,
          netSettlementAmount,
          calculationSnapshot,
          status: 'DRAFT',
          workspaceId: exitRecord.workspaceId,
        },
        update: {
          workedDaysInFinalMonth,
          pendingSalary,
          leaveEncashmentDays,
          leaveEncashmentAmount,
          gratuityPayable,
          bonusPayable,
          reimbursementsPayable,
          otherEarnings,
          grossPayable,
          noticeShortfallRecovery,
          loanAdvanceRecovery,
          statutoryDeductions,
          otherDeductions,
          totalDeductions,
          netSettlementAmount,
          calculationSnapshot,
          status: 'DRAFT',
        },
      });

      await tx.hrmExitRecord.update({
        where: { id: exitRecord.id },
        data: { status: 'FNF_PENDING' },
      });

      return saved;
    });

    await this.auditHelper.logAction({
      action: 'FNF_SETTLEMENT_COMPUTED',
      entityType: 'HrmFnfSettlement',
      entityId: settlement.id,
      entityName: settlement.settlementNumber,
      user: currentUser,
      workspaceId: settlement.workspaceId ?? undefined,
      details: {
        grossPayable,
        totalDeductions,
        netSettlementAmount,
      },
    });

    return settlement;
  }

  async finalizeFnf(settlementId: string, dto: FinalizeFnfDto, currentUser: any) {
    if (!hasHrmPermission(currentUser, 'hrm.exit:manage')) {
      throw new ForbiddenException('Only authorised HR/Payroll Officers can finalize F&F settlement.');
    }

    const existing = await this.prisma.hrmFnfSettlement.findUnique({
      where: { id: settlementId },
      include: { exitRecord: true, employee: true },
    });
    if (!existing) throw new NotFoundException('F&F Settlement record not found');

    const snapshot = (existing.calculationSnapshot as any) || {};
    const paymentDate = dto.paymentDate ? new Date(dto.paymentDate) : new Date();

    const finalized = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.hrmFnfSettlement.update({
        where: { id: settlementId },
        data: {
          status: dto.status,
          paymentDate: dto.status === 'PAID' ? paymentDate : existing.paymentDate,
          paymentReference: dto.paymentReference ?? existing.paymentReference,
          approvedByUserId: this.resolveActorUserId(currentUser) || existing.approvedByUserId,
        },
      });

      if (dto.status === 'PAID') {
        const activeLoanIds: string[] = Array.isArray(snapshot.activeLoanIds)
          ? snapshot.activeLoanIds
          : [];
        if (activeLoanIds.length > 0) {
          await tx.hrmEmployeeLoanAdvance.updateMany({
            where: { id: { in: activeLoanIds } },
            data: { remainingBalance: 0, status: 'COMPLETED' },
          });
        }

        const unpaidBonusIds: string[] = Array.isArray(snapshot.unpaidBonusIds)
          ? snapshot.unpaidBonusIds
          : [];
        if (unpaidBonusIds.length > 0) {
          await tx.hrmBonusRecord.updateMany({
            where: { id: { in: unpaidBonusIds } },
            data: { status: 'PAID', paidDate: paymentDate },
          });
        }

        const lwd = existing.exitRecord.approvedLastDay || existing.exitRecord.requestedLastDay;
        await tx.hrmExitRecord.update({
          where: { id: existing.exitRecordId },
          data: { status: 'COMPLETED' },
        });

        await tx.hrmEmployee.update({
          where: { id: existing.employeeId },
          data: {
            status: existing.exitRecord.exitType === 'TERMINATION' ? 'TERMINATED' : 'RESIGNED',
            employmentStatusDetail:
              existing.exitRecord.exitType === 'TERMINATION' ? 'TERMINATED' : 'RESIGNED',
            exitDate: lwd,
            lastWorkingDate: lwd,
          },
        });
      }

      return updated;
    });

    await this.auditHelper.logAction({
      action: 'FNF_SETTLEMENT_FINALIZED',
      entityType: 'HrmFnfSettlement',
      entityId: finalized.id,
      entityName: finalized.settlementNumber,
      user: currentUser,
      workspaceId: finalized.workspaceId ?? undefined,
      details: { status: dto.status, paymentReference: dto.paymentReference },
    });

    return finalized;
  }
}
