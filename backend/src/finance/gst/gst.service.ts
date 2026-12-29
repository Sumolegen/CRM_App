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
  JournalLineInput,
  paiseToNumber,
  percentOfPaise,
  toPaise,
  validateIndianGstin,
} from '../common';
import {
  CreateGstTransactionDto,
  ReconcileGstr2bDto,
  UpdateItcStatusDto,
  UpsertEInvoiceDto,
  UpsertEWayBillDto,
  UpsertFinTaxRateDto,
} from './dto/gst.dto';

const DEFAULT_GST_RATES = [
  { code: 'GST-0', name: 'Nil / Exempt 0%', taxType: 'GST', ratePercent: 0, cgstRate: 0, sgstRate: 0, igstRate: 0, itcEligible: false, supplyCategory: 'NIL_RATED' },
  { code: 'GST-5', name: 'GST 5% (CGST 2.5% + SGST 2.5%)', taxType: 'GST', ratePercent: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 5, itcEligible: true, supplyCategory: 'TAXABLE' },
  { code: 'GST-12', name: 'GST 12% (CGST 6% + SGST 6%)', taxType: 'GST', ratePercent: 12, cgstRate: 6, sgstRate: 6, igstRate: 12, itcEligible: true, supplyCategory: 'TAXABLE' },
  { code: 'GST-18', name: 'GST 18% (CGST 9% + SGST 9%)', taxType: 'GST', ratePercent: 18, cgstRate: 9, sgstRate: 9, igstRate: 18, itcEligible: true, supplyCategory: 'TAXABLE' },
  { code: 'GST-28', name: 'GST 28% (CGST 14% + SGST 14%)', taxType: 'GST', ratePercent: 28, cgstRate: 14, sgstRate: 14, igstRate: 28, itcEligible: true, supplyCategory: 'TAXABLE' },
];

@Injectable()
export class FinGstService {
  private seeded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private toReturnPeriod(date: Date): string {
    const dt = new Date(date);
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const y = dt.getUTCFullYear();
    return `${m}${y}`;
  }

  private async ensureDefaultRates(workspaceId?: string | null) {
    if (this.seeded) return;
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    const count = await this.prisma.finTaxRate.count();
    if (count === 0) {
      for (const r of DEFAULT_GST_RATES) {
        await this.prisma.finTaxRate.upsert({
          where: { code: r.code },
          update: {},
          create: { ...r, workspaceId: workspaceId ?? null },
        });
      }
    }
    this.seeded = true;
  }

  // ---- CONFIGURABLE TAX RATES ----

  async listTaxRates(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultRates(ws);

    const data = await this.prisma.finTaxRate.findMany({
      orderBy: [{ ratePercent: 'asc' }, { code: 'asc' }],
    });
    return { data };
  }

  async upsertTaxRate(dto: UpsertFinTaxRateDto, user?: any) {
    const code = dto.code.trim().toUpperCase();
    const cgst = dto.cgstRate ?? Number((dto.ratePercent / 2).toFixed(2));
    const sgst = dto.sgstRate ?? Number((dto.ratePercent - cgst).toFixed(2));
    const igst = dto.igstRate ?? dto.ratePercent;

    const saved = await this.prisma.finTaxRate.upsert({
      where: { code },
      update: {
        name: dto.name.trim(),
        taxType: dto.taxType || 'GST',
        hsnSacCode: dto.hsnSacCode || null,
        ratePercent: dto.ratePercent,
        cgstRate: cgst,
        sgstRate: sgst,
        igstRate: igst,
        cessRate: dto.cessRate ?? 0,
        isReverseChargeEligible: Boolean(dto.isReverseChargeEligible),
        itcEligible: dto.itcEligible ?? true,
        supplyCategory: dto.supplyCategory || 'TAXABLE',
        isActive: dto.isActive ?? true,
      },
      create: {
        code,
        name: dto.name.trim(),
        taxType: dto.taxType || 'GST',
        hsnSacCode: dto.hsnSacCode || null,
        ratePercent: dto.ratePercent,
        cgstRate: cgst,
        sgstRate: sgst,
        igstRate: igst,
        cessRate: dto.cessRate ?? 0,
        isReverseChargeEligible: Boolean(dto.isReverseChargeEligible),
        itcEligible: dto.itcEligible ?? true,
        supplyCategory: dto.supplyCategory || 'TAXABLE',
        isActive: dto.isActive ?? true,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'UPSERT_TAX_RATE',
      transactionType: 'GST_RATE',
      transactionNumber: saved.code,
      entityId: saved.id,
      user,
      updatedValues: { ratePercent: dto.ratePercent, supplyCategory: saved.supplyCategory },
    });

    return saved;
  }

  // ---- INVENTORY INVOICES -> GST REGISTER SYNC (ZERO DUPLICATES) ----

  async syncFromInventoryInvoices(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const settings = await this.prisma.finSettings.findFirst({ where: { workspaceId: ws } });
    const companyStateCode = settings?.stateCode || '33';

    const [purInvoices, saleInvoices, existingTxns] = await Promise.all([
      this.prisma.invPurchaseInvoice.findMany({
        include: { supplier: true },
        take: 300,
      }),
      this.prisma.invSalesInvoice.findMany({
        include: { customer: { include: { contact: true, organization: true } } },
        take: 300,
      }),
      this.prisma.finGstTransaction.findMany({
        where: { sourceModule: { in: ['INV_PURCHASE', 'INV_SALES'] } },
        select: { sourceModule: true, sourceDocumentId: true },
      }),
    ]);

    const seen = new Set(existingTxns.map((x: any) => `${x.sourceModule}:${x.sourceDocumentId}`));
    let syncedInput = 0;
    let syncedOutput = 0;

    for (const p of purInvoices) {
      if (seen.has(`INV_PURCHASE:${p.id}`)) continue;
      const gstTotalPaise = addPaise(toPaise(p.cgstAmount), toPaise(p.sgstAmount), toPaise(p.igstAmount));
      const taxablePaise = toPaise(p.taxableAmount);
      const effRate = taxablePaise > 0 ? Number(((gstTotalPaise / taxablePaise) * 100).toFixed(2)) : 0;
      const pos = p.supplier?.gstin ? p.supplier.gstin.slice(0, 2) : companyStateCode;

      await this.prisma.finGstTransaction.create({
        data: {
          direction: 'INPUT',
          supplyType: p.supplier?.gstin ? 'B2B' : 'EXEMPT',
          documentNumber: p.supplierInvoiceNumber || p.invoiceNumber,
          documentDate: p.invoiceDate,
          partyName: p.supplier?.supplierName || 'Supplier',
          partyGstin: p.supplier?.gstin || null,
          placeOfSupplyCode: pos,
          companyStateCode,
          isInterState: toPaise(p.igstAmount) > 0,
          gstRate: effRate,
          taxableValue: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(toPaise(p.cgstAmount)),
          sgstAmount: paiseToNumber(toPaise(p.sgstAmount)),
          igstAmount: paiseToNumber(toPaise(p.igstAmount)),
          totalTaxAmount: paiseToNumber(gstTotalPaise),
          itcEligibility: p.supplier?.gstin ? 'ELIGIBLE' : 'INELIGIBLE',
          returnPeriod: this.toReturnPeriod(p.invoiceDate),
          sourceModule: 'INV_PURCHASE',
          sourceDocumentId: p.id,
          workspaceId: ws,
        },
      });
      syncedInput += 1;
    }

    for (const s of saleInvoices) {
      if (seen.has(`INV_SALES:${s.id}`)) continue;
      const custName =
        s.customer?.organization?.name ||
        `${s.customer?.contact?.firstName || ''} ${s.customer?.contact?.lastName || ''}`.trim() ||
        s.customer?.customerCode ||
        'Customer';
      const gstTotalPaise = addPaise(toPaise(s.cgstAmount), toPaise(s.sgstAmount), toPaise(s.igstAmount));
      const taxablePaise = toPaise(s.taxableAmount);
      const effRate = taxablePaise > 0 ? Number(((gstTotalPaise / taxablePaise) * 100).toFixed(2)) : 0;
      const pos = s.customer?.gstin ? s.customer.gstin.slice(0, 2) : companyStateCode;

      await this.prisma.finGstTransaction.create({
        data: {
          direction: 'OUTPUT',
          supplyType: s.customer?.gstin ? 'B2B' : 'B2C',
          documentNumber: s.invoiceNumber,
          documentDate: s.invoiceDate,
          partyName: custName,
          partyGstin: s.customer?.gstin || null,
          placeOfSupplyCode: pos,
          companyStateCode,
          isInterState: toPaise(s.igstAmount) > 0,
          gstRate: effRate,
          taxableValue: paiseToNumber(taxablePaise),
          cgstAmount: paiseToNumber(toPaise(s.cgstAmount)),
          sgstAmount: paiseToNumber(toPaise(s.sgstAmount)),
          igstAmount: paiseToNumber(toPaise(s.igstAmount)),
          totalTaxAmount: paiseToNumber(gstTotalPaise),
          itcEligibility: 'NOT_APPLICABLE',
          returnPeriod: this.toReturnPeriod(s.invoiceDate),
          sourceModule: 'INV_SALES',
          sourceDocumentId: s.id,
          workspaceId: ws,
        },
      });
      syncedOutput += 1;
    }

    return { syncedInput, syncedOutput, totalSynced: syncedInput + syncedOutput };
  }

  // ---- GST TRANSACTIONS & ITC ----

  async listGstTransactions(query?: any, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const where: any = {};
    if (query?.direction && query.direction !== 'ALL') where.direction = query.direction;
    if (query?.supplyType && query.supplyType !== 'ALL') where.supplyType = query.supplyType;
    if (query?.returnPeriod) where.returnPeriod = query.returnPeriod;
    if (query?.gstr2bStatus && query.gstr2bStatus !== 'ALL') where.gstr2bStatus = query.gstr2bStatus;
    if (query?.itcEligibility && query.itcEligibility !== 'ALL') where.itcEligibility = query.itcEligibility;

    const data = await this.prisma.finGstTransaction.findMany({
      where,
      orderBy: [{ documentDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async createGstTransaction(dto: CreateGstTransactionDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const settings = await this.prisma.finSettings.findFirst({ where: { workspaceId: ws } });
    const companyStateCode = settings?.stateCode || '33';
    const cleanGstin = dto.partyGstin ? validateIndianGstin(dto.partyGstin) : null;

    const taxablePaise = toPaise(dto.taxableValue);
    const totalRate = Number(dto.gstRate || 0);
    const isZeroSupply = ['EXEMPT', 'NIL_RATED', 'NON_GST', 'EXPORT'].includes(dto.supplyType);
    const taxTotalPaise = isZeroSupply ? 0 : percentOfPaise(taxablePaise, totalRate);
    const isInterState = dto.placeOfSupplyCode.trim() !== companyStateCode.trim();
    const cgstPaise = isInterState ? 0 : Math.trunc(taxTotalPaise / 2);
    const sgstPaise = isInterState ? 0 : taxTotalPaise - cgstPaise;
    const igstPaise = isInterState ? taxTotalPaise : 0;
    const cessPaise = toPaise(dto.cessAmount || 0);

    const docDate = new Date(dto.documentDate);
    const created = await this.prisma.finGstTransaction.create({
      data: {
        direction: dto.direction,
        supplyType: dto.supplyType,
        documentNumber: dto.documentNumber.trim(),
        documentDate: docDate,
        partyName: dto.partyName.trim(),
        partyGstin: cleanGstin,
        placeOfSupplyCode: dto.placeOfSupplyCode.trim(),
        companyStateCode,
        isInterState,
        hsnSacCode: dto.hsnSacCode || null,
        gstRate: totalRate,
        taxableValue: paiseToNumber(taxablePaise),
        cgstAmount: paiseToNumber(cgstPaise),
        sgstAmount: paiseToNumber(sgstPaise),
        igstAmount: paiseToNumber(igstPaise),
        cessAmount: paiseToNumber(cessPaise),
        totalTaxAmount: paiseToNumber(taxTotalPaise + cessPaise),
        isReverseCharge: Boolean(dto.isReverseCharge) || dto.supplyType === 'RCM',
        itcEligibility:
          dto.direction === 'OUTPUT'
            ? 'NOT_APPLICABLE'
            : dto.itcEligibility || (isZeroSupply ? 'INELIGIBLE' : 'ELIGIBLE'),
        returnPeriod: this.toReturnPeriod(docDate),
        sourceModule: 'MANUAL_GST',
        workspaceId: ws,
      },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'CREATE_GST_TRANSACTION',
      transactionType: 'GST_TRANSACTION',
      transactionNumber: created.documentNumber,
      entityId: created.id,
      user,
      updatedValues: {
        direction: created.direction,
        supplyType: created.supplyType,
        taxableValue: created.taxableValue,
        totalTaxAmount: created.totalTaxAmount,
      },
    });

    return created;
  }

  async updateItcStatus(id: string, dto: UpdateItcStatusDto, user?: any) {
    const txn = await this.prisma.finGstTransaction.findUnique({ where: { id } });
    if (!txn) throw new NotFoundException('GST transaction not found');
    if (txn.direction !== 'INPUT') {
      throw new BadRequestException('ITC eligibility applies only to INPUT GST records.');
    }

    const revPaise =
      dto.itcEligibility === 'REVERSED'
        ? toPaise(dto.itcReversedAmount ?? txn.totalTaxAmount)
        : 0;

    return this.prisma.$transaction(async (tx) => {
      if (dto.postReversalJournal && revPaise > 0 && txn.itcEligibility !== 'REVERSED') {
        const settings = await tx.finSettings.findFirst({ where: { workspaceId: txn.workspaceId ?? null } });
        const expAcc = settings?.defaultPurchaseAccountId;
        const inputGstAcc =
          toPaise(txn.igstAmount) > 0
            ? settings?.defaultInputIgstAccountId
            : settings?.defaultInputCgstAccountId;

        if (expAcc && inputGstAcc) {
          const lines: JournalLineInput[] = [
            { accountId: expAcc, description: `ITC Reversal expense - ${txn.documentNumber}`, debitAmount: paiseToNumber(revPaise), creditAmount: 0 },
            { accountId: inputGstAcc, description: `Input Tax Credit reversed - ${txn.documentNumber}`, debitAmount: 0, creditAmount: paiseToNumber(revPaise), taxComponent: 'GST' },
          ];
          await this.postingHelper.createJournal(tx, {
            journalDate: new Date(),
            voucherType: 'JOURNAL',
            narration: `GST ITC Reversal against ${txn.documentNumber} (${txn.partyName})`,
            referenceNumber: txn.documentNumber,
            sourceModule: 'GST_ITC_REVERSAL',
            sourceDocumentId: txn.id,
            lines,
            postImmediately: true,
            user,
            workspaceId: txn.workspaceId,
          });
        }
      }

      const updated = await tx.finGstTransaction.update({
        where: { id },
        data: {
          itcEligibility: dto.itcEligibility,
          itcReversedAmount: paiseToNumber(revPaise),
        },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'UPDATE_ITC_STATUS',
        transactionType: 'GST_TRANSACTION',
        transactionNumber: txn.documentNumber,
        entityId: txn.id,
        user,
        previousValues: { itcEligibility: txn.itcEligibility },
        updatedValues: { itcEligibility: dto.itcEligibility, itcReversedAmount: updated.itcReversedAmount },
        tx,
      });

      return updated;
    });
  }

  // ---- GST DASHBOARD, GSTR-1 & GSTR-3B PREPARATION ----

  async getGstDashboard(returnPeriod?: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = returnPeriod ? { returnPeriod } : {};
    const txns = await this.prisma.finGstTransaction.findMany({ where });

    let inputTaxPaise = 0;
    let eligibleItcPaise = 0;
    let reversedItcPaise = 0;
    let ineligibleItcPaise = 0;
    let outputTaxPaise = 0;
    let rcmLiabilityPaise = 0;

    let outCgst = 0;
    let outSgst = 0;
    let outIgst = 0;
    let inCgst = 0;
    let inSgst = 0;
    let inIgst = 0;

    for (const t of txns) {
      const cgst = toPaise(t.cgstAmount);
      const sgst = toPaise(t.sgstAmount);
      const igst = toPaise(t.igstAmount);
      const total = toPaise(t.totalTaxAmount);
      const rev = toPaise(t.itcReversedAmount);

      if (t.direction === 'INPUT') {
        inputTaxPaise += total;
        if (t.isReverseCharge) rcmLiabilityPaise += total;
        if (t.itcEligibility === 'ELIGIBLE') {
          eligibleItcPaise += total - rev;
          inCgst += cgst;
          inSgst += sgst;
          inIgst += igst;
        } else if (t.itcEligibility === 'REVERSED') {
          reversedItcPaise += rev || total;
        } else {
          ineligibleItcPaise += total;
        }
      } else {
        const sign = t.supplyType === 'CREDIT_NOTE' ? -1 : 1;
        outputTaxPaise += sign * total;
        outCgst += sign * cgst;
        outSgst += sign * sgst;
        outIgst += sign * igst;
      }
    }

    const totalOutputPlusRcm = outputTaxPaise + rcmLiabilityPaise;
    const netDiff = totalOutputPlusRcm - eligibleItcPaise;

    return {
      returnPeriod: returnPeriod || 'ALL_PERIODS',
      kpis: {
        totalInputGst: paiseToNumber(inputTaxPaise),
        eligibleItc: paiseToNumber(eligibleItcPaise),
        reversedItc: paiseToNumber(reversedItcPaise),
        ineligibleItc: paiseToNumber(ineligibleItcPaise),
        totalOutputGst: paiseToNumber(outputTaxPaise),
        rcmLiability: paiseToNumber(rcmLiabilityPaise),
        netGstPayable: netDiff > 0 ? paiseToNumber(netDiff) : 0,
        itcCarryForward: netDiff < 0 ? paiseToNumber(Math.abs(netDiff)) : 0,
      },
      headwise: {
        output: { cgst: paiseToNumber(outCgst), sgst: paiseToNumber(outSgst), igst: paiseToNumber(outIgst) },
        inputEligible: { cgst: paiseToNumber(inCgst), sgst: paiseToNumber(inSgst), igst: paiseToNumber(inIgst) },
      },
      transactionCount: txns.length,
    };
  }

  async prepareGstr1(returnPeriod: string, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const outTxns = await this.prisma.finGstTransaction.findMany({
      where: { direction: 'OUTPUT', ...(returnPeriod ? { returnPeriod } : {}) },
      orderBy: { documentDate: 'asc' },
    });

    const b2b = outTxns.filter((t: any) => t.supplyType === 'B2B' && t.partyGstin);
    const b2c = outTxns.filter((t: any) => t.supplyType === 'B2C' || (!t.partyGstin && t.supplyType === 'B2B'));
    const exports = outTxns.filter((t: any) => t.supplyType === 'EXPORT');
    const cdnr = outTxns.filter((t: any) => t.supplyType === 'CREDIT_NOTE' || t.supplyType === 'DEBIT_NOTE');
    const exemptNilNonGst = outTxns.filter((t: any) => ['EXEMPT', 'NIL_RATED', 'NON_GST'].includes(t.supplyType));

    const summarize = (list: any[]) => ({
      count: list.length,
      taxableValue: paiseToNumber(list.reduce((s, r) => s + toPaise(r.taxableValue), 0)),
      cgst: paiseToNumber(list.reduce((s, r) => s + toPaise(r.cgstAmount), 0)),
      sgst: paiseToNumber(list.reduce((s, r) => s + toPaise(r.sgstAmount), 0)),
      igst: paiseToNumber(list.reduce((s, r) => s + toPaise(r.igstAmount), 0)),
      totalTax: paiseToNumber(list.reduce((s, r) => s + toPaise(r.totalTaxAmount), 0)),
      rows: list,
    });

    return {
      returnPeriod: returnPeriod || 'ALL',
      notice: 'GSTR-1 Preparation Sheet generated from CRM Finance books. Submit/file only via authorized GSTN portal integration.',
      sections: {
        b2b: summarize(b2b),
        b2c: summarize(b2c),
        exports: summarize(exports),
        creditDebitNotes: summarize(cdnr),
        exemptNilNonGst: summarize(exemptNilNonGst),
      },
    };
  }

  async prepareGstr3b(returnPeriod: string, user?: any) {
    const dash = await this.getGstDashboard(returnPeriod, user);
    return {
      returnPeriod: dash.returnPeriod,
      notice: 'GSTR-3B Preparation Summary from posted & synced GST transactions. Does not represent completed government filing without portal ARN.',
      table3_1_outwardAndRcm: {
        outwardTaxableTax: dash.kpis.totalOutputGst,
        inwardRcmLiability: dash.kpis.rcmLiability,
        cgst: dash.headwise.output.cgst,
        sgst: dash.headwise.output.sgst,
        igst: dash.headwise.output.igst,
      },
      table4_eligibleItc: {
        grossInputGst: dash.kpis.totalInputGst,
        itcReversed: dash.kpis.reversedItc,
        ineligibleItc: dash.kpis.ineligibleItc,
        netItcAvailable: dash.kpis.eligibleItc,
        headwise: dash.headwise.inputEligible,
      },
      table6_taxPayable: {
        netCashGstPayable: dash.kpis.netGstPayable,
        itcCarryForward: dash.kpis.itcCarryForward,
      },
    };
  }

  // ---- GSTR-2B RECONCILIATION ----

  async listReconciliations() {
    const data = await this.prisma.finGstReconciliation.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return { data };
  }

  async reconcileGstr2b(dto: ReconcileGstr2bDto, user?: any) {
    const bookInputs = await this.prisma.finGstTransaction.findMany({
      where: { direction: 'INPUT', returnPeriod: dto.returnPeriod },
    });

    const bookByKey = new Map<string, any>();
    for (const b of bookInputs) {
      const k = `${(b.partyGstin || '').toUpperCase()}|${b.documentNumber.trim().toUpperCase()}`;
      bookByKey.set(k, b);
    }

    let matchedCount = 0;
    let mismatchCount = 0;
    let missingInBooksCnt = 0;
    let portalTaxablePaise = 0;
    let portalTaxPaise = 0;
    const seenBookIds = new Set<string>();
    const results: any[] = [];

    for (const p of dto.portalRows) {
      const pTaxable = toPaise(p.taxableValue);
      const pTax = toPaise(p.totalTaxAmount);
      portalTaxablePaise += pTaxable;
      portalTaxPaise += pTax;

      const k = `${p.partyGstin.trim().toUpperCase()}|${p.documentNumber.trim().toUpperCase()}`;
      const match = bookByKey.get(k);
      if (!match) {
        missingInBooksCnt += 1;
        results.push({ status: 'MISSING_IN_BOOKS', portalRow: p });
        continue;
      }

      seenBookIds.add(match.id);
      const bTaxable = toPaise(match.taxableValue);
      const bTax = toPaise(match.totalTaxAmount);
      const diffTaxPaise = pTax - bTax;
      const isExact = Math.abs(diffTaxPaise) <= 100 && Math.abs(pTaxable - bTaxable) <= 100; // ₹1 rounding tolerance

      const nextStatus = isExact ? 'MATCHED' : 'MISMATCH';
      if (isExact) matchedCount += 1;
      else mismatchCount += 1;

      await this.prisma.finGstTransaction.update({
        where: { id: match.id },
        data: { gstr2bStatus: nextStatus },
      });
      results.push({
        status: nextStatus,
        documentNumber: p.documentNumber,
        partyGstin: p.partyGstin,
        portalTax: paiseToNumber(pTax),
        bookTax: paiseToNumber(bTax),
        variance: paiseToNumber(diffTaxPaise),
      });
    }

    let missingInPortalCnt = 0;
    for (const b of bookInputs) {
      if (!seenBookIds.has(b.id)) {
        missingInPortalCnt += 1;
        await this.prisma.finGstTransaction.update({
          where: { id: b.id },
          data: { gstr2bStatus: 'PENDING_PORTAL' },
        });
      }
    }

    const bookTaxablePaise = bookInputs.reduce((s: number, b: any) => s + toPaise(b.taxableValue), 0);
    const bookTaxTotalPaise = bookInputs.reduce((s: number, b: any) => s + toPaise(b.totalTaxAmount), 0);

    const recon = await this.prisma.finGstReconciliation.create({
      data: {
        returnPeriod: dto.returnPeriod,
        returnType: 'GSTR2B',
        bookTaxableTotal: paiseToNumber(bookTaxablePaise),
        bookTaxTotal: paiseToNumber(bookTaxTotalPaise),
        portalTaxableTotal: paiseToNumber(portalTaxablePaise),
        portalTaxTotal: paiseToNumber(portalTaxPaise),
        matchedCount,
        mismatchCount,
        missingInPortalCnt,
        missingInBooksCnt,
        preparationStatus: dto.portalAckNumber ? 'VERIFIED_FILED' : 'RECONCILED',
        portalAckNumber: dto.portalAckNumber || null,
        reconciledBy: user?.id ?? user?.userId ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    return { reconciliation: recon, lineComparison: results };
  }

  // ---- E-INVOICE & E-WAY BILL TRACKING ----

  async listEInvoices() {
    const data = await this.prisma.finEInvoiceRecord.findMany({ orderBy: { createdAt: 'desc' } });
    return { data };
  }

  async upsertEInvoice(dto: UpsertEInvoiceDto, user?: any) {
    const invNum = dto.invoiceNumber.trim();
    const hasVerifiedIrp = Boolean(dto.irn?.trim() && dto.ackNumber?.trim());
    const saved = await this.prisma.finEInvoiceRecord.upsert({
      where: { invoiceNumber: invNum },
      update: {
        salesInvoiceId: dto.salesInvoiceId || undefined,
        irn: dto.irn?.trim() || undefined,
        ackNumber: dto.ackNumber?.trim() || undefined,
        ackDate: dto.ackDate ? new Date(dto.ackDate) : undefined,
        signedInvoiceRef: dto.signedInvoiceRef || undefined,
        qrCodeRef: dto.qrCodeRef || undefined,
        status: hasVerifiedIrp ? 'IRN_RECORDED' : 'PENDING_IRP',
      },
      create: {
        salesInvoiceId: dto.salesInvoiceId || null,
        invoiceNumber: invNum,
        irn: dto.irn?.trim() || null,
        ackNumber: dto.ackNumber?.trim() || null,
        ackDate: dto.ackDate ? new Date(dto.ackDate) : null,
        signedInvoiceRef: dto.signedInvoiceRef || null,
        qrCodeRef: dto.qrCodeRef || null,
        status: hasVerifiedIrp ? 'IRN_RECORDED' : 'PENDING_IRP',
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
    return saved;
  }

  async cancelEInvoice(id: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Cancellation reason is required.');
    const rec = await this.prisma.finEInvoiceRecord.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException('E-Invoice record not found');
    return this.prisma.finEInvoiceRecord.update({
      where: { id },
      data: { status: 'CANCELLED', cancellationReason: reason.trim(), cancelledAt: new Date() },
    });
  }

  async listEWayBills() {
    const [financeBills, challanRefs] = await Promise.all([
      this.prisma.finEWayBillRecord.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.invDeliveryChallan.findMany({
        where: { ewayBillRef: { not: null } },
        select: { id: true, challanNumber: true, ewayBillRef: true, vehicleNumber: true, transportDetails: true, dispatchDate: true },
        orderBy: { dispatchDate: 'desc' },
        take: 100,
      }),
    ]);
    return { data: financeBills, inventoryChallanEwayRefs: challanRefs };
  }

  async createEWayBill(dto: UpsertEWayBillDto, user?: any) {
    const num = dto.ewayBillNumber.trim();
    const existing = await this.prisma.finEWayBillRecord.findUnique({ where: { ewayBillNumber: num } });
    if (existing) throw new ConflictException(`E-Way Bill '${num}' already recorded.`);

    return this.prisma.finEWayBillRecord.create({
      data: {
        ewayBillNumber: num,
        documentNumber: dto.documentNumber.trim(),
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        transporterName: dto.transporterName || null,
        transporterId: dto.transporterId || null,
        vehicleNumber: dto.vehicleNumber || null,
        dispatchFrom: dto.dispatchFrom || null,
        deliverTo: dto.deliverTo || null,
        createdBy: user?.id ?? user?.userId ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });
  }
}
