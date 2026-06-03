import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ListingsService } from './listings.service';
import { Listing } from './entities/listing.entity';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { UpdateRoomStatusDto } from './dto/update-room-status.dto';
import { ListingDetailResponse } from './dto/listing-detail.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  findAll(): Promise<Listing[]> {
    return this.listingsService.findAll();
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  findMyListings(
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<Listing[]> {
    return this.listingsService.findMyListings(user.id);
  }

  @Get('favorites/mine')
  @UseGuards(JwtAuthGuard)
  getMyFavorites(
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<{ listingIds: string[] }> {
    return this.listingsService.getMyFavoriteIds(user.id);
  }

  @Post(':id/favorite')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  addFavorite(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<{ favorited: boolean }> {
    return this.listingsService.addFavorite(user.id, id);
  }

  @Delete(':id/favorite')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  removeFavorite(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<{ favorited: boolean }> {
    return this.listingsService.removeFavorite(user.id, id);
  }

  @Get(':id/stats')
  @UseGuards(JwtAuthGuard)
  getStats(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<{ view_count: number; contact_view_count: number; review_count: number }> {
    return this.listingsService.getStats(id, user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<ListingDetailResponse> {
    return this.listingsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: CreateListingDto,
  ): Promise<Listing> {
    return this.listingsService.create(user.id, dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: UpdateListingDto,
  ): Promise<Listing> {
    return this.listingsService.update(id, user.id, dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  updateRoomStatus(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: UpdateRoomStatusDto,
  ): Promise<Listing> {
    return this.listingsService.updateRoomStatus(id, user.id, dto.room_status);
  }

  @Post(':id/renew')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  renew(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<Listing> {
    return this.listingsService.renew(id, user.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  remove(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<{ message: string }> {
    return this.listingsService.remove(id, user.id);
  }
}
