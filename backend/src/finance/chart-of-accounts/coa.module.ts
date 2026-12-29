import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinCoaController } from './coa.controller';
import { FinCoaService } from './coa.service';

@Module({
  imports: [DatabaseModule],
  controllers: [FinCoaController],
  providers: [FinCoaService],
  exports: [FinCoaService],
})
export class FinCoaModule {}
