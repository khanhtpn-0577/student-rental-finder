import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';
import Redis from 'ioredis';
import { Pool } from 'pg';
import { SearchListingsDto, SortBy } from './dto/search-listings.dto';
import { SearchSuggestionsDto } from './dto/search-suggestions.dto';
import { ELASTICSEARCH_CLIENT } from '../elasticsearch/elasticsearch.module';
import { REDIS_CLIENT } from '../redis/redis.module';

const CACHE_TTL_SECONDS = 60;
const ES_INDEX = 'listings';

export interface ListingSearchResult {
  id: string;
  title: string;
  address: string;
  city: string;
  district: string;
  price: number;
  area: number;
  amenities: string[];
  room_status: string;
  status: string;
  created_at: string;
  location?: { lat: number; lon: number };
}

export interface SearchResponse {
  success: boolean;
  data: {
    listings: ListingSearchResult[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface SuggestionsResponse {
  success: boolean;
  data: {
    suggestions: string[];
  };
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private pgPool: Pool | null = null;

  constructor(
    @Inject(ELASTICSEARCH_CLIENT) private readonly esClient: Client,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Build a deterministic Redis cache key from the search DTO.
   */
  buildCacheKey(dto: SearchListingsDto): string {
    const parts: string[] = ['search'];

    if (dto.q) parts.push(`q:${dto.q}`);
    if (dto.minPrice !== undefined) parts.push(`minPrice:${dto.minPrice}`);
    if (dto.maxPrice !== undefined) parts.push(`maxPrice:${dto.maxPrice}`);
    if (dto.district) parts.push(`district:${dto.district}`);
    if (dto.city) parts.push(`city:${dto.city}`);
    if (dto.minArea !== undefined) parts.push(`minArea:${dto.minArea}`);
    if (dto.amenities) parts.push(`amenities:${dto.amenities}`);
    if (dto.roomStatus) parts.push(`roomStatus:${dto.roomStatus}`);
    if (dto.sortBy) parts.push(`sortBy:${dto.sortBy}`);
    parts.push(`page:${dto.page ?? 1}`);
    parts.push(`limit:${dto.limit ?? 20}`);

    return parts.join('|');
  }

  /**
   * Build the Elasticsearch query from the search DTO.
   */
  private buildEsQuery(dto: SearchListingsDto): any {
    const must: any[] = [];
    const filter: any[] = [];

    // Always filter to only active listings (Property 12)
    filter.push({ term: { status: 'active' } });

    // Full-text search on title and address (Property 14)
    if (dto.q && dto.q.trim()) {
      must.push({
        multi_match: {
          query: dto.q.trim(),
          fields: ['title', 'address'],
          type: 'best_fields',
          fuzziness: 'AUTO',
        },
      });
    }

    // Price range filter (Property 12)
    if (dto.minPrice !== undefined || dto.maxPrice !== undefined) {
      const range: any = {};
      if (dto.minPrice !== undefined) range.gte = dto.minPrice;
      if (dto.maxPrice !== undefined) range.lte = dto.maxPrice;
      filter.push({ range: { price: range } });
    }

    // District filter (Property 12)
    if (dto.district) {
      filter.push({ term: { district: dto.district } });
    }

    // City filter (Property 12)
    if (dto.city) {
      filter.push({ term: { city: dto.city } });
    }

    // Minimum area filter (Property 12)
    if (dto.minArea !== undefined) {
      filter.push({ range: { area: { gte: dto.minArea } } });
    }

    // Amenities filter — all specified amenities must be present (Property 12)
    if (dto.amenities) {
      const amenityList = dto.amenities
        .split(',')
        .map((a) => a.trim())
        .filter((a) => a.length > 0);

      for (const amenity of amenityList) {
        filter.push({ term: { amenities: amenity } });
      }
    }

    // Room status filter (Property 12)
    if (dto.roomStatus) {
      filter.push({ term: { room_status: dto.roomStatus } });
    }

    return {
      bool: {
        must: must.length > 0 ? must : [{ match_all: {} }],
        filter,
      },
    };
  }

  /**
   * Build the Elasticsearch sort from the sortBy option (Property 13).
   */
  private buildEsSort(sortBy?: SortBy): any[] {
    switch (sortBy) {
      case SortBy.PRICE_ASC:
        return [{ price: { order: 'asc' } }];
      case SortBy.PRICE_DESC:
        return [{ price: { order: 'desc' } }];
      case SortBy.NEWEST:
        return [{ created_at: { order: 'desc' } }];
      case SortBy.AREA_DESC:
        return [{ area: { order: 'desc' } }];
      default:
        // Default: newest first
        return [{ created_at: { order: 'desc' } }];
    }
  }

  /**
   * Search listings using Elasticsearch.
   */
  async searchWithElasticsearch(
    dto: SearchListingsDto,
  ): Promise<SearchResponse> {
    const page = dto.page ?? 1;
    const limit = Math.min(dto.limit ?? 20, 50);
    const from = (page - 1) * limit;

    const query = this.buildEsQuery(dto);
    const sort = this.buildEsSort(dto.sortBy);

    const response = await this.esClient.search({
      index: ES_INDEX,
      body: {
        query,
        sort,
        from,
        size: limit,
        track_total_hits: true,
      },
    });

    const hits = response.hits.hits;
    const total =
      typeof response.hits.total === 'number'
        ? response.hits.total
        : (response.hits.total as any)?.value ?? 0;

    const listings: ListingSearchResult[] = hits.map((hit: any) => ({
      id: hit._source.id,
      title: hit._source.title,
      address: hit._source.address,
      city: hit._source.city,
      district: hit._source.district,
      price: hit._source.price,
      area: hit._source.area,
      amenities: hit._source.amenities ?? [],
      room_status: hit._source.room_status,
      status: hit._source.status,
      created_at: hit._source.created_at,
      location: hit._source.location,
    }));

    return {
      success: true,
      data: {
        listings,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Fallback: search listings using PostgreSQL full-text search.
   * Used when Elasticsearch is unavailable.
   */
  async searchWithPostgres(dto: SearchListingsDto): Promise<SearchResponse> {
    const pool = this.getOrCreatePgPool();
    const page = dto.page ?? 1;
    const limit = Math.min(dto.limit ?? 20, 50);
    const offset = (page - 1) * limit;

    const conditions: string[] = ["status = 'active'"];
    const params: any[] = [];
    let paramIndex = 1;

    // Full-text search on title and address (Property 14)
    if (dto.q && dto.q.trim()) {
      conditions.push(
        `(title ILIKE $${paramIndex} OR address ILIKE $${paramIndex})`,
      );
      params.push(`%${dto.q.trim()}%`);
      paramIndex++;
    }

    // Price range (Property 12)
    if (dto.minPrice !== undefined) {
      conditions.push(`price >= $${paramIndex}`);
      params.push(dto.minPrice);
      paramIndex++;
    }
    if (dto.maxPrice !== undefined) {
      conditions.push(`price <= $${paramIndex}`);
      params.push(dto.maxPrice);
      paramIndex++;
    }

    // District (Property 12)
    if (dto.district) {
      conditions.push(`district = $${paramIndex}`);
      params.push(dto.district);
      paramIndex++;
    }

    // City (Property 12)
    if (dto.city) {
      conditions.push(`city = $${paramIndex}`);
      params.push(dto.city);
      paramIndex++;
    }

    // Min area (Property 12)
    if (dto.minArea !== undefined) {
      conditions.push(`area >= $${paramIndex}`);
      params.push(dto.minArea);
      paramIndex++;
    }

    // Amenities — check each amenity exists in the JSONB array (Property 12)
    if (dto.amenities) {
      const amenityList = dto.amenities
        .split(',')
        .map((a) => a.trim())
        .filter((a) => a.length > 0);

      for (const amenity of amenityList) {
        conditions.push(`amenities @> $${paramIndex}::jsonb`);
        params.push(JSON.stringify([amenity]));
        paramIndex++;
      }
    }

    // Room status (Property 12)
    if (dto.roomStatus) {
      conditions.push(`room_status = $${paramIndex}`);
      params.push(dto.roomStatus);
      paramIndex++;
    }

    // Sort (Property 13)
    let orderClause = 'created_at DESC';
    switch (dto.sortBy) {
      case SortBy.PRICE_ASC:
        orderClause = 'price ASC';
        break;
      case SortBy.PRICE_DESC:
        orderClause = 'price DESC';
        break;
      case SortBy.NEWEST:
        orderClause = 'created_at DESC';
        break;
      case SortBy.AREA_DESC:
        orderClause = 'area DESC';
        break;
    }

    const whereClause = conditions.join(' AND ');

    // Count query
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM listings WHERE ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Data query — LIMIT and OFFSET as $N parameters
    const dataParams = [...params, limit, offset];
    const dataResult = await pool.query(
      `SELECT id, title, address, city, district, price, area, amenities, room_status, status, created_at, latitude, longitude
       FROM listings
       WHERE ${whereClause}
       ORDER BY ${orderClause}
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      dataParams,
    );

    const listings: ListingSearchResult[] = dataResult.rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      address: row.address,
      city: row.city,
      district: row.district,
      price: parseFloat(row.price),
      area: parseFloat(row.area),
      amenities: Array.isArray(row.amenities)
        ? row.amenities
        : Object.values(row.amenities ?? {}),
      room_status: row.room_status,
      status: row.status,
      created_at: row.created_at,
      location:
        row.latitude && row.longitude
          ? { lat: parseFloat(row.latitude), lon: parseFloat(row.longitude) }
          : undefined,
    }));

    return {
      success: true,
      data: {
        listings,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Main search method: tries Redis cache first, then Elasticsearch,
   * falls back to PostgreSQL if Elasticsearch is unavailable.
   */
  async searchListings(dto: SearchListingsDto): Promise<SearchResponse> {
    const cacheKey = this.buildCacheKey(dto);

    // 1. Try Redis cache
    try {
      const cached = await this.redisClient.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for key: ${cacheKey}`);
        return JSON.parse(cached) as SearchResponse;
      }
    } catch (err) {
      this.logger.warn(`Redis cache read failed: ${err.message}`);
    }

    // 2. Try Elasticsearch
    let result: SearchResponse;
    let usedFallback = false;

    try {
      result = await this.searchWithElasticsearch(dto);
    } catch (err) {
      this.logger.warn(
        `Elasticsearch unavailable, falling back to PostgreSQL: ${err.message}`,
      );
      usedFallback = true;
      result = await this.searchWithPostgres(dto);
    }

    // 3. Cache the result in Redis (TTL 60s) — only cache ES results, not fallback
    if (!usedFallback) {
      try {
        await this.redisClient.set(
          cacheKey,
          JSON.stringify(result),
          'EX',
          CACHE_TTL_SECONDS,
        );
        this.logger.debug(`Cached result for key: ${cacheKey}`);
      } catch (err) {
        this.logger.warn(`Redis cache write failed: ${err.message}`);
      }
    }

    return result;
  }

  /**
   * GET /api/search/suggestions
   *
   * Returns keyword suggestions based on a partial query string.
   * Uses Elasticsearch completion suggester on the `title` and `address`
   * fields (prefix match via match_phrase_prefix). Only active listings
   * are considered. Results are deduplicated and limited to `dto.limit`.
   *
   * Falls back to an empty suggestions list if Elasticsearch is unavailable,
   * so the endpoint never hard-fails.
   */
  async getSuggestions(dto: SearchSuggestionsDto): Promise<SuggestionsResponse> {
    const limit = Math.min(dto.limit ?? 5, 10);
    const q = dto.q.trim();

    try {
      // Use a multi_match prefix query to find matching titles and addresses
      // from active listings, then extract the unique text values as suggestions.
      const response = await this.esClient.search({
        index: ES_INDEX,
        body: {
          _source: ['title', 'address'],
          size: limit * 3, // fetch extra to allow deduplication
          query: {
            bool: {
              must: [
                {
                  multi_match: {
                    query: q,
                    fields: ['title', 'address'],
                    type: 'phrase_prefix',
                  },
                },
              ],
              filter: [{ term: { status: 'active' } }],
            },
          },
          // Collapse on title to avoid duplicate listing titles in suggestions
          collapse: {
            field: 'title.keyword',
          },
        },
      });

      const hits: any[] = response.hits.hits ?? [];
      const seen = new Set<string>();
      const suggestions: string[] = [];

      for (const hit of hits) {
        if (suggestions.length >= limit) break;

        const title: string = hit._source?.title ?? '';
        const address: string = hit._source?.address ?? '';

        // Prefer title suggestions; fall back to address if title doesn't match
        const titleLower = title.toLowerCase();
        const qLower = q.toLowerCase();

        if (title && titleLower.includes(qLower) && !seen.has(title)) {
          seen.add(title);
          suggestions.push(title);
        } else if (address && address.toLowerCase().includes(qLower) && !seen.has(address)) {
          seen.add(address);
          suggestions.push(address);
        }
      }

      return { success: true, data: { suggestions } };
    } catch (err) {
      this.logger.warn(`Suggestions query failed, returning empty list: ${err.message}`);
      // Graceful degradation — never fail the endpoint
      return { success: true, data: { suggestions: [] } };
    }
  }

  /**
   * Lazily create a PostgreSQL connection pool for fallback queries.
   */
  private getOrCreatePgPool(): Pool {
    if (!this.pgPool) {
      this.pgPool = new Pool({
        host: this.configService.get<string>('POSTGRES_HOST') || 'localhost',
        port: this.configService.get<number>('POSTGRES_PORT') || 5432,
        database: this.configService.get<string>('POSTGRES_DB') || 'rental_db',
        user: this.configService.get<string>('POSTGRES_USER') || 'postgres',
        password:
          this.configService.get<string>('POSTGRES_PASSWORD') || '',
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    }
    return this.pgPool;
  }
}
