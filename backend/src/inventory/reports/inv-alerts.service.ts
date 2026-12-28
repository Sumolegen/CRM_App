import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EmailService } from '../../platform/auth/email/email.service';
import { InvAuditHelper } from '../common/inv-audit.helper';

export interface InvAlertItem {
  category:
    | 'OUT_OF_STOCK'
    | 'LOW_STOCK'
    | 'REORDER_ALERT'
    | 'EXPIRED_BATCH'
    | 'EXPIRING_BATCH'
    | 'PENDING_PURCHASE_APPROVAL'
    | 'PENDING_TRANSFER';
  severity: 'ALERT' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  link: string;
}

@Injectable()
export class InvAlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly auditHelper: InvAuditHelper,
  ) {}

  async scanAlertsPreview(user?: any): Promise<InvAlertItem[]> {
    const settings = await this.prisma.invSettings.findFirst({
      where: { workspaceId: user?.activeWorkspaceId ?? null },
    });
    const alertDays = Number(settings?.expiryAlertDays ?? 30);
    const now = new Date();
    const expiryCutoff = new Date(now.getTime() + alertDays * 24 * 60 * 60 * 1000);

    const [products, balances, expiringBatches, pendingPos, pendingPrs, pendingTransfers] =
      await Promise.all([
        this.prisma.invProduct.findMany({
          where: { isDeleted: false, status: 'ACTIVE' },
          select: { id: true, name: true, sku: true, reorderLevel: true },
        }),
        this.prisma.invStockBalance.findMany({
          select: { productId: true, physicalQty: true, availableQty: true },
        }),
        this.prisma.invBatch.findMany({
          where: {
            availableQty: { gt: 0 },
            expiryDate: { lte: expiryCutoff },
            status: { in: ['ACTIVE', 'EXPIRED'] },
          },
          include: { product: { select: { name: true, sku: true } } },
        }),
        this.prisma.invPurchaseOrder.count({ where: { status: 'PENDING_APPROVAL' } }),
        this.prisma.invPurchaseRequisition.count({ where: { approvalStatus: 'PENDING' } }),
        this.prisma.invStockTransfer.count({
          where: { status: { in: ['PENDING_APPROVAL', 'IN_TRANSIT'] } },
        }),
      ]);

    const qtyByProd = new Map<string, number>();
    for (const b of balances) {
      qtyByProd.set(b.productId, (qtyByProd.get(b.productId) || 0) + Number(b.availableQty || 0));
    }

    const alerts: InvAlertItem[] = [];
    let outOfStockCount = 0;
    let lowStockCount = 0;

    for (const p of products) {
      const qty = qtyByProd.get(p.id) || 0;
      const reorder = Number(p.reorderLevel || 0);
      if (qty <= 0) outOfStockCount += 1;
      else if (qty <= reorder) lowStockCount += 1;
    }

    if (outOfStockCount > 0) {
      alerts.push({
        category: 'OUT_OF_STOCK',
        severity: 'ALERT',
        title: `${outOfStockCount} Product(s) Out of Stock`,
        message: `${outOfStockCount} active SKU(s) currently have zero available inventory.`,
        link: '/inventory/stock-overview',
      });
    }

    if (lowStockCount > 0) {
      alerts.push({
        category: 'LOW_STOCK',
        severity: 'WARNING',
        title: `${lowStockCount} Low Stock Reorder Alert(s)`,
        message: `${lowStockCount} SKU(s) are at or below configured reorder level.`,
        link: '/inventory/reports',
      });
    }

    const expiredLots = expiringBatches.filter(
      (b) => b.expiryDate && new Date(b.expiryDate).getTime() <= now.getTime(),
    );
    const nearExpiryLots = expiringBatches.filter(
      (b) => b.expiryDate && new Date(b.expiryDate).getTime() > now.getTime(),
    );

    if (expiredLots.length > 0) {
      alerts.push({
        category: 'EXPIRED_BATCH',
        severity: 'ALERT',
        title: `${expiredLots.length} Expired Batch Lot(s) in Stock`,
        message: `Immediately quarantine expired stock lots (${expiredLots.slice(0, 3).map((b) => b.batchNumber).join(', ')}).`,
        link: '/inventory/batches-serials',
      });
    }

    if (nearExpiryLots.length > 0) {
      alerts.push({
        category: 'EXPIRING_BATCH',
        severity: 'WARNING',
        title: `${nearExpiryLots.length} Batch(es) Expiring Within ${alertDays} Days`,
        message: `Prioritize FEFO dispatch for near-expiry lots (${nearExpiryLots.slice(0, 3).map((b) => b.batchNumber).join(', ')}).`,
        link: '/inventory/batches-serials',
      });
    }

    if (pendingPos > 0 || pendingPrs > 0) {
      alerts.push({
        category: 'PENDING_PURCHASE_APPROVAL',
        severity: 'INFO',
        title: `${pendingPos + pendingPrs} Pending Purchase Approval(s)`,
        message: `${pendingPos} PO(s) and ${pendingPrs} Purchase Requisition(s) awaiting approval.`,
        link: '/inventory/purchase-orders',
      });
    }

    if (pendingTransfers > 0) {
      alerts.push({
        category: 'PENDING_TRANSFER',
        severity: 'INFO',
        title: `${pendingTransfers} Open / In-Transit Stock Transfer(s)`,
        message: `${pendingTransfers} warehouse transfer(s) pending approval or awaiting destination receipt.`,
        link: '/inventory/stock-transfers',
      });
    }

    return alerts;
  }

  async scanAndDispatch(sendEmails = false, currentUser?: any) {
    const alerts = await this.scanAlertsPreview(currentUser);
    const targetUsers = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        role: {
          name: {
            in: [
              'ADMIN',
              'SUPER_ADMIN',
              'INVENTORY_MANAGER',
              'STOREKEEPER',
              'PURCHASE_MANAGER',
              'SALES_MANAGER',
            ],
          },
        },
      },
      select: { id: true, email: true, firstName: true },
    });

    const recipients =
      targetUsers.length > 0
        ? targetUsers
        : currentUser?.id && currentUser?.email
          ? [{ id: currentUser.id, email: currentUser.email, firstName: currentUser.firstName || 'Admin' }]
          : [];

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    let dispatchedInApp = 0;
    let dispatchedEmails = 0;

    for (const u of recipients) {
      const recentTitles = new Set(
        (
          await this.prisma.notification.findMany({
            where: { userId: u.id, createdAt: { gte: since24h } },
            select: { title: true },
          })
        ).map((n) => n.title),
      );

      for (const al of alerts) {
        if (recentTitles.has(al.title)) continue;
        await this.prisma.notification.create({
          data: {
            userId: u.id,
            title: al.title,
            message: al.message,
            type: al.severity,
            link: al.link,
          },
        });
        dispatchedInApp += 1;

        if (sendEmails && (al.severity === 'ALERT' || al.severity === 'WARNING')) {
          await this.emailService.sendSystemNotificationEmail(
            u.email,
            `[CRM Inventory Alert] ${al.title}`,
            al.title,
            al.message,
          );
          dispatchedEmails += 1;
        }
      }
    }

    await this.auditHelper.logAction({
      action: 'INV_NOTIFICATIONS_DISPATCHED',
      entityType: 'Notification',
      user: currentUser,
      details: { evaluated: alerts.length, dispatchedInApp, dispatchedEmails },
    });

    return {
      evaluated: alerts.length,
      dispatchedInApp,
      dispatchedEmails,
      alerts,
    };
  }

  async getNotificationFeed(user?: any) {
    const uid = user?.userId || user?.id;
    const [liveAlerts, inAppNotifications] = await Promise.all([
      this.scanAlertsPreview(user),
      uid
        ? this.prisma.notification.findMany({
            where: { userId: uid, link: { startsWith: '/inventory' } },
            orderBy: { createdAt: 'desc' },
            take: 25,
          })
        : Promise.resolve([]),
    ]);

    return {
      liveAlerts,
      inAppNotifications,
      unreadCount: inAppNotifications.filter((n) => !n.isRead).length,
    };
  }
}
