import { Processor, Process } from '@nestjs/bull';
import { Logger, Inject } from '@nestjs/common';
import { Job } from 'bull';
import { Client } from '@elastic/elasticsearch';
import { ELASTICSEARCH_CLIENT } from '../elasticsearch/elasticsearch.module';

const ES_INDEX = 'listings';

/**
 * Shape of a listing payload published by the Listing Service.
 * Only the fields that are indexed in Elasticsearch are required.
 */
export interface ListingPayload {
  id: string;
  title: string;
  address: string;
  city: string;
  district: string;
  latitude?: number | string;
  longitude?: number | string;
  price: number | string;
  area: number | string;
  amenities?: Record<string, any> | string[];
  room_status: string;
  status: string;
  created_at: string | Date;
}

/**
 * Job data shapes published by the Listing Service onto the 'search-sync' queue.
 */
export interface SearchSyncJobData {
  action:
    | 'create'
    | 'update'
    | 'update_room_status'
    | 'approve'
    | 'reject'
    | 'delete'
    | 'expire';
  listing?: ListingPayload;
  listingId?: string;
  listingIds?: string[];
}

/**
 * Converts a listing payload into the Elasticsearch document shape.
 */
function toEsDocument(listing: ListingPayload): Record<string, any> {
  // amenities may be a JSONB object (array-like) or a plain array
  let amenities: string[] = [];
  if (Array.isArray(listing.amenities)) {
    amenities = listing.amenities as string[];
  } else if (listing.amenities && typeof listing.amenities === 'object') {
    // amenities is stored as { air_conditioner: true, washing_machine: false, ... }
    // Extract only the keys that are truthy (i.e. the amenity is present)
    amenities = Object.entries(listing.amenities as Record<string, any>)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k);
  }

  const doc: Record<string, any> = {
    id: listing.id,
    title: listing.title,
    address: listing.address,
    city: listing.city,
    district: listing.district,
    price: Number(listing.price),
    area: Number(listing.area),
    amenities,
    room_status: listing.room_status,
    status: listing.status,
    created_at:
      listing.created_at instanceof Date
        ? listing.created_at.toISOString()
        : listing.created_at,
  };

  // Only include geo_point when both coordinates are present
  const lat = listing.latitude !== undefined ? Number(listing.latitude) : NaN;
  const lon = listing.longitude !== undefined ? Number(listing.longitude) : NaN;
  if (!isNaN(lat) && !isNaN(lon)) {
    doc.location = { lat, lon };
  }

  return doc;
}

/**
 * Consumes events from the 'search-sync' Bull queue published by the
 * Listing Service and keeps the Elasticsearch 'listings' index in sync.
 *
 * Handled actions:
 *  - create            → index the new listing (only if status="active")
 *  - update            → update or remove the document depending on status
 *  - update_room_status → update room_status field in the existing document
 *  - approve           → index the listing (status is now "active")
 *  - reject            → remove the document from the index
 *  - delete            → remove the document from the index
 *  - expire            → remove a batch of documents from the index
 */
@Processor('search-sync')
export class ListingSyncProcessor {
  private readonly logger = new Logger(ListingSyncProcessor.name);

  constructor(
    @Inject(ELASTICSEARCH_CLIENT) private readonly esClient: Client,
  ) {}

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private async indexListing(listing: ListingPayload): Promise<void> {
    const doc = toEsDocument(listing);
    await this.esClient.index({
      index: ES_INDEX,
      id: listing.id,
      document: doc,
    });
    this.logger.log(`Indexed listing ${listing.id} (status=${listing.status})`);
  }

  private async updateListingFields(
    id: string,
    fields: Record<string, any>,
  ): Promise<void> {
    await this.esClient.update({
      index: ES_INDEX,
      id,
      doc: fields,
    });
    this.logger.log(`Updated listing ${id} fields: ${Object.keys(fields).join(', ')}`);
  }

  private async removeFromIndex(id: string): Promise<void> {
    try {
      await this.esClient.delete({ index: ES_INDEX, id });
      this.logger.log(`Removed listing ${id} from index`);
    } catch (err: any) {
      // 404 means the document was never indexed — that is fine
      if (err?.meta?.statusCode === 404 || err?.statusCode === 404) {
        this.logger.debug(`Listing ${id} not found in index (already removed or never indexed)`);
      } else {
        throw err;
      }
    }
  }

  private async removeBatchFromIndex(ids: string[]): Promise<void> {
    if (ids.length === 0) return;

    const operations = ids.flatMap((id) => [
      { delete: { _index: ES_INDEX, _id: id } },
    ]);

    const { errors, items } = await this.esClient.bulk({ operations });

    if (errors) {
      const failed = items
        .filter((item: any) => item.delete?.error)
        .map((item: any) => item.delete?._id);
      this.logger.warn(`Bulk delete had errors for ids: ${failed.join(', ')}`);
    } else {
      this.logger.log(`Bulk removed ${ids.length} listing(s) from index`);
    }
  }

  // ─── Job Handlers ────────────────────────────────────────────────────────────

  /**
   * Handle 'create' action.
   * A newly created listing always has status="pending", so it should NOT be
   * indexed yet. We index it only when it is approved (status="active").
   * However, if for any reason the listing arrives with status="active",
   * we index it immediately.
   */
  @Process({ name: '__default__' })
  async handleDefault(job: Job<SearchSyncJobData>): Promise<void> {
    const { action, listing, listingId, listingIds } = job.data;

    try {
      switch (action) {
        case 'create':
          await this.handleCreate(listing!);
          break;

        case 'update':
          await this.handleUpdate(listing!);
          break;

        case 'update_room_status':
          await this.handleUpdateRoomStatus(listing!);
          break;

        case 'approve':
          await this.handleApprove(listing!);
          break;

        case 'reject':
          await this.handleReject(listingId!);
          break;

        case 'delete':
          await this.handleDelete(listingId!);
          break;

        case 'expire':
          await this.handleExpire(listingIds!);
          break;

        default:
          this.logger.warn(`Unknown search-sync action: ${action}`);
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to process search-sync job (action=${action}): ${err.message}`,
        err.stack,
      );
      // Re-throw so Bull can retry the job according to its retry policy
      throw err;
    }
  }

  private async handleCreate(listing: ListingPayload): Promise<void> {
    // New listings start as "pending" — do not index until approved
    if (listing.status === 'active') {
      await this.indexListing(listing);
    } else {
      this.logger.debug(
        `Skipping index for new listing ${listing.id} with status="${listing.status}"`,
      );
    }
  }

  private async handleUpdate(listing: ListingPayload): Promise<void> {
    // When content is updated, status reverts to "pending" → remove from index
    if (listing.status === 'active') {
      await this.indexListing(listing);
    } else {
      // Status is no longer active — remove from index if present
      await this.removeFromIndex(listing.id);
    }
  }

  private async handleUpdateRoomStatus(listing: ListingPayload): Promise<void> {
    // room_status update does NOT change listing status — only update the field
    if (listing.status === 'active') {
      try {
        await this.updateListingFields(listing.id, {
          room_status: listing.room_status,
        });
      } catch (err: any) {
        // Document may not exist yet (e.g., listing is still pending)
        if (err?.meta?.statusCode === 404 || err?.statusCode === 404) {
          this.logger.debug(
            `Listing ${listing.id} not in index yet; skipping room_status update`,
          );
        } else {
          throw err;
        }
      }
    }
  }

  private async handleApprove(listing: ListingPayload): Promise<void> {
    // Listing is now active — index it
    await this.indexListing(listing);
  }

  private async handleReject(listingId: string): Promise<void> {
    await this.removeFromIndex(listingId);
  }

  private async handleDelete(listingId: string): Promise<void> {
    await this.removeFromIndex(listingId);
  }

  private async handleExpire(listingIds: string[]): Promise<void> {
    await this.removeBatchFromIndex(listingIds);
  }
}
