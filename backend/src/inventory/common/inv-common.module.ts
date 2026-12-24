import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvAuditHelper } from './inv-audit.helper';
import { InvPermissionsGuard } from './inv-permissions.guard';
import { InvRbacSeedService } from './inv-rbac.seed.service';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [InvAuditHelper, InvPermissionsGuard, InvRbacSeedService],
  exports: [InvAuditHelper, InvPermissionsGuard, InvRbacSeedService],
})
export class InvCommonModule {}
