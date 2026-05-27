import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InternalServerErrorException } from '@nestjs/common';
import { StorageService } from './storage.service';
import { S3_CLIENT_TOKEN } from './s3-client.provider';

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockS3Client = {
  send: jest.fn(),
};

// Mock @aws-sdk/s3-request-presigner so we don't need real AWS credentials
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://minio:9000/presigned-url'),
}));

const mockConfigService = {
  get: jest.fn((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      MINIO_ENDPOINT: 'minio',
      MINIO_PORT: 9000,
      MINIO_USE_SSL: 'false',
      MINIO_BUCKET_NAME: 'rental-media',
      MINIO_REGION: 'us-east-1',
      MINIO_ACCESS_KEY: 'minioadmin',
      MINIO_SECRET_KEY: 'minioadmin',
    };
    return config[key] ?? defaultValue;
  }),
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: S3_CLIENT_TOKEN, useValue: mockS3Client },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
  });

  // ─── uploadFile ────────────────────────────────────────────────────────────

  describe('uploadFile', () => {
    it('should call S3 PutObjectCommand with correct parameters', async () => {
      mockS3Client.send.mockResolvedValue({});

      const key = 'listings/123/images/abc/original.jpg';
      const buffer = Buffer.from('fake-image-data');
      const contentType = 'image/jpeg';
      const metadata = { listingId: '123' };

      await service.uploadFile(key, buffer, contentType, metadata);

      expect(mockS3Client.send).toHaveBeenCalledTimes(1);
      const command = mockS3Client.send.mock.calls[0][0];
      expect(command.input).toMatchObject({
        Bucket: 'rental-media',
        Key: key,
        Body: buffer,
        ContentType: contentType,
        Metadata: metadata,
      });
    });

    it('should upload without metadata when not provided', async () => {
      mockS3Client.send.mockResolvedValue({});

      await service.uploadFile('some/key.jpg', Buffer.alloc(10), 'image/png');

      expect(mockS3Client.send).toHaveBeenCalledTimes(1);
    });

    it('should throw InternalServerErrorException when S3 send fails', async () => {
      mockS3Client.send.mockRejectedValue(new Error('S3 connection refused'));

      await expect(
        service.uploadFile('key.jpg', Buffer.alloc(10), 'image/jpeg'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ─── deleteFile ────────────────────────────────────────────────────────────

  describe('deleteFile', () => {
    it('should call S3 DeleteObjectCommand with correct parameters', async () => {
      mockS3Client.send.mockResolvedValue({});

      const key = 'listings/123/images/abc/original.jpg';
      await service.deleteFile(key);

      expect(mockS3Client.send).toHaveBeenCalledTimes(1);
      const command = mockS3Client.send.mock.calls[0][0];
      expect(command.input).toMatchObject({
        Bucket: 'rental-media',
        Key: key,
      });
    });

    it('should throw InternalServerErrorException when S3 send fails', async () => {
      mockS3Client.send.mockRejectedValue(new Error('S3 error'));

      await expect(service.deleteFile('key.jpg')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  // ─── generatePresignedUploadUrl ────────────────────────────────────────────

  describe('generatePresignedUploadUrl', () => {
    it('should return a presigned URL string', async () => {
      const url = await service.generatePresignedUploadUrl(
        'listings/123/images/abc/original.jpg',
        'image/jpeg',
      );

      expect(typeof url).toBe('string');
      expect(url.length).toBeGreaterThan(0);
    });

    it('should use default expiry of 3600 seconds when not specified', async () => {
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      await service.generatePresignedUploadUrl('key.jpg', 'image/jpeg');

      expect(getSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 3600 },
      );
    });

    it('should use custom expiry when provided', async () => {
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      await service.generatePresignedUploadUrl('key.jpg', 'image/jpeg', 7200);

      expect(getSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 7200 },
      );
    });
  });

  // ─── generatePresignedDownloadUrl ──────────────────────────────────────────

  describe('generatePresignedDownloadUrl', () => {
    it('should return a presigned URL string', async () => {
      const url = await service.generatePresignedDownloadUrl(
        'private/images/original/abc.jpg',
      );

      expect(typeof url).toBe('string');
      expect(url.length).toBeGreaterThan(0);
    });

    it('should use default expiry of 3600 seconds when not specified', async () => {
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      await service.generatePresignedDownloadUrl('key.jpg');

      expect(getSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 3600 },
      );
    });

    it('should use custom expiry when provided', async () => {
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      await service.generatePresignedDownloadUrl('key.jpg', 1800);

      expect(getSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 1800 },
      );
    });
  });

  // ─── getPublicUrl ──────────────────────────────────────────────────────────

  describe('getPublicUrl', () => {
    it('should return the correct public URL for a given key', () => {
      const key = 'public/images/thumbnails/abc.jpg';
      const url = service.getPublicUrl(key);

      expect(url).toBe(`http://minio:9000/rental-media/${key}`);
    });

    it('should construct URL with https when MINIO_USE_SSL is true', async () => {
      // Create a service instance with SSL enabled
      const sslConfigService = {
        get: jest.fn((k: string, def?: any) => {
          const cfg: Record<string, any> = {
            MINIO_ENDPOINT: 'minio',
            MINIO_PORT: 9000,
            MINIO_USE_SSL: 'true',
            MINIO_BUCKET_NAME: 'rental-media',
            MINIO_REGION: 'us-east-1',
          };
          return cfg[k] ?? def;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          StorageService,
          { provide: S3_CLIENT_TOKEN, useValue: mockS3Client },
          { provide: ConfigService, useValue: sslConfigService },
        ],
      }).compile();

      const sslService = module.get<StorageService>(StorageService);
      const url = sslService.getPublicUrl('public/images/thumbnails/abc.jpg');

      expect(url).toMatch(/^https:\/\//);
    });

    it('should include bucket name and key in the URL', () => {
      const key = 'listings/123/images/abc/thumbnail.jpg';
      const url = service.getPublicUrl(key);

      expect(url).toContain('rental-media');
      expect(url).toContain(key);
    });
  });
});
