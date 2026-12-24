import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvCategoriesController } from './categories.controller';
import { InvCategoriesService } from './categories.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvCategoriesController],
  providers: [InvCategoriesService],
  exports: [InvCategoriesService],
})
export class InvCategoriesModule {}
