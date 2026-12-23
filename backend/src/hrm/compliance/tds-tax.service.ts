import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import { HrmStatutoryRulesService } from '../statutory-rules/statutory-rules.service';
import { isSelfServiceOnlyRole } from '../common/hrm-rbac';
import { computeAnnualAndMonthlyTax, roundRupees } from '../common/indian-payroll-calculator';
import { UpsertTaxDeclarationDto, VerifyTaxDeclarationDto } from './dto/compliance.dto';

@Injectable()
export class HrmTaxTdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statutoryRules: HrmStatutoryRulesService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private async resolveEmployee(ref?: string, currentUser?: any) {
    if (ref) {
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, OR: [{ id: ref }, { employeeNumber: ref }] },
        include: {
          branch: true,
          designation: true,
          salaryStructures: { where: { isActive: true }, orderBy: { effectiveFrom: 'desc' }, take: 1 },
        },
      });
      if (!emp) throw new NotFoundException(`Employee ${ref} not found`);
      return emp;
    }
    if (currentUser?.id) {
      const emp = await this.prisma.hrmEmployee.findFirst({
        where: { isDeleted: false, OR: [{ userId: currentUser.id }, { email: currentUser.email }] },
        include: {
          branch: true,
          designation: true,
          salaryStructures: { where: { isActive: true }, orderBy: { effectiveFrom: 'desc' }, take: 1 },
        },
      });
      if (emp) return emp;
    }
    throw new BadRequestException('Valid employeeId is required');
  }

  private getFyStartYear(financialYear: string): number {
    const m = String(financialYear || '').match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : new Date().getFullYear();
  }

  async listDeclarations(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.financialYear) where.financialYear = query.financialYear;
    if (query?.proofStatus && query.proofStatus !== 'ALL') where.proofStatus = query.proofStatus;
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { isDeleted: false, OR: orConds } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const items = await this.prisma.hrmTaxDeclaration.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstName: true, lastName: true, salary: true },
        },
      },
      orderBy: [{ financialYear: 'desc' }, { updatedAt: 'desc' }],
    });

    return {
      data: items.map((d) => ({
        ...d,
        employeeName: `${d.employee.firstName} ${d.employee.lastName}`.trim(),
        employeeNumber: d.employee.employeeNumber,
      })),
      meta: { total: items.length },
    };
  }

  async upsertDeclaration(dto: UpsertTaxDeclarationDto, currentUser?: any) {
    const emp = await this.resolveEmployee(dto.employeeId, currentUser);

    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      emp.userId !== currentUser.id &&
      emp.email !== currentUser.email
    ) {
      throw new ForbiddenException('Employees may submit declarations only for themselves');
    }

    const saved = await this.prisma.hrmTaxDeclaration.upsert({
      where: {
        employeeId_financialYear: { employeeId: emp.id, financialYear: dto.financialYear },
      },
      update: {
        regime: dto.regime,
        panMasked: emp.panMasked || null,
        hraRentPaidAnnual: dto.hraRentPaidAnnual ?? 0,
        landlordName: dto.landlordName || null,
        landlordPan: dto.landlordPan ? dto.landlordPan.toUpperCase() : null,
        isMetroCity: Boolean(dto.isMetroCity),
        sec80CAmount: dto.sec80CAmount ?? 0,
        sec80DAmount: dto.sec80DAmount ?? 0,
        sec80CCD1BAmount: dto.sec80CCD1BAmount ?? 0,
        homeLoanInterestSec24: dto.homeLoanInterestSec24 ?? 0,
        otherIncome: dto.otherIncome ?? 0,
        previousEmployerGross: dto.previousEmployerGross ?? 0,
        previousEmployerTds: dto.previousEmployerTds ?? 0,
        proofStatus: dto.proofStatus || 'SUBMITTED',
      },
      create: {
        employeeId: emp.id,
        financialYear: dto.financialYear,
        regime: dto.regime,
        panMasked: emp.panMasked || null,
        hraRentPaidAnnual: dto.hraRentPaidAnnual ?? 0,
        landlordName: dto.landlordName || null,
        landlordPan: dto.landlordPan ? dto.landlordPan.toUpperCase() : null,
        isMetroCity: Boolean(dto.isMetroCity),
        sec80CAmount: dto.sec80CAmount ?? 0,
        sec80DAmount: dto.sec80DAmount ?? 0,
        sec80CCD1BAmount: dto.sec80CCD1BAmount ?? 0,
        homeLoanInterestSec24: dto.homeLoanInterestSec24 ?? 0,
        otherIncome: dto.otherIncome ?? 0,
        previousEmployerGross: dto.previousEmployerGross ?? 0,
        previousEmployerTds: dto.previousEmployerTds ?? 0,
        proofStatus: dto.proofStatus || 'SUBMITTED',
        workspaceId: currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
    });

    await this.prisma.hrmEmployee.update({
      where: { id: emp.id },
      data: { taxRegimePreference: dto.regime },
    });

    const comparison = await this.previewTaxComparison(emp.id, dto.financialYear, currentUser);

    await this.auditHelper.logAction({
      action: 'UPSERT',
      entityType: 'HrmTaxDeclaration',
      entityId: saved.id,
      entityName: `${emp.employeeNumber} ${dto.financialYear} (${dto.regime})`,
      user: currentUser,
    });

    return { declaration: saved, comparison };
  }

  async verifyDeclaration(id: string, dto: VerifyTaxDeclarationDto, currentUser?: any) {
    const existing = await this.prisma.hrmTaxDeclaration.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Tax declaration ${id} not found`);

    const updated = await this.prisma.hrmTaxDeclaration.update({
      where: { id },
      data: {
        proofStatus: dto.status,
        verifiedBy: currentUser?.email || currentUser?.name || 'Tax Admin',
        verifiedAt: new Date(),
        declarationJson: { ...(existing.declarationJson as any), verifierRemarks: dto.remarks || null },
      },
    });

    await this.auditHelper.logAction({
      action: dto.status,
      entityType: 'HrmTaxDeclaration',
      entityId: id,
      user: currentUser,
    });

    return updated;
  }

  async previewTaxComparison(employeeId: string, financialYear: string, currentUser?: any) {
    const emp = await this.resolveEmployee(employeeId, currentUser);
    const fyStart = this.getFyStartYear(financialYear);
    const asOfDate = new Date(Date.UTC(fyStart, 3, 15)).toISOString();

    const [decl, newRule, oldRule] = await Promise.all([
      this.prisma.hrmTaxDeclaration.findUnique({
        where: { employeeId_financialYear: { employeeId: emp.id, financialYear } },
      }),
      this.statutoryRules.resolveRule(
        { statutoryCategory: 'TDS_SLAB', employeeCategory: 'NEW_REGIME', financialYear, asOfDate },
        emp.workspaceId || undefined,
      ),
      this.statutoryRules.resolveRule(
        { statutoryCategory: 'TDS_SLAB', employeeCategory: 'OLD_REGIME', financialYear, asOfDate },
        emp.workspaceId || undefined,
      ),
    ]);

    const activeStruct = emp.salaryStructures?.[0];
    const projectedAnnualGross = activeStruct
      ? roundRupees(activeStruct.grossSalary * 12)
      : roundRupees((emp.salary || 0) * 0.9);
    const annualBasic = activeStruct ? (activeStruct.basicPay + activeStruct.daPay) * 12 : projectedAnnualGross * 0.5;
    const annualHra = activeStruct ? activeStruct.hraPay * 12 : annualBasic * 0.4;

    let hraExemption = 0;
    if (decl && decl.hraRentPaidAnnual > 0) {
      const metroPct = decl.isMetroCity ? 0.5 : 0.4;
      hraExemption = Math.max(
        0,
        Math.min(annualHra, decl.hraRentPaidAnnual - 0.1 * annualBasic, metroPct * annualBasic),
      );
    }

    const empAge = emp.dateOfBirth
      ? Math.floor((Date.now() - emp.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24 * 365.25))
      : 30;

    const newRegime = computeAnnualAndMonthlyTax(
      {
        projectedAnnualGross,
        regime: 'NEW',
        age: empAge,
        otherIncome: decl?.otherIncome || 0,
        previousEmployerGross: decl?.previousEmployerGross || 0,
        previousEmployerTds: decl?.previousEmployerTds || 0,
      },
      newRule,
    );

    const oldRegime = computeAnnualAndMonthlyTax(
      {
        projectedAnnualGross,
        regime: 'OLD',
        age: empAge,
        hraExemption,
        sec80C: decl?.sec80CAmount || 0,
        sec80D: decl?.sec80DAmount || 0,
        sec80CCD1B: decl?.sec80CCD1BAmount || 0,
        homeLoanInterestSec24: decl?.homeLoanInterestSec24 || 0,
        otherIncome: decl?.otherIncome || 0,
        previousEmployerGross: decl?.previousEmployerGross || 0,
        previousEmployerTds: decl?.previousEmployerTds || 0,
      },
      oldRule,
    );

    const recommendedRegime =
      newRegime.annualTaxLiability <= oldRegime.annualTaxLiability ? 'NEW' : 'OLD';
    const taxSavings = Math.abs(
      newRegime.annualTaxLiability - oldRegime.annualTaxLiability,
    );

    return {
      employeeId: emp.id,
      employeeNumber: emp.employeeNumber,
      employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
      financialYear,
      projectedAnnualGross,
      newRegime,
      oldRegime,
      recommendedRegime,
      taxSavings,
    };
  }

  async listTaxCalculations(query?: any, currentUser?: any) {
    const where: any = {};
    if (query?.financialYear) where.financialYear = query.financialYear;
    if (query?.month) where.month = Number(query.month);
    if (query?.year) where.year = Number(query.year);
    if (query?.quarter) where.quarter = query.quarter;
    if (query?.employeeId) where.employeeId = query.employeeId;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      const uid = currentUser.userId || currentUser.id;
      const orConds: any[] = [];
      if (uid) orConds.push({ userId: uid });
      if (currentUser.email) orConds.push({ email: currentUser.email });
      const self = orConds.length
        ? await this.prisma.hrmEmployee.findFirst({ where: { isDeleted: false, OR: orConds } })
        : null;
      if (!self) return { data: [], meta: { total: 0 } };
      where.employeeId = self.id;
    }

    const items = await this.prisma.hrmTaxCalculation.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true, panMasked: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      data: items.map((c) => ({
        ...c,
        employeeName: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
        employeeNumber: c.employee.employeeNumber,
        panMasked: c.employee.panMasked || null,
      })),
      meta: { total: items.length },
    };
  }

  async generateForm16Data(employeeId: string, financialYear: string, currentUser?: any) {
    const emp = await this.resolveEmployee(employeeId, currentUser);
    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      emp.userId !== currentUser.id &&
      emp.email !== currentUser.email
    ) {
      throw new ForbiddenException('Employees may view only their own Form 16');
    }

    const fyStart = this.getFyStartYear(financialYear);
    const fyEndYear = fyStart + 1;

    const [calcs, payslips, tdsChallans] = await Promise.all([
      this.prisma.hrmTaxCalculation.findMany({
        where: { employeeId: emp.id, financialYear },
        orderBy: [{ year: 'asc' }, { month: 'asc' }],
      }),
      this.prisma.hrmPayslip.findMany({
        where: {
          employeeId: emp.id,
          OR: [
            { year: fyStart, monthNumber: { gte: 4 } },
            { year: fyEndYear, monthNumber: { lte: 3 } },
          ],
        },
        orderBy: [{ year: 'asc' }, { monthNumber: 'asc' }],
      }),
      this.prisma.hrmStatutoryChallan.findMany({
        where: { statutoryCategory: 'TDS', financialYear },
        orderBy: [{ periodYear: 'asc' }, { periodMonth: 'asc' }],
      }),
    ]);

    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'].map((q) => {
      const qCalcs = calcs.filter((c) => c.quarter === q);
      const challan = tdsChallans.find((ch) => ch.quarter === q);
      return {
        quarter: q,
        tdsDeducted: roundRupees(qCalcs.reduce((s, c) => s + c.monthlyTds, 0)),
        receiptNumber: challan?.acknowledgementNumber || 'Pending 24Q Filing',
        bsrCode: challan?.bsrCode || '—',
        challanNumber: challan?.trrnOrChallanNumber || '—',
      };
    });

    const latestCalc = calcs[calcs.length - 1];
    const totalGrossSalaryPaid = roundRupees(payslips.reduce((s, p) => s + p.grossEarnings, 0));
    const totalReimbursements = roundRupees(payslips.reduce((s, p) => s + (p.reimbursementsAmount || 0), 0));
    const totalTdsDeducted = roundRupees(calcs.reduce((s, c) => s + c.monthlyTds, 0));

    return {
      documentType: 'FORM_16_DRAFT_STATEMENT',
      disclaimer:
        'Internal Form 16 Part A & Part B computation generated under Income-tax Act, 2025 from HRMS payroll ledgers. Final statutory Form 16 Certificate is issued via TRACES portal after quarterly Form 24Q processing.',
      financialYear,
      assessmentYear: `${fyEndYear}-${String(fyEndYear + 1).slice(2)}`,
      partA: {
        employerName: emp.branch?.name || 'Registered Employer',
        employerTan: emp.branch?.tanNumber || 'Not Configured',
        employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
        employeeNumber: emp.employeeNumber,
        employeePanMasked: emp.panMasked || 'Not Furnished',
        quarters,
        totalTdsDeposited: totalTdsDeducted,
      },
      partB: {
        regime: latestCalc?.regime || emp.taxRegimePreference || 'NEW',
        grossSalarySec17_1: totalGrossSalaryPaid > 0 ? totalGrossSalaryPaid : latestCalc?.projectedAnnualGross || 0,
        exemptAllowancesSec10: totalReimbursements + (latestCalc?.exemptionsTotal || 0),
        standardDeduction: latestCalc?.standardDeduction ?? 75000,
        chapter6ADeductions: latestCalc?.chapter6ADeductions ?? 0,
        taxableIncome: latestCalc?.taxableIncome ?? 0,
        taxOnTotalIncome: latestCalc?.slabTax ?? 0,
        rebate87A: latestCalc?.rebateAmount ?? 0,
        surcharge: latestCalc?.surcharge ?? 0,
        healthEducationCess: latestCalc?.healthEducationCess ?? 0,
        netTaxLiability: latestCalc?.annualTaxLiability ?? 0,
        totalTdsDeducted,
        taxBalanceOrRefundable: Math.max(0, (latestCalc?.annualTaxLiability ?? 0) - totalTdsDeducted),
      },
    };
  }

  async getForm24QSummary(financialYear: string, quarter?: string, currentUser?: any) {
    const where: any = { financialYear };
    if (quarter && quarter !== 'ALL') where.quarter = quarter;
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const [calcs, challans] = await Promise.all([
      this.prisma.hrmTaxCalculation.findMany({
        where,
        include: {
          employee: { select: { employeeNumber: true, firstName: true, lastName: true, panMasked: true } },
        },
        orderBy: [{ quarter: 'asc' }, { employee: { employeeNumber: 'asc' } }],
      }),
      this.prisma.hrmStatutoryChallan.findMany({
        where: {
          statutoryCategory: 'TDS',
          financialYear,
          ...(quarter && quarter !== 'ALL' ? { quarter } : {}),
        },
      }),
    ]);

    return {
      financialYear,
      quarter: quarter || 'ALL',
      deducteeCount: new Set(calcs.map((c) => c.employeeId)).size,
      totalTdsDeducted: roundRupees(calcs.reduce((s, c) => s + c.monthlyTds, 0)),
      challans,
      deducteeRows: calcs.map((c) => ({
        employeeId: c.employeeId,
        employeeNumber: c.employee.employeeNumber,
        employeeName: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
        panMasked: c.employee.panMasked || 'PAN_MISSING',
        quarter: c.quarter,
        month: c.month,
        year: c.year,
        regime: c.regime,
        monthlyTds: c.monthlyTds,
      })),
    };
  }
}
