import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  addPaise,
  FinAuditHelper,
  FinBootstrapService,
  FinPostingHelper,
  getIndianFiscalYearInfo,
  JournalLineInput,
  paiseToNumber,
  percentOfPaise,
  subPaise,
  toPaise,
  validateIndianPan,
  validateIndianTan,
} from '../common';
import {
  CalculateTdsTcsDto,
  CreateTcsTransactionDto,
  CreateTdsChallanDto,
  CreateTdsTransactionDto,
  PrepareTdsReturnDto,
  UpsertTdsRuleDto,
  VerifyTdsReturnDto,
} from './dto/tds.dto';

/**
 * Editable starter rules loaded into PostgreSQL only when the rules table is empty.
 * Administrators can update or add effective-dated rules via UI/API without touching code.
 */
const DEFAULT_TDS_TCS_RULES = [
  {
    ruleCode: 'TDS-CONT-HIST-PRE2026',
    actReference: 'Income-tax Act, 1961 (Historical Period)',
    provisionRef: 'Configurable Ref (Historical Pre-Apr 2026 Contractor)',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'COMPANY_FIRM',
    ratePercent: 2,
    higherRateNoPan: 20,
    singleTxnThreshold: 30000,
    annualThreshold: 100000,
    taxType: 'TDS',
    effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
    effectiveTo: new Date('2026-03-31T23:59:59.999Z'),
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TDS-CONT-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - Contractor Payments (Configurable)',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'COMPANY_FIRM',
    ratePercent: 2,
    higherRateNoPan: 20,
    singleTxnThreshold: 30000,
    annualThreshold: 100000,
    taxType: 'TDS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TDS-CONT-IND-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - Contractor Ind/HUF (Configurable)',
    paymentCategory: 'CONTRACTOR',
    deducteeType: 'INDIVIDUAL_HUF',
    ratePercent: 1,
    higherRateNoPan: 20,
    singleTxnThreshold: 30000,
    annualThreshold: 100000,
    taxType: 'TDS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TDS-PROF-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - Professional & Technical Fees (Configurable)',
    paymentCategory: 'PROFESSIONAL_FEES',
    deducteeType: 'RESIDENT_ALL',
    ratePercent: 10,
    higherRateNoPan: 20,
    singleTxnThreshold: 0,
    annualThreshold: 50000,
    taxType: 'TDS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TDS-RENT-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - Immovable Property Rent (Configurable)',
    paymentCategory: 'RENT',
    deducteeType: 'RESIDENT_ALL',
    ratePercent: 10,
    higherRateNoPan: 20,
    singleTxnThreshold: 50000,
    annualThreshold: 0,
    taxType: 'TDS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TDS-COMM-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - Commission & Brokerage (Configurable)',
    paymentCategory: 'COMMISSION',
    deducteeType: 'RESIDENT_ALL',
    ratePercent: 2,
    higherRateNoPan: 20,
    singleTxnThreshold: 0,
    annualThreshold: 20000,
    taxType: 'TDS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: true,
  },
  {
    ruleCode: 'TCS-SALE-2025ACT',
    actReference: 'Income-tax Act, 2025',
    provisionRef: 'ITA 2025 - TCS on Specified Supplies (Configurable)',
    paymentCategory: 'PURCHASE_GOODS',
    deducteeType: 'RESIDENT_ALL',
    ratePercent: 0.1,
    higherRateNoPan: 5,
    singleTxnThreshold: 0,
    annualThreshold: 5000000,
    taxType: 'TCS',
    effectiveFrom: new Date('2026-04-01T00:00:00.000Z'),
    effectiveTo: null,
    lowerCertAllowed: false,
  },
];

@Injectable()
export class FinTdsService {
  private seeded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private getIndianQuarter(date: Date): string {
    const m = new Date(date).getUTCMonth() + 1;
    if (m >= 4 && m <= 6) return 'Q1';
    if (m >= 7 && m <= 9) return 'Q2';
    if (m >= 10 && m <= 12) return 'Q3';
    return 'Q4';
  }

  private defaultDepositDueDate(deductionDate: Date): Date {
    const dt = new Date(deductionDate);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth(); // 0=Jan, 2=Mar
    if (m === 2) {
      // March deductions standard due date: April 30
      return new Date(Date.UTC(y, 3, 30, 0, 0, 0, 0));
    }
    const nextMonth = m + 1;
    const dueYear = nextMonth > 11 ? y + 1 : y;
    const dueMonth = nextMonth % 12;
    return new Date(Date.UTC(dueYear, dueMonth, 7, 0, 0, 0, 0));
  }

  private async ensureDefaultRules(workspaceId?: string | null) {
    if (this.seeded) return;
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    const count = await this.prisma.finTdsRule.count();
    if (count === 0) {
      for (const r of DEFAULT_TDS_TCS_RULES) {
        await this.prisma.finTdsRule.upsert({
          where: { ruleCode: r.ruleCode },
          update: {},
          create: { ...r, workspaceId: workspaceId ?? null },
        });
      }
    }
    this.seeded = true;
  }

  // ---- EFFECTIVE-DATED RULES & TAX ENGINE ----

  async listRules(query?: any, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRules(ws);

    const where: any = {};
    if (query?.taxType && query.taxType !== 'ALL') where.taxType = query.taxType;
    if (query?.paymentCategory && query.paymentCategory !== 'ALL') {
      where.paymentCategory = query.paymentCategory;
    }
    if (query?.isActive === 'true') where.isActive = true;
    if (query?.isActive === 'false') where.isActive = false;

    const data = await this.prisma.finTdsRule.findMany({
      where,
      orderBy: [{ taxType: 'asc' }, { paymentCategory: 'asc' }, { effectiveFrom: 'desc' }],
    });
    return { data };
  }

  async upsertRule(dto: UpsertTdsRuleDto, user?: any) {
    const code = dto.ruleCode.trim().toUpperCase();
    const effFrom = new Date(dto.effectiveFrom);
    const effTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
    if (effTo && effTo < effFrom) {
      throw new BadRequestException('effectiveTo cannot be earlier than effectiveFrom.');
    }

    const saved = await this.prisma.finTdsRule.upsert({
      where: { ruleCode: code },
      update: {
        actReference: dto.actReference?.trim() || 'Income-tax Act, 2025',
        provisionRef: dto.provisionRef.trim(),
        paymentCategory: dto.paymentCategory,
        deducteeType: dto.deducteeType || 'RESIDENT_ALL',
        ratePercent: dto.ratePercent,
        higherRateNoPan: dto.higherRateNoPan ?? 20,
        singleTxnThreshold: dto.singleTxnThreshold ?? 0,
        annualThreshold: dto.annualThreshold ?? 0,
        taxType: dto.taxType || 'TDS',
        effectiveFrom: effFrom,
        effectiveTo: effTo,
        lowerCertAllowed: dto.lowerCertAllowed ?? true,
        isActive: dto.isActive ?? true,
      },
      create: {
        ruleCode: code,
        actReference: dto.actReference?.trim() || 'Income-tax Act, 2025',
        provisionRef: dto.provisionRef.trim(),
        paymentCategory: dto.paymentCategory,
        deducteeType: dto.deducteeType || 'RESIDENT_ALL',
        ratePercent: dto.ratePercent,
        higherRateNoPan: dto.higherRateNoPan ?? 20,
        singleTxnThreshold: dto.singleTxnThreshold ?? 0,
        annualThreshold: dto.annualThreshold ?? 0,
        taxType: dto.taxType || 'TDS',
        effectiveFrom: effFrom,
        effectiveTo: effTo,
        lowerCertAllowed: dto.lowerCertAllowed ?? true,
        isActive: dto.isActive ?? true,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'UPSERT_TDS_RULE',
      transactionType: 'TDS_RULE',
      transactionNumber: saved.ruleCode,
      entityId: saved.id,
      user,
      updatedValues: {
        provisionRef: saved.provisionRef,
        actReference: saved.actReference,
        ratePercent: saved.ratePercent,
        effectiveFrom: saved.effectiveFrom,
        effectiveTo: saved.effectiveTo,
      },
    });

    return saved;
  }

  async resolveEffectiveRule(params: {
    taxType: string;
    paymentCategory: string;
    deducteeType?: string;
    transactionDate: Date;
    ruleId?: string;
  }) {
    if (params.ruleId) {
      const explicit = await this.prisma.finTdsRule.findUnique({ where: { id: params.ruleId } });
      if (!explicit || !explicit.isActive) {
        throw new NotFoundException('Specified TDS/TCS rule not found or inactive.');
      }
      return explicit;
    }

    const candidates = await this.prisma.finTdsRule.findMany({
      where: {
        isActive: true,
        taxType: params.taxType,
        paymentCategory: params.paymentCategory,
        effectiveFrom: { lte: params.transactionDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: params.transactionDate } }],
      },
      orderBy: [{ effectiveFrom: 'desc' }],
    });

    if (!candidates.length) {
      throw new NotFoundException(
        `No active effective ${params.taxType} rule found for category '${params.paymentCategory}' on ${params.transactionDate.toISOString().slice(0, 10)}.`,
      );
    }

    const wantedType = params.deducteeType || 'RESIDENT_ALL';
    return (
      candidates.find((c: any) => c.deducteeType === wantedType) ||
      candidates.find((c: any) => c.deducteeType === 'RESIDENT_ALL') ||
      candidates[0]
    );
  }

  async calculateTax(dto: CalculateTdsTcsDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRules(ws);

    const txnDate = new Date(dto.transactionDate);
    const cleanPan = dto.deducteePan?.trim() ? validateIndianPan(dto.deducteePan) : null;
    const rule = await this.resolveEffectiveRule({
      taxType: dto.taxType || 'TDS',
      paymentCategory: dto.paymentCategory,
      deducteeType: dto.deducteeType,
      transactionDate: txnDate,
      ruleId: dto.ruleId,
    });

    const basePaise = toPaise(dto.amount);
    const cumPaise = toPaise(dto.cumulativeAnnualAmount || 0);
    const singleThreshPaise = toPaise(rule.singleTxnThreshold);
    const annualThreshPaise = toPaise(rule.annualThreshold);

    const thresholdCrossed =
      (singleThreshPaise === 0 && annualThreshPaise === 0) ||
      (singleThreshPaise > 0 && basePaise >= singleThreshPaise) ||
      (annualThreshPaise > 0 && addPaise(cumPaise, basePaise) >= annualThreshPaise);

    let appliedRate = 0;
    let noPanHigherRateApplied = false;
    let lowerCertApplied = false;
    let reason = 'Standard effective statutory rate applied';

    if (!thresholdCrossed) {
      reason = 'Below statutory threshold — zero deduction/collection applicable';
    } else if (!cleanPan) {
      appliedRate = Number(rule.higherRateNoPan);
      noPanHigherRateApplied = true;
      reason = 'PAN not furnished — higher rate without PAN applied';
    } else if (rule.lowerCertAllowed && dto.lowerCertNumber?.trim() && dto.lowerCertRate !== undefined) {
      appliedRate = Number(dto.lowerCertRate);
      lowerCertApplied = true;
      reason = `Lower/Nil deduction certificate (${dto.lowerCertNumber.trim()}) applied`;
    } else {
      appliedRate = Number(rule.ratePercent);
    }

    const taxPaise = thresholdCrossed ? percentOfPaise(basePaise, appliedRate) : 0;
    const netAmountPaise =
      (dto.taxType || 'TDS') === 'TDS' ? subPaise(basePaise, taxPaise) : addPaise(basePaise, taxPaise);

    return {
      taxType: rule.taxType,
      ruleId: rule.id,
      ruleCode: rule.ruleCode,
      actReference: rule.actReference,
      provisionRef: rule.provisionRef,
      paymentCategory: rule.paymentCategory,
      deducteePan: cleanPan,
      transactionDate: txnDate.toISOString(),
      baseAmount: paiseToNumber(basePaise),
      appliedRate,
      taxAmount: paiseToNumber(taxPaise),
      netAmount: paiseToNumber(netAmountPaise),
      thresholdCrossed,
      noPanHigherRateApplied,
      lowerCertApplied,
      reason,
    };
  }

  // ---- TDS TRANSACTIONS (PAYABLE & RECEIVABLE) ----

  async listTdsTransactions(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.direction && query.direction !== 'ALL') where.direction = query.direction;
    if (query?.quarter && query.quarter !== 'ALL') where.quarter = query.quarter;
    if (query?.fiscalYearCode && query.fiscalYearCode !== 'ALL') where.fiscalYearCode = query.fiscalYearCode;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const data = await this.prisma.finTdsTransaction.findMany({
      where,
      include: {
        rule: { select: { id: true, ruleCode: true, actReference: true, provisionRef: true, paymentCategory: true } },
        challan: { select: { id: true, challanNumber: true, bsrCode: true, depositDate: true } },
      },
      orderBy: [{ deductionDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async recordTdsTransaction(dto: CreateTdsTransactionDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRules(ws);

    const dedDate = new Date(dto.deductionDate);
    const dueDate = dto.depositDueDate ? new Date(dto.depositDueDate) : this.defaultDepositDueDate(dedDate);
    const cleanPan = dto.deducteePan?.trim() ? validateIndianPan(dto.deducteePan) : null;
    const cleanTan = dto.deductorTan?.trim() ? validateIndianTan(dto.deductorTan) : null;
    const fy = getIndianFiscalYearInfo(dedDate);
    const quarter = this.getIndianQuarter(dedDate);

    let rule: any = null;
    let appliedRate = dto.tdsRate ?? 0;
    let provisionRef = dto.provisionRef?.trim() || '';

    if (dto.ruleId || dto.paymentCategory) {
      const calc = await this.calculateTax(
        {
          taxType: 'TDS',
          paymentCategory: dto.paymentCategory || 'CONTRACTOR',
          deducteeType: dto.deducteeType,
          transactionDate: dto.deductionDate,
          amount: dto.paymentAmount,
          cumulativeAnnualAmount: dto.cumulativeAnnualAmount,
          deducteePan: cleanPan || undefined,
          lowerCertNumber: dto.lowerCertNumber,
          lowerCertRate: dto.lowerCertRate,
          ruleId: dto.ruleId,
        },
        user,
      );
      rule = { id: calc.ruleId };
      provisionRef = provisionRef || calc.provisionRef;
      if (dto.tdsRate === undefined) appliedRate = calc.appliedRate;
    }

    if (!provisionRef) {
      throw new BadRequestException('Provide either ruleId/paymentCategory or an explicit provisionRef.');
    }

    const paymentPaise = toPaise(dto.paymentAmount);
    const tdsPaise = percentOfPaise(paymentPaise, appliedRate);
    if (tdsPaise < 0) throw new BadRequestException('TDS amount cannot be negative.');

    return this.prisma.$transaction(async (tx) => {
      let journalId: string | null = null;

      if (dto.postJournal && tdsPaise > 0) {
        const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
        if (dto.direction === 'PAYABLE') {
          const counterAcc = dto.counterAccountId || settings?.defaultPurchaseAccountId;
          const tdsPayAcc = settings?.defaultTdsPayableAccountId;
          const apAcc = settings?.defaultApAccountId;
          if (!counterAcc || !tdsPayAcc || !apAcc) {
            throw new BadRequestException('Missing control accounts (Purchase/TDS Payable/AP) in Finance Settings.');
          }
          const netPayablePaise = subPaise(paymentPaise, tdsPaise);
          const lines: JournalLineInput[] = [
            {
              accountId: counterAcc,
              description: `Gross expense/payment subject to TDS - ${dto.deducteeName}`,
              debitAmount: paiseToNumber(paymentPaise),
              creditAmount: 0,
            },
            {
              accountId: tdsPayAcc,
              description: `TDS Payable (${provisionRef} @ ${appliedRate}%) - ${dto.deducteeName}`,
              debitAmount: 0,
              creditAmount: paiseToNumber(tdsPaise),
              taxComponent: 'TDS',
            },
            {
              accountId: apAcc,
              description: `Net payable after TDS - ${dto.deducteeName}`,
              debitAmount: 0,
              creditAmount: paiseToNumber(netPayablePaise),
            },
          ];
          const j = await this.postingHelper.createJournal(tx, {
            journalDate: dedDate,
            voucherType: 'JOURNAL',
            narration: `TDS Deducted (${provisionRef}) for ${dto.deducteeName}`,
            sourceModule: 'TDS_DEDUCTION',
            lines,
            postImmediately: true,
            user,
            workspaceId: ws,
          });
          journalId = j.id;
        } else {
          const tdsRecAcc = settings?.defaultTdsReceivableAccountId;
          const arAcc = dto.counterAccountId || settings?.defaultArAccountId;
          if (!tdsRecAcc || !arAcc) {
            throw new BadRequestException('Missing control accounts (TDS Receivable/AR) in Finance Settings.');
          }
          const lines: JournalLineInput[] = [
            {
              accountId: tdsRecAcc,
              description: `TDS Receivable (${provisionRef} @ ${appliedRate}%) - ${dto.deducteeName}`,
              debitAmount: paiseToNumber(tdsPaise),
              creditAmount: 0,
              taxComponent: 'TDS',
            },
            {
              accountId: arAcc,
              description: `Customer TDS deduction adjustment - ${dto.deducteeName}`,
              debitAmount: 0,
              creditAmount: paiseToNumber(tdsPaise),
            },
          ];
          const j = await this.postingHelper.createJournal(tx, {
            journalDate: dedDate,
            voucherType: 'JOURNAL',
            narration: `TDS Receivable (${provisionRef}) deducted by ${dto.deducteeName}`,
            sourceModule: 'TDS_RECEIVABLE',
            lines,
            postImmediately: true,
            user,
            workspaceId: ws,
          });
          journalId = j.id;
        }
      }

      const created = await tx.finTdsTransaction.create({
        data: {
          direction: dto.direction,
          ruleId: rule?.id || null,
          provisionRef,
          deductorTan: cleanTan,
          deducteeName: dto.deducteeName.trim(),
          deducteePan: cleanPan,
          lowerCertNumber: dto.lowerCertNumber?.trim() || null,
          paymentAmount: paiseToNumber(paymentPaise),
          tdsRate: appliedRate,
          tdsAmount: paiseToNumber(tdsPaise),
          deductionDate: dedDate,
          depositDueDate: dueDate,
          quarter,
          fiscalYearCode: fy.code,
          sourceModule: 'MANUAL_TDS',
          journalId,
          status: 'DEDUCTED',
          workspaceId: ws,
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'RECORD_TDS_TRANSACTION',
        transactionType: 'TDS_TRANSACTION',
        transactionNumber: provisionRef,
        entityId: created.id,
        user,
        updatedValues: {
          direction: created.direction,
          deducteeName: created.deducteeName,
          paymentAmount: created.paymentAmount,
          tdsAmount: created.tdsAmount,
        },
        tx,
      });

      return created;
    });
  }

  // ---- TDS CHALLANS (ITNS 281 DEPOSIT + GL JOURNAL) ----

  async listChallans() {
    const data = await this.prisma.finTdsChallan.findMany({
      include: { transactions: { select: { id: true, deducteeName: true, tdsAmount: true, status: true } } },
      orderBy: [{ depositDate: 'desc' }, { createdAt: 'desc' }],
    });
    return { data };
  }

  async recordChallan(dto: CreateTdsChallanDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const chNum = dto.challanNumber.trim();
    const exists = await this.prisma.finTdsChallan.findUnique({ where: { challanNumber: chNum } });
    if (exists) throw new ConflictException(`TDS Challan '${chNum}' already recorded.`);

    const tdsPaise = toPaise(dto.tdsAmount);
    const interestPaise = toPaise(dto.interestAmount || 0);
    const lateFeePaise = toPaise(dto.lateFeeAmount || 0);
    const totalPaise = addPaise(tdsPaise, interestPaise, lateFeePaise);
    const depDate = new Date(dto.depositDate);

    return this.prisma.$transaction(async (tx) => {
      if (dto.transactionIds?.length) {
        const txns = await tx.finTdsTransaction.findMany({
          where: { id: { in: dto.transactionIds } },
        });
        if (txns.length !== dto.transactionIds.length) {
          throw new BadRequestException('One or more linked TDS transactions do not exist.');
        }
        const bad = txns.find((t: any) => t.direction !== 'PAYABLE' || t.challanId);
        if (bad) {
          throw new BadRequestException(
            `Transaction '${bad.deducteeName}' is either RECEIVABLE or already linked to another challan.`,
          );
        }
      }

      const challan = await tx.finTdsChallan.create({
        data: {
          challanNumber: chNum,
          bsrCode: dto.bsrCode?.trim() || null,
          depositDate: depDate,
          quarter: dto.quarter,
          fiscalYearCode: dto.fiscalYearCode,
          provisionRef: dto.provisionRef.trim(),
          tdsAmount: paiseToNumber(tdsPaise),
          interestAmount: paiseToNumber(interestPaise),
          lateFeeAmount: paiseToNumber(lateFeePaise),
          totalPaid: paiseToNumber(totalPaise),
          bankReference: dto.bankReference?.trim() || null,
          status: 'RECORDED',
          createdBy: user?.id ?? user?.userId ?? null,
          workspaceId: ws,
        },
      });

      if (dto.transactionIds?.length) {
        await tx.finTdsTransaction.updateMany({
          where: { id: { in: dto.transactionIds } },
          data: { challanId: challan.id, status: 'DEPOSITED' },
        });
      }

      if (dto.postJournal || dto.bankAccountId) {
        const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
        const tdsPayAcc = settings?.defaultTdsPayableAccountId;
        let bankAcc: any = null;
        let bankCoaAccId = settings?.defaultBankAccountId;

        if (dto.bankAccountId) {
          bankAcc = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
          if (!bankAcc || bankAcc.isDeleted) {
            throw new NotFoundException('Specified FinBankAccount not found.');
          }
          bankCoaAccId = bankAcc.coaAccountId;
        }

        let journalId: string | null = null;
        if (tdsPayAcc && bankCoaAccId) {
          const lines: JournalLineInput[] = [
            {
              accountId: tdsPayAcc,
              description: `TDS Challan deposit ${chNum} (${dto.provisionRef})`,
              debitAmount: paiseToNumber(tdsPaise),
              creditAmount: 0,
              taxComponent: 'TDS',
            },
          ];
          const extraPaise = addPaise(interestPaise, lateFeePaise);
          if (extraPaise > 0) {
            const feeAcc = settings?.defaultBankChargesAccountId || settings?.defaultPurchaseAccountId || tdsPayAcc;
            lines.push({
              accountId: feeAcc,
              description: `TDS Challan interest & late fee - ${chNum}`,
              debitAmount: paiseToNumber(extraPaise),
              creditAmount: 0,
            });
          }
          lines.push({
            accountId: bankCoaAccId,
            description: `Bank payment for TDS Challan ${chNum}`,
            debitAmount: 0,
            creditAmount: paiseToNumber(totalPaise),
          });

          const j = await this.postingHelper.createJournal(tx, {
            journalDate: depDate,
            voucherType: 'PAYMENT',
            narration: `TDS Challan ${chNum} deposit (${dto.quarter} ${dto.fiscalYearCode})`,
            referenceNumber: chNum,
            sourceModule: 'TDS_CHALLAN',
            sourceDocumentId: challan.id,
            lines,
            postImmediately: true,
            user,
            workspaceId: ws,
          });
          journalId = j.id;
        }

        if (bankAcc) {
          const nextBook = paiseToNumber(subPaise(toPaise(bankAcc.currentBookBalance), totalPaise));
          await tx.finBankAccount.update({
            where: { id: bankAcc.id },
            data: { currentBookBalance: nextBook },
          });
          await tx.finBankTransaction.create({
            data: {
              transactionNumber: `BTX-TDS-${chNum}`,
              transactionDate: depDate,
              bankAccountId: bankAcc.id,
              transactionType: 'WITHDRAWAL',
              direction: 'OUTFLOW',
              amount: paiseToNumber(totalPaise),
              counterAccountId: tdsPayAcc || bankAcc.coaAccountId,
              referenceNumber: chNum,
              description: `TDS Challan deposit (${dto.provisionRef})`,
              journalId,
              createdBy: user?.id ?? user?.userId ?? null,
              workspaceId: ws,
            },
          });
        }
      }

      await this.auditHelper.logFinancialEvent({
        action: 'RECORD_TDS_CHALLAN',
        transactionType: 'TDS_CHALLAN',
        transactionNumber: chNum,
        entityId: challan.id,
        user,
        updatedValues: { totalPaid: challan.totalPaid, quarter: challan.quarter },
        tx,
      });

      return challan;
    });
  }

  async verifyChallan(id: string, user?: any) {
    const ch = await this.prisma.finTdsChallan.findUnique({ where: { id } });
    if (!ch) throw new NotFoundException('Challan not found');
    const updated = await this.prisma.finTdsChallan.update({
      where: { id },
      data: { status: 'VERIFIED' },
    });
    await this.auditHelper.logFinancialEvent({
      action: 'VERIFY_TDS_CHALLAN',
      transactionType: 'TDS_CHALLAN',
      transactionNumber: ch.challanNumber,
      entityId: ch.id,
      user,
    });
    return updated;
  }

  // ---- TDS QUARTERLY RETURN PREPARATION & CERTIFICATES ----

  async listReturns() {
    const data = await this.prisma.finTdsReturn.findMany({
      orderBy: [{ createdAt: 'desc' }],
    });
    return { data };
  }

  async prepareReturn(dto: PrepareTdsReturnDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const isTcs = dto.formType === '27EQ';
    let totalDeductedPaise = 0;
    let totalDepositedPaise = 0;
    let count = 0;

    if (isTcs) {
      const tcsRows = await this.prisma.finTcsTransaction.findMany({
        where: { quarter: dto.quarter, fiscalYearCode: dto.fiscalYearCode },
      });
      count = tcsRows.length;
      totalDeductedPaise = tcsRows.reduce((s: number, r: any) => s + toPaise(r.tcsAmount), 0);
      totalDepositedPaise = tcsRows
        .filter((r: any) => r.status === 'DEPOSITED' || r.status === 'REPORTED')
        .reduce((s: number, r: any) => s + toPaise(r.tcsAmount), 0);
    } else {
      const tdsRows = await this.prisma.finTdsTransaction.findMany({
        where: { direction: 'PAYABLE', quarter: dto.quarter, fiscalYearCode: dto.fiscalYearCode },
      });
      count = tdsRows.length;
      totalDeductedPaise = tdsRows.reduce((s: number, r: any) => s + toPaise(r.tdsAmount), 0);
      totalDepositedPaise = tdsRows
        .filter((r: any) => r.status === 'DEPOSITED' || r.status === 'REPORTED' || r.status === 'CERTIFICATE_ISSUED')
        .reduce((s: number, r: any) => s + toPaise(r.tdsAmount), 0);
    }

    const ret = await this.prisma.finTdsReturn.create({
      data: {
        formType: dto.formType,
        quarter: dto.quarter,
        fiscalYearCode: dto.fiscalYearCode,
        totalDeducted: paiseToNumber(totalDeductedPaise),
        totalDeposited: paiseToNumber(totalDepositedPaise),
        transactionCount: count,
        preparationStatus: dto.preparationStatus || 'DRAFT_PREPARED',
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId: ws,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'PREPARE_TDS_RETURN',
      transactionType: 'TDS_RETURN',
      transactionNumber: `${dto.formType}-${dto.quarter}-${dto.fiscalYearCode}`,
      entityId: ret.id,
      user,
      updatedValues: {
        totalDeducted: ret.totalDeducted,
        totalDeposited: ret.totalDeposited,
        transactionCount: count,
      },
    });

    return {
      returnRecord: ret,
      notice:
        'Quarterly return data prepared for TRACES/NSDL validation. Official filing occurs only upon verified Provisional Receipt Token entry.',
    };
  }

  async verifyReturnFiling(id: string, dto: VerifyTdsReturnDto, user?: any) {
    const rec = await this.prisma.finTdsReturn.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException('TDS return record not found');
    if (!dto.provisionalToken?.trim()) {
      throw new BadRequestException('Verified Provisional Receipt Token is required.');
    }

    const updated = await this.prisma.finTdsReturn.update({
      where: { id },
      data: {
        preparationStatus: 'FILED_VERIFIED',
        provisionalToken: dto.provisionalToken.trim(),
        filedAt: dto.filedAt ? new Date(dto.filedAt) : new Date(),
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'VERIFY_TDS_RETURN_FILING',
      transactionType: 'TDS_RETURN',
      transactionNumber: `${rec.formType}-${rec.quarter}-${rec.fiscalYearCode}`,
      entityId: rec.id,
      user,
      updatedValues: { provisionalToken: updated.provisionalToken },
    });

    return updated;
  }

  async issueCertificate(transactionId: string, certificateRef: string, user?: any) {
    if (!certificateRef?.trim()) {
      throw new BadRequestException('Certificate reference (e.g. Form 16A certificate number) is required.');
    }
    const txn = await this.prisma.finTdsTransaction.findUnique({ where: { id: transactionId } });
    if (!txn) throw new NotFoundException('TDS transaction not found');

    const updated = await this.prisma.finTdsTransaction.update({
      where: { id: transactionId },
      data: {
        certificateRef: certificateRef.trim(),
        status: 'CERTIFICATE_ISSUED',
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'ISSUE_TDS_CERTIFICATE',
      transactionType: 'TDS_CERTIFICATE',
      transactionNumber: certificateRef.trim(),
      entityId: txn.id,
      user,
      updatedValues: { deducteeName: txn.deducteeName, tdsAmount: txn.tdsAmount },
    });

    return updated;
  }

  // ---- TCS MANAGEMENT ----

  async listTcsTransactions(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.quarter && query.quarter !== 'ALL') where.quarter = query.quarter;
    if (query?.fiscalYearCode && query.fiscalYearCode !== 'ALL') where.fiscalYearCode = query.fiscalYearCode;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const data = await this.prisma.finTcsTransaction.findMany({
      where,
      include: {
        rule: { select: { id: true, ruleCode: true, actReference: true, provisionRef: true } },
      },
      orderBy: [{ collectionDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async recordTcsTransaction(dto: CreateTcsTransactionDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRules(ws);

    const colDate = new Date(dto.collectionDate);
    const dueDate = dto.depositDueDate ? new Date(dto.depositDueDate) : this.defaultDepositDueDate(colDate);
    const cleanPan = dto.buyerPan?.trim() ? validateIndianPan(dto.buyerPan) : null;
    const fy = getIndianFiscalYearInfo(colDate);
    const quarter = this.getIndianQuarter(colDate);

    let ruleId: string | null = null;
    let appliedRate = dto.tcsRate ?? 0;
    let provisionRef = dto.provisionRef?.trim() || '';

    if (dto.ruleId || dto.paymentCategory) {
      const calc = await this.calculateTax(
        {
          taxType: 'TCS',
          paymentCategory: dto.paymentCategory || 'PURCHASE_GOODS',
          transactionDate: dto.collectionDate,
          amount: dto.taxableValue,
          deducteePan: cleanPan || undefined,
          ruleId: dto.ruleId,
        },
        user,
      );
      ruleId = calc.ruleId;
      provisionRef = provisionRef || calc.provisionRef;
      if (dto.tcsRate === undefined) appliedRate = calc.appliedRate;
    }

    if (!provisionRef) {
      throw new BadRequestException('Provide ruleId/paymentCategory or explicit provisionRef.');
    }

    const basePaise = toPaise(dto.taxableValue);
    const tcsPaise = percentOfPaise(basePaise, appliedRate);

    return this.prisma.$transaction(async (tx) => {
      let journalId: string | null = null;
      if (dto.postJournal && tcsPaise > 0) {
        const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
        const arAcc = settings?.defaultArAccountId;
        const tcsPayAcc = settings?.defaultTcsPayableAccountId;
        if (arAcc && tcsPayAcc) {
          const j = await this.postingHelper.createJournal(tx, {
            journalDate: colDate,
            voucherType: 'JOURNAL',
            narration: `TCS Collected (${provisionRef}) from ${dto.buyerName}`,
            sourceModule: 'TCS_COLLECTION',
            lines: [
              { accountId: arAcc, description: `TCS recoverable from ${dto.buyerName}`, debitAmount: paiseToNumber(tcsPaise), creditAmount: 0 },
              { accountId: tcsPayAcc, description: `TCS Payable (${provisionRef})`, debitAmount: 0, creditAmount: paiseToNumber(tcsPaise), taxComponent: 'TCS' },
            ],
            postImmediately: true,
            user,
            workspaceId: ws,
          });
          journalId = j.id;
        }
      }

      const created = await tx.finTcsTransaction.create({
        data: {
          ruleId,
          provisionRef,
          buyerName: dto.buyerName.trim(),
          buyerPan: cleanPan,
          taxableValue: paiseToNumber(basePaise),
          tcsRate: appliedRate,
          tcsAmount: paiseToNumber(tcsPaise),
          collectionDate: colDate,
          depositDueDate: dueDate,
          quarter,
          fiscalYearCode: fy.code,
          sourceDocumentId: dto.sourceDocumentId || null,
          journalId,
          status: 'COLLECTED',
          workspaceId: ws,
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'RECORD_TCS_TRANSACTION',
        transactionType: 'TCS_TRANSACTION',
        transactionNumber: provisionRef,
        entityId: created.id,
        user,
        updatedValues: { buyerName: created.buyerName, tcsAmount: created.tcsAmount },
        tx,
      });

      return created;
    });
  }

  async markTcsDeposited(id: string, challanRef: string, user?: any) {
    if (!challanRef?.trim()) throw new BadRequestException('Challan reference is required.');
    const rec = await this.prisma.finTcsTransaction.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException('TCS transaction not found');
    const updated = await this.prisma.finTcsTransaction.update({
      where: { id },
      data: { challanRef: challanRef.trim(), status: 'DEPOSITED' },
    });
    await this.auditHelper.logFinancialEvent({
      action: 'DEPOSIT_TCS',
      transactionType: 'TCS_TRANSACTION',
      transactionNumber: challanRef.trim(),
      entityId: rec.id,
      user,
    });
    return updated;
  }

  // ---- TDS & TCS REPORTS & SUMMARY ----

  async getTdsTcsReport(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.quarter && query.quarter !== 'ALL') where.quarter = query.quarter;
    if (query?.fiscalYearCode && query.fiscalYearCode !== 'ALL') where.fiscalYearCode = query.fiscalYearCode;

    const [tdsTxns, challans, tcsTxns, returns] = await Promise.all([
      this.prisma.finTdsTransaction.findMany({ where }),
      this.prisma.finTdsChallan.findMany({ where }),
      this.prisma.finTcsTransaction.findMany({ where }),
      this.prisma.finTdsReturn.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);

    const payableTxns = tdsTxns.filter((t: any) => t.direction === 'PAYABLE');
    const receivableTxns = tdsTxns.filter((t: any) => t.direction === 'RECEIVABLE');

    const totalPayableTds = paiseToNumber(payableTxns.reduce((s: number, t: any) => s + toPaise(t.tdsAmount), 0));
    const depositedPayableTds = paiseToNumber(
      payableTxns
        .filter((t: any) => ['DEPOSITED', 'REPORTED', 'CERTIFICATE_ISSUED'].includes(t.status))
        .reduce((s: number, t: any) => s + toPaise(t.tdsAmount), 0),
    );
    const pendingDepositTds = paiseToNumber(
      subPaise(toPaise(totalPayableTds), toPaise(depositedPayableTds)),
    );
    const totalReceivableTds = paiseToNumber(
      receivableTxns.reduce((s: number, t: any) => s + toPaise(t.tdsAmount), 0),
    );
    const totalChallanPaid = paiseToNumber(challans.reduce((s: number, c: any) => s + toPaise(c.totalPaid), 0));
    const totalTcsCollected = paiseToNumber(tcsTxns.reduce((s: number, c: any) => s + toPaise(c.tcsAmount), 0));
    const totalTcsDeposited = paiseToNumber(
      tcsTxns
        .filter((c: any) => c.status === 'DEPOSITED' || c.status === 'REPORTED')
        .reduce((s: number, c: any) => s + toPaise(c.tcsAmount), 0),
    );

    const byProvisionMap = new Map<
      string,
      { provisionRef: string; count: number; grossPaise: number; tdsPaise: number; depositedPaise: number }
    >();
    for (const t of payableTxns) {
      const curr = byProvisionMap.get(t.provisionRef) || {
        provisionRef: t.provisionRef,
        count: 0,
        grossPaise: 0,
        tdsPaise: 0,
        depositedPaise: 0,
      };
      curr.count += 1;
      curr.grossPaise += toPaise(t.paymentAmount);
      curr.tdsPaise += toPaise(t.tdsAmount);
      if (['DEPOSITED', 'REPORTED', 'CERTIFICATE_ISSUED'].includes(t.status)) {
        curr.depositedPaise += toPaise(t.tdsAmount);
      }
      byProvisionMap.set(t.provisionRef, curr);
    }

    const provisionSummary = Array.from(byProvisionMap.values()).map((p) => ({
      provisionRef: p.provisionRef,
      transactionCount: p.count,
      grossAmount: paiseToNumber(p.grossPaise),
      tdsAmount: paiseToNumber(p.tdsPaise),
      depositedAmount: paiseToNumber(p.depositedPaise),
      pendingAmount: paiseToNumber(subPaise(p.tdsPaise, p.depositedPaise)),
    }));

    return {
      kpis: {
        totalPayableTds,
        depositedPayableTds,
        pendingDepositTds,
        totalReceivableTds,
        totalChallanPaid,
        totalTcsCollected,
        totalTcsDeposited,
        certificatesIssued: payableTxns.filter((t: any) => Boolean(t.certificateRef)).length,
        returnsCount: returns.length,
      },
      provisionSummary,
      recentReturns: returns,
    };
  }
}
