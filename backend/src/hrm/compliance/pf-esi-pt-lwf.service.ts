import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import { roundRupees } from '../common/indian-payroll-calculator';
import { GenerateChallanDto, RecordChallanPaymentDto } from './dto/compliance.dto';

@Injectable()
export class HrmStatutoryContribService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private defaultDueDate(category: string, month: number, year: number): Date {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    if (category === 'TDS') {
      const day = month === 3 ? 30 : 7;
      return new Date(Date.UTC(nextYear, nextMonth - 1, day, 23, 59, 59));
    }
    if (category === 'PT') {
      return new Date(Date.UTC(nextYear, nextMonth - 1, 20, 23, 59, 59));
    }
    // EPF ECR & ESIC Challan: 15th of following month
    return new Date(Date.UTC(nextYear, nextMonth - 1, 15, 23, 59, 59));
  }

  // ==================== EPF / EPS / EDLI + ECR EXPORT ====================

  async getPfLedger(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.month) where.month = Number(query.month);
    if (query?.year) where.year = Number(query.year);
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const records = await this.prisma.hrmPfRecord.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            pfMemberId: true,
            branch: { select: { name: true, state: true } },
          },
        },
        challan: {
          select: {
            id: true,
            trrnOrChallanNumber: true,
            paymentStatus: true,
            filingStatus: true,
          },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { employee: { employeeNumber: 'asc' } }],
    });

    const formatted = records.map((r) => ({
      ...r,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
      employeeNumber: r.employee.employeeNumber,
      branchName: r.employee.branch?.name || null,
      totalRemittance: roundRupees(
        r.eeEpf12 + r.vpfAmount + r.erEpfShare + r.erEpsShare + r.erEdli05 + r.erAdminCharges,
      ),
    }));

    const summary = {
      memberCount: formatted.length,
      totalEeEpf: formatted.reduce((s, r) => s + r.eeEpf12, 0),
      totalVpf: formatted.reduce((s, r) => s + r.vpfAmount, 0),
      totalErEpf: formatted.reduce((s, r) => s + r.erEpfShare, 0),
      totalErEps: formatted.reduce((s, r) => s + r.erEpsShare, 0),
      totalEdliAndAdmin: formatted.reduce((s, r) => s + r.erEdli05 + r.erAdminCharges, 0),
      grandTotalPayable: formatted.reduce((s, r) => s + r.totalRemittance, 0),
    };

    return { data: formatted, summary, meta: { total: formatted.length } };
  }

  /**
   * Prepares official EPFO Unified Portal ECR v2 (#~# delimiter) content for download/upload.
   * Explicitly marks output as portal upload preparation (not filed return).
   */
  async exportEpfoEcr(month: number, year: number, branchId?: string, currentUser?: any) {
    if (!month || !year) throw new BadRequestException('month and year are required for ECR export');

    const records = await this.prisma.hrmPfRecord.findMany({
      where: {
        month,
        year,
        ...(branchId ? { employee: { branchId } } : {}),
        ...(currentUser?.activeWorkspaceId
          ? { OR: [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }] }
          : {}),
      },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstName: true,
            lastName: true,
            uanNumber: true,
          },
        },
      },
      orderBy: { employee: { employeeNumber: 'asc' } },
    });

    const validationWarnings: string[] = [];
    const lines: string[] = [];

    for (const r of records) {
      const uan = (r.uanNumber || r.employee.uanNumber || '').trim();
      const memberName = `${r.employee.firstName} ${r.employee.lastName}`.trim().toUpperCase();
      if (!uan || !/^\d{12}$/.test(uan)) {
        validationWarnings.push(
          `${r.employee.employeeNumber} (${memberName}): Missing or invalid 12-digit UAN`,
        );
      }

      // EPFO ECR 2.0 format: UAN#~#MemberName#~#GrossWages#~#EPFWages#~#EPSWages#~#EDLIWages#~#EE_Share#~#EPS_Share#~#ER_EPF_Diff#~#NCP_Days#~#RefundAdvances
      const row = [
        uan || 'MISSING_UAN',
        memberName,
        roundRupees(r.grossWages),
        roundRupees(r.pfWages),
        roundRupees(r.epsWages),
        roundRupees(r.edliWages),
        roundRupees(r.eeEpf12 + r.vpfAmount),
        roundRupees(r.erEpsShare),
        roundRupees(r.erEpfShare),
        Math.round(r.ncpDays || 0),
        roundRupees(r.refundAdvance || 0),
      ].join('#~#');
      lines.push(row);
    }

    return {
      month,
      year,
      format: 'EPFO_ECR_DELIMITED_TEXT',
      delimiter: '#~#',
      disclaimer:
        'Prepared ECR file for upload to EPFO Unified Employer Portal (unifiedportal-emp.epfindia.gov.in). Generating this export does not submit or file a statutory return.',
      recordCount: records.length,
      validationWarnings,
      totals: {
        eeShare: records.reduce((s, r) => s + r.eeEpf12 + r.vpfAmount, 0),
        epsShare: records.reduce((s, r) => s + r.erEpsShare, 0),
        erEpfDiff: records.reduce((s, r) => s + r.erEpfShare, 0),
        edliAndAdmin: records.reduce((s, r) => s + r.erEdli05 + r.erAdminCharges, 0),
      },
      filename: `EPFO_ECR_${year}_${String(month).padStart(2, '0')}.txt`,
      ecrContent: lines.join('\n'),
    };
  }

  // ==================== ESIC CONTRIBUTION REGISTER ====================

  async getEsiLedger(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.month) where.month = Number(query.month);
    if (query?.year) where.year = Number(query.year);
    if (query?.contributionPeriod) where.contributionPeriod = query.contributionPeriod;
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const records = await this.prisma.hrmEsiRecord.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            esiIpNumber: true,
            esiDispensary: true,
            nominees: { select: { id: true, name: true, relationship: true } },
            branch: { select: { name: true, state: true } },
          },
        },
        challan: { select: { id: true, trrnOrChallanNumber: true, paymentStatus: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { employee: { employeeNumber: 'asc' } }],
    });

    const formatted = records.map((r) => ({
      ...r,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
      employeeNumber: r.employee.employeeNumber,
      esiDispensary: r.employee.esiDispensary || null,
      dependentsCount: r.employee.nominees?.length || 0,
      branchName: r.employee.branch?.name || null,
    }));

    const summary = {
      coveredCount: formatted.length,
      continuationBenefitCount: formatted.filter((r) => r.isContinuationBenefit).length,
      pwdCeilingCount: formatted.filter((r) => r.isPwdCeilingApplied).length,
      totalEeEsi: formatted.reduce((s, r) => s + r.eeEsi, 0),
      totalErEsi: formatted.reduce((s, r) => s + r.erEsi, 0),
      totalEsiPayable: formatted.reduce((s, r) => s + r.totalEsi, 0),
    };

    return { data: formatted, summary, meta: { total: formatted.length } };
  }

  // ==================== PROFESSIONAL TAX (STATE-WISE) ====================

  async getPtLedger(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.month) where.month = Number(query.month);
    if (query?.year) where.year = Number(query.year);
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const records = await this.prisma.hrmPtRecord.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true, gender: true } },
        branch: { select: { id: true, name: true, ptRegistrationNumber: true } },
        challan: { select: { id: true, trrnOrChallanNumber: true, paymentStatus: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { state: 'asc' }],
    });

    const formatted = records.map((r) => ({
      ...r,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
      employeeNumber: r.employee.employeeNumber,
      branchName: r.branch?.name || null,
      ptRegNumber: r.branch?.ptRegistrationNumber || null,
    }));

    const stateRules = await this.statutoryRules.findAll(
      { statutoryCategory: 'PT', activeOnly: 'true' },
      currentUser,
    );

    const byState: Record<string, { state: string; employees: number; exempt: number; totalPt: number }> = {};
    for (const r of formatted) {
      if (!byState[r.state]) {
        byState[r.state] = { state: r.state, employees: 0, exempt: 0, totalPt: 0 };
      }
      byState[r.state].employees += 1;
      if (r.isExempt) byState[r.state].exempt += 1;
      byState[r.state].totalPt += r.ptAmount;
    }

    return {
      data: formatted,
      stateBreakdown: Object.values(byState),
      configuredStateSlabs: stateRules.data,
      totalPtPayable: formatted.reduce((s, r) => s + r.ptAmount, 0),
      meta: { total: formatted.length },
    };
  }

  // ==================== LABOUR WELFARE FUND (STATE-WISE) ====================

  async getLwfLedger(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.month) where.month = Number(query.month);
    if (query?.year) where.year = Number(query.year);
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const records = await this.prisma.hrmLwfRecord.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
        branch: { select: { id: true, name: true, lwfRegistrationNumber: true } },
        challan: { select: { id: true, trrnOrChallanNumber: true, paymentStatus: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { state: 'asc' }],
    });

    const formatted = records.map((r) => ({
      ...r,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
      employeeNumber: r.employee.employeeNumber,
      branchName: r.branch?.name || null,
      lwfRegNumber: r.branch?.lwfRegistrationNumber || null,
    }));

    const lwfRules = await this.statutoryRules.findAll(
      { statutoryCategory: 'LWF', activeOnly: 'true' },
      currentUser,
    );

    return {
      data: formatted,
      configuredStateRules: lwfRules.data,
      summary: {
        totalEeLwf: formatted.reduce((s, r) => s + r.eeLwf, 0),
        totalErLwf: formatted.reduce((s, r) => s + r.erLwf, 0),
        totalLwfPayable: formatted.reduce((s, r) => s + r.totalLwf, 0),
      },
      meta: { total: formatted.length },
    };
  }

  // ==================== CHALLANS, RECONCILIATION & PAYMENT TRACKING ====================

  async listChallans(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.statutoryCategory && query.statutoryCategory !== 'ALL') {
      where.statutoryCategory = query.statutoryCategory;
    }
    if (query?.paymentStatus && query.paymentStatus !== 'ALL') {
      where.paymentStatus = query.paymentStatus;
    }
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const challans = await this.prisma.hrmStatutoryChallan.findMany({
      where,
      include: { branch: { select: { id: true, name: true, state: true } } },
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }, { dueDate: 'asc' }],
    });

    const now = Date.now();
    const formatted = challans.map((c) => {
      const daysToDue = Math.ceil((c.dueDate.getTime() - now) / (1000 * 60 * 60 * 24));
      const isOverdue = c.paymentStatus !== 'PAID' && daysToDue < 0;
      return {
        ...c,
        branchName: c.branch?.name || 'All Branches',
        daysToDue,
        isOverdue,
      };
    });

    return { data: formatted, meta: { total: formatted.length } };
  }

  async generateChallan(dto: GenerateChallanDto, user?: any) {
    const month = dto.periodMonth;
    const year = dto.periodYear;
    const state = dto.state || 'ALL';
    const dueDate = dto.dueDate
      ? new Date(dto.dueDate)
      : this.defaultDueDate(dto.statutoryCategory, month, year);

    const fyStart = month >= 4 ? year : year - 1;
    const financialYear = `${fyStart}-${String(fyStart + 1).slice(2)}`;
    const quarter =
      month >= 4 && month <= 6 ? 'Q1' : month >= 7 && month <= 9 ? 'Q2' : month >= 10 && month <= 12 ? 'Q3' : 'Q4';

    let employeeShareAmount = 0;
    let employerShareAmount = 0;
    let adminChargesAmount = 0;
    let recordIds: string[] = [];

    if (dto.statutoryCategory === 'EPF') {
      const rows = await this.prisma.hrmPfRecord.findMany({
        where: { month, year, challanId: null, ...(dto.branchId ? { employee: { branchId: dto.branchId } } : {}) },
      });
      if (rows.length === 0) throw new BadRequestException(`No un-linked EPF records found for ${month}/${year}`);
      recordIds = rows.map((r) => r.id);
      employeeShareAmount = rows.reduce((s, r) => s + r.eeEpf12 + r.vpfAmount, 0);
      employerShareAmount = rows.reduce((s, r) => s + r.erEpfShare + r.erEpsShare, 0);
      adminChargesAmount = rows.reduce((s, r) => s + r.erEdli05 + r.erAdminCharges, 0);
    } else if (dto.statutoryCategory === 'ESI') {
      const rows = await this.prisma.hrmEsiRecord.findMany({
        where: { month, year, challanId: null, ...(dto.branchId ? { employee: { branchId: dto.branchId } } : {}) },
      });
      if (rows.length === 0) throw new BadRequestException(`No un-linked ESIC records found for ${month}/${year}`);
      recordIds = rows.map((r) => r.id);
      employeeShareAmount = rows.reduce((s, r) => s + r.eeEsi, 0);
      employerShareAmount = rows.reduce((s, r) => s + r.erEsi, 0);
    } else if (dto.statutoryCategory === 'PT') {
      const rows = await this.prisma.hrmPtRecord.findMany({
        where: {
          month,
          year,
          challanId: null,
          ...(state !== 'ALL' ? { state } : {}),
          ...(dto.branchId ? { branchId: dto.branchId } : {}),
        },
      });
      if (rows.length === 0) throw new BadRequestException(`No un-linked PT records found for ${month}/${year}`);
      recordIds = rows.map((r) => r.id);
      employeeShareAmount = rows.reduce((s, r) => s + r.ptAmount, 0);
    } else if (dto.statutoryCategory === 'LWF') {
      const rows = await this.prisma.hrmLwfRecord.findMany({
        where: {
          month,
          year,
          challanId: null,
          ...(state !== 'ALL' ? { state } : {}),
          ...(dto.branchId ? { branchId: dto.branchId } : {}),
        },
      });
      if (rows.length === 0) throw new BadRequestException(`No un-linked LWF records found for ${month}/${year}`);
      recordIds = rows.map((r) => r.id);
      employeeShareAmount = rows.reduce((s, r) => s + r.eeLwf, 0);
      employerShareAmount = rows.reduce((s, r) => s + r.erLwf, 0);
    } else if (dto.statutoryCategory === 'TDS') {
      const rows = await this.prisma.hrmTaxCalculation.findMany({
        where: { month, year, ...(dto.branchId ? { employee: { branchId: dto.branchId } } : {}) },
      });
      if (rows.length === 0) throw new BadRequestException(`No TDS calculations found for ${month}/${year}`);
      employeeShareAmount = rows.reduce((s, r) => s + r.monthlyTds, 0);
    }

    const interest = roundRupees(dto.interestOrPenaltyAmount || 0);
    const totalAmountPayable = roundRupees(
      employeeShareAmount + employerShareAmount + adminChargesAmount + interest,
    );

    const formMap: Record<string, string> = {
      EPF: 'ECR',
      ESI: 'ESIC_CHALLAN',
      PT: 'PT_RETURN',
      LWF: 'LWF_RETURN',
      TDS: 'FORM_24Q',
    };

    const challan = await this.prisma.$transaction(async (tx) => {
      const ch = await tx.hrmStatutoryChallan.create({
        data: {
          statutoryCategory: dto.statutoryCategory,
          branchId: dto.branchId || null,
          state,
          periodMonth: month,
          periodYear: year,
          financialYear,
          quarter,
          returnFormType: dto.returnFormType || formMap[dto.statutoryCategory],
          employeeShareAmount: roundRupees(employeeShareAmount),
          employerShareAmount: roundRupees(employerShareAmount),
          adminChargesAmount: roundRupees(adminChargesAmount),
          interestOrPenaltyAmount: interest,
          totalAmountPayable,
          dueDate,
          paymentStatus: totalAmountPayable === 0 ? 'PAID' : 'PENDING',
          filingStatus: 'PREPARED',
          exportFormatNote:
            'Challan calculation prepared from HRMS payroll ledger. Upload/submit via official government portal and update TRRN / Acknowledgement No.',
          createdByUserId: user?.id ?? null,
          workspaceId: user?.activeWorkspaceId ?? null,
        },
      });

      if (dto.statutoryCategory === 'EPF' && recordIds.length) {
        await tx.hrmPfRecord.updateMany({ where: { id: { in: recordIds } }, data: { challanId: ch.id } });
      } else if (dto.statutoryCategory === 'ESI' && recordIds.length) {
        await tx.hrmEsiRecord.updateMany({ where: { id: { in: recordIds } }, data: { challanId: ch.id } });
      } else if (dto.statutoryCategory === 'PT' && recordIds.length) {
        await tx.hrmPtRecord.updateMany({ where: { id: { in: recordIds } }, data: { challanId: ch.id } });
      } else if (dto.statutoryCategory === 'LWF' && recordIds.length) {
        await tx.hrmLwfRecord.updateMany({ where: { id: { in: recordIds } }, data: { challanId: ch.id } });
      }

      // Sync corresponding entry in Compliance Dashboard table (`HrmComplianceRecord`)
      await tx.hrmComplianceRecord.create({
        data: {
          complianceName: `${dto.statutoryCategory} Monthly Challan & Return (${month}/${year})`,
          complianceCode: `${dto.statutoryCategory}-${year}-${String(month).padStart(2, '0')}`,
          statutoryCategory: dto.statutoryCategory,
          branchId: dto.branchId || null,
          state,
          frequency: 'MONTHLY',
          periodLabel: `${month}/${year}`,
          dueDate,
          responsibleUserId: user?.id ?? null,
          responsiblePersonName: user?.name || user?.email || 'Compliance Officer',
          amountPayable: totalAmountPayable,
          paymentStatus: ch.paymentStatus,
          filingStatus: 'PREPARED',
          challanId: ch.id,
          workspaceId: ch.workspaceId,
        },
      });

      return ch;
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HrmStatutoryChallan',
      entityId: challan.id,
      entityName: `${dto.statutoryCategory} ${month}/${year} ₹${totalAmountPayable}`,
      user,
    });

    return challan;
  }

  async recordChallanPayment(id: string, dto: RecordChallanPaymentDto, user?: any) {
    const existing = await this.prisma.hrmStatutoryChallan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Statutory challan ${id} not found`);

    const paidDate = dto.paidDate ? new Date(dto.paidDate) : new Date();
    const filedDate = dto.filedDate ? new Date(dto.filedDate) : paidDate;
    const payStatus =
      dto.paymentStatus ||
      (dto.totalAmountPaid >= existing.totalAmountPayable ? 'PAID' : 'PARTIAL');
    const fileStatus = dto.filingStatus || 'FILED';

    const updated = await this.prisma.$transaction(async (tx) => {
      const ch = await tx.hrmStatutoryChallan.update({
        where: { id },
        data: {
          trrnOrChallanNumber: dto.trrnOrChallanNumber,
          bsrCode: dto.bsrCode ?? existing.bsrCode,
          acknowledgementNumber: dto.acknowledgementNumber ?? existing.acknowledgementNumber,
          totalAmountPaid: roundRupees(dto.totalAmountPaid),
          paidDate,
          filedDate,
          paymentStatus: payStatus,
          filingStatus: fileStatus,
        },
      });

      await tx.hrmComplianceRecord.updateMany({
        where: { challanId: id },
        data: {
          challanNumber: dto.trrnOrChallanNumber,
          acknowledgementNumber: dto.acknowledgementNumber || null,
          paymentStatus: payStatus,
          filingStatus: fileStatus,
        },
      });

      return ch;
    });

    await this.auditHelper.logAction({
      action: 'PAYMENT_RECORDED',
      entityType: 'HrmStatutoryChallan',
      entityId: id,
      entityName: `${existing.statutoryCategory} TRRN/Challan ${dto.trrnOrChallanNumber}`,
      user,
    });

    return updated;
  }
}
