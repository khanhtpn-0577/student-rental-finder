import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';

export const S3_CLIENT_TOKEN = 'S3_CLIENT_TOKEN';

/**
 * Provides an S3Client configured to connect to MinIO (or any S3-compatible
 * object storage). `forcePathStyle: true` is required for MinIO.
 */
export const S3ClientProvider: Provider = {
  provide: S3_CLIENT_TOKEN,
  inject: [ConfigService],
  useFactory: (configService: ConfigService): S3Client => {
    const endpoint = configService.get<string>('MINIO_ENDPOINT', 'minio');
    const port = configService.get<number>('MINIO_PORT', 9000);
    const useSSL = configService.get<string>('MINIO_USE_SSL', 'false') === 'true';
    const region = configService.get<string>('MINIO_REGION', 'us-east-1');
    const protocol = useSSL ? 'https' : 'http';

    return new S3Client({
      endpoint: `${protocol}://${endpoint}:${port}`,
      region,
      credentials: {
        accessKeyId: configService.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
        secretAccessKey: configService.get<string>('MINIO_SECRET_KEY', 'minioadmin'),
      },
      forcePathStyle: true, // Required for MinIO path-style URLs
    });
  },
};
