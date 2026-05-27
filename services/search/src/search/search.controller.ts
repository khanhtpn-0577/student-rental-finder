import {
  Controller,
  Get,
  Query,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchListingsDto } from './dto/search-listings.dto';
import { SearchSuggestionsDto } from './dto/search-suggestions.dto';

@Controller('search')
export class SearchController {
  private readonly logger = new Logger(SearchController.name);

  constructor(private readonly searchService: SearchService) {}

  /**
   * GET /api/search/listings
   *
   * Full-text search on title and address, with filters for price, district,
   * city, area, amenities, and room status. Only returns listings with
   * status="active". Results are cached in Redis for 60 seconds.
   *
   * Satisfies:
   *   - Property 12: All returned listings satisfy all filters AND status="active"
   *   - Property 13: Results sorted correctly per sortBy option
   *   - Property 14: All returned listings contain the keyword in title or address
   */
  @Get('listings')
  async searchListings(@Query() dto: SearchListingsDto) {
    try {
      return await this.searchService.searchListings(dto);
    } catch (err) {
      this.logger.error(`Search failed: ${err.message}`, err.stack);
      throw new HttpException(
        {
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Đã xảy ra lỗi khi tìm kiếm. Vui lòng thử lại sau.',
            details: {},
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /api/search/suggestions
   *
   * Returns keyword suggestions based on a partial query string (`q`).
   * Suggestions are derived from the `title` and `address` fields of active
   * listings in Elasticsearch using a phrase-prefix match.
   *
   * Query parameters:
   *   q     - (required) partial keyword, e.g. "phòng trọ"
   *   limit - (optional) max suggestions to return, default 5, max 10
   *
   * Gracefully returns an empty list when Elasticsearch is unavailable.
   */
  @Get('suggestions')
  async getSuggestions(@Query() dto: SearchSuggestionsDto) {
    try {
      return await this.searchService.getSuggestions(dto);
    } catch (err) {
      this.logger.error(`Suggestions failed: ${err.message}`, err.stack);
      throw new HttpException(
        {
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Đã xảy ra lỗi khi lấy gợi ý. Vui lòng thử lại sau.',
            details: {},
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
