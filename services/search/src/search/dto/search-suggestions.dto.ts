import { IsString, IsNotEmpty, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchSuggestionsDto {
  /**
   * The partial keyword to generate suggestions for.
   * Must be at least 1 character.
   */
  @IsString()
  @IsNotEmpty()
  q: string;

  /**
   * Maximum number of suggestions to return (default: 5, max: 10).
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number = 5;
}
