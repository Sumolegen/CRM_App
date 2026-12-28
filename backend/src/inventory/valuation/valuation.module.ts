import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvValuationController } from './valuation.controller';
import { InvValuationService } from './valuation.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvValuationController],
  providers: [InvValuationService],
  exports: [InvValuationService],
})
export class InvValuationModule {}
