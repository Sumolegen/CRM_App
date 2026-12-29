import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinJournalsController } from './journals.controller';
import { FinJournalsService } from './journals.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinJournalsController],
  providers: [FinJournalsService],
  exports: [FinJournalsService],
})
export class FinJournalsModule {}
