import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmAuditHelper } from './hrm-audit.helper';
import { HrmPermissionsGuard } from './hrm-permissions.guard';
import { HrmRbacSeedService } from './hrm-rbac.seed.service';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [HrmAuditHelper, HrmPermissionsGuard, HrmRbacSeedService],
  exports: [HrmAuditHelper, HrmPermissionsGuard, HrmRbacSeedService],
})
export class HrmCommonModule {}
