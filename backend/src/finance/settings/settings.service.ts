import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  FIN_PERMISSION_DEFINITIONS,
  FIN_ROLE_PERMISSION_MATRIX,
  FinAuditHelper,
  FinBootstrapService,
  validateIndianGstin,
  validateIndianPan,
  validateIndianTan,
} from '../common';
import { UpdateFinSettingsDto } from './dto/settings.dto';

@Injectable()
export class FinSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: FinAuditHelper,
    private readonly bootstrap: FinBootstrapService,
  ) {}

  async getSettings(user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const existing = await this.prisma.finSettings.findFirst({
      where: { workspaceId },
    });
    if (existing) return existing;

    return this.prisma.finSettings.findFirst({
      where: { workspaceId: null },
    });
  }

  async updateSettings(dto: UpdateFinSettingsDto, user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? null;
    await this.bootstrap?.ensureInitialized(workspaceId);

    const current = await this.getSettings(user);
    const cleanGstin =
      dto.gstin !== undefined ? validateIndianGstin(dto.gstin) : current?.gstin ?? null;
    const cleanPan =
      dto.panNumber !== undefined ? validateIndianPan(dto.panNumber) : current?.panNumber ?? null;
    const cleanTan =
      dto.tanNumber !== undefined ? validateIndianTan(dto.tanNumber) : current?.tanNumber ?? null;

    const { gstin: _g, panNumber: _p, tanNumber: _t, ...rest } = dto;
    const payload = {
      ...rest,
      gstin: cleanGstin,
      panNumber: cleanPan,
      tanNumber: cleanTan,
      updatedBy: user?.id ?? user?.userId ?? null,
    };

    const updated = current
      ? await this.prisma.finSettings.update({
          where: { id: current.id },
          data: payload,
        })
      : await this.prisma.finSettings.create({
          data: {
            workspaceId,
            ...payload,
          },
        });

    await this.auditHelper.logFinancialEvent({
      action: 'UPDATE',
      transactionType: 'SETTINGS',
      transactionNumber: updated.currentFiscalYearCode,
      entityId: updated.id,
      user,
      workspaceId,
      previousValues: current ? { accountingStandard: current.accountingStandard, enforceMakerChecker: current.enforceMakerChecker } : {},
      updatedValues: { accountingStandard: updated.accountingStandard, enforceMakerChecker: updated.enforceMakerChecker, gstin: updated.gstin },
    });

    return updated;
  }

  getRbacMatrix() {
    return {
      permissions: FIN_PERMISSION_DEFINITIONS,
      roles: FIN_ROLE_PERMISSION_MATRIX,
    };
  }

  async getSharedLookups(user?: any) {
    const workspaceId = user?.activeWorkspaceId ?? undefined;
    const [branches, departments, costCenters, employees, suppliers] = await Promise.all([
      this.prisma.hrmBranch.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...(workspaceId ? { workspaceId } : {}) },
        select: { id: true, code: true, name: true, state: true, city: true, gstin: true, panNumber: true, isHeadquarters: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.hrmDepartment.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...(workspaceId ? { workspaceId } : {}) },
        select: { id: true, code: true, name: true, branchId: true, annualBudget: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.hrmCostCenter.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...(workspaceId ? { workspaceId } : {}) },
        select: { id: true, code: true, name: true, branchId: true, departmentId: true, budgetAmount: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.hrmEmployee.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...(workspaceId ? { workspaceId } : {}) },
        select: { id: true, employeeNumber: true, firstName: true, lastName: true, departmentId: true, branchId: true },
        orderBy: { firstName: 'asc' },
        take: 250,
      }),
      this.prisma.invSupplier.findMany({
        where: { isDeleted: false, status: 'ACTIVE', ...(workspaceId ? { workspaceId } : {}) },
        select: { id: true, supplierCode: true, supplierName: true, gstin: true },
        orderBy: { supplierName: 'asc' },
        take: 250,
      }),
    ]);

    return { branches, departments, costCenters, employees, suppliers };
  }

  async getAuditLogs(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query?.limit || 25)));
    const where: any = {};
    if (query?.transactionType && query.transactionType !== 'ALL') {
      where.transactionType = query.transactionType;
    }
    if (query?.action && query.action !== 'ALL') {
      where.action = query.action;
    }
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { transactionNumber: { contains: s, mode: 'insensitive' } },
        { userEmail: { contains: s, mode: 'insensitive' } },
        { userName: { contains: s, mode: 'insensitive' } },
      ];
    }
    if (user?.activeWorkspaceId) {
      where.OR = where.OR
        ? [...where.OR]
        : [{ workspaceId: user.activeWorkspaceId }, { workspaceId: null }];
    }

    const [rows, total] = await Promise.all([
      this.prisma.finAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.finAuditLog.count({ where }),
    ]);

    return {
      data: rows,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }
}
