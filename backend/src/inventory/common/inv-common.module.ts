import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvAuditHelper } from './inv-audit.helper';
import { InvPermissionsGuard } from './inv-permissions.guard';
import { InvRbacSeedService } from './inv-rbac.seed.service';
import { InvStockHelper } from './inv-stock.helper';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [InvAuditHelper, InvPermissionsGuard, InvRbacSeedService, InvStockHelper],
  exports: [InvAuditHelper, InvPermissionsGuard, InvRbacSeedService, InvStockHelper],
})
export class InvCommonModule {}
