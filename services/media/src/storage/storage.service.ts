import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3_CLIENT_TOKEN } from './s3-client.provider';

const DEFAULT_PRESIGNED_EXPIRY_SECONDS = 3600;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket: string;
  private readonly baseUrl: string;

  constructor(
    @Inject(S3_CLIENT_TOKEN)
    private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
  ) {
    this.bucket = this.configService.get<string>('MINIO_BUCKET_NAME', 'rental-media');

    const endpoint = this.configService.get<string>('MINIO_ENDPOINT', 'minio');
    const port = this.configService.get<number>('MINIO_PORT', 9000);
    const useSSL = this.configService.get<string>('MINIO_USE_SSL', 'false') === 'true';
    const protocol = useSSL ? 'https' : 'http';
    this.baseUrl = `${protocol}://${endpoint}:${port}`;
  }

  /**
   * Upload a file buffer directly to MinIO/S3.
   *
   * @param key         Object key (path within the bucket)
   * @param buffer      File content as a Buffer
   * @param contentType MIME type of the file
   * @param metadata    Optional key-value metadata to attach to the object
   */
  async uploadFile(
    key: string,
    buffer: Buffer,
    contentType: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    try {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          Metadata: metadata,
        }),
      );
    } catch (err) {
      this.logger.error(`Failed to upload file to S3 key="${key}"`, err);
      throw new InternalServerErrorException(
        'Upload thất bại. Vui lòng thử lại sau.',
      );
    }
  }

  /**
   * Delete a file from MinIO/S3.
   *
   * @param key Object key (path within the bucket)
   */
  async deleteFile(key: string): Promise<void> {
    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
    } catch (err) {
      this.logger.error(`Failed to delete file from S3 key="${key}"`, err);
      throw new InternalServerErrorException(
        'Xóa file thất bại. Vui lòng thử lại sau.',
      );
    }
  }

  /**
   * Generate a presigned PUT URL that allows a client to upload a file
   * directly to MinIO/S3 without going through the Media Service.
   *
   * @param key         Object key (path within the bucket)
   * @param contentType MIME type the client will upload
   * @param expiresIn   URL validity in seconds (default: 3600)
   * @returns           Presigned PUT URL string
   */
  async generatePresignedUploadUrl(
    key: string,
    contentType: string,
    expiresIn: number = DEFAULT_PRESIGNED_EXPIRY_SECONDS,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }

  /**
   * Generate a presigned GET URL that allows a client to download / access
   * a private file from MinIO/S3 without going through the Media Service.
   *
   * @param key       Object key (path within the bucket)
   * @param expiresIn URL validity in seconds (default: 3600)
   * @returns         Presigned GET URL string
   */
  async generatePresignedDownloadUrl(
    key: string,
    expiresIn: number = DEFAULT_PRESIGNED_EXPIRY_SECONDS,
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }

  /**
   * Get the public (non-presigned) URL for a file.
   * Only works for objects in publicly accessible paths (e.g. public/*).
   *
   * @param key Object key (path within the bucket)
   * @returns   Public URL string
   */
  getPublicUrl(key: string): string {
    return `${this.baseUrl}/${this.bucket}/${key}`;
  }
}
