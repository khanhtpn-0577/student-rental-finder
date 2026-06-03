import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsBoolean()
  listing_approved?: boolean;

  @IsOptional()
  @IsBoolean()
  listing_expiry?: boolean;

  @IsOptional()
  @IsBoolean()
  appointment_updates?: boolean;

  @IsOptional()
  @IsBoolean()
  favorite_status_change?: boolean;
}
