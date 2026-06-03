import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { ReviewReply } from './entities/review-reply.entity';
import { ReviewReport } from './entities/review-report.entity';
import { Listing } from './entities/listing.entity';
import { CreateReviewDto } from './dto/create-review.dto';

export const APPOINTMENT_REPOSITORY = 'APPOINTMENT_REPOSITORY';

export interface AppointmentRepository {
  findOne(options: {
    where: { listing_id: string; student_id: string; status: string };
  }): Promise<{ status: string } | null>;
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,

    @InjectRepository(ReviewReply)
    private readonly replyRepository: Repository<ReviewReply>,

    @InjectRepository(ReviewReport)
    private readonly reportRepository: Repository<ReviewReport>,

    @InjectRepository(Listing)
    private readonly listingRepository: Repository<Listing>,

    @Inject(APPOINTMENT_REPOSITORY)
    private readonly appointmentRepository: AppointmentRepository,
  ) {}

  /**
   * Create a review for a listing.
   * Requires a completed appointment, valid score [1-5], and content >= 20 chars.
   */
  async createReview(studentId: string, dto: CreateReviewDto): Promise<Review> {
    // Check for completed appointment
    const appointment = await this.appointmentRepository.findOne({
      where: {
        listing_id: dto.listing_id,
        student_id: studentId,
        status: 'completed',
      },
    });

    if (!appointment) {
      throw new UnprocessableEntityException(
        'Bạn cần có lịch hẹn hoàn thành trước khi đánh giá',
      );
    }

    // Validate overall_score in [1, 5]
    if (dto.overall_score < 1 || dto.overall_score > 5) {
      throw new BadRequestException(
        'Điểm đánh giá phải nằm trong khoảng từ 1 đến 5',
      );
    }

    // Validate content length >= 20
    if (!dto.content || dto.content.length < 20) {
      throw new BadRequestException('Nhận xét phải có ít nhất 20 ký tự');
    }

    const review = this.reviewRepository.create({
      listing_id: dto.listing_id,
      student_id: studentId,
      overall_score: dto.overall_score,
      cleanliness_score: dto.cleanliness_score ?? null,
      security_score: dto.security_score ?? null,
      landlord_score: dto.landlord_score ?? null,
      location_score: dto.location_score ?? null,
      content: dto.content,
      is_hidden: false,
      report_count: 0,
    });

    return this.reviewRepository.save(review);
  }

  /**
   * Get all non-hidden reviews for a listing, with average overall_score and replies.
   */
  async getListingReviews(listingId: string): Promise<{
    reviews: (Review & { reply: ReviewReply | null })[];
    averageScore: number;
  }> {
    const reviews = await this.reviewRepository.find({
      where: { listing_id: listingId, is_hidden: false },
      order: { created_at: 'DESC' },
    });

    // Fetch replies for all reviews in one query
    const reviewIds = reviews.map((r) => r.id);
    let repliesMap: Map<string, ReviewReply> = new Map();

    if (reviewIds.length > 0) {
      const replies = await this.replyRepository.find({
        where: { review_id: In(reviewIds) },
      });
      for (const reply of replies) {
        repliesMap.set(reply.review_id, reply);
      }
    }

    const reviewsWithReplies = reviews.map((review) => ({
      ...review,
      reply: repliesMap.get(review.id) ?? null,
    }));

    const averageScore =
      reviews.length === 0
        ? 0
        : reviews.reduce((sum, r) => sum + r.overall_score, 0) / reviews.length;

    return { reviews: reviewsWithReplies, averageScore };
  }

  /**
   * Reply to a review. Only the landlord who owns the listing can reply.
   * Only one reply per review is allowed.
   */
  async replyToReview(
    reviewId: string,
    landlordId: string,
    content: string,
  ): Promise<ReviewReply> {
    // Check review exists
    const review = await this.reviewRepository.findOne({ where: { id: reviewId } });
    if (!review) {
      throw new NotFoundException(`Review with id "${reviewId}" not found`);
    }

    // Verify the authenticated user is the landlord who owns the listing
    const listing = await this.listingRepository.findOne({
      where: { id: review.listing_id },
    });
    if (!listing || listing.landlord_id !== landlordId) {
      throw new ForbiddenException(
        'Chỉ chủ trọ sở hữu tin trọ này mới được phản hồi đánh giá',
      );
    }

    // Check no existing reply
    const existingReply = await this.replyRepository.findOne({
      where: { review_id: reviewId },
    });
    if (existingReply) {
      throw new ConflictException('Đánh giá này đã có phản hồi từ chủ trọ');
    }

    const reply = this.replyRepository.create({
      review_id: reviewId,
      landlord_id: landlordId,
      content,
    });

    return this.replyRepository.save(reply);
  }

  /**
   * Report a review. After 3 distinct reporters, the review is hidden.
   */
  async reportReview(
    reviewId: string,
    reporterId: string,
    reason: string,
  ): Promise<ReviewReport> {
    // Check review exists
    const review = await this.reviewRepository.findOne({ where: { id: reviewId } });
    if (!review) {
      throw new NotFoundException(`Review with id "${reviewId}" not found`);
    }

    // Check reporter hasn't already reported this review
    const existingReport = await this.reportRepository.findOne({
      where: { review_id: reviewId, reporter_id: reporterId },
    });
    if (existingReport) {
      throw new ConflictException('Bạn đã báo cáo đánh giá này rồi');
    }

    // Create and save the report
    const report = this.reportRepository.create({
      review_id: reviewId,
      reporter_id: reporterId,
      reason,
    });
    const savedReport = await this.reportRepository.save(report);

    // Count distinct reporters for this review. Each reporter can only report
    // once (enforced above), so this count equals the number of distinct reporters.
    const reportCount = await this.reportRepository.count({
      where: { review_id: reviewId },
    });

    // Keep the denormalized report_count on the review consistent with the
    // actual number of reports.
    review.report_count = reportCount;

    // Hide review (move to moderation queue) once 3 or more distinct reporters
    // have flagged it.
    if (reportCount >= 3) {
      review.is_hidden = true;
    }

    await this.reviewRepository.save(review);

    return savedReport;
  }
}
