/**
 * Property-Based Tests for SearchService — Properties 12, 13, 14
 *
 * Feature: student-rental-finder
 *
 * Uses fast-check to verify universal properties hold across many random inputs.
 */

import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SearchService, ListingSearchResult } from './search.service';
import { SearchListingsDto, SortBy, RoomStatus } from './dto/search-listings.dto';
import { ELASTICSEARCH_CLIENT } from '../elasticsearch/elasticsearch.module';
import { REDIS_CLIENT } from '../redis/redis.module';

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

const mockEsClient = {
  search: jest.fn(),
};

const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    const config: Record<string, any> = {
      ELASTICSEARCH_NODE: 'http://localhost:9200',
      REDIS_HOST: 'localhost',
      REDIS_PORT: 6379,
      POSTGRES_HOST: 'localhost',
      POSTGRES_PORT: 5432,
      POSTGRES_DB: 'rental_db',
      POSTGRES_USER: 'postgres',
      POSTGRES_PASSWORD: '',
    };
    return config[key];
  }),
};

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const CITIES = ['Ho Chi Minh', 'Ha Noi', 'Da Nang', 'Can Tho'] as const;
const DISTRICTS = ['Quan 1', 'Quan 2', 'Quan 3', 'Binh Thanh', 'Thu Duc'] as const;
const AMENITY_LIST = ['wifi', 'parking', 'air_conditioner', 'washing_machine', 'kitchen'] as const;

/** Generates a valid ListingSearchResult with status always 'active'. */
const validListingArbitrary: fc.Arbitrary<ListingSearchResult> = fc.record({
  id: fc.uuid(),
  title: fc.string({ minLength: 3, maxLength: 30 }).map((s) => `Phong tro ${s}`),
  address: fc.string({ minLength: 5, maxLength: 50 }),
  city: fc.constantFrom(...CITIES),
  district: fc.constantFrom(...DISTRICTS),
  price: fc.integer({ min: 500_000, max: 20_000_000 }),
  area: fc.integer({ min: 10, max: 200 }),
  amenities: fc.subarray([...AMENITY_LIST], { minLength: 0, maxLength: 5 }),
  room_status: fc.constantFrom<string>('available', 'rented'),
  status: fc.constant<string>('active'),
  created_at: fc
    .integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() })
    .map((ts) => new Date(ts).toISOString()),
});

/** Generates a partial SearchListingsDto with random filter combinations. */
const filterArbitrary: fc.Arbitrary<Partial<SearchListingsDto>> = fc
  .record(
    {
      minPrice: fc.option(fc.integer({ min: 500_000, max: 10_000_000 }), { nil: undefined }),
      maxPriceOffset: fc.option(fc.integer({ min: 1_000_000, max: 10_000_000 }), { nil: undefined }),
      district: fc.option(fc.constantFrom(...DISTRICTS), { nil: undefined }),
      city: fc.option(fc.constantFrom(...CITIES), { nil: undefined }),
      minArea: fc.option(fc.integer({ min: 10, max: 100 }), { nil: undefined }),
      amenities: fc.option(
        fc
          .subarray([...AMENITY_LIST], { minLength: 1, maxLength: 3 })
          .map((arr) => arr.join(',')),
        { nil: undefined },
      ),
      roomStatus: fc.option(fc.constantFrom(RoomStatus.AVAILABLE, RoomStatus.RENTED), {
        nil: undefined,
      }),
      sortBy: fc.option(
        fc.constantFrom(SortBy.PRICE_ASC, SortBy.PRICE_DESC, SortBy.NEWEST, SortBy.AREA_DESC),
        { nil: undefined },
      ),
    },
    { requiredKeys: [] },
  )
  .map(({ minPrice, maxPriceOffset, ...rest }) => {
    const result: Partial<SearchListingsDto> = { ...rest };
    if (minPrice !== undefined) {
      result.minPrice = minPrice;
      if (maxPriceOffset !== undefined) {
        result.maxPrice = minPrice + maxPriceOffset;
      }
    }
    return result;
  });

/** Generates one of the four SortBy values. */
const sortByArbitrary: fc.Arbitrary<SortBy> = fc.constantFrom(
  SortBy.PRICE_ASC,
  SortBy.PRICE_DESC,
  SortBy.NEWEST,
  SortBy.AREA_DESC,
);

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('SearchService — Property-Based Tests', () => {
  let service: SearchService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        { provide: ELASTICSEARCH_CLIENT, useValue: mockEsClient },
        { provide: REDIS_CLIENT, useValue: mockRedis },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);
  });

  // -------------------------------------------------------------------------
  // Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động
  // Validates: Requirements 4.2, 4.7
  // -------------------------------------------------------------------------

  describe('Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động', () => {
    /**
     * **Validates: Requirements 4.2, 4.7**
     *
     * For any combination of filters, ALL returned listings must:
     * 1. Have status = 'active'
     * 2. Satisfy all applied filter criteria
     * The ES query must always include { term: { status: 'active' } }.
     */
    // Feature: student-rental-finder, Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động
    it('PBT: all returned listings satisfy all applied filters and have status=active', async () => {
      await fc.assert(
        fc.asyncProperty(
          filterArbitrary,
          fc.array(validListingArbitrary, { minLength: 0, maxLength: 10 }),
          async (filters, listings) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Filter listings to only those that match the filters
            const matchingListings = listings.filter((l) => {
              if (filters.minPrice !== undefined && l.price < filters.minPrice) return false;
              if (filters.maxPrice !== undefined && l.price > filters.maxPrice) return false;
              if (filters.district && l.district !== filters.district) return false;
              if (filters.city && l.city !== filters.city) return false;
              if (filters.minArea !== undefined && l.area < filters.minArea) return false;
              if (filters.amenities) {
                const required = filters.amenities.split(',').map((a) => a.trim());
                if (!required.every((a) => l.amenities.includes(a))) return false;
              }
              if (filters.roomStatus && l.room_status !== filters.roomStatus) return false;
              return true; // status is always 'active' in our arbitrary
            });

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: matchingListings.map((l) => ({ _source: l })),
                total: { value: matchingListings.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { ...filters, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // 1. All returned listings must have status = 'active'
            result.data.listings.forEach((l) => {
              expect(l.status).toBe('active');
            });

            // 2. The ES query must always include the status=active filter
            const esCall = mockEsClient.search.mock.calls[0][0];
            const esFilters = esCall.body.query.bool.filter;
            expect(esFilters).toContainEqual({ term: { status: 'active' } });

            // 3. All returned listings must satisfy the applied filters
            result.data.listings.forEach((l) => {
              if (filters.minPrice !== undefined)
                expect(l.price).toBeGreaterThanOrEqual(filters.minPrice);
              if (filters.maxPrice !== undefined)
                expect(l.price).toBeLessThanOrEqual(filters.maxPrice);
              if (filters.district) expect(l.district).toBe(filters.district);
              if (filters.city) expect(l.city).toBe(filters.city);
              if (filters.minArea !== undefined)
                expect(l.area).toBeGreaterThanOrEqual(filters.minArea);
              if (filters.roomStatus) expect(l.room_status).toBe(filters.roomStatus);
            });
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.2, 4.7**
     *
     * The ES query filter array must always contain { term: { status: 'active' } }
     * regardless of what other filters are applied.
     */
    // Feature: student-rental-finder, Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động
    it('PBT: ES query always includes status=active filter regardless of other filters', async () => {
      await fc.assert(
        fc.asyncProperty(filterArbitrary, async (filters) => {
          jest.clearAllMocks();
          mockRedis.get.mockResolvedValue(null);
          mockRedis.set.mockResolvedValue('OK');
          mockEsClient.search.mockResolvedValueOnce({
            hits: { hits: [], total: { value: 0, relation: 'eq' } },
          });

          const dto: SearchListingsDto = { ...filters, page: 1, limit: 20 };
          await service.searchListings(dto);

          const esCall = mockEsClient.search.mock.calls[0][0];
          const esFilters = esCall.body.query.bool.filter;
          expect(esFilters).toContainEqual({ term: { status: 'active' } });
        }),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 13: Sắp xếp kết quả đúng thứ tự
  // Validates: Requirements 4.3
  // -------------------------------------------------------------------------

  describe('Property 13: Sắp xếp kết quả đúng thứ tự', () => {
    /**
     * **Validates: Requirements 4.3**
     *
     * For any sortBy option, the ES query must contain the correct sort clause.
     */
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự
    it('PBT: ES query contains correct sort clause for any sortBy option', async () => {
      await fc.assert(
        fc.asyncProperty(sortByArbitrary, async (sortBy) => {
          jest.clearAllMocks();
          mockRedis.get.mockResolvedValue(null);
          mockRedis.set.mockResolvedValue('OK');
          mockEsClient.search.mockResolvedValueOnce({
            hits: { hits: [], total: { value: 0, relation: 'eq' } },
          });

          const dto: SearchListingsDto = { sortBy, page: 1, limit: 20 };
          await service.searchListings(dto);

          const esCall = mockEsClient.search.mock.calls[0][0];
          const sort = esCall.body.sort;

          switch (sortBy) {
            case SortBy.PRICE_ASC:
              expect(sort).toContainEqual({ price: { order: 'asc' } });
              break;
            case SortBy.PRICE_DESC:
              expect(sort).toContainEqual({ price: { order: 'desc' } });
              break;
            case SortBy.NEWEST:
              expect(sort).toContainEqual({ created_at: { order: 'desc' } });
              break;
            case SortBy.AREA_DESC:
              expect(sort).toContainEqual({ area: { order: 'desc' } });
              break;
          }
        }),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.3**
     *
     * For price_asc: every adjacent pair of returned listings must have
     * price[i] >= price[i-1].
     */
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự
    it('PBT: returned listings are sorted correctly for price_asc', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validListingArbitrary, { minLength: 2, maxLength: 20 }),
          async (listings) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Sort listings by price ascending (simulating what ES returns)
            const sorted = [...listings].sort((a, b) => a.price - b.price);

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: sorted.map((l) => ({ _source: l })),
                total: { value: sorted.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { sortBy: SortBy.PRICE_ASC, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // Verify adjacent pairs are in ascending price order
            for (let i = 1; i < result.data.listings.length; i++) {
              expect(result.data.listings[i].price).toBeGreaterThanOrEqual(
                result.data.listings[i - 1].price,
              );
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.3**
     *
     * For price_desc: every adjacent pair of returned listings must have
     * price[i] <= price[i-1].
     */
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự
    it('PBT: returned listings are sorted correctly for price_desc', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validListingArbitrary, { minLength: 2, maxLength: 20 }),
          async (listings) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Sort listings by price descending (simulating what ES returns)
            const sorted = [...listings].sort((a, b) => b.price - a.price);

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: sorted.map((l) => ({ _source: l })),
                total: { value: sorted.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { sortBy: SortBy.PRICE_DESC, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // Verify adjacent pairs are in descending price order
            for (let i = 1; i < result.data.listings.length; i++) {
              expect(result.data.listings[i].price).toBeLessThanOrEqual(
                result.data.listings[i - 1].price,
              );
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.3**
     *
     * For newest: every adjacent pair of returned listings must have
     * created_at[i] <= created_at[i-1] (descending date order).
     */
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự
    it('PBT: returned listings are sorted correctly for newest (created_at desc)', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validListingArbitrary, { minLength: 2, maxLength: 20 }),
          async (listings) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Sort listings by created_at descending (simulating what ES returns)
            const sorted = [...listings].sort(
              (a, b) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
            );

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: sorted.map((l) => ({ _source: l })),
                total: { value: sorted.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { sortBy: SortBy.NEWEST, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // Verify adjacent pairs are in descending created_at order
            for (let i = 1; i < result.data.listings.length; i++) {
              const prev = new Date(result.data.listings[i - 1].created_at).getTime();
              const curr = new Date(result.data.listings[i].created_at).getTime();
              expect(curr).toBeLessThanOrEqual(prev);
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.3**
     *
     * For area_desc: every adjacent pair of returned listings must have
     * area[i] <= area[i-1].
     */
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự
    it('PBT: returned listings are sorted correctly for area_desc', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validListingArbitrary, { minLength: 2, maxLength: 20 }),
          async (listings) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Sort listings by area descending (simulating what ES returns)
            const sorted = [...listings].sort((a, b) => b.area - a.area);

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: sorted.map((l) => ({ _source: l })),
                total: { value: sorted.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { sortBy: SortBy.AREA_DESC, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // Verify adjacent pairs are in descending area order
            for (let i = 1; i < result.data.listings.length; i++) {
              expect(result.data.listings[i].area).toBeLessThanOrEqual(
                result.data.listings[i - 1].area,
              );
            }
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ
  // Validates: Requirements 4.4
  // -------------------------------------------------------------------------

  describe('Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ', () => {
    /**
     * **Validates: Requirements 4.4**
     *
     * For any keyword, the ES query must use multi_match on ['title', 'address'].
     */
    // Feature: student-rental-finder, Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ
    it('PBT: ES query uses multi_match on title and address for any keyword', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          async (keyword) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');
            mockEsClient.search.mockResolvedValueOnce({
              hits: { hits: [], total: { value: 0, relation: 'eq' } },
            });

            const dto: SearchListingsDto = { q: keyword, page: 1, limit: 20 };
            await service.searchListings(dto);

            const esCall = mockEsClient.search.mock.calls[0][0];
            const mustClauses = esCall.body.query.bool.must;
            const multiMatch = mustClauses.find((c: any) => c.multi_match);

            expect(multiMatch).toBeDefined();
            expect(multiMatch.multi_match.fields).toContain('title');
            expect(multiMatch.multi_match.fields).toContain('address');
            expect(multiMatch.multi_match.query).toBe(keyword.trim());
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.4**
     *
     * For any keyword, all returned listings must contain the keyword
     * in their title or address (case-insensitive).
     */
    // Feature: student-rental-finder, Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ
    it('PBT: all returned listings contain the keyword in title or address (case-insensitive)', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 2, maxLength: 20 }).filter((s) => s.trim().length >= 2),
          fc.array(
            fc.record({
              inTitle: fc.boolean(),
              listing: validListingArbitrary,
            }),
            { minLength: 1, maxLength: 10 },
          ),
          async (keyword, items) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Build listings that contain the keyword in title or address
            const matchingListings: ListingSearchResult[] = items.map(
              ({ inTitle, listing }) => ({
                ...listing,
                title: inTitle ? `${listing.title} ${keyword}` : listing.title,
                address: !inTitle ? `${listing.address} ${keyword}` : listing.address,
              }),
            );

            mockEsClient.search.mockResolvedValueOnce({
              hits: {
                hits: matchingListings.map((l) => ({ _source: l })),
                total: { value: matchingListings.length, relation: 'eq' },
              },
            });

            const dto: SearchListingsDto = { q: keyword, page: 1, limit: 50 };
            const result = await service.searchListings(dto);

            // Every returned listing must contain the keyword in title or address
            result.data.listings.forEach((l) => {
              const titleContains = l.title.toLowerCase().includes(keyword.toLowerCase());
              const addressContains = l.address.toLowerCase().includes(keyword.toLowerCase());
              expect(titleContains || addressContains).toBe(true);
            });
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * **Validates: Requirements 4.4**
     *
     * PostgreSQL fallback path: the SQL query must use ILIKE on both
     * title and address columns for any keyword.
     */
    // Feature: student-rental-finder, Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ
    it('PBT: PostgreSQL fallback uses ILIKE on title and address for any keyword', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim().length > 0),
          async (keyword) => {
            jest.clearAllMocks();
            mockRedis.get.mockResolvedValue(null);
            mockRedis.set.mockResolvedValue('OK');

            // Force ES to fail so we hit the PG fallback
            mockEsClient.search.mockRejectedValueOnce(new Error('ES unavailable'));

            const mockPool = {
              query: jest
                .fn()
                .mockResolvedValueOnce({ rows: [{ count: '0' }] })
                .mockResolvedValueOnce({ rows: [] }),
            };
            (service as any).pgPool = mockPool;

            const dto: SearchListingsDto = { q: keyword, page: 1, limit: 20 };
            await service.searchListings(dto);

            const countQuery: string = mockPool.query.mock.calls[0][0];
            const params: any[] = mockPool.query.mock.calls[0][1];

            // The SQL must use ILIKE on both title and address
            expect(countQuery).toContain('title ILIKE');
            expect(countQuery).toContain('address ILIKE');

            // The parameter must be the keyword wrapped in % wildcards
            expect(params).toContain(`%${keyword.trim()}%`);
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
