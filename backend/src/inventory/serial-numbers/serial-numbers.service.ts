import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import {
  RegisterSerialNumbersDto,
  UpdateSerialStatusDto,
} from './dto/serial-number.dto';

@Injectable()
export class InvSerialNumbersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  private serialize(sn: any) {
    const now = Date.now();
    const wMs = sn.warrantyExpiryDate ? new Date(sn.warrantyExpiryDate).getTime() : null;
    return {
      ...sn,
      warrantyActive: wMs !== null ? wMs >= now : null,
    };
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 30));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    if (query?.productId) where.productId = query.productId;
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.search) {
      where.AND = [
        {
          OR: [
            { serialNumber: { contains: query.search, mode: 'insensitive' } },
            { purchaseRef: { contains: query.search, mode: 'insensitive' } },
            { saleRef: { contains: query.search, mode: 'insensitive' } },
            { product: { name: { contains: query.search, mode: 'insensitive' } } },
            { product: { sku: { contains: query.search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invSerialNumber.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, batchNumber: true, expiryDate: true } },
        },
      }),
      this.prisma.invSerialNumber.count({ where }),
    ]);

    return createPaginatedResponse(rows.map((r) => this.serialize(r)), total, page, limit);
  }

  async lookup(serial: string) {
    const rows = await this.prisma.invSerialNumber.findMany({
      where: { serialNumber: { equals: serial.trim(), mode: 'insensitive' } },
      include: {
        product: true,
        warehouse: true,
        batch: true,
      },
    });
    if (rows.length === 0) {
      throw new NotFoundException(`Serial number '${serial}' not found`);
    }
    return rows.map((r) => this.serialize(r));
  }

  async bulkRegister(dto: RegisterSerialNumbersDto, user?: any) {
    const product = await this.prisma.invProduct.findFirst({
      where: { id: dto.productId, isDeleted: false },
    });
    if (!product) throw new NotFoundException('Product not found');

    const warrantyMonths = dto.warrantyMonths ?? 12;
    let computedWarrantyExpiry: Date | null = null;
    if (dto.warrantyExpiryDate) {
      computedWarrantyExpiry = new Date(dto.warrantyExpiryDate);
    } else if (warrantyMonths > 0) {
      const d = new Date();
      d.setMonth(d.getMonth() + warrantyMonths);
      computedWarrantyExpiry = d;
    }

    const cleanSerials = Array.from(
      new Set(dto.serialNumbers.map((s) => s.trim()).filter(Boolean)),
    );

    const created: any[] = [];
    for (const sn of cleanSerials) {
      const dup = await this.prisma.invSerialNumber.findUnique({
        where: {
          productId_serialNumber: { productId: product.id, serialNumber: sn },
        },
      });
      if (dup) {
        throw new ConflictException(
          `Serial number '${sn}' already exists for product '${product.sku}'`,
        );
      }

      const rec = await this.prisma.invSerialNumber.create({
        data: {
          serialNumber: sn,
          productId: product.id,
          warehouseId: dto.warehouseId || null,
          batchId: dto.batchId || null,
          purchaseRef: dto.purchaseRef?.trim() || null,
          status: 'IN_STOCK',
          warrantyMonths,
          warrantyExpiryDate: computedWarrantyExpiry,
          workspaceId: user?.activeWorkspaceId ?? null,
        },
        include: { product: true, warehouse: true },
      });
      created.push(this.serialize(rec));
    }

    await this.auditHelper.logAction({
      action: 'INV_SERIALS_REGISTERED',
      entityType: 'InvSerialNumber',
      entityName: `${product.sku} (${created.length} serials)`,
      user,
    });

    return { count: created.length, data: created };
  }

  async updateStatus(id: string, dto: UpdateSerialStatusDto, user?: any) {
    const existing = await this.prisma.invSerialNumber.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Serial number record not found');

    const updated = await this.prisma.invSerialNumber.update({
      where: { id },
      data: {
        status: dto.status,
        saleRef: dto.saleRef !== undefined ? dto.saleRef : existing.saleRef,
        warehouseId: dto.warehouseId !== undefined ? dto.warehouseId : existing.warehouseId,
        warrantyExpiryDate:
          dto.warrantyExpiryDate !== undefined
            ? dto.warrantyExpiryDate
              ? new Date(dto.warrantyExpiryDate)
              : null
            : existing.warrantyExpiryDate,
      },
      include: { product: true, warehouse: true, batch: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_SERIAL_STATUS_UPDATED',
      entityType: 'InvSerialNumber',
      entityId: updated.id,
      entityName: updated.serialNumber,
      user,
      details: { from: existing.status, to: dto.status, saleRef: dto.saleRef },
    });

    return this.serialize(updated);
  }
}
