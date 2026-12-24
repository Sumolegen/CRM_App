import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvUnitsController } from './units.controller';
import { InvUnitsService } from './units.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvUnitsController],
  providers: [InvUnitsService],
  exports: [InvUnitsService],
})
export class InvUnitsModule {}
