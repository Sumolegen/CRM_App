import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvCustomersController } from './customers.controller';
import { InvCustomersService } from './customers.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvCustomersController],
  providers: [InvCustomersService],
  exports: [InvCustomersService],
})
export class InvCustomersModule {}
