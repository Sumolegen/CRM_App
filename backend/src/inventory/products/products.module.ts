import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvProductsController } from './products.controller';
import { InvProductsService } from './products.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvProductsController],
  providers: [InvProductsService],
  exports: [InvProductsService],
})
export class InvProductsModule {}
