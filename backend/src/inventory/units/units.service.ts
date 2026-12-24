import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InvAuditHelper } from '../common/inv-audit.helper';
import { ConvertUnitDto, CreateInvUnitDto, UpdateInvUnitDto } from './dto/unit.dto';

export const DEFAULT_INDIAN_UOMS = [
  { name: 'Numbers', symbol: 'Nos', unitType: 'COUNT', conversionFactor: 1 },
  { name: 'Pieces', symbol: 'Pcs', unitType: 'COUNT', conversionFactor: 1 },
  { name: 'Kilograms', symbol: 'Kg', unitType: 'WEIGHT', conversionFactor: 1000 },
  { name: 'Grams', symbol: 'Gm', unitType: 'WEIGHT', conversionFactor: 1 },
  { name: 'Litres', symbol: 'L', unitType: 'VOLUME', conversionFactor: 1000 },
  { name: 'Millilitres', symbol: 'Ml', unitType: 'VOLUME', conversionFactor: 1 },
  { name: 'Metres', symbol: 'M', unitType: 'LENGTH', conversionFactor: 100 },
  { name: 'Centimetres', symbol: 'Cm', unitType: 'LENGTH', conversionFactor: 1 },
  { name: 'Boxes', symbol: 'Box', unitType: 'PACK', conversionFactor: 1 },
  { name: 'Cartons', symbol: 'Carton', unitType: 'PACK', conversionFactor: 1 },
  { name: 'Sets', symbol: 'Set', unitType: 'COUNT', conversionFactor: 1 },
  { name: 'Packs', symbol: 'Pack', unitType: 'PACK', conversionFactor: 1 },
];

@Injectable()
export class InvUnitsService implements OnModuleInit {
  private readonly logger = new Logger(InvUnitsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  async onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    this.seedDefaults().catch((err) =>
      this.logger.warn(`Deferred Inventory UOM seeding notice: ${err?.message}`),
    );
  }

  async seedDefaults() {
    for (const u of DEFAULT_INDIAN_UOMS) {
      const existing = await this.prisma.invUnitOfMeasurement.findUnique({
        where: { symbol: u.symbol },
      });
      if (!existing) {
        await this.prisma.invUnitOfMeasurement.create({
          data: {
            name: u.name,
            symbol: u.symbol,
            unitType: u.unitType,
            conversionFactor: u.conversionFactor,
            status: 'ACTIVE',
          },
        });
      }
    }
  }

  async findAll(query?: any, user?: any) {
    const where: any = { isDeleted: false };
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.unitType && query.unitType !== 'ALL') where.unitType = query.unitType;
    if (query?.status && query.status !== 'ALL') where.status = query.status;

    const units = await this.prisma.invUnitOfMeasurement.findMany({
      where,
      include: {
        baseUnit: { select: { id: true, name: true, symbol: true } },
        _count: { select: { products: true } },
      },
      orderBy: [{ unitType: 'asc' }, { name: 'asc' }],
    });

    return { data: units, meta: { total: units.length } };
  }

  async create(dto: CreateInvUnitDto, user?: any) {
    const symbol = dto.symbol.trim();
    const dup = await this.prisma.invUnitOfMeasurement.findUnique({ where: { symbol } });
    if (dup && !dup.isDeleted) {
      throw new ConflictException(`Unit symbol '${symbol}' already exists`);
    }

    if (dto.baseUnitId) {
      const base = await this.prisma.invUnitOfMeasurement.findFirst({
        where: { id: dto.baseUnitId, isDeleted: false },
      });
      if (!base) throw new NotFoundException('Base unit not found');
      if (base.unitType !== dto.unitType) {
        throw new BadRequestException(
          `Incompatible unit conversion: base unit '${base.symbol}' (${base.unitType}) does not match '${dto.unitType}'`,
        );
      }
    }

    const created = await this.prisma.invUnitOfMeasurement.create({
      data: {
        name: dto.name.trim(),
        symbol,
        unitType: dto.unitType,
        baseUnitId: dto.baseUnitId || null,
        conversionFactor: dto.conversionFactor ?? 1,
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
    });

    await this.auditHelper.logAction({
      action: 'INV_UNIT_CREATED',
      entityType: 'InvUnitOfMeasurement',
      entityId: created.id,
      entityName: `${created.name} (${created.symbol})`,
      user,
    });

    return created;
  }

  async update(id: string, dto: UpdateInvUnitDto, user?: any) {
    const existing = await this.prisma.invUnitOfMeasurement.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Unit not found');

    const targetType = dto.unitType || existing.unitType;
    if (dto.baseUnitId) {
      if (dto.baseUnitId === id) {
        throw new BadRequestException('Unit cannot reference itself as base unit');
      }
      const base = await this.prisma.invUnitOfMeasurement.findFirst({
        where: { id: dto.baseUnitId, isDeleted: false },
      });
      if (!base || base.unitType !== targetType) {
        throw new BadRequestException('Incompatible base unit type for conversion');
      }
    }

    return this.prisma.invUnitOfMeasurement.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : existing.name,
        symbol: dto.symbol !== undefined ? dto.symbol.trim() : existing.symbol,
        unitType: targetType,
        baseUnitId: dto.baseUnitId !== undefined ? dto.baseUnitId || null : existing.baseUnitId,
        conversionFactor:
          dto.conversionFactor !== undefined ? dto.conversionFactor : existing.conversionFactor,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
    });
  }

  async convertQuantity(dto: ConvertUnitDto) {
    const [fromUnit, toUnit] = await Promise.all([
      this.prisma.invUnitOfMeasurement.findFirst({ where: { id: dto.fromUnitId, isDeleted: false } }),
      this.prisma.invUnitOfMeasurement.findFirst({ where: { id: dto.toUnitId, isDeleted: false } }),
    ]);

    if (!fromUnit || !toUnit) {
      throw new NotFoundException('Source or target unit not found');
    }

    if (fromUnit.unitType !== toUnit.unitType) {
      throw new BadRequestException(
        `Incompatible unit conversion between ${fromUnit.symbol} (${fromUnit.unitType}) and ${toUnit.symbol} (${toUnit.unitType})`,
      );
    }

    const fromFactor = Number(fromUnit.conversionFactor || 1);
    const toFactor = Number(toUnit.conversionFactor || 1);
    if (toFactor <= 0) {
      throw new BadRequestException('Target unit has invalid conversion factor');
    }

    const convertedQuantity = Number(((dto.quantity * fromFactor) / toFactor).toFixed(4));
    return {
      fromUnit: { id: fromUnit.id, name: fromUnit.name, symbol: fromUnit.symbol, unitType: fromUnit.unitType },
      toUnit: { id: toUnit.id, name: toUnit.name, symbol: toUnit.symbol, unitType: toUnit.unitType },
      inputQuantity: dto.quantity,
      convertedQuantity,
    };
  }

  async remove(id: string, user?: any) {
    const existing = await this.prisma.invUnitOfMeasurement.findFirst({
      where: { id, isDeleted: false },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException('Unit not found');
    if (existing._count.products > 0) {
      throw new BadRequestException('Cannot delete unit linked to products');
    }

    await this.prisma.invUnitOfMeasurement.update({
      where: { id },
      data: { isDeleted: true, status: 'INACTIVE', deletedAt: new Date(), updatedBy: user?.id ?? null },
    });

    return { message: 'Unit deleted cleanly' };
  }
}
