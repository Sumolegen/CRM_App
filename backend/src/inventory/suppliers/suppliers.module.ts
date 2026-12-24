import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvSuppliersController } from './suppliers.controller';
import { InvSuppliersService } from './suppliers.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvSuppliersController],
  providers: [InvSuppliersService],
  exports: [InvSuppliersService],
})
export class InvSuppliersModule {}
