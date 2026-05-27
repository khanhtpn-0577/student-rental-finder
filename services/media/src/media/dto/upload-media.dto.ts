import { IsUUID, IsOptional, IsInt, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class UploadMediaDto {
  @IsUUID()
  listing_id: string;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(0)
  sort_order?: number;
}
