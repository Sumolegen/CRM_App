import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { round2, round3 } from './gst.util';

export interface StockInwardParams {
  productId: string;
  warehouseId: string;
  quantity: number;
  unitCost: number;
  transactionType:
    | 'OPENING'
    | 'GRN_IN'
    | 'TRANSFER_IN'
    | 'ADJUSTMENT_IN'
    | 'SALES_RETURN_IN'
    | 'MANUAL_IN';
  referenceType: string;
  referenceId: string;
  referenceNumber?: string | null;
  remarks?: string | null;
  userId?: string | null;
  approvedBy?: string | null;
  workspaceId?: string | null;
  locationId?: string | null;
  batchNumber?: string | null;
  mfgDate?: Date | null;
  expiryDate?: Date | null;
  supplierId?: string | null;
  grnId?: string | null;
  serialNumbers?: string[];
  valuationMethod?: string;
}

export interface StockOutwardParams {
  productId: string;
  warehouseId: string;
  quantity: number;
  transactionType:
    | 'SALES_DISPATCH_OUT'
    | 'TRANSFER_OUT'
    | 'ADJUSTMENT_OUT'
    | 'PURCHASE_RETURN_OUT'
    | 'MANUAL_OUT';
  referenceType: string;
  referenceId: string;
  referenceNumber?: string | null;
  remarks?: string | null;
  userId?: string | null;
  approvedBy?: string | null;
  workspaceId?: string | null;
  locationId?: string | null;
  batchNumber?: string | null;
  allowNegativeStock?: boolean;
  valuationMethod?: string;
}

@Injectable()
export class InvStockHelper {
  private generateLedgerTxNumber(prefix = 'STL'): string {
    const now = new Date();
    const ymd = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
      now.getUTCDate(),
    ).padStart(2, '0')}`;
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `${prefix}-${ymd}-${Date.now().toString().slice(-4)}${rand}`;
  }

  async applyInward(tx: Prisma.TransactionClient, params: StockInwardParams) {
    const qty = round3(params.quantity);
    if (qty <= 0) {
      throw new BadRequestException('Inward stock quantity must be greater than zero');
    }
    const unitCost = round2(params.unitCost);

    const existing = await tx.invStockBalance.findUnique({
      where: {
        productId_warehouseId: {
          productId: params.productId,
          warehouseId: params.warehouseId,
        },
      },
    });

    const prevPhys = Number(existing?.physicalQty || 0);
    const prevReserved = Number(existing?.reservedQty || 0);
    const prevInward = Number(existing?.totalInward || 0);
    const prevWac = Number(existing?.weightedAvgCost || 0);

    const newPhys = round3(prevPhys + qty);
    const newAvail = round3(newPhys - prevReserved);
    const newInward = round3(prevInward + qty);
    const denom = Math.max(0.001, (prevPhys > 0 ? prevPhys : 0) + qty);
    const newWac = round2(((prevPhys > 0 ? prevPhys * prevWac : 0) + qty * unitCost) / denom);
    const newTotalValue = round2(newPhys * newWac);

    const balance = existing
      ? await tx.invStockBalance.update({
          where: { id: existing.id },
          data: {
            totalInward: newInward,
            physicalQty: newPhys,
            availableQty: newAvail,
            weightedAvgCost: newWac,
            totalValue: newTotalValue,
            lastMovedAt: new Date(),
          },
        })
      : await tx.invStockBalance.create({
          data: {
            productId: params.productId,
            warehouseId: params.warehouseId,
            openingStock: params.transactionType === 'OPENING' ? qty : 0,
            totalInward: newInward,
            totalOutward: 0,
            physicalQty: newPhys,
            reservedQty: 0,
            damagedQty: 0,
            inTransitQty: 0,
            availableQty: newAvail,
            weightedAvgCost: unitCost,
            totalValue: round2(qty * unitCost),
            lastMovedAt: new Date(),
            workspaceId: params.workspaceId ?? null,
          },
        });

    if (params.locationId) {
      await tx.invLocationStockBalance.upsert({
        where: {
          productId_warehouseId_locationId: {
            productId: params.productId,
            warehouseId: params.warehouseId,
            locationId: params.locationId,
          },
        },
        update: { quantity: { increment: qty } },
        create: {
          productId: params.productId,
          warehouseId: params.warehouseId,
          locationId: params.locationId,
          quantity: qty,
        },
      });
    }

    let batchRecord: any = null;
    if (params.batchNumber && params.batchNumber.trim()) {
      const cleanBatch = params.batchNumber.trim();
      const existingBatch = await tx.invBatch.findUnique({
        where: {
          productId_warehouseId_batchNumber: {
            productId: params.productId,
            warehouseId: params.warehouseId,
            batchNumber: cleanBatch,
          },
        },
      });
      if (existingBatch) {
        batchRecord = await tx.invBatch.update({
          where: { id: existingBatch.id },
          data: {
            receivedQty: round3(Number(existingBatch.receivedQty || 0) + qty),
            availableQty: round3(Number(existingBatch.availableQty || 0) + qty),
            unitCost,
            status: 'ACTIVE',
          },
        });
      } else {
        batchRecord = await tx.invBatch.create({
          data: {
            batchNumber: cleanBatch,
            productId: params.productId,
            warehouseId: params.warehouseId,
            supplierId: params.supplierId ?? null,
            grnId: params.grnId ?? null,
            mfgDate: params.mfgDate ?? null,
            expiryDate: params.expiryDate ?? null,
            receivedQty: qty,
            availableQty: qty,
            unitCost,
            status: 'ACTIVE',
            workspaceId: params.workspaceId ?? null,
          },
        });
      }
    }

    if (Array.isArray(params.serialNumbers) && params.serialNumbers.length > 0) {
      for (const snRaw of params.serialNumbers) {
        const serialNumber = String(snRaw || '').trim();
        if (!serialNumber) continue;
        const dupSn = await tx.invSerialNumber.findUnique({
          where: {
            productId_serialNumber: {
              productId: params.productId,
              serialNumber,
            },
          },
        });
        if (dupSn) {
          throw new ConflictException(
            `Serial number '${serialNumber}' already exists for this product`,
          );
        }
        await tx.invSerialNumber.create({
          data: {
            serialNumber,
            productId: params.productId,
            warehouseId: params.warehouseId,
            batchId: batchRecord?.id ?? null,
            purchaseRef: params.referenceNumber ?? null,
            status: 'IN_STOCK',
            workspaceId: params.workspaceId ?? null,
          },
        });
      }
    }

    await tx.invValuationLayer.create({
      data: {
        productId: params.productId,
        warehouseId: params.warehouseId,
        method: params.valuationMethod || 'FIFO',
        sourceType: params.referenceType,
        sourceId: params.referenceId,
        initialQty: qty,
        remainingQty: qty,
        unitCost,
        workspaceId: params.workspaceId ?? null,
      },
    });

    const ledger = await tx.invStockLedger.create({
      data: {
        transactionNumber: this.generateLedgerTxNumber('STL-IN'),
        transactionType: params.transactionType,
        productId: params.productId,
        warehouseId: params.warehouseId,
        locationId: params.locationId ?? null,
        batchId: batchRecord?.id ?? null,
        inwardQty: qty,
        outwardQty: 0,
        runningBalance: newPhys,
        unitCost,
        totalValue: round2(qty * unitCost),
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceNumber: params.referenceNumber ?? null,
        remarks: params.remarks ?? null,
        createdBy: params.userId ?? null,
        approvedBy: params.approvedBy ?? null,
        workspaceId: params.workspaceId ?? null,
      },
    });

    return { balance, ledger, batch: batchRecord };
  }

  async applyOutward(tx: Prisma.TransactionClient, params: StockOutwardParams) {
    const qty = round3(params.quantity);
    if (qty <= 0) {
      throw new BadRequestException('Outward stock quantity must be greater than zero');
    }

    const existing = await tx.invStockBalance.findUnique({
      where: {
        productId_warehouseId: {
          productId: params.productId,
          warehouseId: params.warehouseId,
        },
      },
    });

    const prevPhys = Number(existing?.physicalQty || 0);
    const prevReserved = Number(existing?.reservedQty || 0);
    const prevAvailable = Number(existing?.availableQty ?? prevPhys - prevReserved);
    const prevOutward = Number(existing?.totalOutward || 0);
    const wac = Number(existing?.weightedAvgCost || 0);

    if (!params.allowNegativeStock && prevAvailable < qty) {
      throw new BadRequestException(
        `Insufficient available stock (${prevAvailable}) for outward quantity (${qty})`,
      );
    }

    const newPhys = round3(prevPhys - qty);
    const newAvail = round3(newPhys - prevReserved);
    const newOutward = round3(prevOutward + qty);

    let batchRecord: any = null;
    if (params.batchNumber && params.batchNumber.trim()) {
      const cleanBatch = params.batchNumber.trim();
      batchRecord = await tx.invBatch.findUnique({
        where: {
          productId_warehouseId_batchNumber: {
            productId: params.productId,
            warehouseId: params.warehouseId,
            batchNumber: cleanBatch,
          },
        },
      });
      if (!batchRecord) {
        throw new BadRequestException(
          `Batch '${cleanBatch}' not found in selected warehouse`,
        );
      }
      const batchAvail = Number(batchRecord.availableQty || 0);
      if (!params.allowNegativeStock && batchAvail < qty) {
        throw new BadRequestException(
          `Insufficient stock in batch '${cleanBatch}' (available: ${batchAvail}, requested: ${qty})`,
        );
      }
      const nextBatchAvail = round3(batchAvail - qty);
      batchRecord = await tx.invBatch.update({
        where: { id: batchRecord.id },
        data: {
          availableQty: nextBatchAvail,
          status: nextBatchAvail <= 0 ? 'DEPLETED' : 'ACTIVE',
        },
      });
    }

    let remainingToDeplete = qty;
    let fifoCostTotal = 0;
    const openLayers = await tx.invValuationLayer.findMany({
      where: {
        productId: params.productId,
        warehouseId: params.warehouseId,
        remainingQty: { gt: 0 },
      },
      orderBy: { receivedDate: 'asc' },
    });

    for (const layer of openLayers) {
      if (remainingToDeplete <= 0) break;
      const layerRem = Number(layer.remainingQty || 0);
      const take = Math.min(layerRem, remainingToDeplete);
      fifoCostTotal += take * Number(layer.unitCost || 0);
      remainingToDeplete = round3(remainingToDeplete - take);
      await tx.invValuationLayer.update({
        where: { id: layer.id },
        data: { remainingQty: round3(layerRem - take) },
      });
    }

    const avgUnitCost =
      params.valuationMethod === 'WEIGHTED_AVERAGE' || fifoCostTotal <= 0
        ? wac
        : round2(fifoCostTotal / qty);
    const prevValue = Number(existing?.totalValue || 0);
    const deductedValue =
      params.valuationMethod === 'WEIGHTED_AVERAGE' || fifoCostTotal <= 0
        ? round2(qty * wac)
        : round2(fifoCostTotal);
    const newTotalValue = Math.max(0, round2(prevValue - deductedValue));

    const balance = existing
      ? await tx.invStockBalance.update({
          where: { id: existing.id },
          data: {
            totalOutward: newOutward,
            physicalQty: newPhys,
            availableQty: newAvail,
            totalValue: newTotalValue,
            lastMovedAt: new Date(),
          },
        })
      : await tx.invStockBalance.create({
          data: {
            productId: params.productId,
            warehouseId: params.warehouseId,
            openingStock: 0,
            totalInward: 0,
            totalOutward: qty,
            physicalQty: -qty,
            reservedQty: 0,
            availableQty: -qty,
            weightedAvgCost: 0,
            totalValue: 0,
            lastMovedAt: new Date(),
            workspaceId: params.workspaceId ?? null,
          },
        });

    const ledger = await tx.invStockLedger.create({
      data: {
        transactionNumber: this.generateLedgerTxNumber('STL-OUT'),
        transactionType: params.transactionType,
        productId: params.productId,
        warehouseId: params.warehouseId,
        locationId: params.locationId ?? null,
        batchId: batchRecord?.id ?? null,
        inwardQty: 0,
        outwardQty: qty,
        runningBalance: newPhys,
        unitCost: avgUnitCost,
        totalValue: deductedValue,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceNumber: params.referenceNumber ?? null,
        remarks: params.remarks ?? null,
        createdBy: params.userId ?? null,
        approvedBy: params.approvedBy ?? null,
        workspaceId: params.workspaceId ?? null,
      },
    });

    return { balance, ledger, batch: batchRecord };
  }
}
