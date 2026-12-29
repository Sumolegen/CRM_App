import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
  subPaise,
  toPaise,
} from '../common';
import {
  AcquireFixedAssetDto,
  ApproveDisposalDto,
  RunDepreciationDto,
  SubmitDisposalDto,
  TransferFixedAssetDto,
  UpsertAssetCategoryDto,
} from './dto/fixed-assets.dto';

const DEFAULT_ASSET_CATEGORIES = [
  { code: 'BLDG', name: 'Buildings', bookMethod: 'SLM', defaultUsefulLifeYr: 30, defaultBookRatePct: 3.17, taxBlockName: 'Buildings (10%)', defaultTaxRatePct: 10 },
  { code: 'FURN', name: 'Furniture & Fixtures', bookMethod: 'SLM', defaultUsefulLifeYr: 10, defaultBookRatePct: 9.5, taxBlockName: 'Furniture & Fittings (10%)', defaultTaxRatePct: 10 },
  { code: 'COMP', name: 'Computers & IT Equipment', bookMethod: 'SLM', defaultUsefulLifeYr: 3, defaultBookRatePct: 31.67, taxBlockName: 'Computers & Software (40%)', defaultTaxRatePct: 40 },
  { code: 'VEH', name: 'Vehicles', bookMethod: 'SLM', defaultUsefulLifeYr: 8, defaultBookRatePct: 11.88, taxBlockName: 'Motor Vehicles (15%)', defaultTaxRatePct: 15 },
  { code: 'MACH', name: 'Plant & Machinery', bookMethod: 'SLM', defaultUsefulLifeYr: 15, defaultBookRatePct: 6.33, taxBlockName: 'Plant & Machinery (15%)', defaultTaxRatePct: 15 },
  { code: 'OEQU', name: 'Office Equipment', bookMethod: 'SLM', defaultUsefulLifeYr: 5, defaultBookRatePct: 19, taxBlockName: 'Plant & Machinery (15%)', defaultTaxRatePct: 15 },
  { code: 'ELEC', name: 'Electrical Equipment', bookMethod: 'SLM', defaultUsefulLifeYr: 10, defaultBookRatePct: 9.5, taxBlockName: 'Furniture & Fittings (10%)', defaultTaxRatePct: 10 },
  { code: 'OTHER', name: 'Other Fixed Assets', bookMethod: 'SLM', defaultUsefulLifeYr: 5, defaultBookRatePct: 18, taxBlockName: 'General Block (15%)', defaultTaxRatePct: 15 },
];

@Injectable()
export class FinFixedAssetsService {
  private seeded = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
    private readonly postingHelper: FinPostingHelper,
  ) {}

  private async ensureDefaultCategories(workspaceId?: string | null) {
    if (this.seeded) return;
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    const count = await this.prisma.finAssetCategory.count();
    if (count === 0) {
      const settings = await this.prisma.finSettings.findFirst();
      for (const c of DEFAULT_ASSET_CATEGORIES) {
        await this.prisma.finAssetCategory.upsert({
          where: { code: c.code },
          update: {},
          create: {
            ...c,
            assetAccountId: settings?.defaultFixedAssetAccountId || null,
            depExpenseAccountId: settings?.defaultDepExpenseAccountId || null,
            accumDepAccountId: settings?.defaultAccumDepAccountId || null,
            workspaceId: workspaceId ?? null,
          },
        });
      }
    }
    this.seeded = true;
  }

  private async nextAssetCode(tx: any, catCode: string) {
    const count = await tx.finFixedAsset.count();
    for (let i = 1; i <= 15; i++) {
      const cand = `FA-${catCode}-${String(count + i).padStart(4, '0')}`;
      const existing = await tx.finFixedAsset.findUnique({ where: { assetCode: cand }, select: { id: true } });
      if (!existing) return cand;
    }
    return `FA-${catCode}-${Date.now().toString().slice(-6)}`;
  }

  // ---- ASSET CATEGORIES ----

  async listCategories(user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultCategories(ws);
    const data = await this.prisma.finAssetCategory.findMany({
      include: {
        assetAccount: { select: { id: true, code: true, name: true } },
        depExpenseAccount: { select: { id: true, code: true, name: true } },
        accumDepAccount: { select: { id: true, code: true, name: true } },
      },
      orderBy: { name: 'asc' },
    });
    return { data };
  }

  async upsertCategory(dto: UpsertAssetCategoryDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    const code = dto.code.trim().toUpperCase();
    const settings = await this.prisma.finSettings.findFirst({ where: { workspaceId: ws } });

    return this.prisma.finAssetCategory.upsert({
      where: { code },
      update: {
        name: dto.name.trim(),
        bookMethod: dto.bookMethod || 'SLM',
        defaultUsefulLifeYr: dto.defaultUsefulLifeYr ?? 5,
        defaultBookRatePct: dto.defaultBookRatePct ?? 18,
        taxBlockName: dto.taxBlockName || null,
        defaultTaxRatePct: dto.defaultTaxRatePct ?? 15,
        assetAccountId: dto.assetAccountId ?? undefined,
        depExpenseAccountId: dto.depExpenseAccountId ?? undefined,
        accumDepAccountId: dto.accumDepAccountId ?? undefined,
        isActive: dto.isActive ?? true,
      },
      create: {
        code,
        name: dto.name.trim(),
        bookMethod: dto.bookMethod || 'SLM',
        defaultUsefulLifeYr: dto.defaultUsefulLifeYr ?? 5,
        defaultBookRatePct: dto.defaultBookRatePct ?? 18,
        taxBlockName: dto.taxBlockName || null,
        defaultTaxRatePct: dto.defaultTaxRatePct ?? 15,
        assetAccountId: dto.assetAccountId || settings?.defaultFixedAssetAccountId || null,
        depExpenseAccountId: dto.depExpenseAccountId || settings?.defaultDepExpenseAccountId || null,
        accumDepAccountId: dto.accumDepAccountId || settings?.defaultAccumDepAccountId || null,
        isActive: dto.isActive ?? true,
        workspaceId: ws,
      },
    });
  }

  // ---- FIXED ASSET REGISTER & ACQUISITION ----

  async listAssets(query?: any, user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const where: any = {};
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.categoryId) where.categoryId = query.categoryId;
    if (query?.branchId) where.branchId = query.branchId;

    const data = await this.prisma.finFixedAsset.findMany({
      where,
      include: {
        category: true,
        supplier: { select: { id: true, supplierCode: true, supplierName: true } },
        branch: { select: { id: true, code: true, name: true } },
        assignedEmployee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 300,
    });
    return { data };
  }

  async acquireAsset(dto: AcquireFixedAssetDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);
    await this.ensureDefaultCategories(ws);

    const cat = await this.prisma.finAssetCategory.findUnique({ where: { id: dto.categoryId } });
    if (!cat) throw new NotFoundException('Asset category not found');

    const costPaise = toPaise(dto.purchaseCost);
    const salvagePaise = toPaise(dto.salvageValue || 0);
    if (salvagePaise >= costPaise) {
      throw new BadRequestException('Salvage value must be strictly less than purchase cost.');
    }

    const actorId = user?.id ?? user?.userId ?? null;
    const purDate = new Date(dto.purchaseDate);
    const putDate = dto.putToUseDate ? new Date(dto.putToUseDate) : purDate;

    return this.prisma.$transaction(async (tx) => {
      const assetCode = dto.assetCode?.trim() || (await this.nextAssetCode(tx, cat.code));
      const dup = await tx.finFixedAsset.findUnique({ where: { assetCode } });
      if (dup) throw new ConflictException(`Asset code '${assetCode}' already exists.`);

      let journalId: string | null = null;
      if (dto.postAcquisitionJournal) {
        const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
        const assetCoa = cat.assetAccountId || settings?.defaultFixedAssetAccountId;
        const creditCoa = dto.settlementAccountId || settings?.defaultApAccountId || settings?.defaultBankAccountId;
        if (!assetCoa || !creditCoa) {
          throw new BadRequestException('Fixed Asset / AP / Bank COA accounts must be configured.');
        }

        const lines: JournalLineInput[] = [
          {
            accountId: assetCoa,
            branchId: dto.branchId || null,
            description: `Capitalisation of Fixed Asset ${assetCode} (${dto.assetName})`,
            debitAmount: paiseToNumber(costPaise),
            creditAmount: 0,
          },
          {
            accountId: creditCoa,
            branchId: dto.branchId || null,
            description: `Payable/Payment for Fixed Asset ${assetCode}`,
            debitAmount: 0,
            creditAmount: paiseToNumber(costPaise),
          },
        ];

        const journal = await this.postingHelper.createJournal(tx, {
          journalDate: purDate,
          voucherType: 'JOURNAL',
          narration: `Asset Acquisition: ${assetCode} - ${dto.assetName}`,
          referenceNumber: dto.invoiceRef || assetCode,
          sourceModule: 'FIXED_ASSET_ACQ',
          sourceDocumentId: assetCode,
          branchId: dto.branchId || null,
          lines,
          postImmediately: true,
          user,
          workspaceId: ws,
        });
        journalId = journal.id;
      }

      const created = await tx.finFixedAsset.create({
        data: {
          assetCode,
          assetName: dto.assetName.trim(),
          categoryId: cat.id,
          purchaseDate: purDate,
          putToUseDate: putDate,
          purchaseCost: paiseToNumber(costPaise),
          salvageValue: paiseToNumber(salvagePaise),
          supplierId: dto.supplierId || null,
          invoiceRef: dto.invoiceRef?.trim() || null,
          usefulLifeYears: dto.usefulLifeYears ?? cat.defaultUsefulLifeYr,
          depreciationMethod: dto.depreciationMethod || cat.bookMethod || 'SLM',
          depreciationRatePct: dto.depreciationRatePct ?? Number(cat.defaultBookRatePct),
          taxDepreciationRatePct: dto.taxDepreciationRatePct ?? Number(cat.defaultTaxRatePct),
          accumulatedDepreciation: 0,
          taxAccumulatedDep: 0,
          currentBookValue: paiseToNumber(costPaise),
          currentTaxWdv: paiseToNumber(costPaise),
          branchId: dto.branchId || null,
          locationText: dto.locationText?.trim() || null,
          assignedEmployeeId: dto.assignedEmployeeId || null,
          acquisitionJournalId: journalId,
          status: 'ACTIVE',
          createdBy: actorId,
          workspaceId: ws,
        },
        include: { category: true, branch: true, assignedEmployee: true },
      });

      await this.auditHelper.logFinancialEvent({
        action: 'ACQUIRE_FIXED_ASSET',
        transactionType: 'FIXED_ASSET',
        transactionNumber: created.assetCode,
        entityId: created.id,
        user,
        updatedValues: { purchaseCost: created.purchaseCost, method: created.depreciationMethod },
        tx,
      });

      return created;
    });
  }

  async transferOrAllocateAsset(id: string, dto: TransferFixedAssetDto, user?: any) {
    const existing = await this.prisma.finFixedAsset.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Fixed asset not found');
    if (existing.status === 'DISPOSED' || existing.status === 'WRITTEN_OFF') {
      throw new BadRequestException('Cannot transfer or allocate a disposed/written-off asset.');
    }

    const updated = await this.prisma.finFixedAsset.update({
      where: { id },
      data: {
        branchId: dto.branchId !== undefined ? dto.branchId || null : existing.branchId,
        locationText: dto.locationText !== undefined ? dto.locationText?.trim() || null : existing.locationText,
        assignedEmployeeId:
          dto.assignedEmployeeId !== undefined ? dto.assignedEmployeeId || null : existing.assignedEmployeeId,
      },
      include: { category: true, branch: true, assignedEmployee: true },
    });

    await this.auditHelper.logFinancialEvent({
      action: 'ALLOCATE_TRANSFER_ASSET',
      transactionType: 'FIXED_ASSET',
      transactionNumber: updated.assetCode,
      entityId: updated.id,
      user,
      previousValues: {
        branchId: existing.branchId,
        locationText: existing.locationText,
        assignedEmployeeId: existing.assignedEmployeeId,
      },
      updatedValues: {
        branchId: updated.branchId,
        locationText: updated.locationText,
        assignedEmployeeId: updated.assignedEmployeeId,
        reason: dto.reason,
      },
    });

    return updated;
  }

  // ---- DUAL BOOK vs TAX DEPRECIATION ENGINE ----

  async listDepreciations(query?: any) {
    const where: any = {};
    if (query?.assetId) where.assetId = query.assetId;
    if (query?.periodCode) where.periodCode = query.periodCode;
    const data = await this.prisma.finDepreciationEntry.findMany({
      where,
      include: {
        asset: { select: { id: true, assetCode: true, assetName: true, depreciationMethod: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: [{ depreciationDate: 'desc' }, { createdAt: 'desc' }],
      take: 400,
    });
    return { data };
  }

  async runDepreciation(dto: RunDepreciationDto, user?: any) {
    const ws = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(ws);

    const depDate = new Date(dto.depreciationDate);
    const fy = getIndianFiscalYearInfo(depDate);
    const periodCode = dto.periodCode.trim();
    const postJournal = dto.postJournal ?? true;
    const actorId = user?.id ?? user?.userId ?? null;

    return this.prisma.$transaction(async (tx) => {
      const assets = await tx.finFixedAsset.findMany({
        where: {
          status: 'ACTIVE',
          purchaseDate: { lte: depDate },
          ...(dto.assetIds?.length ? { id: { in: dto.assetIds } } : {}),
        },
        include: { category: true },
      });

      const settings = await tx.finSettings.findFirst({ where: { workspaceId: ws } });
      const entriesCreated: any[] = [];
      let totalBookDepPaise = 0;

      // Track COA pair totals for combined GL posting
      const pairTotals = new Map<string, { depExpId: string; accumId: string; paise: number; names: string[] }>();

      for (const a of assets) {
        const alreadyRun = await tx.finDepreciationEntry.findUnique({
          where: { assetId_periodCode: { assetId: a.id, periodCode } },
        });
        if (alreadyRun) continue;

        const costP = toPaise(a.purchaseCost);
        const salvageP = toPaise(a.salvageValue);
        const currBookP = toPaise(a.currentBookValue);
        const currTaxWdvP = toPaise(a.currentTaxWdv);
        const maxBookDepP = Math.max(0, subPaise(currBookP, salvageP));

        let bookDepP = 0;
        if (maxBookDepP > 0) {
          if (a.depreciationMethod === 'SLM') {
            const depreciableP = subPaise(costP, salvageP);
            const totalMonths = Math.max(1, Number(a.usefulLifeYears || 5) * 12);
            bookDepP = Math.round(depreciableP / totalMonths);
          } else {
            // Book WDV monthly charge = currBookValue * annualRate% / 12
            const rate = Number(a.depreciationRatePct || 0);
            bookDepP = Math.round((currBookP * (rate / 100)) / 12);
          }
          bookDepP = Math.min(bookDepP, maxBookDepP);
        }

        // Separate Income-tax Act Block WDV monthly computation
        let effTaxRate = Number(a.taxDepreciationRatePct || 0);
        if (dto.applyHalfYearTaxRule && a.putToUseDate) {
          const putDt = new Date(a.putToUseDate);
          const daysToFyEnd = Math.ceil((fy.endDate.getTime() - putDt.getTime()) / (1000 * 60 * 60 * 24));
          if (putDt >= fy.startDate && daysToFyEnd < 180) {
            effTaxRate = effTaxRate / 2;
          }
        }
        const rawTaxDepP = Math.round((currTaxWdvP * (effTaxRate / 100)) / 12);
        const taxDepP = Math.min(currTaxWdvP, Math.max(0, rawTaxDepP));

        if (bookDepP <= 0 && taxDepP <= 0) continue;

        const nextBookP = subPaise(currBookP, bookDepP);
        const nextTaxP = subPaise(currTaxWdvP, taxDepP);
        const nextStatus = nextBookP <= salvageP ? 'FULLY_DEPRECIATED' : 'ACTIVE';

        totalBookDepPaise += bookDepP;

        const depExpId = a.category?.depExpenseAccountId || settings?.defaultDepExpenseAccountId;
        const accumId = a.category?.accumDepAccountId || settings?.defaultAccumDepAccountId;
        if (postJournal && bookDepP > 0 && depExpId && accumId) {
          const key = `${depExpId}|${accumId}`;
          const grp = pairTotals.get(key) || { depExpId, accumId, paise: 0, names: [] };
          grp.paise += bookDepP;
          grp.names.push(a.assetCode);
          pairTotals.set(key, grp);
        }

        await tx.finFixedAsset.update({
          where: { id: a.id },
          data: {
            accumulatedDepreciation: paiseToNumber(addPaise(toPaise(a.accumulatedDepreciation), bookDepP)),
            taxAccumulatedDep: paiseToNumber(addPaise(toPaise(a.taxAccumulatedDep), taxDepP)),
            currentBookValue: paiseToNumber(nextBookP),
            currentTaxWdv: paiseToNumber(nextTaxP),
            status: nextStatus,
          },
        });

        const entry = await tx.finDepreciationEntry.create({
          data: {
            assetId: a.id,
            depreciationDate: depDate,
            fiscalYearCode: fy.code,
            periodCode,
            bookDepreciationAmt: paiseToNumber(bookDepP),
            taxDepreciationAmt: paiseToNumber(taxDepP),
            closingBookValue: paiseToNumber(nextBookP),
            closingTaxWdv: paiseToNumber(nextTaxP),
            createdBy: actorId,
          },
        });
        entriesCreated.push(entry);
      }

      let journalId: string | null = null;
      if (postJournal && totalBookDepPaise > 0 && pairTotals.size > 0) {
        const lines: JournalLineInput[] = [];
        for (const grp of pairTotals.values()) {
          const amt = paiseToNumber(grp.paise);
          lines.push({
            accountId: grp.depExpId,
            description: `Monthly Book Depreciation (${periodCode}): ${grp.names.join(', ')}`,
            debitAmount: amt,
            creditAmount: 0,
          });
          lines.push({
            accountId: grp.accumId,
            description: `Accumulated Depreciation (${periodCode})`,
            debitAmount: 0,
            creditAmount: amt,
          });
        }

        const journal = await this.postingHelper.createJournal(tx, {
          journalDate: depDate,
          voucherType: 'JOURNAL',
          narration: `Book Depreciation Run for ${periodCode} (${fy.code})`,
          referenceNumber: `DEP-${periodCode}`,
          sourceModule: 'FIXED_ASSET_DEP',
          sourceDocumentId: `DEP-${periodCode}-${Date.now()}`,
          lines,
          postImmediately: true,
          user,
          workspaceId: ws,
        });
        journalId = journal.id;

        if (entriesCreated.length > 0) {
          await tx.finDepreciationEntry.updateMany({
            where: { id: { in: entriesCreated.map((e) => e.id) } },
            data: { journalId },
          });
        }
      }

      return {
        periodCode,
        fiscalYearCode: fy.code,
        assetsDepreciated: entriesCreated.length,
        totalBookDepreciation: paiseToNumber(totalBookDepPaise),
        journalId,
      };
    });
  }

  // ---- ASSET DISPOSAL / WRITE-OFF WITH APPROVAL ----

  async listDisposals() {
    const data = await this.prisma.finAssetDisposal.findMany({
      include: {
        asset: { select: { id: true, assetCode: true, assetName: true, purchaseCost: true, categoryId: true } },
        journal: { select: { id: true, journalNumber: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data };
  }

  async submitDisposal(assetId: string, dto: SubmitDisposalDto, user?: any) {
    const asset = await this.prisma.finFixedAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new NotFoundException('Fixed asset not found');
    if (asset.status === 'DISPOSED' || asset.status === 'WRITTEN_OFF') {
      throw new BadRequestException(`Asset '${asset.assetCode}' is already ${asset.status}.`);
    }

    const proceedsP = dto.disposalType === 'WRITE_OFF' ? 0 : toPaise(dto.proceedsAmount);
    const bookValP = toPaise(asset.currentBookValue);
    const gainOrLossP = subPaise(proceedsP, bookValP);
    const actorId = user?.id ?? user?.userId ?? null;

    return this.prisma.$transaction(async (tx) => {
      const disp = await tx.finAssetDisposal.create({
        data: {
          assetId: asset.id,
          disposalType: dto.disposalType,
          disposalDate: new Date(dto.disposalDate),
          proceedsAmount: paiseToNumber(proceedsP),
          bookValueAtDisp: paiseToNumber(bookValP),
          gainOrLossAmount: paiseToNumber(gainOrLossP),
          reason: dto.reason?.trim() || null,
          status: 'PENDING_APPROVAL',
          createdBy: actorId,
        },
        include: { asset: true },
      });

      await tx.finApprovalRequest.create({
        data: {
          entityType: 'ASSET_DISPOSAL',
          entityId: disp.id,
          documentNumber: `DISP-${asset.assetCode}`,
          amount: asset.currentBookValue,
          requestedBy: actorId || 'SYSTEM',
          status: 'PENDING',
          workspaceId: asset.workspaceId,
        },
      });

      return disp;
    });
  }

  async approveAndPostDisposal(disposalId: string, dto: ApproveDisposalDto, user?: any) {
    return this.prisma.$transaction(async (tx) => {
      const disp = await tx.finAssetDisposal.findUnique({
        where: { id: disposalId },
        include: { asset: { include: { category: true } } },
      });
      if (!disp) throw new NotFoundException('Asset disposal request not found');
      if (disp.status !== 'PENDING_APPROVAL') {
        throw new BadRequestException(`Disposal request is already ${disp.status}.`);
      }

      const actorId = user?.id ?? user?.userId ?? null;
      const rule = await tx.finApprovalWorkflowRule.findUnique({ where: { entityType: 'ASSET_DISPOSAL' } });
      const settings = await tx.finSettings.findFirst({ where: { workspaceId: disp.asset.workspaceId ?? null } });
      const enforce = rule ? rule.enforceMakerCheck && rule.isActive : Boolean(settings?.enforceMakerChecker);
      if (enforce && disp.createdBy && actorId && disp.createdBy === actorId) {
        throw new ForbiddenException('Maker-Checker control: Requester cannot approve fixed asset disposal.');
      }

      const asset = disp.asset;
      const costP = toPaise(asset.purchaseCost);
      const accumP = toPaise(asset.accumulatedDepreciation);
      const proceedsP = toPaise(disp.proceedsAmount);
      const gainOrLossP = toPaise(disp.gainOrLossAmount);

      const assetCoa = asset.category?.assetAccountId || settings?.defaultFixedAssetAccountId;
      const accumCoa = asset.category?.accumDepAccountId || settings?.defaultAccumDepAccountId;
      const lossCoa = settings?.defaultRoundOffAccountId || settings?.defaultPurchaseAccountId;
      const coas = await tx.finChartOfAccount.findMany({ select: { id: true, code: true } });
      const gainCoa = coas.find((c: any) => c.code === '4300')?.id || settings?.defaultSalesAccountId || lossCoa;

      let bankCoa = settings?.defaultBankAccountId;
      if (dto.bankAccountId) {
        const b = await tx.finBankAccount.findUnique({ where: { id: dto.bankAccountId } });
        if (!b || b.isDeleted) throw new NotFoundException('Bank account not found');
        bankCoa = b.coaAccountId;
      }

      if (!assetCoa || !accumCoa) {
        throw new BadRequestException('Fixed Asset & Accumulated Depreciation COA accounts missing.');
      }

      const lines: JournalLineInput[] = [];
      if (proceedsP > 0 && bankCoa) {
        lines.push({
          accountId: bankCoa,
          branchId: asset.branchId,
          description: `Sale proceeds for asset ${asset.assetCode}`,
          debitAmount: paiseToNumber(proceedsP),
          creditAmount: 0,
        });
      }
      if (accumP > 0) {
        lines.push({
          accountId: accumCoa,
          branchId: asset.branchId,
          description: `Reverse accumulated depreciation on ${asset.assetCode}`,
          debitAmount: paiseToNumber(accumP),
          creditAmount: 0,
        });
      }
      if (gainOrLossP < 0 && lossCoa) {
        lines.push({
          accountId: lossCoa,
          branchId: asset.branchId,
          description: `Loss on disposal of ${asset.assetCode}`,
          debitAmount: paiseToNumber(Math.abs(gainOrLossP)),
          creditAmount: 0,
        });
      } else if (gainOrLossP > 0 && gainCoa) {
        lines.push({
          accountId: gainCoa,
          branchId: asset.branchId,
          description: `Gain on disposal of ${asset.assetCode}`,
          debitAmount: 0,
          creditAmount: paiseToNumber(gainOrLossP),
        });
      }
      lines.push({
        accountId: assetCoa,
        branchId: asset.branchId,
        description: `Derecognise gross block of ${asset.assetCode}`,
        debitAmount: 0,
        creditAmount: paiseToNumber(costP),
      });

      const journal = await this.postingHelper.createJournal(tx, {
        journalDate: disp.disposalDate,
        voucherType: 'JOURNAL',
        narration: `Asset ${disp.disposalType}: ${asset.assetCode} (${asset.assetName})`,
        referenceNumber: `DISP-${asset.assetCode}`,
        sourceModule: 'FIXED_ASSET_DISPOSAL',
        sourceDocumentId: disp.id,
        branchId: asset.branchId,
        lines,
        postImmediately: true,
        user,
        workspaceId: asset.workspaceId,
      });

      await tx.finFixedAsset.update({
        where: { id: asset.id },
        data: {
          status: disp.disposalType === 'WRITE_OFF' ? 'WRITTEN_OFF' : 'DISPOSED',
          currentBookValue: 0,
        },
      });

      await tx.finApprovalRequest.updateMany({
        where: { entityType: 'ASSET_DISPOSAL', entityId: disp.id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedBy: actorId, reviewedAt: new Date() },
      });

      return tx.finAssetDisposal.update({
        where: { id: disp.id },
        data: { status: 'APPROVED_POSTED', approvedBy: actorId, journalId: journal.id },
        include: { asset: true, journal: true },
      });
    });
  }

  // ---- ASSET & DEPRECIATION REPORTS ----

  async getAssetReports(user?: any) {
    await this.bootstrap?.ensureInitialized(user?.activeWorkspaceId ?? null);
    const assets = await this.prisma.finFixedAsset.findMany({
      include: { category: true, branch: { select: { id: true, name: true } } },
    });

    const totalGrossCost = paiseToNumber(assets.reduce((s: number, a: any) => s + toPaise(a.purchaseCost), 0));
    const totalAccumBookDep = paiseToNumber(assets.reduce((s: number, a: any) => s + toPaise(a.accumulatedDepreciation), 0));
    const totalNetBookValue = paiseToNumber(assets.reduce((s: number, a: any) => s + toPaise(a.currentBookValue), 0));
    const totalTaxWdv = paiseToNumber(assets.reduce((s: number, a: any) => s + toPaise(a.currentTaxWdv), 0));

    return {
      kpis: {
        totalAssets: assets.length,
        activeAssets: assets.filter((a: any) => a.status === 'ACTIVE').length,
        totalGrossCost,
        totalAccumBookDep,
        totalNetBookValue,
        totalTaxWdv,
        bookVsTaxTimingDiff: paiseToNumber(subPaise(toPaise(totalNetBookValue), toPaise(totalTaxWdv))),
      },
      assets,
    };
  }
}
