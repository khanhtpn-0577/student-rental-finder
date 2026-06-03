import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { Listing } from '../listings/entities/listing.entity';
import { Favorite } from '../listings/entities/favorite.entity';
import { AuthModule } from '../auth/auth.module';
import { ListingsService } from '../listings/listings.service';
import { AdminListingsController } from './admin-listings.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Listing, Favorite]),
    BullModule.registerQueue({ name: 'search-sync' }),
    AuthModule,
  ],
  controllers: [AdminListingsController],
  providers: [ListingsService],
})
export class AdminModule {}
