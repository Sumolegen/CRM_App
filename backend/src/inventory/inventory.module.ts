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
  ],
})
export class InventoryModule {}
