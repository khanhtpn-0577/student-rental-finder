import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  InternalServerErrorException,
  Logger,
  Param,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { CreateReportDto } from './dto/create-report.dto';
import { ReviewMedia, ReviewMediaType } from './entities/review-media.entity';
import { Review } from './entities/review.entity';
import { ReviewReply } from './entities/review-reply.entity';
import { ReviewReport } from './entities/review-report.entity';

export const S3_CLIENT = 'S3_CLIENT';

// Allowed MIME types
const ALLOWED_IMAGE_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_MIMETYPES = ['video/mp4', 'video/quicktime']; // quicktime = MOV

// Size limits
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB
const MAX_IMAGES_PER_REVIEW = 5;
const MAX_VIDEOS_PER_REVIEW = 1;

// Multer hard limit (200 MB)
const MULTER_FILE_SIZE_LIMIT = 200 * 1024 * 1024;

@Controller('reviews')
@UseGuards(JwtAuthGuard)
export class ReviewsController {
  private readonly logger = new Logger(ReviewsController.name);
  private readonly bucket: string;

  constructor(
    private readonly reviewsService: ReviewsService,
    @Inject(S3_CLIENT)
    private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
    @InjectRepository(ReviewMedia)
    private readonly reviewMediaRepository: Repository<ReviewMedia>,
  ) {
    this.bucket = this.configService.get<string>('MINIO_BUCKET', 'rental-media');
  }

  /**
   * GET /reviews/listing/:listingId
   *
   * Returns all non-hidden reviews for a listing along with the overall average score.
   * This endpoint is publicly accessible — no authentication required.
   *
   * Response:
   *   {
   *     averageScore: number,   // arithmetic mean of overall_score from is_hidden=false reviews
   *     totalReviews: number,
   *     reviews: Array<Review & { reply: ReviewReply | null }>
   *   }
   */
  @Get('listing/:listingId')
  @Public()
  async getListingReviews(
    @Param('listingId') listingId: string,
  ): Promise<{
    averageScore: number;
    totalReviews: number;
    reviews: (Review & { reply: any })[];
  }> {
    const { reviews, averageScore } =
      await this.reviewsService.getListingReviews(listingId);

    return {
      averageScore,
      totalReviews: reviews.length,
      reviews,
    };
  }

  /**
   * POST /reviews
   *
   * Creates a review for a listing. Requires a completed appointment.
   * Accepts multipart/form-data with optional image/video attachments.
   *
   * Body fields:
   *   - listing_id      : UUID
   *   - overall_score   : integer [1-5]
   *   - content         : string, min 20 chars
   *   - cleanliness_score, security_score, landlord_score, location_score: optional int [1-5]
   *
   * Files:
   *   - Up to 5 images (JPG/PNG/WEBP, ≤10MB each)
   *   - Up to 1 video (MP4/MOV, ≤200MB)
   */
  @Post()
  @UseInterceptors(
    AnyFilesInterceptor({
      storage: memoryStorage(),
      limits: { fileSize: MULTER_FILE_SIZE_LIMIT },
    }),
  )
  async createReview(
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: CreateReviewDto,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ): Promise<Review & { media: ReviewMedia[] }> {
    // Separate files into images and videos
    const imageFiles = (files ?? []).filter((f) =>
      f.mimetype.startsWith('image/'),
    );
    const videoFiles = (files ?? []).filter((f) =>
      f.mimetype.startsWith('video/'),
    );
    const otherFiles = (files ?? []).filter(
      (f) => !f.mimetype.startsWith('image/') && !f.mimetype.startsWith('video/'),
    );

    // Reject unsupported file types
    if (otherFiles.length > 0) {
      throw new BadRequestException(
        'Loại file không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP) và video (MP4, MOV).',
      );
    }

    // Validate image count
    if (imageFiles.length > MAX_IMAGES_PER_REVIEW) {
      throw new BadRequestException(
        `Chỉ được tải lên tối đa ${MAX_IMAGES_PER_REVIEW} ảnh cho mỗi đánh giá.`,
      );
    }

    // Validate video count
    if (videoFiles.length > MAX_VIDEOS_PER_REVIEW) {
      throw new BadRequestException(
        `Chỉ được tải lên tối đa ${MAX_VIDEOS_PER_REVIEW} video cho mỗi đánh giá.`,
      );
    }

    // Validate each image
    for (const img of imageFiles) {
      if (!ALLOWED_IMAGE_MIMETYPES.includes(img.mimetype)) {
        throw new BadRequestException(
          `Định dạng ảnh không hợp lệ: ${img.mimetype}. Chỉ chấp nhận JPG, PNG, WEBP.`,
        );
      }
      if (img.size > MAX_IMAGE_SIZE_BYTES) {
        throw new BadRequestException(
          `Kích thước ảnh "${img.originalname}" vượt quá giới hạn 10MB.`,
        );
      }
    }

    // Validate each video
    for (const vid of videoFiles) {
      if (!ALLOWED_VIDEO_MIMETYPES.includes(vid.mimetype)) {
        throw new BadRequestException(
          `Định dạng video không hợp lệ: ${vid.mimetype}. Chỉ chấp nhận MP4, MOV.`,
        );
      }
      if (vid.size > MAX_VIDEO_SIZE_BYTES) {
        throw new BadRequestException(
          `Kích thước video "${vid.originalname}" vượt quá giới hạn 200MB.`,
        );
      }
      // Note: duration validation (≤120s) requires fluent-ffmpeg which is not
      // installed in this service. Skipping duration check — only size is validated.
    }

    // Create the review (checks appointment, validates score/content)
    const review = await this.reviewsService.createReview(user.id, dto);

    // Upload media files and save ReviewMedia records
    const mediaRecords: ReviewMedia[] = [];

    for (let i = 0; i < imageFiles.length; i++) {
      const img = imageFiles[i];
      const mediaRecord = await this.uploadAndSaveMedia(
        img,
        review.id,
        ReviewMediaType.IMAGE,
        i,
      );
      mediaRecords.push(mediaRecord);
    }

    for (let i = 0; i < videoFiles.length; i++) {
      const vid = videoFiles[i];
      const mediaRecord = await this.uploadAndSaveMedia(
        vid,
        review.id,
        ReviewMediaType.VIDEO,
        i,
      );
      mediaRecords.push(mediaRecord);
    }

    return { ...review, media: mediaRecords };
  }

  /**
   * POST /reviews/:id/reply
   *
   * Allows the landlord who owns the listing to reply to a review.
   * Only one reply per review is allowed.
   *
   * Rules:
   *   - The authenticated user must be the landlord who owns the listing
   *     associated with the review (403 FORBIDDEN if not).
   *   - Each review can only be replied to once (409 CONFLICT if already replied).
   *
   * Body:
   *   - content: string (required, non-empty)
   */
  @Post(':id/reply')
  async replyToReview(
    @Param('id') reviewId: string,
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: CreateReplyDto,
  ): Promise<ReviewReply> {
    return this.reviewsService.replyToReview(reviewId, user.id, dto.content);
  }

  /**
   * POST /reviews/:id/report
   *
   * Reports a review for violation. Requires authentication.
   * When a review accumulates reports from ≥ 3 distinct users, it is
   * automatically hidden (is_hidden = true) and enters the moderation queue.
   *
   * Rules:
   *   - Review must exist (404 NOT_FOUND if not).
   *   - Each user can only report a review once (409 CONFLICT if duplicate).
   *   - After ≥ 3 distinct reporters, is_hidden is set to true.
   *
   * Body:
   *   - reason: string (required, non-empty)
   *
   * Response:
   *   201 Created — the created ReviewReport record
   */
  @Post(':id/report')
  async reportReview(
    @Param('id') reviewId: string,
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body() dto: CreateReportDto,
  ): Promise<ReviewReport> {
    return this.reviewsService.reportReview(reviewId, user.id, dto.reason);
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private async uploadAndSaveMedia(
    file: Express.Multer.File,
    reviewId: string,
    type: ReviewMediaType,
    sortOrder: number,
  ): Promise<ReviewMedia> {
    const fileId = uuidv4();
    const ext = this.getExtension(file.mimetype);
    const folder = type === ReviewMediaType.IMAGE ? 'images' : 'videos';
    const key = `reviews/${reviewId}/${folder}/${fileId}/original.${ext}`;

    await this.uploadToS3(key, file.buffer, file.mimetype);

    const baseUrl = this.buildBaseUrl();

    const media = this.reviewMediaRepository.create({
      review_id: reviewId,
      type,
      original_url: `${baseUrl}/${this.bucket}/${key}`,
      thumbnail_url: null,
      medium_url: null,
      sort_order: sortOrder,
      file_size_bytes: file.size,
      duration_seconds: null,
    });

    return this.reviewMediaRepository.save(media);
  }

  private async uploadToS3(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void> {
    try {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    } catch (err) {
      this.logger.error(`Failed to upload to S3 key=${key}`, err);
      throw new InternalServerErrorException(
        'Upload thất bại. Vui lòng thử lại sau.',
      );
    }
  }

  private getExtension(mimetype: string): string {
    const map: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
    };
    return map[mimetype] ?? 'bin';
  }

  private buildBaseUrl(): string {
    const endpoint = this.configService.get<string>('MINIO_ENDPOINT', 'localhost');
    const port = this.configService.get<number>('MINIO_PORT', 9000);
    const useSSL = this.configService.get<string>('MINIO_USE_SSL') === 'true';
    const protocol = useSSL ? 'https' : 'http';
    return `${protocol}://${endpoint}:${port}`;
  }
}
