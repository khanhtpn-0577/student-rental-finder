import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import * as fc from 'fast-check';
import { MediaService } from './media.service';
import { Media, MediaType } from './entities/media.entity';
import { S3_CLIENT } from './s3.provider';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFile(
  mimetype: string,
  sizeBytes: number,
  originalname = 'test-file',
): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype,
    buffer: Buffer.alloc(sizeBytes),
    size: sizeBytes,
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
  };
}

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockMediaRepository = {
  count: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  remove: jest.fn(),
};

const mockS3Client = {
  send: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      MINIO_ENDPOINT: 'localhost',
      MINIO_PORT: 9000,
      MINIO_USE_SSL: 'false',
      MINIO_BUCKET: 'rental-media',
    };
    return config[key] ?? defaultValue;
  }),
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('MediaService', () => {
  let service: MediaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        { provide: getRepositoryToken(Media), useValue: mockMediaRepository },
        { provide: S3_CLIENT, useValue: mockS3Client },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<MediaService>(MediaService);
  });

  // ─── Image Upload Tests (Property 5) ───────────────────────────────────────

  describe('uploadImage', () => {
    // Feature: student-rental-finder, Property 5: Validation ảnh upload
    it('should reject images with invalid MIME type', async () => {
      const invalidMimetypes = ['video/mp4', 'application/pdf', 'text/plain', 'image/gif'];

      for (const mimetype of invalidMimetypes) {
        const file = makeFile(mimetype, 1024);
        await expect(
          service.uploadImage(file, 'listing-uuid', 0),
        ).rejects.toThrow(BadRequestException);
      }
    });

    // Feature: student-rental-finder, Property 5: Validation ảnh upload
    it('should reject images exceeding 10MB', async () => {
      const file = makeFile('image/jpeg', 10 * 1024 * 1024 + 1);
      await expect(
        service.uploadImage(file, 'listing-uuid', 0),
      ).rejects.toThrow(BadRequestException);
    });

    // Feature: student-rental-finder, Property 5: Validation ảnh upload
    it('should reject upload when listing already has 20 images', async () => {
      mockMediaRepository.count.mockResolvedValue(20);
      const file = makeFile('image/jpeg', 1024);
      await expect(
        service.uploadImage(file, 'listing-uuid', 0),
      ).rejects.toThrow(BadRequestException);
    });

    // Feature: student-rental-finder, Property 5: Validation ảnh upload — PBT
    it('PBT: any image file exceeding 10MB must be rejected', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 10 * 1024 * 1024 + 1, max: 50 * 1024 * 1024 }),
          fc.constantFrom('image/jpeg', 'image/png', 'image/webp'),
          async (sizeBytes, mimetype) => {
            const file = makeFile(mimetype, sizeBytes);
            await expect(
              service.uploadImage(file, 'listing-uuid', 0),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });

    // Feature: student-rental-finder, Property 5: Validation ảnh upload — PBT
    it('PBT: any file with invalid MIME type must be rejected for image upload', async () => {
      const invalidMimetypes = [
        'video/mp4',
        'video/quicktime',
        'application/pdf',
        'text/plain',
        'image/gif',
        'image/bmp',
        'image/tiff',
      ];

      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(...invalidMimetypes),
          fc.integer({ min: 1, max: 1024 }),
          async (mimetype, sizeBytes) => {
            const file = makeFile(mimetype, sizeBytes);
            await expect(
              service.uploadImage(file, 'listing-uuid', 0),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // ─── Video Upload Tests (Property 6) ───────────────────────────────────────

  describe('uploadVideo', () => {
    // Feature: student-rental-finder, Property 6: Validation video upload
    it('should reject videos with invalid MIME type', async () => {
      const invalidMimetypes = [
        'image/jpeg',
        'image/png',
        'application/pdf',
        'video/avi',
        'video/x-matroska',
      ];

      for (const mimetype of invalidMimetypes) {
        const file = makeFile(mimetype, 1024);
        await expect(
          service.uploadVideo(file, 'listing-uuid', 0),
        ).rejects.toThrow(BadRequestException);
      }
    });

    // Feature: student-rental-finder, Property 6: Validation video upload
    it('should reject videos exceeding 200MB', async () => {
      const file = makeFile('video/mp4', 200 * 1024 * 1024 + 1);
      await expect(
        service.uploadVideo(file, 'listing-uuid', 0),
      ).rejects.toThrow(BadRequestException);
    });

    // Feature: student-rental-finder, Property 6: Validation video upload — PBT
    it('PBT: any video file exceeding 200MB must be rejected regardless of MIME type', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 200 * 1024 * 1024 + 1, max: 500 * 1024 * 1024 }),
          fc.constantFrom('video/mp4', 'video/quicktime'),
          async (sizeBytes, mimetype) => {
            const file = makeFile(mimetype, sizeBytes);
            await expect(
              service.uploadVideo(file, 'listing-uuid', 0),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });

    // Feature: student-rental-finder, Property 6: Validation video upload — PBT
    it('PBT: any file with invalid MIME type must be rejected for video upload', async () => {
      const invalidMimetypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'text/plain',
        'video/avi',
        'video/x-matroska',
        'video/webm',
      ];

      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(...invalidMimetypes),
          fc.integer({ min: 1, max: 1024 }),
          async (mimetype, sizeBytes) => {
            const file = makeFile(mimetype, sizeBytes);
            await expect(
              service.uploadVideo(file, 'listing-uuid', 0),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });

    // Feature: student-rental-finder, Property 6: Validation video upload — PBT
    it('PBT: size validation is independent of MIME type for valid video formats', async () => {
      // Any valid MIME type with size > 200MB must be rejected
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('video/mp4', 'video/quicktime'),
          fc.integer({ min: 200 * 1024 * 1024 + 1, max: 300 * 1024 * 1024 }),
          async (mimetype, sizeBytes) => {
            const file = makeFile(mimetype, sizeBytes);
            await expect(
              service.uploadVideo(file, 'listing-uuid', 0),
            ).rejects.toThrow(BadRequestException);
          },
        ),
        { numRuns: 100 },
      );
    });

    // Feature: student-rental-finder, Property 6: Validation video upload
    it('should reject videos with duration exceeding 120 seconds', async () => {
      // Mock ffprobe to return a duration > 120s
      const ffmpeg = require('fluent-ffmpeg');
      const originalFfprobe = ffmpeg.ffprobe;

      ffmpeg.ffprobe = jest.fn((_path: string, cb: Function) => {
        cb(null, { format: { duration: 121 } });
      });

      // Use a small buffer so size validation passes
      const file = makeFile('video/mp4', 1024);

      // We need to mock fs.writeFileSync and fs.unlinkSync to avoid actual file I/O
      const fs = require('fs');
      const originalWriteFileSync = fs.writeFileSync;
      const originalUnlinkSync = fs.unlinkSync;
      fs.writeFileSync = jest.fn();
      fs.unlinkSync = jest.fn();

      try {
        await expect(
          service.uploadVideo(file, 'listing-uuid', 0),
        ).rejects.toThrow(BadRequestException);
      } finally {
        ffmpeg.ffprobe = originalFfprobe;
        fs.writeFileSync = originalWriteFileSync;
        fs.unlinkSync = originalUnlinkSync;
      }
    });

    // Feature: student-rental-finder, Property 6: Validation video upload — PBT
    it('PBT: any video with duration > 120s must be rejected', async () => {
      const ffmpeg = require('fluent-ffmpeg');
      const fs = require('fs');

      const originalFfprobe = ffmpeg.ffprobe;
      const originalWriteFileSync = fs.writeFileSync;
      const originalUnlinkSync = fs.unlinkSync;

      fs.writeFileSync = jest.fn();
      fs.unlinkSync = jest.fn();

      try {
        await fc.assert(
          fc.asyncProperty(
            fc.integer({ min: 121, max: 3600 }),
            fc.constantFrom('video/mp4', 'video/quicktime'),
            async (durationSeconds, mimetype) => {
              ffmpeg.ffprobe = jest.fn((_path: string, cb: Function) => {
                cb(null, { format: { duration: durationSeconds } });
              });

              const file = makeFile(mimetype, 1024);
              await expect(
                service.uploadVideo(file, 'listing-uuid', 0),
              ).rejects.toThrow(BadRequestException);
            },
          ),
          { numRuns: 100 },
        );
      } finally {
        ffmpeg.ffprobe = originalFfprobe;
        fs.writeFileSync = originalWriteFileSync;
        fs.unlinkSync = originalUnlinkSync;
      }
    });

    // Feature: student-rental-finder, Property 6: Validation video upload — PBT
    it('PBT: valid video (correct MIME, ≤200MB, ≤120s) should pass all validation gates and reach S3 upload', async () => {
      const ffmpeg = require('fluent-ffmpeg');
      const fs = require('fs');

      const originalFfprobe = ffmpeg.ffprobe;
      const originalWriteFileSync = fs.writeFileSync;
      const originalUnlinkSync = fs.unlinkSync;

      fs.writeFileSync = jest.fn();
      fs.unlinkSync = jest.fn();
      mockS3Client.send.mockResolvedValue({});
      mockMediaRepository.create.mockImplementation((data) => data);
      mockMediaRepository.save.mockImplementation((data) =>
        Promise.resolve({ id: 'new-uuid', ...data }),
      );

      try {
        await fc.assert(
          fc.asyncProperty(
            // Use a small representative size (1–1024 bytes) in tests — actual size
            // validation is covered by the rejection PBTs above. Allocating hundreds
            // of MB in a test process is unreliable across environments.
            fc.integer({ min: 1, max: 1024 }),
            // Represent the declared file size independently (what the service reads
            // from file.size, not the buffer length)
            fc.integer({ min: 1, max: 200 * 1024 * 1024 }),
            fc.integer({ min: 1, max: 120 }),
            fc.constantFrom('video/mp4', 'video/quicktime'),
            async (bufferSize, declaredSize, durationSeconds, mimetype) => {
              ffmpeg.ffprobe = jest.fn((_path: string, cb: Function) => {
                cb(null, { format: { duration: durationSeconds } });
              });

              // file.size is what the service validates; buffer is just a small
              // placeholder since fs.writeFileSync is mocked
              const file: Express.Multer.File = {
                fieldname: 'file',
                originalname: 'test.mp4',
                encoding: '7bit',
                mimetype,
                buffer: Buffer.alloc(bufferSize),
                size: declaredSize,
                stream: null as any,
                destination: '',
                filename: '',
                path: '',
              };

              const result = await service.uploadVideo(file, 'listing-uuid', 0);

              // Must have saved a VIDEO type record
              expect(result.type).toBe(MediaType.VIDEO);
              expect(result.file_size_bytes).toBe(declaredSize);
              expect(result.duration_seconds).toBe(Math.ceil(durationSeconds));
              // S3 upload must have been called
              expect(mockS3Client.send).toHaveBeenCalled();
            },
          ),
          { numRuns: 100 },
        );
      } finally {
        ffmpeg.ffprobe = originalFfprobe;
        fs.writeFileSync = originalWriteFileSync;
        fs.unlinkSync = originalUnlinkSync;
      }
    });
  });
});

// ─── Delete Media Tests ───────────────────────────────────────────────────────

describe('MediaService — deleteMedia', () => {
  let service: MediaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        { provide: getRepositoryToken(Media), useValue: mockMediaRepository },
        { provide: S3_CLIENT, useValue: mockS3Client },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<MediaService>(MediaService);
  });

  const BASE_URL = 'http://localhost:9000/rental-media';
  const LISTING_ID = 'listing-uuid-123';
  const MEDIA_ID = 'media-uuid-456';

  const makeImageMedia = (): Media =>
    ({
      id: MEDIA_ID,
      listing_id: LISTING_ID,
      type: MediaType.IMAGE,
      original_url: `${BASE_URL}/listings/${LISTING_ID}/images/${MEDIA_ID}/original.jpg`,
      thumbnail_url: `${BASE_URL}/listings/${LISTING_ID}/images/${MEDIA_ID}/thumbnail.jpg`,
      medium_url: `${BASE_URL}/listings/${LISTING_ID}/images/${MEDIA_ID}/medium.jpg`,
      sort_order: 0,
      file_size_bytes: 1024,
      duration_seconds: null,
      created_at: new Date(),
    } as Media);

  const makeVideoMedia = (): Media =>
    ({
      id: MEDIA_ID,
      listing_id: LISTING_ID,
      type: MediaType.VIDEO,
      original_url: `${BASE_URL}/listings/${LISTING_ID}/videos/${MEDIA_ID}/original.mp4`,
      thumbnail_url: null,
      medium_url: null,
      sort_order: 0,
      file_size_bytes: 5 * 1024 * 1024,
      duration_seconds: 60,
      created_at: new Date(),
    } as Media);

  it('should throw NotFoundException when media record does not exist', async () => {
    mockMediaRepository.findOne.mockResolvedValue(null);

    await expect(service.deleteMedia('non-existent-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should delete all three S3 objects for an image media record', async () => {
    mockMediaRepository.findOne.mockResolvedValue(makeImageMedia());
    mockS3Client.send.mockResolvedValue({});
    mockMediaRepository.remove.mockResolvedValue(undefined);

    const result = await service.deleteMedia(MEDIA_ID);

    // Three DeleteObjectCommand calls: original, thumbnail, medium
    expect(mockS3Client.send).toHaveBeenCalledTimes(3);
    expect(mockMediaRepository.remove).toHaveBeenCalledWith(
      expect.objectContaining({ id: MEDIA_ID }),
    );
    expect(result).toEqual({ message: 'Media đã được xóa thành công.' });
  });

  it('should delete only the original S3 object for a video media record (no thumbnail/medium)', async () => {
    mockMediaRepository.findOne.mockResolvedValue(makeVideoMedia());
    mockS3Client.send.mockResolvedValue({});
    mockMediaRepository.remove.mockResolvedValue(undefined);

    const result = await service.deleteMedia(MEDIA_ID);

    // Only one DeleteObjectCommand call: original video
    expect(mockS3Client.send).toHaveBeenCalledTimes(1);
    expect(mockMediaRepository.remove).toHaveBeenCalledWith(
      expect.objectContaining({ id: MEDIA_ID }),
    );
    expect(result).toEqual({ message: 'Media đã được xóa thành công.' });
  });

  it('should still remove the DB record even when S3 deletion partially fails', async () => {
    mockMediaRepository.findOne.mockResolvedValue(makeImageMedia());
    mockMediaRepository.remove.mockResolvedValue(undefined);
    // Simulate one S3 call failing
    mockS3Client.send
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('S3 error'))
      .mockResolvedValueOnce({});

    // Should not throw — Promise.allSettled absorbs S3 errors
    const result = await service.deleteMedia(MEDIA_ID);

    expect(mockMediaRepository.remove).toHaveBeenCalled();
    expect(result).toEqual({ message: 'Media đã được xóa thành công.' });
  });

  // Feature: student-rental-finder, Property 5/6: DELETE /api/media/:id — PBT
  it('PBT: deleting any existing media record always removes the DB record and returns success message', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.uuid(),
        fc.constantFrom(MediaType.IMAGE, MediaType.VIDEO),
        async (id, listingId, type) => {
          jest.clearAllMocks();
          mockS3Client.send.mockResolvedValue({});
          mockMediaRepository.remove.mockResolvedValue(undefined);

          const media: Media = {
            id,
            listing_id: listingId,
            type,
            original_url: `${BASE_URL}/listings/${listingId}/files/${id}/original.${type === MediaType.IMAGE ? 'jpg' : 'mp4'}`,
            thumbnail_url:
              type === MediaType.IMAGE
                ? `${BASE_URL}/listings/${listingId}/files/${id}/thumbnail.jpg`
                : null,
            medium_url:
              type === MediaType.IMAGE
                ? `${BASE_URL}/listings/${listingId}/files/${id}/medium.jpg`
                : null,
            sort_order: 0,
            file_size_bytes: 1024,
            duration_seconds: type === MediaType.VIDEO ? 30 : null,
            created_at: new Date(),
          };

          mockMediaRepository.findOne.mockResolvedValue(media);

          const result = await service.deleteMedia(id);

          expect(mockMediaRepository.remove).toHaveBeenCalledWith(
            expect.objectContaining({ id }),
          );
          expect(result).toEqual({ message: 'Media đã được xóa thành công.' });
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: student-rental-finder, Property 5/6: DELETE /api/media/:id — PBT
  it('PBT: deleting a non-existent media ID always throws NotFoundException', async () => {
    mockMediaRepository.findOne.mockResolvedValue(null);

    await fc.assert(
      fc.asyncProperty(fc.uuid(), async (id) => {
        await expect(service.deleteMedia(id)).rejects.toThrow(NotFoundException);
      }),
      { numRuns: 100 },
    );
  });
});
