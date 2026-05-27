import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  Min,
  IsOptional,
  IsArray,
  IsObject,
} from 'class-validator';

export class CreateListingDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  address: string;

  @IsString()
  @IsNotEmpty()
  city: string;

  @IsString()
  @IsNotEmpty()
  district: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsNumber()
  @IsPositive()
  price: number;

  @IsNumber()
  @IsPositive()
  area: number;

  @IsNumber()
  @Min(0)
  available_rooms: number;

  @IsObject()
  amenities: Record<string, any>;

  @IsOptional()
  @IsString()
  house_rules?: string;

  @IsOptional()
  @IsString()
  transport_info?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  electricity_cost?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  water_cost?: number;
}
