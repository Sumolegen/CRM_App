import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvBrandsController } from './brands.controller';
import { InvBrandsService } from './brands.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvBrandsController],
  providers: [InvBrandsService],
  exports: [InvBrandsService],
})
export class InvBrandsModule {}
