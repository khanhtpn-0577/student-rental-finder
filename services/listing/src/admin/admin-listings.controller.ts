import {
  Controller,
  Patch,
  Param,
  Body,
  UseGuards,
  ForbiddenException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ListingsService } from '../listings/listings.service';
import { Listing } from '../listings/entities/listing.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('admin/listings')
export class AdminListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
  ): Promise<Listing> {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Chỉ admin mới có quyền phê duyệt tin trọ');
    }
    return this.listingsService.approve(id);
  }

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async reject(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; email: string; role: string },
    @Body('reason') reason?: string,
  ): Promise<Listing> {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Chỉ admin mới có quyền từ chối tin trọ');
    }
    return this.listingsService.reject(id, reason);
  }
}
