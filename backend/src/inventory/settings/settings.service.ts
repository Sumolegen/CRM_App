import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import {
  INV_PERMISSION_DEFINITIONS,
  INV_ROLE_PERMISSION_MATRIX,
} from '../common/inv-rbac';
import { UpdateInvSettingsDto } from './dto/settings.dto';

@Injectable()
export class InvSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(row: any) {
    if (!row) return row;
    return {
      ...row,
      defaultGstRate: Number(row.defaultGstRate ?? 18),
    };
  }

  async getSettings(user?: any) {
    const workspaceId = user?.activeWorkspaceId || null;
    let existing = await this.prisma.invSettings.findFirst({
      where: { workspaceId },
    });

    if (!existing) {
      try {
        existing = await this.prisma.invSettings.create({
          data: {
            workspaceId,
            updatedBy: user?.id ?? null,
          },
        });
      } catch {
        existing = await this.prisma.invSettings.findFirst({
          where: { workspaceId },
        });
      }
    }

    return this.serialize(existing);
  }

  async updateSettings(dto: UpdateInvSettingsDto, user?: any) {
    const current = await this.getSettings(user);

    if (dto.defaultWarehouseId) {
      const wh = await this.prisma.invWarehouse.findFirst({
        where: { id: dto.defaultWarehouseId, isDeleted: false },
      });
      if (!wh) {
        throw new BadRequestException('Selected default warehouse does not exist');
      }
    }

    if (dto.defaultUnitId) {
      const unit = await this.prisma.invUnitOfMeasurement.findFirst({
        where: { id: dto.defaultUnitId, isDeleted: false },
      });
      if (!unit) {
        throw new BadRequestException('Selected default unit does not exist');
      }
    }

    const updated = await this.prisma.invSettings.update({
      where: { id: current.id },
      data: {
        valuationMethod: dto.valuationMethod ?? current.valuationMethod,
        defaultWarehouseId:
          dto.defaultWarehouseId !== undefined
            ? dto.defaultWarehouseId || null
            : current.defaultWarehouseId,
        defaultUnitId:
          dto.defaultUnitId !== undefined
            ? dto.defaultUnitId || null
            : current.defaultUnitId,
        defaultGstRate:
          dto.defaultGstRate !== undefined
            ? dto.defaultGstRate
            : current.defaultGstRate,
        defaultCompanyState:
          dto.defaultCompanyState?.trim() || current.defaultCompanyState,
        autoGenerateSku:
          dto.autoGenerateSku !== undefined
            ? dto.autoGenerateSku
            : current.autoGenerateSku,
        skuPrefix: dto.skuPrefix?.trim() || current.skuPrefix,
        barcodePrefix: dto.barcodePrefix?.trim() || current.barcodePrefix,
        allowNegativeStock:
          dto.allowNegativeStock !== undefined
            ? dto.allowNegativeStock
            : current.allowNegativeStock,
        requirePurchaseApproval:
          dto.requirePurchaseApproval !== undefined
            ? dto.requirePurchaseApproval
            : current.requirePurchaseApproval,
        requireTransferApproval:
          dto.requireTransferApproval !== undefined
            ? dto.requireTransferApproval
            : current.requireTransferApproval,
        requireAdjustmentApproval:
          dto.requireAdjustmentApproval !== undefined
            ? dto.requireAdjustmentApproval
            : current.requireAdjustmentApproval,
        lowStockAlertThresholdPct:
          dto.lowStockAlertThresholdPct ?? current.lowStockAlertThresholdPct,
        expiryAlertDays: dto.expiryAlertDays ?? current.expiryAlertDays,
        poNumberPrefix: dto.poNumberPrefix?.trim() || current.poNumberPrefix,
        grnNumberPrefix: dto.grnNumberPrefix?.trim() || current.grnNumberPrefix,
        soNumberPrefix: dto.soNumberPrefix?.trim() || current.soNumberPrefix,
        transferNumberPrefix:
          dto.transferNumberPrefix?.trim() || current.transferNumberPrefix,
        adjustmentNumberPrefix:
          dto.adjustmentNumberPrefix?.trim() || current.adjustmentNumberPrefix,
        financialYearStartMonth:
          dto.financialYearStartMonth ?? current.financialYearStartMonth,
        financialYearLabel:
          dto.financialYearLabel?.trim() || current.financialYearLabel,
        updatedBy: user?.id ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'InvSettings',
      entityId: updated.id,
      entityName: `Inventory Settings (${updated.financialYearLabel})`,
      user,
      details: {
        previousValuationMethod: current.valuationMethod,
        valuationMethod: updated.valuationMethod,
        allowNegativeStock: updated.allowNegativeStock,
        defaultCompanyState: updated.defaultCompanyState,
      },
    });

    return this.serialize(updated);
  }

  getRbacMatrix() {
    return {
      permissions: INV_PERMISSION_DEFINITIONS,
      roles: INV_ROLE_PERMISSION_MATRIX,
    };
  }
}
