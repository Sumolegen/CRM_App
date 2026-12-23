import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HrmStatutoryRulesModule } from '../statutory-rules/statutory-rules.module';
import { HrmIndianComplianceController } from './compliance.controller';
import { HrmStatutoryContribService } from './pf-esi-pt-lwf.service';
import { HrmTaxTdsService } from './tds-tax.service';
import { HrmBenefitsComplianceService } from './gratuity-bonus-minwage.service';
import { HrmComplianceRegisterService } from './compliance-register.service';

@Module({
  imports: [DatabaseModule, HrmStatutoryRulesModule],
  controllers: [HrmIndianComplianceController],
  providers: [
    HrmStatutoryContribService,
    HrmTaxTdsService,
    HrmBenefitsComplianceService,
    HrmComplianceRegisterService,
  ],
  exports: [
    HrmStatutoryContribService,
    HrmTaxTdsService,
    HrmBenefitsComplianceService,
    HrmComplianceRegisterService,
  ],
})
export class HrmIndianComplianceModule {}
