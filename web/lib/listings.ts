import { api } from './api';

export type RoomStatus = 'available' | 'rented';
export type SortBy = 'price_asc' | 'price_desc' | 'newest' | 'area_desc';

export interface ListingSearchResult {
  id: string;
  title: string;
  address: string;
  city: string;
  district: string;
  price: number;
  area: number;
  amenities: string[];
  room_status: RoomStatus;
  status: string;
  created_at: string;
  location?: { lat: number; lon: number };
  // The search index does not currently expose media or ratings; these are
  // optional so the card can render them when a richer source is available.
  thumbnail_url?: string;
  average_score?: number;
}

export interface SearchResponseData {
  listings: ListingSearchResult[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchParams {
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  city?: string;
  district?: string;
  minArea?: number;
  amenities?: string[];
  roomStatus?: RoomStatus;
  sortBy?: SortBy;
  page?: number;
  limit?: number;
}

/** Build a clean query object, dropping empty/undefined values. */
function toQuery(params: SearchParams): Record<string, string | number> {
  const q: Record<string, string | number> = {};
  if (params.q) q.q = params.q;
  if (params.minPrice != null) q.minPrice = params.minPrice;
  if (params.maxPrice != null) q.maxPrice = params.maxPrice;
  if (params.city) q.city = params.city;
  if (params.district) q.district = params.district;
  if (params.minArea != null) q.minArea = params.minArea;
  if (params.amenities && params.amenities.length > 0) {
    q.amenities = params.amenities.join(',');
  }
  if (params.roomStatus) q.roomStatus = params.roomStatus;
  if (params.sortBy) q.sortBy = params.sortBy;
  q.page = params.page ?? 1;
  q.limit = params.limit ?? 20;
  return q;
}

export async function searchListings(
  params: SearchParams,
): Promise<SearchResponseData> {
  const res = await api.get('/api/search/listings', { params: toQuery(params) });
  // The search service wraps results in { success, data: {...} }.
  return (res.data?.data ?? res.data) as SearchResponseData;
}

export async function getSuggestions(q: string): Promise<string[]> {
  if (!q.trim()) return [];
  const res = await api.get('/api/search/suggestions', { params: { q } });
  return (res.data?.data?.suggestions ?? []) as string[];
}
