import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { getQueueToken } from '@nestjs/bull';
import { BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ListingsService } from './listings.service';
import { Listing, ListingStatus, RoomStatus } from './entities/listing.entity';
import { Favorite } from './entities/favorite.entity';
import { CreateListingDto } from './dto/create-listing.dto';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const validListingArbitrary = fc.record({
  title: fc.string({ minLength: 1, maxLength: 100 }),
  address: fc.string({ minLength: 1, maxLength: 200 }),
  city: fc.string({ minLength: 1, maxLength: 50 }),
  district: fc.string({ minLength: 1, maxLength: 50 }),
  // Use double() for wider numeric ranges; fc.float() requires 32-bit boundaries
  latitude: fc.double({ min: -90, max: 90, noNaN: true }),
  longitude: fc.double({ min: -180, max: 180, noNaN: true }),
  price: fc.double({ min: 0.01, max: 100_000_000, noNaN: true }),
  area: fc.double({ min: 0.01, max: 10_000, noNaN: true }),
  available_rooms: fc.nat({ max: 100 }),
  amenities: fc.record({ wifi: fc.boolean(), parking: fc.boolean() }),
});

/** Generate a valid Listing entity stub (as returned by the repository) */
function makeListingEntity(
  overrides: Partial<Listing> = {},
): Listing {
  const base: Listing = {
    id: 'test-uuid',
    landlord_id: 'landlord-uuid',
    title: 'Test Listing',
    address: '123 Test St',
    city: 'Hanoi',
    district: 'Hoan Kiem',
    latitude: 21.0,
    longitude: 105.8,
    price: 3_000_000,
    area: 25,
    available_rooms: 1,
    amenities: { wifi: true, parking: false },
    house_rules: null,
    transport_info: null,
    electricity_cost: null,
    water_cost: null,
    status: ListingStatus.PENDING,
    room_status: RoomStatus.AVAILABLE,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    view_count: 0,
    contact_view_count: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
  return base;
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('ListingsService — Property-Based Tests', () => {
  let service: ListingsService;
  let mockRepository: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
    increment: jest.Mock;
  };
  let mockQueue: { add: jest.Mock };

  beforeEach(async () => {
    mockRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      increment: jest.fn(),
    };
    mockQueue = { add: jest.fn().mockResolvedValue({}) };

    const mockFavoriteRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListingsService,
        {
          provide: getRepositoryToken(Listing),
          useValue: mockRepository,
        },
        {
          provide: getRepositoryToken(Favorite),
          useValue: mockFavoriteRepository,
        },
        {
          provide: getQueueToken('search-sync'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<ListingsService>(ListingsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Property 7: Tin trọ thiếu trường bắt buộc bị từ chối
  // Feature: student-rental-finder, Property 7: Tin trọ thiếu trường bắt buộc bị từ chối
  // Validates: Requirements 2.5
  // -------------------------------------------------------------------------
  describe('Property 7: Tin trọ thiếu trường bắt buộc bị từ chối', () => {
    /**
     * We validate the DTO directly using class-validator.
     * For each required field we generate a valid record, then remove one
     * required field and assert that validation fails (errors.length > 0).
     */
    const requiredFields: (keyof CreateListingDto)[] = [
      'title',
      'address',
      'city',
      'district',
      'price',
      'area',
      'available_rooms',
      'amenities',
    ];

    it('should reject DTO when any single required field is missing', async () => {
      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          fc.constantFrom(...requiredFields),
          async (validData, missingField) => {
            // Build a DTO with one required field removed
            const incomplete = { ...validData } as Record<string, unknown>;
            delete incomplete[missingField];

            const dto = plainToInstance(CreateListingDto, incomplete);
            const errors = await validate(dto);

            // There must be at least one validation error
            expect(errors.length).toBeGreaterThan(0);

            // The error must reference the missing field
            const errorFields = errors.map((e) => e.property);
            expect(errorFields).toContain(missingField);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should reject DTO when price is zero or negative', async () => {
      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          fc.oneof(
            fc.constant(0),
            fc.double({ min: -1_000_000, max: -0.01, noNaN: true }),
          ),
          async (validData, badPrice) => {
            const dto = plainToInstance(CreateListingDto, {
              ...validData,
              price: badPrice,
            });
            const errors = await validate(dto);
            expect(errors.length).toBeGreaterThan(0);
            const errorFields = errors.map((e) => e.property);
            expect(errorFields).toContain('price');
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should reject DTO when area is zero or negative', async () => {
      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          fc.oneof(
            fc.constant(0),
            fc.double({ min: -10_000, max: -0.01, noNaN: true }),
          ),
          async (validData, badArea) => {
            const dto = plainToInstance(CreateListingDto, {
              ...validData,
              area: badArea,
            });
            const errors = await validate(dto);
            expect(errors.length).toBeGreaterThan(0);
            const errorFields = errors.map((e) => e.property);
            expect(errorFields).toContain('area');
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 8: Tin trọ mới luôn có trạng thái "pending"
  // Feature: student-rental-finder, Property 8: Tin trọ mới luôn có trạng thái "pending"
  // Validates: Requirements 2.6
  // -------------------------------------------------------------------------
  describe('Property 8: Tin trọ mới luôn có trạng thái "pending"', () => {
    it('should always create listing with status PENDING regardless of input content', async () => {
      await fc.assert(
        fc.asyncProperty(validListingArbitrary, async (validData) => {
          const landlordId = 'landlord-uuid';

          // The entity returned by repository.create() mirrors what the service
          // passes in — we simulate that here.
          mockRepository.create.mockImplementation((data: Partial<Listing>) => ({
            ...data,
          }));

          const savedEntity = makeListingEntity({
            ...validData,
            landlord_id: landlordId,
            status: ListingStatus.PENDING,
          });
          mockRepository.save.mockResolvedValue(savedEntity);

          const result = await service.create(landlordId, validData as CreateListingDto);

          // The service must always set status = PENDING when creating
          expect(result.status).toBe(ListingStatus.PENDING);

          // Verify the repository.create() was called with status = PENDING
          expect(mockRepository.create).toHaveBeenCalledWith(
            expect.objectContaining({ status: ListingStatus.PENDING }),
          );
        }),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 9: Phê duyệt tin trọ chuyển sang trạng thái "active"
  // Feature: student-rental-finder, Property 9: Phê duyệt tin trọ chuyển sang trạng thái "active"
  // Validates: Requirements 2.7
  // -------------------------------------------------------------------------
  describe('Property 9: Phê duyệt tin trọ chuyển sang trạng thái "active"', () => {
    it('should transition status from PENDING to ACTIVE after approval', async () => {
      await fc.assert(
        fc.asyncProperty(validListingArbitrary, async (validData) => {
          const pendingListing = makeListingEntity({
            ...validData,
            status: ListingStatus.PENDING,
          });

          // findOne returns the pending listing
          mockRepository.findOne.mockResolvedValue(pendingListing);

          // save returns the listing with ACTIVE status
          const activeListing = { ...pendingListing, status: ListingStatus.ACTIVE };
          mockRepository.save.mockResolvedValue(activeListing);

          const result = await service.approve(pendingListing.id);

          expect(result.status).toBe(ListingStatus.ACTIVE);

          // Verify save was called with status = ACTIVE
          expect(mockRepository.save).toHaveBeenCalledWith(
            expect.objectContaining({ status: ListingStatus.ACTIVE }),
          );
        }),
        { numRuns: 100 },
      );
    });

    it('should reject approval when listing is not in PENDING status', async () => {
      const nonPendingStatuses = [
        ListingStatus.ACTIVE,
        ListingStatus.REJECTED,
        ListingStatus.EXPIRED,
        ListingStatus.DELETED,
      ];

      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          fc.constantFrom(...nonPendingStatuses),
          async (validData, nonPendingStatus) => {
            const listing = makeListingEntity({
              ...validData,
              status: nonPendingStatus,
            });

            mockRepository.findOne.mockResolvedValue(listing);

            await expect(service.approve(listing.id)).rejects.toThrow(
              BadRequestException,
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 10: Cập nhật tin trọ — phân biệt room_status và nội dung khác
  // Feature: student-rental-finder, Property 10: Cập nhật tin trọ — phân biệt room_status và nội dung khác
  // Validates: Requirements 2.8, 2.9
  // -------------------------------------------------------------------------
  describe('Property 10: Cập nhật tin trọ — phân biệt room_status và nội dung khác', () => {
    it('should NOT change listing status when only room_status is updated', async () => {
      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          fc.constantFrom(RoomStatus.AVAILABLE, RoomStatus.RENTED),
          async (validData, newRoomStatus) => {
            const activeListing = makeListingEntity({
              ...validData,
              status: ListingStatus.ACTIVE,
              room_status: RoomStatus.AVAILABLE,
            });

            mockRepository.findOne.mockResolvedValue(activeListing);

            const savedListing = {
              ...activeListing,
              room_status: newRoomStatus,
              // status must remain ACTIVE — not changed
              status: ListingStatus.ACTIVE,
            };
            mockRepository.save.mockResolvedValue(savedListing);

            const result = await service.updateRoomStatus(
              activeListing.id,
              activeListing.landlord_id,
              newRoomStatus,
            );

            // status must remain unchanged (ACTIVE)
            expect(result.status).toBe(ListingStatus.ACTIVE);

            // save must NOT be called with a status change
            expect(mockRepository.save).toHaveBeenCalledWith(
              expect.objectContaining({ status: ListingStatus.ACTIVE }),
            );
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should reset listing status to PENDING when content fields are updated', async () => {
      await fc.assert(
        fc.asyncProperty(
          validListingArbitrary,
          validListingArbitrary,
          async (originalData, updatedData) => {
            const activeListing = makeListingEntity({
              ...originalData,
              status: ListingStatus.ACTIVE,
            });

            mockRepository.findOne.mockResolvedValue(activeListing);

            const savedListing = {
              ...activeListing,
              ...updatedData,
              status: ListingStatus.PENDING,
            };
            mockRepository.save.mockResolvedValue(savedListing);

            const result = await service.update(
              activeListing.id,
              activeListing.landlord_id,
              updatedData,
            );

            // After content update, status must be PENDING
            expect(result.status).toBe(ListingStatus.PENDING);

            // Verify save was called with status = PENDING
            expect(mockRepository.save).toHaveBeenCalledWith(
              expect.objectContaining({ status: ListingStatus.PENDING }),
            );
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should throw ForbiddenException when a different landlord tries to update room_status', async () => {
      await fc.assert(
        fc.asyncProperty(validListingArbitrary, async (validData) => {
          const activeListing = makeListingEntity({
            ...validData,
            landlord_id: 'owner-uuid',
            status: ListingStatus.ACTIVE,
          });

          mockRepository.findOne.mockResolvedValue(activeListing);

          await expect(
            service.updateRoomStatus(
              activeListing.id,
              'different-landlord-uuid',
              RoomStatus.RENTED,
            ),
          ).rejects.toThrow(ForbiddenException);
        }),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 11: Chi tiết tin trọ chứa đầy đủ thông tin bắt buộc
  // Feature: student-rental-finder, Property 11: Chi tiết tin trọ chứa đầy đủ thông tin bắt buộc
  // Validates: Requirements 3.1, 3.6
  // -------------------------------------------------------------------------
  describe('Property 11: Chi tiết tin trọ chứa đầy đủ thông tin bắt buộc', () => {
    it('should return all required fields in findOne response', async () => {
      await fc.assert(
        fc.asyncProperty(validListingArbitrary, async (validData) => {
          const listing = makeListingEntity({
            ...validData,
            status: ListingStatus.ACTIVE,
          });

          // First findOne call returns the listing; second call (after increment) also returns it
          mockRepository.findOne.mockResolvedValue(listing);
          mockRepository.increment.mockResolvedValue(undefined);

          const result = await service.findOne(listing.id);

          // All required fields must be present and not undefined
          expect(result.title).toBeDefined();
          expect(result.address).toBeDefined();
          expect(result.price).toBeDefined();
          expect(result.area).toBeDefined();
          expect(result.room_status).toBeDefined();
          expect(result.amenities).toBeDefined();
          expect(result.created_at).toBeDefined();
          expect(result.updated_at).toBeDefined();

          // media and reviews must be arrays (even if empty — external services not yet implemented)
          expect(Array.isArray(result.media)).toBe(true);
          expect(Array.isArray(result.reviews)).toBe(true);
        }),
        { numRuns: 100 },
      );
    });

    it('should throw NotFoundException when listing does not exist', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 50 }),
          async (nonExistentId) => {
            mockRepository.findOne.mockResolvedValue(null);

            await expect(service.findOne(nonExistentId)).rejects.toThrow(
              NotFoundException,
            );
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should increment view_count on each findOne call', async () => {
      await fc.assert(
        fc.asyncProperty(validListingArbitrary, async (validData) => {
          const listing = makeListingEntity({ ...validData });

          mockRepository.findOne.mockResolvedValue(listing);
          mockRepository.increment.mockResolvedValue(undefined);

          await service.findOne(listing.id);

          expect(mockRepository.increment).toHaveBeenCalledWith(
            { id: listing.id },
            'view_count',
            1,
          );
        }),
        { numRuns: 100 },
      );
    });
  });
});
