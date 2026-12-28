import { Module } from '@nestjs/common';
import { InvCommonModule } from './common/inv-common.module';
import { InvCategoriesModule } from './categories/categories.module';
import { InvBrandsModule } from './brands/brands.module';
import { InvUnitsModule } from './units/units.module';
import { InvWarehousesModule } from './warehouses/warehouses.module';
import { InvProductsModule } from './products/products.module';
import { InvSuppliersModule } from './suppliers/suppliers.module';
import { InvCustomersModule } from './customers/customers.module';
import { InvSettingsModule } from './settings/settings.module';
import { InvDashboardModule } from './dashboard/dashboard.module';
import { InvPurchaseRequisitionsModule } from './purchase-requisitions/purchase-requisitions.module';
import { InvPurchaseOrdersModule } from './purchase-orders/purchase-orders.module';
import { InvGoodsReceiptsModule } from './goods-receipts/goods-receipts.module';
import { InvPurchaseInvoicesModule } from './purchase-invoices/purchase-invoices.module';
import { InvPurchaseReturnsModule } from './purchase-returns/purchase-returns.module';
import { InvStockModule } from './stock/stock.module';
import { InvStockTransfersModule } from './stock-transfers/stock-transfers.module';
import { InvStockAdjustmentsModule } from './stock-adjustments/stock-adjustments.module';
import { InvStockReservationsModule } from './stock-reservations/stock-reservations.module';

@Module({
  imports: [
    InvCommonModule,
    InvCategoriesModule,
    InvBrandsModule,
    InvUnitsModule,
    InvWarehousesModule,
    InvProductsModule,
    InvSuppliersModule,
    InvCustomersModule,
    InvSettingsModule,
    InvDashboardModule,
    InvPurchaseRequisitionsModule,
    InvPurchaseOrdersModule,
    InvGoodsReceiptsModule,
    InvPurchaseInvoicesModule,
    InvPurchaseReturnsModule,
    InvStockModule,
    InvStockTransfersModule,
    InvStockAdjustmentsModule,
    InvStockReservationsModule,
  ],
  exports: [
    InvCommonModule,
    InvCategoriesModule,
    InvBrandsModule,
    InvUnitsModule,
    InvWarehousesModule,
    InvProductsModule,
    InvSuppliersModule,
    InvCustomersModule,
    InvSettingsModule,
    InvDashboardModule,
    InvPurchaseRequisitionsModule,
    InvPurchaseOrdersModule,
    InvGoodsReceiptsModule,
    InvPurchaseInvoicesModule,
    InvPurchaseReturnsModule,
    InvStockModule,
    InvStockTransfersModule,
    InvStockAdjustmentsModule,
    InvStockReservationsModule,
  ],
})
export class InventoryModule {}
