import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MediaService } from './media.service';
import { UploadMediaDto } from './dto/upload-media.dto';
import { Media } from './entities/media.entity';

// 200 MB hard limit at the multer level — actual validation is in the service
const MAX_FILE_SIZE = 200 * 1024 * 1024;

@Controller('media')
@UseGuards(JwtAuthGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  /**
   * POST /api/media/upload
   *
   * Handles both image and video uploads.
   * The type is inferred from the file's MIME type:
   *   - image/jpeg, image/png, image/webp  → image upload
   *   - video/mp4, video/quicktime         → video upload
   *
   * Body (multipart/form-data):
   *   - file        : the file to upload
   *   - listing_id  : UUID of the listing this media belongs to
   *   - sort_order  : (optional) display order, default 0
   */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMediaDto,
  ): Promise<Media> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file để tải lên.');
    }

    const sortOrder = dto.sort_order ?? 0;

    if (file.mimetype.startsWith('image/')) {
      return this.mediaService.uploadImage(file, dto.listing_id, sortOrder);
    }

    if (file.mimetype.startsWith('video/')) {
      return this.mediaService.uploadVideo(file, dto.listing_id, sortOrder);
    }

    throw new BadRequestException(
      'Loại file không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP) và video (MP4, MOV).',
    );
  }

  /**
   * DELETE /api/media/:id
   *
   * Deletes a media record and its associated files from MinIO.
   */
  @Delete(':id')
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.mediaService.deleteMedia(id);
  }
}
