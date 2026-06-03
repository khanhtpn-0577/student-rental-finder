import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Listing, ListingStatus, RoomStatus } from './entities/listing.entity';
import { Favorite } from './entities/favorite.entity';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { ListingDetailResponse, toListingDetailResponse } from './dto/listing-detail.dto';

@Injectable()
export class ListingsService {
  constructor(
    @InjectRepository(Listing)
    private readonly listingRepository: Repository<Listing>,
    @InjectRepository(Favorite)
    private readonly favoriteRepository: Repository<Favorite>,
    @InjectQueue('search-sync')
    private readonly searchSyncQueue: Queue,
  ) {}

  /**
   * Add a listing to a student's favorites. Idempotent.
   */
  async addFavorite(
    studentId: string,
    listingId: string,
  ): Promise<{ favorited: boolean }> {
    const listing = await this.listingRepository.findOne({
      where: { id: listingId },
    });
    if (!listing) {
      throw new NotFoundException(`Listing with id "${listingId}" not found`);
    }

    const existing = await this.favoriteRepository.findOne({
      where: { student_id: studentId, listing_id: listingId },
    });
    if (!existing) {
      const favorite = this.favoriteRepository.create({
        student_id: studentId,
        listing_id: listingId,
      });
      await this.favoriteRepository.save(favorite);
    }
    return { favorited: true };
  }

  /** Remove a listing from a student's favorites. Idempotent. */
  async removeFavorite(
    studentId: string,
    listingId: string,
  ): Promise<{ favorited: boolean }> {
    await this.favoriteRepository.delete({
      student_id: studentId,
      listing_id: listingId,
    });
    return { favorited: false };
  }

  /** Returns the listing ids the student has favorited. */
  async getMyFavoriteIds(studentId: string): Promise<{ listingIds: string[] }> {
    const favorites = await this.favoriteRepository.find({
      where: { student_id: studentId },
      order: { created_at: 'DESC' },
    });
    return { listingIds: favorites.map((f) => f.listing_id) };
  }

  findAll(): Promise<Listing[]> {
    return this.listingRepository.find();
  }

  findMyListings(landlordId: string): Promise<Listing[]> {
    return this.listingRepository.find({
      where: { landlord_id: landlordId },
      order: { created_at: 'DESC' },
    });
  }

  async findOne(id: string): Promise<ListingDetailResponse> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    // Atomically increment view_count
    await this.listingRepository.increment({ id }, 'view_count', 1);

    // Fetch the updated listing to return the latest view_count
    const updatedListing = await this.listingRepository.findOne({ where: { id } });

    return toListingDetailResponse(updatedListing!);
  }

  async create(landlordId: string, dto: CreateListingDto): Promise<Listing> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const listing = this.listingRepository.create({
      ...dto,
      landlord_id: landlordId,
      // Admin approval skipped: new listings go live immediately.
      status: ListingStatus.ACTIVE,
      expires_at: expiresAt,
    });

    const savedListing = await this.listingRepository.save(listing);

    // Publish event to search-sync queue asynchronously (non-blocking)
    this.searchSyncQueue
      .add({ action: 'create', listing: savedListing })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return savedListing;
  }

  async update(id: string, landlordId: string, dto: UpdateListingDto): Promise<Listing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('You are not allowed to update this listing');
    }

    // Admin approval skipped: keep the listing active after edits
    // (originally reset to PENDING per Property 10).
    Object.assign(listing, dto, { status: ListingStatus.ACTIVE });

    const updatedListing = await this.listingRepository.save(listing);

    // Publish event to search-sync queue asynchronously (non-blocking)
    this.searchSyncQueue
      .add({ action: 'update', listing: updatedListing })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return updatedListing;
  }

  async updateRoomStatus(id: string, landlordId: string, roomStatus: RoomStatus): Promise<Listing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('You are not allowed to update this listing');
    }

    // Only update room_status — do NOT change status (Property 10)
    listing.room_status = roomStatus;

    const updatedListing = await this.listingRepository.save(listing);

    // Publish event to search-sync queue asynchronously (non-blocking)
    this.searchSyncQueue
      .add({ action: 'update_room_status', listing: updatedListing })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return updatedListing;
  }

  async renew(id: string, landlordId: string): Promise<Listing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('You are not allowed to renew this listing');
    }

    if (listing.status !== ListingStatus.ACTIVE) {
      throw new BadRequestException('Chỉ có thể gia hạn tin trọ đang hiển thị');
    }

    const now = new Date();
    const expiresAt = listing.expires_at ?? now;
    const daysLeft = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

    if (daysLeft >= 7) {
      throw new BadRequestException('Chỉ có thể gia hạn khi còn dưới 7 ngày');
    }

    // Extend expires_at by 30 days from current expires_at (not from now) — Requirements 7.5, Property 27
    const newExpiresAt = new Date(expiresAt);
    newExpiresAt.setDate(newExpiresAt.getDate() + 30);
    listing.expires_at = newExpiresAt;
    // status remains ACTIVE — Property 27

    return this.listingRepository.save(listing);
  }

  async getStats(id: string, landlordId: string): Promise<{ view_count: number; contact_view_count: number; review_count: number }> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('You are not allowed to view stats for this listing');
    }

    return {
      view_count: listing.view_count,
      contact_view_count: listing.contact_view_count,
      review_count: 0, // placeholder — Review Service not yet implemented
    };
  }

  async approve(id: string): Promise<Listing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.status !== ListingStatus.PENDING) {
      throw new BadRequestException('Chỉ có thể phê duyệt tin trọ đang ở trạng thái chờ duyệt');
    }

    listing.status = ListingStatus.ACTIVE;
    const updatedListing = await this.listingRepository.save(listing);

    // Publish event to search-sync queue so Search Service can index the listing
    this.searchSyncQueue
      .add({ action: 'approve', listing: updatedListing })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return updatedListing;
  }

  async reject(id: string, reason?: string): Promise<Listing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.status !== ListingStatus.PENDING) {
      throw new BadRequestException('Chỉ có thể từ chối tin trọ đang ở trạng thái chờ duyệt');
    }

    listing.status = ListingStatus.REJECTED;
    const updatedListing = await this.listingRepository.save(listing);

    // Publish event to search-sync queue
    this.searchSyncQueue
      .add({ action: 'reject', listingId: id })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return updatedListing;
  }

  async remove(id: string, landlordId: string): Promise<{ message: string }> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException(`Listing with id "${id}" not found`);
    }

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('You are not allowed to delete this listing');
    }

    // Soft delete — only change status to DELETED, do not remove from DB (Property 26)
    listing.status = ListingStatus.DELETED;
    await this.listingRepository.save(listing);

    // Publish event to search-sync queue to remove from Elasticsearch index (Requirements 7.3)
    this.searchSyncQueue
      .add({ action: 'delete', listingId: id })
      .catch(() => {
        // Silently ignore queue errors to not block the response
      });

    return { message: 'Listing deleted successfully' };
  }
}
