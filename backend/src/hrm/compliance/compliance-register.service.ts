import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  CreateComplianceRecordDto,
  SyncComplianceRegisterDto,
  UpdateComplianceRecordDto,
} from './dto/compliance.dto';

const PT_APPLICABLE_STATES = new Map<string, { frequency: 'MONTHLY' | 'HALF_YEARLY'; note: string }>([
  ['Tamil Nadu', { frequency: 'HALF_YEARLY', note: 'Tamil Nadu Town Panchayats / Municipal PT Rules (H1 Sep 30, H2 Mar 31)' }],
  ['Maharashtra', { frequency: 'MONTHLY', note: 'Maharashtra State Tax on Professions Act (Monthly due end of month)' }],
  ['Karnataka', { frequency: 'MONTHLY', note: 'Karnataka Tax on Professions Act (Form 5A due 20th of next month)' }],
  ['Telangana', { frequency: 'MONTHLY', note: 'Telangana PT Act (Monthly due 10th of next month)' }],
  ['Andhra Pradesh', { frequency: 'MONTHLY', note: 'AP PT Act (Monthly due 10th of next month)' }],
  ['Gujarat', { frequency: 'MONTHLY', note: 'Gujarat PT Act (Monthly due 15th of next month)' }],
  ['West Bengal', { frequency: 'MONTHLY', note: 'WB State Tax on Professions Act (Monthly due 21st)' }],
  ['Madhya Pradesh', { frequency: 'MONTHLY', note: 'MP Vritti Kar Adhiniyam' }],
  ['Kerala', { frequency: 'HALF_YEARLY', note: 'Kerala Municipality PT (H1 Aug 31, H2 Feb 28)' }],
]);

const LWF_STATES = new Map<string, { frequency: 'MONTHLY' | 'HALF_YEARLY' | 'ANNUAL'; dueMonth: number; dueDay: number }>([
  ['Tamil Nadu', { frequency: 'ANNUAL', dueMonth: 1, dueDay: 31 }],
  ['Maharashtra', { frequency: 'HALF_YEARLY', dueMonth: 1, dueDay: 15 }],
  ['Karnataka', { frequency: 'ANNUAL', dueMonth: 1, dueDay: 15 }],
  ['Haryana', { frequency: 'MONTHLY', dueMonth: 0, dueDay: 15 }],
  ['Delhi', { frequency: 'HALF_YEARLY', dueMonth: 1, dueDay: 15 }],
  ['Gujarat', { frequency: 'HALF_YEARLY', dueMonth: 1, dueDay: 15 }],
  ['Telangana', { frequency: 'ANNUAL', dueMonth: 1, dueDay: 31 }],
]);

@Injectable()
export class HrmComplianceRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private workspaceFilter(user?: any) {
    if (!user?.activeWorkspaceId) return {};
    return { OR: [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }] };
  }

  private getIndianFy(month: number, year: number): string {
    return month >= 4
      ? `${year}-${String(year + 1).slice(-2)}`
      : `${year - 1}-${String(year).slice(-2)}`;
  }

  async syncComplianceRegister(dto: SyncComplianceRegisterDto, currentUser?: any) {
    const wsFilter = this.workspaceFilter(currentUser);
    const { month, year } = dto;
    const periodLabel = `${new Date(year, month - 1, 1).toLocaleString('en-IN', { month: 'short' })} ${year}`;
    const fy = this.getIndianFy(month, year);

    const [branches, employees, challans] = await Promise.all([
      this.prisma.hrmBranch.findMany({
        where: { isDeleted: false, ...(dto.branchId ? { id: dto.branchId } : {}), ...wsFilter },
      }),
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, status: { in: ['ACTIVE', 'ON_LEAVE'] }, ...wsFilter },
        select: { id: true, branchId: true, employmentCategory: true, esiApplicable: true, pfApplicable: true },
      }),
      this.prisma.hrmStatutoryChallan.findMany({
        where: { periodMonth: month, periodYear: year, ...wsFilter },
      }),
    ]);

    const orgActiveCount = employees.length;
    const hasContractWorkers = employees.some((e) => e.employmentCategory === 'CONTRACT');
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextMonthYear = month === 12 ? year + 1 : year;
    const nextMonth15 = new Date(nextMonthYear, nextMonth - 1, 15);
    const nextMonth7 = new Date(nextMonthYear, nextMonth - 1, 7);
    const nextMonth10 = new Date(nextMonthYear, nextMonth - 1, 10);

    const candidateObligations: Array<{
      complianceName: string;
      complianceCode: string;
      statutoryCategory: string;
      branchId?: string | null;
      state: string;
      establishmentType: string;
      frequency: string;
      periodLabel: string;
      dueDate: Date;
      amountPayable: number;
      applicabilityReason: string;
      linkedChallan?: any;
    }> = [];

    const epfChallan = challans.find((c) => c.statutoryCategory === 'EPF');
    const esiChallan = challans.find((c) => c.statutoryCategory === 'ESI');
    const tdsChallan = challans.find((c) => c.statutoryCategory === 'TDS');

    // 1. Central Monthly EPF / EPS / EDLI (applicable >= 20 employees OR any establishment with EPF code)
    const anyEpfCode = branches.some((b) => Boolean(b.epfEstablishmentCode));
    if (orgActiveCount >= 20 || anyEpfCode || employees.some((e) => e.pfApplicable)) {
      candidateObligations.push({
        complianceName: 'EPF / EPS / EDLI Monthly ECR & Remittance (A/c 1, 2, 10, 21, 22)',
        complianceCode: `EPF-${year}-${String(month).padStart(2, '0')}`,
        statutoryCategory: 'EPF',
        state: 'ALL',
        establishmentType: 'ALL',
        frequency: 'MONTHLY',
        periodLabel,
        dueDate: nextMonth15,
        amountPayable: epfChallan?.totalAmountPayable || 0,
        applicabilityReason: orgActiveCount >= 20
          ? `Mandatory EPF & MP Act coverage (${orgActiveCount} active employees >= 20 threshold)`
          : 'EPF coverage opted / Establishment code active on branch',
        linkedChallan: epfChallan,
      });
    }

    // 2. Monthly ESIC Contribution (>= 10 employees OR ESIC code configured)
    const anyEsiCode = branches.some((b) => Boolean(b.esicEmployerCode));
    if (orgActiveCount >= 10 || anyEsiCode || employees.some((e) => e.esiApplicable)) {
      candidateObligations.push({
        complianceName: 'ESIC Monthly Employer (3.25%) & Employee (0.75%) Contribution',
        complianceCode: `ESI-${year}-${String(month).padStart(2, '0')}`,
        statutoryCategory: 'ESI',
        state: 'ALL',
        establishmentType: 'ALL',
        frequency: 'MONTHLY',
        periodLabel,
        dueDate: nextMonth15,
        amountPayable: esiChallan?.totalAmountPayable || 0,
        applicabilityReason: orgActiveCount >= 10
          ? `ESI Act coverage (${orgActiveCount} active employees >= 10 threshold)`
          : 'ESIC registration active on establishment',
        linkedChallan: esiChallan,
      });
    }

    // 3. Income Tax TDS Monthly Challan (Sec 192 / ITNS 281 - due 7th) & Quarterly 24Q
    candidateObligations.push({
      complianceName: 'Income-tax Act 2025 Salary TDS Challan (ITNS 281)',
      complianceCode: `TDS-M-${year}-${String(month).padStart(2, '0')}`,
      statutoryCategory: 'TDS',
      state: 'ALL',
      establishmentType: 'ALL',
      frequency: 'MONTHLY',
      periodLabel,
      dueDate: nextMonth7,
      amountPayable: tdsChallan?.totalAmountPayable || 0,
      applicabilityReason: 'Mandatory for all TAN-holding employers deducting salary TDS',
      linkedChallan: tdsChallan,
    });

    const quarterEndMonths = new Map<number, { q: string; due: Date }>([
      [6, { q: 'Q1 (Apr-Jun)', due: new Date(year, 6, 31) }],
      [9, { q: 'Q2 (Jul-Sep)', due: new Date(year, 9, 31) }],
      [12, { q: 'Q3 (Oct-Dec)', due: new Date(year + 1, 0, 31) }],
      [3, { q: 'Q4 (Jan-Mar)', due: new Date(year, 4, 31) }],
    ]);
    const qInfo = quarterEndMonths.get(month);
    if (qInfo) {
      candidateObligations.push({
        complianceName: `Quarterly Salary TDS Return — Form 24Q (${qInfo.q})`,
        complianceCode: `TDS-24Q-${fy}-${qInfo.q.slice(0, 2)}`,
        statutoryCategory: 'TDS',
        state: 'ALL',
        establishmentType: 'ALL',
        frequency: 'QUARTERLY',
        periodLabel: `${qInfo.q} FY ${fy}`,
        dueDate: qInfo.due,
        amountPayable: 0,
        applicabilityReason: 'Quarterly TRACES Form 24Q e-TDS statement mandate',
      });
    }

    // 4. Wage Payment Compliance (Code on Wages Sec 17 - 7th/10th) & POSH Sec 21 (>= 10 staff)
    candidateObligations.push({
      complianceName: 'Timely Wage Payment & Digital Register Verification (Code on Wages)',
      complianceCode: `WAGE-REG-${year}-${String(month).padStart(2, '0')}`,
      statutoryCategory: 'WAGE_REGISTER',
      state: 'ALL',
      establishmentType: 'ALL',
      frequency: 'MONTHLY',
      periodLabel,
      dueDate: orgActiveCount < 1000 ? nextMonth7 : nextMonth10,
      amountPayable: 0,
      applicabilityReason: `Wage payment within ${orgActiveCount < 1000 ? '7th' : '10th'} of following month`,
    });

    if (orgActiveCount >= 10) {
      candidateObligations.push({
        complianceName: `POSH Act Section 21 Annual Internal Committee Return (CY ${year})`,
        complianceCode: `POSH-ANN-${year}`,
        statutoryCategory: 'POSH',
        state: 'ALL',
        establishmentType: 'ALL',
        frequency: 'ANNUAL',
        periodLabel: `CY ${year}`,
        dueDate: new Date(year + 1, 0, 31),
        amountPayable: 0,
        applicabilityReason: `POSH Act 2013 Section 4 & 21 mandatory for establishments with >= 10 employees (${orgActiveCount} staff)`,
      });
    }

    // 5. Branch-Specific State Obligations (PT, LWF, S&E, Factory, Contract Labour)
    const uniqueBranchStates = branches.length > 0 ? branches : [{ id: null, name: 'Default Branch', state: 'Tamil Nadu', establishmentType: 'SHOPS_AND_ESTABLISHMENT', ptRegistrationNumber: null, lwfRegistrationNumber: null } as any];

    for (const br of uniqueBranchStates) {
      const brCount = employees.filter((e) => e.branchId === br.id).length || orgActiveCount;
      const ptRule = PT_APPLICABLE_STATES.get(br.state);
      if (ptRule) {
        const ptChallan = challans.find((c) => c.statutoryCategory === 'PT' && (c.state === br.state || c.state === 'ALL'));
        const halfLabel = month >= 4 && month <= 9 ? `H1 (Apr-Sep) ${year}` : `H2 (Oct-Mar) FY ${fy}`;
        const isPtPeriod =
          ptRule.frequency === 'MONTHLY' || month === 9 || month === 3;
        if (isPtPeriod) {
          candidateObligations.push({
            complianceName: `Professional Tax (PT) Return & Remittance — ${br.state}`,
            complianceCode: `PT-${br.state.slice(0, 3).toUpperCase()}-${ptRule.frequency === 'HALF_YEARLY' ? halfLabel.slice(0, 2) : `${year}${String(month).padStart(2, '0')}`}-${br.id || 'HQ'}`,
            statutoryCategory: 'PT',
            branchId: br.id,
            state: br.state,
            establishmentType: br.establishmentType || 'ALL',
            frequency: ptRule.frequency,
            periodLabel: ptRule.frequency === 'HALF_YEARLY' ? halfLabel : periodLabel,
            dueDate:
              ptRule.frequency === 'HALF_YEARLY'
                ? month <= 9
                  ? new Date(year, 8, 30)
                  : new Date(month <= 3 ? year : year + 1, 2, 31)
                : new Date(nextMonthYear, nextMonth - 1, 20),
            amountPayable: ptChallan?.totalAmountPayable || 0,
            applicabilityReason: `${ptRule.note} (Branch: ${br.name})`,
            linkedChallan: ptChallan,
          });
        }
      }

      const lwfRule = LWF_STATES.get(br.state);
      if (lwfRule && (lwfRule.frequency === 'MONTHLY' || month === 12 || month === 6)) {
        const lwfChallan = challans.find((c) => c.statutoryCategory === 'LWF' && (c.state === br.state || c.state === 'ALL'));
        candidateObligations.push({
          complianceName: `Labour Welfare Fund (LWF) Remittance — ${br.state}`,
          complianceCode: `LWF-${br.state.slice(0, 3).toUpperCase()}-${year}-${month}-${br.id || 'HQ'}`,
          statutoryCategory: 'LWF',
          branchId: br.id,
          state: br.state,
          establishmentType: br.establishmentType || 'ALL',
          frequency: lwfRule.frequency,
          periodLabel: lwfRule.frequency === 'ANNUAL' ? `CY ${year}` : periodLabel,
          dueDate: lwfRule.dueMonth > 0 ? new Date(year + 1, lwfRule.dueMonth - 1, lwfRule.dueDay) : nextMonth15,
          amountPayable: lwfChallan?.totalAmountPayable || 0,
          applicabilityReason: `State LWF Board Act applicability in ${br.state} (${brCount} staff)`,
          linkedChallan: lwfChallan,
        });
      }

      if (br.establishmentType === 'SHOPS_AND_ESTABLISHMENT' || br.establishmentType === 'IT_ITES') {
        candidateObligations.push({
          complianceName: `Shops & Establishments Act Combined Register — ${br.state}`,
          complianceCode: `SE-${br.state.slice(0, 3).toUpperCase()}-${year}-${br.id || 'HQ'}`,
          statutoryCategory: 'SHOPS_ESTABLISHMENT',
          branchId: br.id,
          state: br.state,
          establishmentType: br.establishmentType,
          frequency: 'ANNUAL',
          periodLabel: `CY ${year}`,
          dueDate: new Date(year + 1, 0, 31),
          amountPayable: 0,
          applicabilityReason: `${br.state} Shops & Establishments Act (${br.establishmentType} at ${br.name})`,
        });
      }

      if (br.establishmentType === 'FACTORY') {
        candidateObligations.push({
          complianceName: `Factories Act / OSH Code Annual Form 21 Return — ${br.state}`,
          complianceCode: `FACT-${br.state.slice(0, 3).toUpperCase()}-${year}-${br.id || 'HQ'}`,
          statutoryCategory: 'FACTORY',
          branchId: br.id,
          state: br.state,
          establishmentType: 'FACTORY',
          frequency: 'ANNUAL',
          periodLabel: `CY ${year}`,
          dueDate: new Date(year + 1, 0, 31),
          amountPayable: 0,
          applicabilityReason: `Branch '${br.name}' registered under FACTORY establishment category`,
        });
      }

      if (br.establishmentType === 'CONTRACT_LABOUR' || hasContractWorkers) {
        candidateObligations.push({
          complianceName: `Contract Labour (CLRA) Form XXV Half-Yearly Return — ${br.state}`,
          complianceCode: `CLRA-${br.state.slice(0, 3).toUpperCase()}-${year}-H${month <= 6 ? 1 : 2}-${br.id || 'HQ'}`,
          statutoryCategory: 'CONTRACT_LABOUR',
          branchId: br.id,
          state: br.state,
          establishmentType: br.establishmentType || 'CONTRACT_LABOUR',
          frequency: 'HALF_YEARLY',
          periodLabel: `H${month <= 6 ? 1 : 2} ${year}`,
          dueDate: month <= 6 ? new Date(year, 6, 30) : new Date(year + 1, 0, 30),
          amountPayable: 0,
          applicabilityReason: hasContractWorkers
            ? 'Active CONTRACT employees detected on payroll roster'
            : `Branch '${br.name}' classified under CONTRACT_LABOUR`,
        });
      }
    }

    const now = new Date();
    const createdOrUpdated: any[] = [];

    for (const ob of candidateObligations) {
      const existing = await this.prisma.hrmComplianceRecord.findFirst({
        where: { complianceCode: ob.complianceCode },
      });

      const isChallanPaid = ob.linkedChallan?.paymentStatus === 'PAID';
      const defaultPaymentStatus = isChallanPaid
        ? 'PAID'
        : ob.dueDate < now
          ? 'OVERDUE'
          : 'PENDING';

      if (existing) {
        const updated = await this.prisma.hrmComplianceRecord.update({
          where: { id: existing.id },
          data: {
            amountPayable: ob.amountPayable > 0 ? ob.amountPayable : existing.amountPayable,
            challanId: ob.linkedChallan?.id ?? existing.challanId,
            challanNumber: ob.linkedChallan?.trrnOrChallanNumber ?? existing.challanNumber,
            paymentStatus:
              existing.paymentStatus === 'PAID'
                ? 'PAID'
                : isChallanPaid
                  ? 'PAID'
                  : existing.dueDate < now
                    ? 'OVERDUE'
                    : existing.paymentStatus,
          },
        });
        createdOrUpdated.push(updated);
      } else {
        const created = await this.prisma.hrmComplianceRecord.create({
          data: {
            complianceName: ob.complianceName,
            complianceCode: ob.complianceCode,
            statutoryCategory: ob.statutoryCategory,
            branchId: ob.branchId ?? null,
            state: ob.state,
            establishmentType: ob.establishmentType,
            frequency: ob.frequency,
            periodLabel: ob.periodLabel,
            dueDate: ob.dueDate,
            amountPayable: ob.amountPayable,
            paymentStatus: defaultPaymentStatus,
            filingStatus: isChallanPaid ? 'ACKNOWLEDGED' : 'PENDING',
            challanId: ob.linkedChallan?.id ?? null,
            challanNumber: ob.linkedChallan?.trrnOrChallanNumber ?? null,
            applicabilityReason: ob.applicabilityReason,
            history: [{ action: 'AUTO_GENERATED', at: now.toISOString(), by: currentUser?.email || 'SYSTEM' }],
            workspaceId: currentUser?.activeWorkspaceId ?? null,
          },
        });
        createdOrUpdated.push(created);
      }
    }

    await this.auditHelper.logAction({
      action: 'COMPLIANCE_REGISTER_SYNCED',
      entityType: 'HrmComplianceRecord',
      user: currentUser,
      details: { month, year, count: createdOrUpdated.length },
    });

    return {
      message: `Synchronized ${createdOrUpdated.length} applicable statutory compliance obligations for ${periodLabel}`,
      count: createdOrUpdated.length,
      data: createdOrUpdated,
    };
  }

  async listComplianceRecords(query?: any, currentUser?: any) {
    const where: any = { ...this.workspaceFilter(currentUser) };
    if (query?.statutoryCategory && query.statutoryCategory !== 'ALL') {
      where.statutoryCategory = query.statutoryCategory;
    }
    if (query?.state && query.state !== 'ALL') where.state = query.state;
    if (query?.frequency && query.frequency !== 'ALL') where.frequency = query.frequency;
    if (query?.paymentStatus && query.paymentStatus !== 'ALL') {
      where.paymentStatus = query.paymentStatus;
    }
    if (query?.branchId) where.branchId = query.branchId;

    const rows = await this.prisma.hrmComplianceRecord.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, state: true, establishmentType: true } },
        challan: { select: { id: true, trrnOrChallanNumber: true, paymentStatus: true, totalAmountPayable: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { statutoryCategory: 'asc' }],
    });

    const now = new Date();
    const in7Days = new Date(now);
    in7Days.setDate(in7Days.getDate() + 7);

    const overdueCount = rows.filter(
      (r) => r.paymentStatus === 'OVERDUE' || (r.paymentStatus === 'PENDING' && new Date(r.dueDate) < now),
    ).length;

    return {
      data: rows,
      summary: {
        total: rows.length,
        paidCount: rows.filter((r) => r.paymentStatus === 'PAID').length,
        pendingCount: rows.filter((r) => r.paymentStatus === 'PENDING').length,
        overdueCount,
        filedCount: rows.filter((r) => r.filingStatus === 'FILED' || r.filingStatus === 'ACKNOWLEDGED').length,
        upcoming7DaysCount: rows.filter(
          (r) => r.paymentStatus === 'PENDING' && new Date(r.dueDate) >= now && new Date(r.dueDate) <= in7Days,
        ).length,
        totalAmountPayable: rows
          .filter((r) => r.paymentStatus !== 'PAID')
          .reduce((s, r) => s + Number(r.amountPayable || 0), 0),
      },
    };
  }

  async createComplianceRecord(dto: CreateComplianceRecordDto, currentUser?: any) {
    const dueDate = new Date(dto.dueDate);
    const created = await this.prisma.hrmComplianceRecord.create({
      data: {
        complianceName: dto.complianceName,
        complianceCode: dto.complianceCode,
        statutoryCategory: dto.statutoryCategory,
        branchId: dto.branchId ?? null,
        state: dto.state || 'ALL',
        establishmentType: dto.establishmentType || 'ALL',
        frequency: dto.frequency,
        periodLabel: dto.periodLabel,
        dueDate,
        responsiblePersonName: dto.responsiblePersonName ?? null,
        amountPayable: dto.amountPayable ?? 0,
        paymentStatus: dueDate < new Date() ? 'OVERDUE' : 'PENDING',
        filingStatus: 'PENDING',
        applicabilityReason: dto.applicabilityReason ?? 'Configured by Compliance Administrator',
        history: [{ action: 'CREATED', at: new Date().toISOString(), by: currentUser?.email || 'ADMIN' }],
        workspaceId: currentUser?.activeWorkspaceId ?? null,
      },
    });
    return created;
  }

  async updateComplianceRecord(id: string, dto: UpdateComplianceRecordDto, currentUser?: any) {
    const existing = await this.prisma.hrmComplianceRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Compliance record not found');

    const prevHistory = Array.isArray(existing.history) ? existing.history : [];
    const newHistory = [
      ...prevHistory,
      {
        action: 'STATUS_UPDATED',
        at: new Date().toISOString(),
        by: currentUser?.email || 'USER',
        paymentStatus: dto.paymentStatus || existing.paymentStatus,
        filingStatus: dto.filingStatus || existing.filingStatus,
        remarks: dto.remarks || null,
      },
    ];

    const updated = await this.prisma.hrmComplianceRecord.update({
      where: { id },
      data: {
        paymentStatus: dto.paymentStatus ?? existing.paymentStatus,
        filingStatus: dto.filingStatus ?? existing.filingStatus,
        amountPayable: dto.amountPayable !== undefined ? dto.amountPayable : existing.amountPayable,
        challanNumber: dto.challanNumber ?? existing.challanNumber,
        acknowledgementNumber: dto.acknowledgementNumber ?? existing.acknowledgementNumber,
        supportingDocuments: dto.supportingDocuments ?? existing.supportingDocuments,
        responsiblePersonName: dto.responsiblePersonName ?? existing.responsiblePersonName,
        history: newHistory,
      },
    });

    await this.auditHelper.logAction({
      action: 'COMPLIANCE_RECORD_UPDATED',
      entityType: 'HrmComplianceRecord',
      entityId: updated.id,
      entityName: updated.complianceCode,
      user: currentUser,
      details: {
        paymentStatus: updated.paymentStatus,
        filingStatus: updated.filingStatus,
        challanNumber: updated.challanNumber,
      },
    });

    return updated;
  }
}
