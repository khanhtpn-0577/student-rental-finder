import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';

import { ReviewsService, APPOINTMENT_REPOSITORY } from './reviews.service';
import { Review } from './entities/review.entity';
import { ReviewReply } from './entities/review-reply.entity';
import { ReviewReport } from './entities/review-report.entity';
import { Listing } from './entities/listing.entity';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeReview(overrides: Partial<Review> = {}): Review {
  return {
    id: 'review-uuid',
    listing_id: 'listing-uuid',
    student_id: 'student-uuid',
    overall_score: 4,
    cleanliness_score: null,
    security_score: null,
    landlord_score: null,
    location_score: null,
    content: 'This is a valid review content with enough characters.',
    is_hidden: false,
    report_count: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as Review;
}

function makeReply(overrides: Partial<ReviewReply> = {}): ReviewReply {
  return {
    id: 'reply-uuid',
    review_id: 'review-uuid',
    landlord_id: 'landlord-uuid',
    content: 'Thank you for your feedback.',
    created_at: new Date(),
    ...overrides,
  } as ReviewReply;
}

function makeReport(overrides: Partial<ReviewReport> = {}): ReviewReport {
  return {
    id: 'report-uuid',
    review_id: 'review-uuid',
    reporter_id: 'reporter-uuid',
    reason: 'Inappropriate content',
    created_at: new Date(),
    ...overrides,
  } as ReviewReport;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** UUID-like string arbitrary */
const uuidArb = fc.uuid();

/** Valid overall_score: integer in [1, 5] */
const validScoreArb = fc.integer({ min: 1, max: 5 });

/** Invalid overall_score: outside [1, 5] */
const invalidScoreArb = fc.oneof(
  fc.integer({ min: -100, max: 0 }),
  fc.integer({ min: 6, max: 100 }),
);

/** Valid content: at least 20 characters */
const validContentArb = fc.string({ minLength: 20, maxLength: 500 });

/** Invalid content: fewer than 20 characters */
const invalidContentArb = fc.string({ minLength: 0, maxLength: 19 });

// ---------------------------------------------------------------------------
// Test Suite
// ---------------------------------------------------------------------------

describe('ReviewsService — Property-Based Tests', () => {
  let service: ReviewsService;
  let mockReviewRepository: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let mockReplyRepository: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let mockReportRepository: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
  };
  let mockListingRepository: {
    findOne: jest.Mock;
  };
  let mockAppointmentRepository: {
    findOne: jest.Mock;
  };

  beforeEach(async () => {
    mockReviewRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
    };

    mockReplyRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };

    mockReportRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      count: jest.fn(),
    };

    mockListingRepository = {
      findOne: jest.fn(),
    };

    mockAppointmentRepository = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        {
          provide: getRepositoryToken(Review),
          useValue: mockReviewRepository,
        },
        {
          provide: getRepositoryToken(ReviewReply),
          useValue: mockReplyRepository,
        },
        {
          provide: getRepositoryToken(ReviewReport),
          useValue: mockReportRepository,
        },
        {
          provide: getRepositoryToken(Listing),
          useValue: mockListingRepository,
        },
        {
          provide: APPOINTMENT_REPOSITORY,
          useValue: mockAppointmentRepository,
        },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Property 15: Từ chối đánh giá khi chưa có lịch hẹn hoàn thành
  // Feature: student-rental-finder, Property 15: Từ chối đánh giá khi chưa có lịch hẹn hoàn thành
  // Validates: Requirements 5.1
  // -------------------------------------------------------------------------
  describe('Property 15: Từ chối đánh giá khi chưa có lịch hẹn hoàn thành', () => {
    it('should throw UnprocessableEntityException for any student without a completed appointment', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          validScoreArb,
          validContentArb,
          async (studentId, listingId, score, content) => {
            jest.clearAllMocks();

            // No completed appointment found
            mockAppointmentRepository.findOne.mockResolvedValue(null);

            await expect(
              service.createReview(studentId, {
                listing_id: listingId,
                overall_score: score,
                content,
              }),
            ).rejects.toThrow(UnprocessableEntityException);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 16: Validation nội dung đánh giá
  // Feature: student-rental-finder, Property 16: Validation nội dung đánh giá
  // Validates: Requirements 5.2
  // -------------------------------------------------------------------------
  describe('Property 16: Validation nội dung đánh giá', () => {
    it('should throw BadRequestException when content is shorter than 20 characters', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          validScoreArb,
          invalidContentArb,
          async (studentId, listingId, score, shortContent) => {
            jest.clearAllMocks();

            // Appointment exists (so we reach content validation)
            mockAppointmentRepository.findOne.mockResolvedValue({ status: 'completed' });

            await expect(
              service.createReview(studentId, {
                listing_id: listingId,
                overall_score: score,
                content: shortContent,
              }),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should throw BadRequestException when overall_score is outside [1, 5]', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          invalidScoreArb,
          validContentArb,
          async (studentId, listingId, badScore, content) => {
            jest.clearAllMocks();

            // Appointment exists (so we reach score validation)
            mockAppointmentRepository.findOne.mockResolvedValue({ status: 'completed' });

            await expect(
              service.createReview(studentId, {
                listing_id: listingId,
                overall_score: badScore,
                content,
              }),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 17: Đánh giá hợp lệ được lưu và hiển thị
  // Feature: student-rental-finder, Property 17: Đánh giá hợp lệ được lưu và hiển thị
  // Validates: Requirements 5.3
  // -------------------------------------------------------------------------
  describe('Property 17: Đánh giá hợp lệ được lưu và hiển thị', () => {
    it('should save and return the review in getListingReviews after a valid createReview', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          validScoreArb,
          validContentArb,
          async (studentId, listingId, score, content) => {
            jest.clearAllMocks();

            // Appointment exists
            mockAppointmentRepository.findOne.mockResolvedValue({ status: 'completed' });

            const savedReview = makeReview({
              id: 'new-review-uuid',
              listing_id: listingId,
              student_id: studentId,
              overall_score: score,
              content,
              is_hidden: false,
            });

            mockReviewRepository.create.mockReturnValue(savedReview);
            mockReviewRepository.save.mockResolvedValue(savedReview);

            const created = await service.createReview(studentId, {
              listing_id: listingId,
              overall_score: score,
              content,
            });

            // The created review must not be hidden
            expect(created.is_hidden).toBe(false);

            // Now simulate getListingReviews returning this review
            mockReviewRepository.find.mockResolvedValue([savedReview]);

            const { reviews, averageScore } = await service.getListingReviews(listingId);

            // The review must appear in the listing reviews
            expect(reviews.length).toBeGreaterThan(0);
            expect(reviews.some((r) => r.id === savedReview.id)).toBe(true);

            // averageScore must equal the review's overall_score (single review)
            expect(averageScore).toBe(score);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 18: Điểm trung bình tính đúng từ tất cả đánh giá không bị ẩn
  // Feature: student-rental-finder, Property 18: Điểm trung bình tính đúng từ tất cả đánh giá không bị ẩn
  // Validates: Requirements 5.4
  // -------------------------------------------------------------------------
  describe('Property 18: Điểm trung bình tính đúng từ tất cả đánh giá không bị ẩn', () => {
    it('should compute averageScore as arithmetic mean of non-hidden reviews overall_score', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          fc.array(validScoreArb, { minLength: 1, maxLength: 20 }),
          async (listingId, scores) => {
            jest.clearAllMocks();

            // Build non-hidden reviews with the given scores
            const reviews = scores.map((score, idx) =>
              makeReview({
                id: `review-${idx}`,
                listing_id: listingId,
                overall_score: score,
                is_hidden: false,
              }),
            );

            mockReviewRepository.find.mockResolvedValue(reviews);

            const { averageScore } = await service.getListingReviews(listingId);

            const expectedAverage =
              scores.reduce((sum, s) => sum + s, 0) / scores.length;

            // Allow floating-point tolerance
            expect(Math.abs(averageScore - expectedAverage)).toBeLessThan(1e-9);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should return averageScore of 0 when there are no non-hidden reviews', async () => {
      await fc.assert(
        fc.asyncProperty(uuidArb, async (listingId) => {
          jest.clearAllMocks();

          mockReviewRepository.find.mockResolvedValue([]);

          const { reviews, averageScore } = await service.getListingReviews(listingId);

          expect(reviews).toHaveLength(0);
          expect(averageScore).toBe(0);
        }),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 19: Chủ trọ chỉ được phản hồi mỗi đánh giá một lần
  // Feature: student-rental-finder, Property 19: Chủ trọ chỉ được phản hồi mỗi đánh giá một lần
  // Validates: Requirements 5.5
  // -------------------------------------------------------------------------
  describe('Property 19: Chủ trọ chỉ được phản hồi mỗi đánh giá một lần', () => {
    it('should throw ConflictException on second replyToReview for the same review', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          validContentArb,
          async (reviewId, landlordId, content) => {
            jest.clearAllMocks();

            const review = makeReview({ id: reviewId });
            const existingReply = makeReply({ review_id: reviewId, landlord_id: landlordId });

            // Review exists
            mockReviewRepository.findOne.mockResolvedValue(review);

            // Listing exists and landlord owns it
            mockListingRepository.findOne.mockResolvedValue({
              id: review.listing_id,
              landlord_id: landlordId,
            });

            // A reply already exists for this review
            mockReplyRepository.findOne.mockResolvedValue(existingReply);

            await expect(
              service.replyToReview(reviewId, landlordId, content),
            ).rejects.toThrow(ConflictException);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should succeed on first reply and reject any subsequent reply', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          validContentArb,
          async (reviewId, landlordId, content) => {
            jest.clearAllMocks();

            const review = makeReview({ id: reviewId });
            const savedReply = makeReply({
              id: 'new-reply-uuid',
              review_id: reviewId,
              landlord_id: landlordId,
              content,
            });

            // Review exists
            mockReviewRepository.findOne.mockResolvedValue(review);

            // Listing exists and landlord owns it
            mockListingRepository.findOne.mockResolvedValue({
              id: review.listing_id,
              landlord_id: landlordId,
            });

            // First call: no existing reply
            mockReplyRepository.findOne.mockResolvedValueOnce(null);
            mockReplyRepository.create.mockReturnValue(savedReply);
            mockReplyRepository.save.mockResolvedValue(savedReply);

            const firstReply = await service.replyToReview(reviewId, landlordId, content);
            expect(firstReply).toBeDefined();
            expect(firstReply.review_id).toBe(reviewId);

            // Second call: reply now exists
            mockReplyRepository.findOne.mockResolvedValueOnce(savedReply);

            await expect(
              service.replyToReview(reviewId, landlordId, content),
            ).rejects.toThrow(ConflictException);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should throw ForbiddenException when the user is not the listing owner', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          validContentArb,
          async (reviewId, landlordId, differentLandlordId, content) => {
            // Ensure the two IDs are different
            fc.pre(landlordId !== differentLandlordId);

            jest.clearAllMocks();

            const review = makeReview({ id: reviewId });

            // Review exists
            mockReviewRepository.findOne.mockResolvedValue(review);

            // Listing exists but is owned by a different landlord
            mockListingRepository.findOne.mockResolvedValue({
              id: review.listing_id,
              landlord_id: differentLandlordId,
            });

            await expect(
              service.replyToReview(reviewId, landlordId, content),
            ).rejects.toThrow(ForbiddenException);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 20: Ẩn đánh giá khi nhận đủ 3 báo cáo từ người dùng khác nhau
  // Feature: student-rental-finder, Property 20: Ẩn đánh giá khi nhận đủ 3 báo cáo từ người dùng khác nhau
  // Validates: Requirements 5.6
  // -------------------------------------------------------------------------
  describe('Property 20: Ẩn đánh giá khi nhận đủ 3 báo cáo từ người dùng khác nhau', () => {
    it('should set is_hidden=true after 3 distinct reporters and exclude from getListingReviews', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          fc.array(uuidArb, { minLength: 3, maxLength: 3 }),
          async (reviewId, listingId, reporterIds) => {
            jest.clearAllMocks();

            const review = makeReview({
              id: reviewId,
              listing_id: listingId,
              is_hidden: false,
            });

            // Review always found
            mockReviewRepository.findOne.mockResolvedValue(review);

            // No duplicate reports
            mockReportRepository.findOne.mockResolvedValue(null);

            // Simulate report counts: 1, 2, 3 after each report
            mockReportRepository.count
              .mockResolvedValueOnce(1)
              .mockResolvedValueOnce(2)
              .mockResolvedValueOnce(3);

            mockReportRepository.create.mockImplementation((data) => ({
              id: `report-${Math.random()}`,
              ...data,
              created_at: new Date(),
            }));
            mockReportRepository.save.mockImplementation(async (r) => r);
            mockReviewRepository.save.mockImplementation(async (r) => r);

            // First two reports — review should NOT be hidden yet
            await service.reportReview(reviewId, reporterIds[0], 'reason 1');
            expect(review.is_hidden).toBe(false);

            await service.reportReview(reviewId, reporterIds[1], 'reason 2');
            expect(review.is_hidden).toBe(false);

            // Third report — review should be hidden
            await service.reportReview(reviewId, reporterIds[2], 'reason 3');
            expect(review.is_hidden).toBe(true);

            // Verify reviewRepository.save was called with is_hidden=true
            expect(mockReviewRepository.save).toHaveBeenCalledWith(
              expect.objectContaining({ is_hidden: true }),
            );

            // Simulate getListingReviews returning no reviews (hidden review excluded)
            mockReviewRepository.find.mockResolvedValue([]);

            const { reviews } = await service.getListingReviews(listingId);
            expect(reviews).toHaveLength(0);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should throw ConflictException when the same reporter reports the same review twice', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          async (reviewId, reporterId) => {
            jest.clearAllMocks();

            const review = makeReview({ id: reviewId });
            const existingReport = makeReport({ review_id: reviewId, reporter_id: reporterId });

            mockReviewRepository.findOne.mockResolvedValue(review);
            mockReportRepository.findOne.mockResolvedValue(existingReport);

            await expect(
              service.reportReview(reviewId, reporterId, 'duplicate reason'),
            ).rejects.toThrow(ConflictException);
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
