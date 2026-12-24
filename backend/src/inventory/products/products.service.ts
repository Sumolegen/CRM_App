import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import { createPaginatedResponse } from '../../common/utils/response.util';
import { InvAuditHelper } from '../common/inv-audit.helper';
import {
  CreateInvProductDto,
  ImportInvProductsDto,
  UpdateInvProductDto,
} from './dto/product.dto';

@Injectable()
export class InvProductsService {
  private readonly imageRoot = path.resolve(process.cwd(), 'uploads', 'inventory-images');

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: InvAuditHelper,
  ) {
    if (!fs.existsSync(this.imageRoot)) {
      fs.mkdirSync(this.imageRoot, { recursive: true });
    }
  }

  private serializeProduct(p: any) {
    if (!p) return p;
    return {
      ...p,
      gstRate: Number(p.gstRate ?? 0),
      purchasePrice: Number(p.purchasePrice ?? 0),
      sellingPrice: Number(p.sellingPrice ?? 0),
      mrp: Number(p.mrp ?? 0),
      minStockLevel: Number(p.minStockLevel ?? 0),
      maxStockLevel: Number(p.maxStockLevel ?? 0),
      reorderLevel: Number(p.reorderLevel ?? 0),
      totalStockQty: Array.isArray(p.stockBalances)
        ? p.stockBalances.reduce((s: number, b: any) => s + Number(b.physicalQty || 0), 0)
        : undefined,
      totalAvailableQty: Array.isArray(p.stockBalances)
        ? p.stockBalances.reduce((s: number, b: any) => s + Number(b.availableQty || 0), 0)
        : undefined,
    };
  }

  private buildQrPayload(sku: string, productCode: string, name: string, hsnCode?: string | null) {
    return JSON.stringify({ sku, code: productCode, name, hsn: hsnCode || '' });
  }

  async findAll(query?: any, user?: any) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { isDeleted: false };
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    if (query?.status && query.status !== 'ALL') where.status = query.status;
    if (query?.categoryId) where.categoryId = query.categoryId;
    if (query?.brandId) where.brandId = query.brandId;
    if (query?.trackBatch === 'true') where.trackBatch = true;
    if (query?.trackSerial === 'true') where.trackSerial = true;

    if (query?.search) {
      const q = String(query.search).trim();
      where.AND = [
        {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { sku: { contains: q, mode: 'insensitive' } },
            { productCode: { contains: q, mode: 'insensitive' } },
            { barcode: { contains: q, mode: 'insensitive' } },
            { hsnCode: { contains: q, mode: 'insensitive' } },
            { modelNumber: { contains: q, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const sortFieldMap: Record<string, string> = {
      name: 'name',
      sku: 'sku',
      productCode: 'productCode',
      sellingPrice: 'sellingPrice',
      purchasePrice: 'purchasePrice',
      createdAt: 'createdAt',
    };
    const sortBy = sortFieldMap[query?.sortBy] || 'createdAt';
    const sortOrder = query?.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, items] = await Promise.all([
      this.prisma.invProduct.count({ where }),
      this.prisma.invProduct.findMany({
        where,
        skip,
        take: limit,
        include: {
          category: { select: { id: true, name: true, code: true } },
          subcategory: { select: { id: true, name: true, code: true } },
          brand: { select: { id: true, name: true, code: true } },
          unit: { select: { id: true, name: true, symbol: true, unitType: true } },
          stockBalances: { select: { warehouseId: true, physicalQty: true, availableQty: true } },
        },
        orderBy: { [sortBy]: sortOrder },
      }),
    ]);

    return createPaginatedResponse(
      items.map((p) => this.serializeProduct(p)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string) {
    const product = await this.prisma.invProduct.findFirst({
      where: { isDeleted: false, OR: [{ id }, { sku: id }, { productCode: id }] },
      include: {
        category: true,
        subcategory: true,
        brand: true,
        unit: true,
        stockBalances: {
          include: { warehouse: { select: { id: true, name: true, code: true, state: true } } },
        },
      },
    });
    if (!product) throw new NotFoundException(`Product '${id}' not found`);
    return this.serializeProduct(product);
  }

  private async ensureUniqueCodes(
    sku: string,
    productCode: string,
    barcode?: string | null,
    excludeId?: string,
  ) {
    const dupSku = await this.prisma.invProduct.findUnique({ where: { sku } });
    if (dupSku && dupSku.id !== excludeId) {
      throw new ConflictException(`Product with SKU '${sku}' already exists`);
    }
    const dupCode = await this.prisma.invProduct.findUnique({ where: { productCode } });
    if (dupCode && dupCode.id !== excludeId) {
      throw new ConflictException(`Product with code '${productCode}' already exists`);
    }
    if (barcode) {
      const dupBar = await this.prisma.invProduct.findUnique({ where: { barcode } });
      if (dupBar && dupBar.id !== excludeId) {
        throw new ConflictException(`Product with barcode '${barcode}' already exists`);
      }
    }
  }

  async create(dto: CreateInvProductDto, user?: any) {
    const sku = dto.sku.trim().toUpperCase();
    const productCode = dto.productCode.trim().toUpperCase();
    const barcode = dto.barcode?.trim() || null;

    await this.ensureUniqueCodes(sku, productCode, barcode);

    const [cat, unit] = await Promise.all([
      this.prisma.invCategory.findFirst({ where: { id: dto.categoryId, isDeleted: false } }),
      this.prisma.invUnitOfMeasurement.findFirst({ where: { id: dto.unitId, isDeleted: false } }),
    ]);
    if (!cat) throw new BadRequestException('Selected Category not found');
    if (!unit) throw new BadRequestException('Selected Unit of Measurement not found');

    if (dto.subcategoryId) {
      const sub = await this.prisma.invCategory.findFirst({
        where: { id: dto.subcategoryId, isDeleted: false },
      });
      if (!sub) throw new BadRequestException('Selected Subcategory not found');
    }
    if (dto.brandId) {
      const brand = await this.prisma.invBrand.findFirst({
        where: { id: dto.brandId, isDeleted: false },
      });
      if (!brand) throw new BadRequestException('Selected Brand not found');
    }

    const qrCodeData =
      dto.qrCodeData?.trim() ||
      this.buildQrPayload(sku, productCode, dto.name.trim(), dto.hsnCode);

    const created = await this.prisma.invProduct.create({
      data: {
        name: dto.name.trim(),
        sku,
        productCode,
        barcode,
        qrCodeData,
        description: dto.description || null,
        imageUrl: dto.imageUrl || null,
        categoryId: cat.id,
        subcategoryId: dto.subcategoryId || null,
        brandId: dto.brandId || null,
        unitId: unit.id,
        modelNumber: dto.modelNumber || null,
        hsnCode: dto.hsnCode || null,
        gstRate: dto.gstRate ?? 18,
        taxInclusive: Boolean(dto.taxInclusive),
        purchasePrice: dto.purchasePrice ?? 0,
        sellingPrice: dto.sellingPrice ?? 0,
        mrp: dto.mrp ?? dto.sellingPrice ?? 0,
        minStockLevel: dto.minStockLevel ?? 0,
        maxStockLevel: dto.maxStockLevel ?? 0,
        reorderLevel: dto.reorderLevel ?? 10,
        trackBatch: Boolean(dto.trackBatch),
        trackSerial: Boolean(dto.trackSerial),
        trackExpiry: Boolean(dto.trackExpiry),
        status: dto.status || 'ACTIVE',
        createdBy: user?.id ?? null,
        workspaceId: user?.activeWorkspaceId ?? null,
      },
      include: { category: true, subcategory: true, brand: true, unit: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_PRODUCT_CREATED',
      entityType: 'InvProduct',
      entityId: created.id,
      entityName: `${created.sku} - ${created.name}`,
      user,
      details: { newValues: { sku, productCode, sellingPrice: Number(created.sellingPrice) } },
    });

    return this.serializeProduct(created);
  }

  async update(id: string, dto: UpdateInvProductDto, user?: any) {
    const existing = await this.prisma.invProduct.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException('Product not found');

    const sku = dto.sku ? dto.sku.trim().toUpperCase() : existing.sku;
    const productCode = dto.productCode ? dto.productCode.trim().toUpperCase() : existing.productCode;
    const barcode = dto.barcode !== undefined ? dto.barcode?.trim() || null : existing.barcode;

    await this.ensureUniqueCodes(sku, productCode, barcode, id);

    const updated = await this.prisma.invProduct.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : existing.name,
        sku,
        productCode,
        barcode,
        qrCodeData:
          dto.qrCodeData !== undefined
            ? dto.qrCodeData
            : this.buildQrPayload(
                sku,
                productCode,
                dto.name !== undefined ? dto.name.trim() : existing.name,
                dto.hsnCode !== undefined ? dto.hsnCode : existing.hsnCode,
              ),
        description: dto.description !== undefined ? dto.description : existing.description,
        imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : existing.imageUrl,
        categoryId: dto.categoryId ?? existing.categoryId,
        subcategoryId:
          dto.subcategoryId !== undefined ? dto.subcategoryId || null : existing.subcategoryId,
        brandId: dto.brandId !== undefined ? dto.brandId || null : existing.brandId,
        unitId: dto.unitId ?? existing.unitId,
        modelNumber: dto.modelNumber !== undefined ? dto.modelNumber : existing.modelNumber,
        hsnCode: dto.hsnCode !== undefined ? dto.hsnCode : existing.hsnCode,
        gstRate: dto.gstRate !== undefined ? dto.gstRate : existing.gstRate,
        taxInclusive: dto.taxInclusive !== undefined ? dto.taxInclusive : existing.taxInclusive,
        purchasePrice: dto.purchasePrice !== undefined ? dto.purchasePrice : existing.purchasePrice,
        sellingPrice: dto.sellingPrice !== undefined ? dto.sellingPrice : existing.sellingPrice,
        mrp: dto.mrp !== undefined ? dto.mrp : existing.mrp,
        minStockLevel: dto.minStockLevel !== undefined ? dto.minStockLevel : existing.minStockLevel,
        maxStockLevel: dto.maxStockLevel !== undefined ? dto.maxStockLevel : existing.maxStockLevel,
        reorderLevel: dto.reorderLevel !== undefined ? dto.reorderLevel : existing.reorderLevel,
        trackBatch: dto.trackBatch !== undefined ? dto.trackBatch : existing.trackBatch,
        trackSerial: dto.trackSerial !== undefined ? dto.trackSerial : existing.trackSerial,
        trackExpiry: dto.trackExpiry !== undefined ? dto.trackExpiry : existing.trackExpiry,
        status: dto.status ?? existing.status,
        updatedBy: user?.id ?? null,
      },
      include: { category: true, subcategory: true, brand: true, unit: true },
    });

    await this.auditHelper.logAction({
      action: 'INV_PRODUCT_UPDATED',
      entityType: 'InvProduct',
      entityId: updated.id,
      entityName: `${updated.sku} - ${updated.name}`,
      user,
      details: {
        previousValues: { sku: existing.sku, sellingPrice: Number(existing.sellingPrice), status: existing.status },
        newValues: { sku: updated.sku, sellingPrice: Number(updated.sellingPrice), status: updated.status },
      },
    });

    return this.serializeProduct(updated);
  }

  async toggleStatus(id: string, status: 'ACTIVE' | 'INACTIVE', user?: any) {
    const existing = await this.prisma.invProduct.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException('Product not found');

    const updated = await this.prisma.invProduct.update({
      where: { id },
      data: { status, updatedBy: user?.id ?? null },
    });

    await this.auditHelper.logAction({
      action: status === 'ACTIVE' ? 'INV_PRODUCT_ACTIVATED' : 'INV_PRODUCT_DEACTIVATED',
      entityType: 'InvProduct',
      entityId: id,
      entityName: updated.sku,
      user,
    });

    return this.serializeProduct(updated);
  }

  async uploadImage(
    id: string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    user?: any,
  ) {
    if (!file) throw new BadRequestException('Product image file is required');
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException('Unsupported image format. Use PNG, JPEG, WEBP, or GIF');
    }

    const existing = await this.prisma.invProduct.findFirst({ where: { id, isDeleted: false } });
    if (!existing) throw new NotFoundException('Product not found');

    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = `${id}-${Date.now()}-${safeName}`;
    const dest = path.join(this.imageRoot, fileName);
    fs.writeFileSync(dest, file.buffer);

    const fileRec = await this.prisma.fileRecord.create({
      data: {
        originalName: file.originalname,
        fileName,
        mimeType: file.mimetype,
        size: file.size,
        path: dest,
        uploadedById: user?.id ?? null,
      },
    });

    const imageUrl = `/inventory/products/images/${fileName}`;
    const updated = await this.prisma.invProduct.update({
      where: { id },
      data: { imageUrl, imageFileId: fileRec.id, updatedBy: user?.id ?? null },
    });

    return this.serializeProduct(updated);
  }

  getImagePath(fileName: string): string {
    const clean = path.basename(fileName);
    const full = path.join(this.imageRoot, clean);
    if (!fs.existsSync(full)) {
      throw new NotFoundException('Product image not found');
    }
    return full;
  }

  private parseCsvText(csvText: string): Record<string, any>[] {
    const lines = csvText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const parseLine = (line: string) => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
          if (ch === '"' && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            cur += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headers = parseLine(lines[0]).map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const vals = parseLine(line);
      const obj: Record<string, any> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? '';
      });
      return obj;
    });
  }

  async bulkImport(dto: ImportInvProductsDto, user?: any) {
    const rows = dto.rows?.length
      ? dto.rows
      : dto.csvText
        ? this.parseCsvText(dto.csvText)
        : [];
    if (rows.length === 0) {
      throw new BadRequestException('No import rows provided');
    }

    const [categories, units, brands] = await Promise.all([
      this.prisma.invCategory.findMany({ where: { isDeleted: false } }),
      this.prisma.invUnitOfMeasurement.findMany({ where: { isDeleted: false } }),
      this.prisma.invBrand.findMany({ where: { isDeleted: false } }),
    ]);

    const findCategory = (val?: string) => {
      if (!val) return categories[0];
      const v = String(val).trim().toLowerCase();
      return categories.find((c) => c.id === val || c.code.toLowerCase() === v || c.name.toLowerCase() === v);
    };
    const findUnit = (val?: string) => {
      if (!val) return units[0];
      const v = String(val).trim().toLowerCase();
      return units.find((u) => u.id === val || u.symbol.toLowerCase() === v || u.name.toLowerCase() === v);
    };
    const findBrand = (val?: string) => {
      if (!val) return null;
      const v = String(val).trim().toLowerCase();
      return brands.find((b) => b.id === val || b.code.toLowerCase() === v || b.name.toLowerCase() === v) || null;
    };

    let createdCount = 0;
    const errors: Array<{ row: number; sku?: string; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      try {
        const name = String(r.name || r.productName || r['Product Name'] || '').trim();
        const sku = String(r.sku || r.SKU || '').trim().toUpperCase();
        const productCode = String(r.productCode || r['Product Code'] || sku).trim().toUpperCase();
        if (!name || !sku) {
          throw new Error('Name and SKU are required');
        }

        const cat = findCategory(r.categoryId || r.category || r.Category);
        const unit = findUnit(r.unitId || r.unit || r.Unit || r['Unit Symbol']);
        if (!cat) throw new Error('Category not found');
        if (!unit) throw new Error('Unit of Measurement not found');

        const brand = findBrand(r.brandId || r.brand || r.Brand);
        await this.create(
          {
            name,
            sku,
            productCode,
            barcode: r.barcode || r.Barcode || undefined,
            description: r.description || r.Description || undefined,
            categoryId: cat.id,
            brandId: brand?.id,
            unitId: unit.id,
            modelNumber: r.modelNumber || r['Model Number'] || undefined,
            hsnCode: r.hsnCode || r['HSN Code'] || undefined,
            gstRate: r.gstRate !== undefined && r.gstRate !== '' ? Number(r.gstRate) : 18,
            purchasePrice: Number(r.purchasePrice || r['Purchase Price'] || 0),
            sellingPrice: Number(r.sellingPrice || r['Selling Price'] || 0),
            mrp: Number(r.mrp || r.MRP || r.sellingPrice || 0),
            minStockLevel: Number(r.minStockLevel || r['Min Stock'] || 0),
            maxStockLevel: Number(r.maxStockLevel || r['Max Stock'] || 0),
            reorderLevel: Number(r.reorderLevel || r['Reorder Level'] || 10),
          },
          user,
        );
        createdCount++;
      } catch (err: any) {
        errors.push({ row: rowNum, sku: r.sku || r.SKU, error: err?.message || 'Import error' });
      }
    }

    return {
      totalRows: rows.length,
      createdCount,
      failedCount: errors.length,
      errors,
    };
  }

  async exportCatalog(format: 'csv' | 'excel' = 'csv', user?: any) {
    const where: any = { isDeleted: false };
    if (user?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: user.activeWorkspaceId }];
    }
    const products = await this.prisma.invProduct.findMany({
      where,
      include: { category: true, brand: true, unit: true },
      orderBy: { name: 'asc' },
    });

    const headers = [
      'SKU',
      'Product Code',
      'Product Name',
      'Category',
      'Brand',
      'Unit Symbol',
      'HSN Code',
      'GST Rate %',
      'Purchase Price',
      'Selling Price',
      'MRP',
      'Reorder Level',
      'Status',
    ];

    const escapeCsv = (v: any) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    if (format === 'excel') {
      const escapeXml = (v: any) =>
        String(v ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      const rowsXml = products
        .map(
          (p) =>
            `<Row>${[
              p.sku,
              p.productCode,
              p.name,
              p.category?.name || '',
              p.brand?.name || '',
              p.unit?.symbol || '',
              p.hsnCode || '',
              Number(p.gstRate),
              Number(p.purchasePrice),
              Number(p.sellingPrice),
              Number(p.mrp),
              Number(p.reorderLevel),
              p.status,
            ]
              .map(
                (v) =>
                  `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${escapeXml(v)}</Data></Cell>`,
              )
              .join('')}</Row>`,
        )
        .join('');
      const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Products"><Table><Row>${headers.map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`).join('')}</Row>${rowsXml}</Table></Worksheet></Workbook>`;
      return {
        filename: `inventory_products_${new Date().toISOString().split('T')[0]}.xls`,
        contentType: 'application/vnd.ms-excel; charset=utf-8',
        content: xml,
      };
    }

    const lines = [
      headers.join(','),
      ...products.map((p) =>
        [
          p.sku,
          p.productCode,
          p.name,
          p.category?.name || '',
          p.brand?.name || '',
          p.unit?.symbol || '',
          p.hsnCode || '',
          Number(p.gstRate),
          Number(p.purchasePrice),
          Number(p.sellingPrice),
          Number(p.mrp),
          Number(p.reorderLevel),
          p.status,
        ]
          .map(escapeCsv)
          .join(','),
      ),
    ];

    return {
      filename: `inventory_products_${new Date().toISOString().split('T')[0]}.csv`,
      contentType: 'text/csv; charset=utf-8',
      content: `\uFEFF${lines.join('\r\n')}`,
    };
  }
}
