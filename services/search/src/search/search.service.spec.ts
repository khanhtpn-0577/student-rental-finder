import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SearchService } from './search.service';
import { SearchListingsDto, SortBy, RoomStatus } from './dto/search-listings.dto';
import { ELASTICSEARCH_CLIENT } from '../elasticsearch/elasticsearch.module';
import { REDIS_CLIENT } from '../redis/redis.module';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEsHit(overrides: Partial<any> = {}): any {
  return {
    _source: {
      id: 'listing-1',
      title: 'Phòng trọ quận 1',
      address: '123 Nguyễn Huệ, Quận 1, TP.HCM',
      city: 'Ho Chi Minh',
      district: 'Quan 1',
      price: 3000000,
      area: 25,
      amenities: ['wifi', 'air_conditioner'],
      room_status: 'available',
      status: 'active',
      created_at: '2024-01-01T00:00:00.000Z',
      ...overrides,
    },
  };
}

function makeEsResponse(hits: any[], total: number) {
  return {
    hits: {
      hits,
      total: { value: total, relation: 'eq' },
    },
  };
}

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
// Tests
// ---------------------------------------------------------------------------

describe('SearchService', () => {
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
  // buildCacheKey
  // -------------------------------------------------------------------------

  describe('buildCacheKey', () => {
    it('should produce a deterministic key for the same DTO', () => {
      const dto: SearchListingsDto = { q: 'phòng trọ', city: 'HCM', page: 1, limit: 20 };
      expect(service.buildCacheKey(dto)).toBe(service.buildCacheKey(dto));
    });

    it('should produce different keys for different DTOs', () => {
      const dto1: SearchListingsDto = { q: 'phòng trọ', page: 1, limit: 20 };
      const dto2: SearchListingsDto = { q: 'nhà trọ', page: 1, limit: 20 };
      expect(service.buildCacheKey(dto1)).not.toBe(service.buildCacheKey(dto2));
    });

    it('should include all filter fields in the key', () => {
      const dto: SearchListingsDto = {
        q: 'test',
        minPrice: 1000000,
        maxPrice: 5000000,
        district: 'Quan 1',
        city: 'HCM',
        minArea: 20,
        amenities: 'wifi,parking',
        roomStatus: RoomStatus.AVAILABLE,
        sortBy: SortBy.PRICE_ASC,
        page: 2,
        limit: 10,
      };
      const key = service.buildCacheKey(dto);
      expect(key).toContain('q:test');
      expect(key).toContain('minPrice:1000000');
      expect(key).toContain('maxPrice:5000000');
      expect(key).toContain('district:Quan 1');
      expect(key).toContain('city:HCM');
      expect(key).toContain('minArea:20');
      expect(key).toContain('amenities:wifi,parking');
      expect(key).toContain('roomStatus:available');
      expect(key).toContain('sortBy:price_asc');
      expect(key).toContain('page:2');
      expect(key).toContain('limit:10');
    });
  });

  // -------------------------------------------------------------------------
  // searchListings — cache hit
  // -------------------------------------------------------------------------

  describe('searchListings — cache hit', () => {
    it('should return cached result without calling Elasticsearch', async () => {
      const cachedResult = {
        success: true,
        data: { listings: [], total: 0, page: 1, limit: 20, totalPages: 0 },
      };
      mockRedis.get.mockResolvedValueOnce(JSON.stringify(cachedResult));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result).toEqual(cachedResult);
      expect(mockEsClient.search).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // searchListings — Elasticsearch path
  // -------------------------------------------------------------------------

  describe('searchListings — Elasticsearch', () => {
    beforeEach(() => {
      mockRedis.get.mockResolvedValue(null); // no cache
      mockRedis.set.mockResolvedValue('OK');
    });

    it('should return listings from Elasticsearch and cache the result', async () => {
      const hit = makeEsHit();
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([hit], 1));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result.success).toBe(true);
      expect(result.data.listings).toHaveLength(1);
      expect(result.data.total).toBe(1);
      expect(mockRedis.set).toHaveBeenCalledTimes(1);
    });

    it('should only return active listings (Property 12)', async () => {
      const hit = makeEsHit({ status: 'active' });
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([hit], 1));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      // Verify the ES query included the status=active filter
      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { status: 'active' } });

      // All returned listings must be active
      result.data.listings.forEach((l) => expect(l.status).toBe('active'));
    });

    it('should apply price range filter (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { minPrice: 1000000, maxPrice: 5000000, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({
        range: { price: { gte: 1000000, lte: 5000000 } },
      });
    });

    it('should apply district filter (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { district: 'Quan 1', page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { district: 'Quan 1' } });
    });

    it('should apply city filter (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { city: 'Ho Chi Minh', page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { city: 'Ho Chi Minh' } });
    });

    it('should apply minArea filter (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { minArea: 20, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ range: { area: { gte: 20 } } });
    });

    it('should apply amenities filter for each amenity (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { amenities: 'wifi,parking', page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { amenities: 'wifi' } });
      expect(filters).toContainEqual({ term: { amenities: 'parking' } });
    });

    it('should apply roomStatus filter (Property 12)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { roomStatus: RoomStatus.AVAILABLE, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { room_status: 'available' } });
    });

    it('should use multi_match query for keyword search (Property 14)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { q: 'phòng trọ quận 1', page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      const mustClauses = esCall.body.query.bool.must;
      const multiMatch = mustClauses.find((c: any) => c.multi_match);
      expect(multiMatch).toBeDefined();
      expect(multiMatch.multi_match.fields).toContain('title');
      expect(multiMatch.multi_match.fields).toContain('address');
      expect(multiMatch.multi_match.query).toBe('phòng trọ quận 1');
    });

    it('should sort by price ascending (Property 13)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { sortBy: SortBy.PRICE_ASC, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.sort).toContainEqual({ price: { order: 'asc' } });
    });

    it('should sort by price descending (Property 13)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { sortBy: SortBy.PRICE_DESC, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.sort).toContainEqual({ price: { order: 'desc' } });
    });

    it('should sort by newest (Property 13)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { sortBy: SortBy.NEWEST, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.sort).toContainEqual({ created_at: { order: 'desc' } });
    });

    it('should sort by area descending (Property 13)', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { sortBy: SortBy.AREA_DESC, page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.sort).toContainEqual({ area: { order: 'desc' } });
    });

    it('should paginate correctly', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 100));

      const dto: SearchListingsDto = { page: 3, limit: 10 };
      const result = await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.from).toBe(20); // (3-1) * 10
      expect(esCall.body.size).toBe(10);
      expect(result.data.page).toBe(3);
      expect(result.data.limit).toBe(10);
      expect(result.data.totalPages).toBe(10);
    });

    it('should cap limit at 50', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { page: 1, limit: 50 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.size).toBe(50);
    });

    // -----------------------------------------------------------------------
    // Pagination — Task 5.7 specific tests
    // -----------------------------------------------------------------------

    it('should default page to 1 when not provided', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = {};
      const result = await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.from).toBe(0); // (1-1) * 20 = 0
      expect(result.data.page).toBe(1);
    });

    it('should default limit to 20 when not provided', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = {};
      const result = await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.size).toBe(20);
      expect(result.data.limit).toBe(20);
    });

    it('should cap limit to 50 when service receives limit > 50', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      // Bypass DTO validation by passing limit > 50 directly to the service method
      const dto = { page: 1, limit: 100 } as SearchListingsDto;
      const result = await service.searchWithElasticsearch(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.size).toBe(50);
      expect(result.data.limit).toBe(50);
    });

    it('should calculate totalPages correctly', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 55));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      // ceil(55 / 20) = 3
      expect(result.data.totalPages).toBe(3);
      expect(result.data.total).toBe(55);
    });

    it('should return totalPages=0 when total is 0', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result.data.totalPages).toBe(0);
      expect(result.data.total).toBe(0);
    });

    it('should compute correct from offset for page 2 with default limit', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 50));

      const dto: SearchListingsDto = { page: 2 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.from).toBe(20); // (2-1) * 20 = 20
      expect(esCall.body.size).toBe(20);
    });

    it('should include page and limit in the cache key', () => {
      const dto1: SearchListingsDto = { page: 1, limit: 20 };
      const dto2: SearchListingsDto = { page: 2, limit: 20 };
      const dto3: SearchListingsDto = { page: 1, limit: 10 };

      const key1 = service.buildCacheKey(dto1);
      const key2 = service.buildCacheKey(dto2);
      const key3 = service.buildCacheKey(dto3);

      expect(key1).toContain('page:1');
      expect(key1).toContain('limit:20');
      expect(key2).toContain('page:2');
      expect(key3).toContain('limit:10');

      // Different pages/limits produce different cache keys
      expect(key1).not.toBe(key2);
      expect(key1).not.toBe(key3);
    });

    it('should use track_total_hits in Elasticsearch query for accurate total count', async () => {
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([], 0));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      await service.searchListings(dto);

      const esCall = mockEsClient.search.mock.calls[0][0];
      expect(esCall.body.track_total_hits).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // searchListings — Elasticsearch fallback to PostgreSQL
  // -------------------------------------------------------------------------

  describe('searchListings — PostgreSQL fallback', () => {
    it('should fall back to PostgreSQL when Elasticsearch throws', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRedis.set.mockResolvedValue('OK');
      mockEsClient.search.mockRejectedValueOnce(new Error('ES connection refused'));

      // Spy on the fallback method
      const pgSpy = jest
        .spyOn(service, 'searchWithPostgres')
        .mockResolvedValueOnce({
          success: true,
          data: { listings: [], total: 0, page: 1, limit: 20, totalPages: 0 },
        });

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(pgSpy).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
      // Should NOT cache fallback results
      expect(mockRedis.set).not.toHaveBeenCalled();
    });

    // Feature: student-rental-finder, Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động (PostgreSQL fallback)
    // Feature: student-rental-finder, Property 13: Sắp xếp kết quả đúng thứ tự (PostgreSQL fallback)
    // Feature: student-rental-finder, Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ (PostgreSQL fallback)

    it('should use correct $N placeholders in the SQL query', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      // Mock the pg Pool
      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '0' }] }) // COUNT query
          .mockResolvedValueOnce({ rows: [] }),               // data query
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { q: 'phòng trọ', minPrice: 1000000, page: 1, limit: 20 };
      await service.searchListings(dto);

      // COUNT query
      const countCall = mockPool.query.mock.calls[0];
      expect(countCall[0]).toContain("status = 'active'");
      expect(countCall[0]).toContain('$1'); // q ILIKE
      expect(countCall[0]).toContain('$2'); // minPrice
      expect(countCall[1]).toEqual(['%phòng trọ%', 1000000]);

      // Data query
      const dataCall = mockPool.query.mock.calls[1];
      expect(dataCall[0]).toContain('LIMIT $3');
      expect(dataCall[0]).toContain('OFFSET $4');
      expect(dataCall[1]).toEqual(['%phòng trọ%', 1000000, 20, 0]);
    });

    it('should apply status=active filter in PostgreSQL fallback (Property 12)', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '1' }] })
          .mockResolvedValueOnce({
            rows: [{
              id: 'listing-1', title: 'Phòng trọ', address: '123 Đường A',
              city: 'HCM', district: 'Q1', price: '3000000', area: '25',
              amenities: ['wifi'], room_status: 'available', status: 'active',
              created_at: new Date().toISOString(), latitude: null, longitude: null,
            }],
          }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result.success).toBe(true);
      const countQuery = mockPool.query.mock.calls[0][0];
      expect(countQuery).toContain("status = 'active'");
      result.data.listings.forEach((l) => expect(l.status).toBe('active'));
    });

    it('should apply keyword ILIKE filter in PostgreSQL fallback (Property 14)', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '0' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { q: 'quận 1', page: 1, limit: 20 };
      await service.searchListings(dto);

      const countQuery = mockPool.query.mock.calls[0][0];
      expect(countQuery).toContain('title ILIKE $1');
      expect(countQuery).toContain('address ILIKE $1');
      expect(mockPool.query.mock.calls[0][1]).toContain('%quận 1%');
    });

    it('should apply price range filter in PostgreSQL fallback (Property 12)', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '0' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { minPrice: 2000000, maxPrice: 5000000, page: 1, limit: 20 };
      await service.searchListings(dto);

      const countQuery = mockPool.query.mock.calls[0][0];
      expect(countQuery).toContain('price >= $1');
      expect(countQuery).toContain('price <= $2');
      expect(mockPool.query.mock.calls[0][1]).toEqual([2000000, 5000000]);
    });

    it('should apply amenities JSONB filter in PostgreSQL fallback (Property 12)', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '0' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { amenities: 'wifi,parking', page: 1, limit: 20 };
      await service.searchListings(dto);

      const countQuery = mockPool.query.mock.calls[0][0];
      expect(countQuery).toContain('amenities @> $1::jsonb');
      expect(countQuery).toContain('amenities @> $2::jsonb');
      expect(mockPool.query.mock.calls[0][1]).toContain(JSON.stringify(['wifi']));
      expect(mockPool.query.mock.calls[0][1]).toContain(JSON.stringify(['parking']));
    });

    it('should apply correct ORDER BY for each sortBy option in PostgreSQL fallback (Property 13)', async () => {
      const sortCases: Array<[SortBy, string]> = [
        [SortBy.PRICE_ASC, 'price ASC'],
        [SortBy.PRICE_DESC, 'price DESC'],
        [SortBy.NEWEST, 'created_at DESC'],
        [SortBy.AREA_DESC, 'area DESC'],
      ];

      for (const [sortBy, expectedOrder] of sortCases) {
        mockRedis.get.mockResolvedValue(null);
        mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

        const mockPool = {
          query: jest.fn()
            .mockResolvedValueOnce({ rows: [{ count: '0' }] })
            .mockResolvedValueOnce({ rows: [] }),
        };
        (service as any).pgPool = mockPool;

        const dto: SearchListingsDto = { sortBy, page: 1, limit: 20 };
        await service.searchListings(dto);

        const dataQuery = mockPool.query.mock.calls[1][0];
        expect(dataQuery).toContain(`ORDER BY ${expectedOrder}`);
      }
    });

    it('should not cache results from PostgreSQL fallback', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRedis.set.mockResolvedValue('OK');
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '0' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      await service.searchListings(dto);

      expect(mockRedis.set).not.toHaveBeenCalled();
    });

    it('should paginate correctly in PostgreSQL fallback', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockEsClient.search.mockRejectedValueOnce(new Error('ES down'));

      const mockPool = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ count: '45' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      (service as any).pgPool = mockPool;

      const dto: SearchListingsDto = { page: 3, limit: 10 };
      const result = await service.searchListings(dto);

      const dataQuery = mockPool.query.mock.calls[1];
      // LIMIT 10, OFFSET 20 (page 3, limit 10 → offset = (3-1)*10 = 20)
      expect(dataQuery[1]).toContain(10);  // limit
      expect(dataQuery[1]).toContain(20);  // offset
      expect(result.data.page).toBe(3);
      expect(result.data.limit).toBe(10);
      expect(result.data.total).toBe(45);
      expect(result.data.totalPages).toBe(5); // ceil(45/10)
    });
  });

  // -------------------------------------------------------------------------
  // searchListings — Redis failure resilience
  // -------------------------------------------------------------------------

  describe('searchListings — Redis failure resilience', () => {
    it('should continue to Elasticsearch when Redis read fails', async () => {
      mockRedis.get.mockRejectedValueOnce(new Error('Redis connection refused'));
      mockRedis.set.mockResolvedValue('OK');
      const hit = makeEsHit();
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([hit], 1));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result.success).toBe(true);
      expect(result.data.listings).toHaveLength(1);
    });

    it('should still return results when Redis write fails', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRedis.set.mockRejectedValueOnce(new Error('Redis write failed'));
      const hit = makeEsHit();
      mockEsClient.search.mockResolvedValueOnce(makeEsResponse([hit], 1));

      const dto: SearchListingsDto = { page: 1, limit: 20 };
      const result = await service.searchListings(dto);

      expect(result.success).toBe(true);
      expect(result.data.listings).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------
  // getSuggestions — Task 5.8
  // -------------------------------------------------------------------------

  describe('getSuggestions', () => {
    function makeSuggestionHit(title: string, address: string): any {
      return {
        _source: { title, address },
      };
    }

    it('should return suggestions from matching listing titles', async () => {
      mockEsClient.search.mockResolvedValueOnce({
        hits: {
          hits: [
            makeSuggestionHit('Phòng trọ quận 1 giá rẻ', '123 Nguyễn Huệ, Quận 1'),
            makeSuggestionHit('Phòng trọ quận 3 tiện nghi', '45 Lê Văn Sỹ, Quận 3'),
          ],
        },
      });

      const result = await service.getSuggestions({ q: 'phòng trọ', limit: 5 });

      expect(result.success).toBe(true);
      expect(result.data.suggestions).toContain('Phòng trọ quận 1 giá rẻ');
      expect(result.data.suggestions).toContain('Phòng trọ quận 3 tiện nghi');
    });

    it('should only return active listings in the ES query', async () => {
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits: [] } });

      await service.getSuggestions({ q: 'phòng', limit: 5 });

      const esCall = mockEsClient.search.mock.calls[0][0];
      const filters = esCall.body.query.bool.filter;
      expect(filters).toContainEqual({ term: { status: 'active' } });
    });

    it('should use phrase_prefix multi_match for the query', async () => {
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits: [] } });

      await service.getSuggestions({ q: 'nhà trọ', limit: 5 });

      const esCall = mockEsClient.search.mock.calls[0][0];
      const mustClauses = esCall.body.query.bool.must;
      const multiMatch = mustClauses.find((c: any) => c.multi_match);
      expect(multiMatch).toBeDefined();
      expect(multiMatch.multi_match.type).toBe('phrase_prefix');
      expect(multiMatch.multi_match.query).toBe('nhà trọ');
      expect(multiMatch.multi_match.fields).toContain('title');
      expect(multiMatch.multi_match.fields).toContain('address');
    });

    it('should respect the limit parameter', async () => {
      const hits = Array.from({ length: 8 }, (_, i) =>
        makeSuggestionHit(`Phòng trọ số ${i + 1}`, `Địa chỉ ${i + 1}`),
      );
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits } });

      const result = await service.getSuggestions({ q: 'phòng', limit: 3 });

      expect(result.data.suggestions.length).toBeLessThanOrEqual(3);
    });

    it('should cap limit at 10 internally', async () => {
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits: [] } });

      // Pass limit > 10 directly to bypass DTO validation
      await service.getSuggestions({ q: 'test', limit: 20 });

      const esCall = mockEsClient.search.mock.calls[0][0];
      // size should be capped: limit is clamped to 10, size = 10 * 3 = 30
      expect(esCall.body.size).toBeLessThanOrEqual(30);
    });

    it('should deduplicate suggestions', async () => {
      mockEsClient.search.mockResolvedValueOnce({
        hits: {
          hits: [
            makeSuggestionHit('Phòng trọ quận 1', '123 Nguyễn Huệ'),
            makeSuggestionHit('Phòng trọ quận 1', '456 Lê Lợi'), // duplicate title
          ],
        },
      });

      const result = await service.getSuggestions({ q: 'phòng', limit: 5 });

      const titles = result.data.suggestions.filter((s) => s === 'Phòng trọ quận 1');
      expect(titles.length).toBe(1);
    });

    it('should return empty suggestions when Elasticsearch is unavailable (graceful degradation)', async () => {
      mockEsClient.search.mockRejectedValueOnce(new Error('ES connection refused'));

      const result = await service.getSuggestions({ q: 'phòng', limit: 5 });

      expect(result.success).toBe(true);
      expect(result.data.suggestions).toEqual([]);
    });

    it('should return empty suggestions when no listings match', async () => {
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits: [] } });

      const result = await service.getSuggestions({ q: 'xyz_no_match', limit: 5 });

      expect(result.success).toBe(true);
      expect(result.data.suggestions).toEqual([]);
    });

    it('should default limit to 5 when not provided', async () => {
      mockEsClient.search.mockResolvedValueOnce({ hits: { hits: [] } });

      await service.getSuggestions({ q: 'phòng' });

      const esCall = mockEsClient.search.mock.calls[0][0];
      // size = limit * 3 = 5 * 3 = 15
      expect(esCall.body.size).toBe(15);
    });

    it('should fall back to address when title does not contain the query', async () => {
      mockEsClient.search.mockResolvedValueOnce({
        hits: {
          hits: [
            makeSuggestionHit('Căn hộ cao cấp', '123 Đường Phòng Trọ, Quận 1'),
          ],
        },
      });

      const result = await service.getSuggestions({ q: 'phòng trọ', limit: 5 });

      // Title doesn't contain "phòng trọ", address does
      expect(result.data.suggestions).toContain('123 Đường Phòng Trọ, Quận 1');
    });
  });
});
