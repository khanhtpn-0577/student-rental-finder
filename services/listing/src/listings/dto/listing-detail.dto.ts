import { Listing } from '../entities/listing.entity';

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  original_url: string;
  thumbnail_url: string | null;
  medium_url: string | null;
  sort_order: number;
  file_size_bytes: number;
  duration_seconds: number | null;
  created_at: Date;
}

export interface ReviewItem {
  id: string;
  student_id: string;
  overall_score: number;
  cleanliness_score: number;
  security_score: number;
  landlord_score: number;
  location_score: number;
  content: string;
  is_hidden: boolean;
  report_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface ListingDetailResponse {
  id: string;
  landlord_id: string;
  title: string;
  address: string;
  city: string;
  district: string;
  latitude: number;
  longitude: number;
  price: number;
  area: number;
  available_rooms: number;
  amenities: Record<string, any>;
  house_rules: string | null;
  transport_info: string | null;
  electricity_cost: number | null;
  water_cost: number | null;
  status: string;
  room_status: string;
  expires_at: Date | null;
  view_count: number;
  contact_view_count: number;
  created_at: Date;
  updated_at: Date;
  // Populated by external services (placeholders until Media/Review services are implemented)
  media: MediaItem[];
  reviews: ReviewItem[];
  average_rating: number | null;
}

export function toListingDetailResponse(listing: Listing): ListingDetailResponse {
  return {
    id: listing.id,
    landlord_id: listing.landlord_id,
    title: listing.title,
    address: listing.address,
    city: listing.city,
    district: listing.district,
    latitude: Number(listing.latitude),
    longitude: Number(listing.longitude),
    price: Number(listing.price),
    area: Number(listing.area),
    available_rooms: listing.available_rooms,
    amenities: listing.amenities,
    house_rules: listing.house_rules,
    transport_info: listing.transport_info,
    electricity_cost: listing.electricity_cost !== null ? Number(listing.electricity_cost) : null,
    water_cost: listing.water_cost !== null ? Number(listing.water_cost) : null,
    status: listing.status,
    room_status: listing.room_status,
    expires_at: listing.expires_at,
    view_count: listing.view_count,
    contact_view_count: listing.contact_view_count,
    created_at: listing.created_at,
    updated_at: listing.updated_at,
    // Placeholders — Media Service and Review Service not yet implemented
    media: [],
    reviews: [],
    average_rating: null,
  };
}
