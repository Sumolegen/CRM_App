import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinPermissionsGuard } from './fin-permissions.guard';
import { FinRbacSeedService } from './fin-rbac.seed.service';
import { FinAuditHelper } from './fin-audit.helper';
import { FinBootstrapService } from './fin-bootstrap.service';
import { FinPostingHelper } from './fin-posting.helper';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [
    FinPermissionsGuard,
    FinRbacSeedService,
    FinAuditHelper,
    FinBootstrapService,
    FinPostingHelper,
  ],
  exports: [
    FinPermissionsGuard,
    FinRbacSeedService,
    FinAuditHelper,
    FinBootstrapService,
    FinPostingHelper,
  ],
})
export class FinCommonModule {}
