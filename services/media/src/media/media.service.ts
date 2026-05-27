import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import * as sharp from 'sharp';
import * as ffmpeg from 'fluent-ffmpeg';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { Media, MediaType } from './entities/media.entity';
import { S3_CLIENT } from './s3.provider';

// Allowed MIME types
const ALLOWED_IMAGE_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_MIMETYPES = ['video/mp4', 'video/quicktime']; // quicktime = MOV

// Size limits
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB
const MAX_VIDEO_DURATION_SECONDS = 120;
const MAX_IMAGES_PER_LISTING = 20;

// Thumbnail / medium dimensions
const THUMBNAIL_WIDTH = 300;
const THUMBNAIL_HEIGHT = 200;
const MEDIUM_WIDTH = 800;
const MEDIUM_HEIGHT = 600;

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly bucket: string;

  constructor(
    @InjectRepository(Media)
    private readonly mediaRepository: Repository<Media>,
    @Inject(S3_CLIENT)
    private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
  ) {
    this.bucket = this.configService.get<string>('MINIO_BUCKET', 'rental-media');
  }

  // ─── Image Upload ────────────────────────────────────────────────────────────

  async uploadImage(
    file: Express.Multer.File,
    listingId: string,
    sortOrder: number = 0,
  ): Promise<Media> {
    // Validate MIME type
    if (!ALLOWED_IMAGE_MIMETYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP.`,
      );
    }

    // Validate file size
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new BadRequestException(
        `Kích thước ảnh vượt quá giới hạn 10MB.`,
      );
    }

    // Check per-listing image count
    const existingCount = await this.mediaRepository.count({
      where: { listing_id: listingId, type: MediaType.IMAGE },
    });
    if (existingCount >= MAX_IMAGES_PER_LISTING) {
      throw new BadRequestException(
        `Mỗi tin trọ chỉ được tải lên tối đa ${MAX_IMAGES_PER_LISTING} ảnh.`,
      );
    }

    const fileId = uuidv4();
    const ext = this.getExtensionFromMimetype(file.mimetype);

    // Generate resized variants using sharp
    const [thumbnailBuffer, mediumBuffer] = await Promise.all([
      sharp(file.buffer)
        .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'cover' })
        .toBuffer(),
      sharp(file.buffer)
        .resize(MEDIUM_WIDTH, MEDIUM_HEIGHT, { fit: 'inside', withoutEnlargement: true })
        .toBuffer(),
    ]);

    // Upload all three variants to MinIO
    const originalKey = `listings/${listingId}/images/${fileId}/original.${ext}`;
    const thumbnailKey = `listings/${listingId}/images/${fileId}/thumbnail.${ext}`;
    const mediumKey = `listings/${listingId}/images/${fileId}/medium.${ext}`;

    await Promise.all([
      this.uploadToS3(originalKey, file.buffer, file.mimetype),
      this.uploadToS3(thumbnailKey, thumbnailBuffer, file.mimetype),
      this.uploadToS3(mediumKey, mediumBuffer, file.mimetype),
    ]);

    const baseUrl = this.buildBaseUrl();

    const media = this.mediaRepository.create({
      listing_id: listingId,
      type: MediaType.IMAGE,
      original_url: `${baseUrl}/${this.bucket}/${originalKey}`,
      thumbnail_url: `${baseUrl}/${this.bucket}/${thumbnailKey}`,
      medium_url: `${baseUrl}/${this.bucket}/${mediumKey}`,
      sort_order: sortOrder,
      file_size_bytes: file.size,
      duration_seconds: null,
    });

    return this.mediaRepository.save(media);
  }

  // ─── Video Upload ────────────────────────────────────────────────────────────

  async uploadVideo(
    file: Express.Multer.File,
    listingId: string,
    sortOrder: number = 0,
  ): Promise<Media> {
    // Validate MIME type (MP4 = video/mp4, MOV = video/quicktime)
    if (!ALLOWED_VIDEO_MIMETYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Định dạng video không hợp lệ. Chỉ chấp nhận MP4, MOV.`,
      );
    }

    // Validate file size
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      throw new BadRequestException(
        `Kích thước video vượt quá giới hạn 200MB.`,
      );
    }

    // Write buffer to a temp file so ffprobe can read it
    const tmpPath = path.join(os.tmpdir(), `${uuidv4()}${this.getVideoExtension(file.mimetype)}`);
    try {
      fs.writeFileSync(tmpPath, file.buffer);

      // Validate duration using ffprobe
      const durationSeconds = await this.getVideoDuration(tmpPath);

      if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
        throw new BadRequestException(
          `Thời lượng video vượt quá giới hạn 120 giây (thực tế: ${Math.ceil(durationSeconds)} giây).`,
        );
      }

      // Upload original video to MinIO
      const fileId = uuidv4();
      const ext = this.getVideoExtension(file.mimetype).replace('.', '');
      const videoKey = `listings/${listingId}/videos/${fileId}/original.${ext}`;

      await this.uploadToS3(videoKey, file.buffer, file.mimetype);

      const baseUrl = this.buildBaseUrl();

      const media = this.mediaRepository.create({
        listing_id: listingId,
        type: MediaType.VIDEO,
        original_url: `${baseUrl}/${this.bucket}/${videoKey}`,
        thumbnail_url: null,
        medium_url: null,
        sort_order: sortOrder,
        file_size_bytes: file.size,
        duration_seconds: Math.ceil(durationSeconds),
      });

      return this.mediaRepository.save(media);
    } finally {
      // Always clean up the temp file
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  // ─── Delete ──────────────────────────────────────────────────────────────────

  async deleteMedia(id: string): Promise<{ message: string }> {
    const media = await this.mediaRepository.findOne({ where: { id } });
    if (!media) {
      throw new NotFoundException(`Media với id "${id}" không tồn tại.`);
    }

    // Extract S3 keys from URLs and delete from MinIO
    const keysToDelete = [
      media.original_url,
      media.thumbnail_url,
      media.medium_url,
    ]
      .filter(Boolean)
      .map((url) => this.extractKeyFromUrl(url!));

    await Promise.allSettled(
      keysToDelete.map((key) =>
        this.s3Client.send(
          new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
        ),
      ),
    );

    await this.mediaRepository.remove(media);
    return { message: 'Media đã được xóa thành công.' };
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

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

  /**
   * Returns video duration in seconds using ffprobe.
   * Rejects if the file cannot be probed (invalid/corrupt video).
   */
  private getVideoDuration(filePath: string): Promise<number> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(
            new BadRequestException(
              'Không thể đọc thông tin video. File có thể bị hỏng hoặc không hợp lệ.',
            ),
          );
          return;
        }
        const duration = metadata?.format?.duration;
        if (duration === undefined || duration === null) {
          reject(
            new BadRequestException(
              'Không thể xác định thời lượng video.',
            ),
          );
          return;
        }
        resolve(duration);
      });
    });
  }

  private getExtensionFromMimetype(mimetype: string): string {
    const map: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    return map[mimetype] ?? 'jpg';
  }

  private getVideoExtension(mimetype: string): string {
    const map: Record<string, string> = {
      'video/mp4': '.mp4',
      'video/quicktime': '.mov',
    };
    return map[mimetype] ?? '.mp4';
  }

  private buildBaseUrl(): string {
    const endpoint = this.configService.get<string>('MINIO_ENDPOINT', 'localhost');
    const port = this.configService.get<number>('MINIO_PORT', 9000);
    const useSSL = this.configService.get<string>('MINIO_USE_SSL') === 'true';
    const protocol = useSSL ? 'https' : 'http';
    return `${protocol}://${endpoint}:${port}`;
  }

  private extractKeyFromUrl(url: string): string {
    // URL format: http://host:port/bucket/key
    const bucketPrefix = `/${this.bucket}/`;
    const idx = url.indexOf(bucketPrefix);
    if (idx === -1) return url;
    return url.slice(idx + bucketPrefix.length);
  }
}
