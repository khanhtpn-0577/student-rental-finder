import { api } from './api';
import { API_BASE_URL } from './api';

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  original_url: string;
  thumbnail_url: string | null;
  medium_url: string | null;
  sort_order: number;
  duration_seconds: number | null;
}

export interface ListingDetail {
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
  amenities: Record<string, unknown> | string[];
  house_rules: string | null;
  transport_info: string | null;
  electricity_cost: number | null;
  water_cost: number | null;
  status: string;
  room_status: 'available' | 'rented';
  expires_at: string | null;
  view_count: number;
  contact_view_count: number;
  created_at: string;
  updated_at: string;
  media: MediaItem[];
  reviews: unknown[];
  average_rating: number | null;
}

/**
 * Server-side fetch of a listing's detail (used by the SSR page).
 * Returns null on 404 so the page can call notFound().
 */
export async function getListingDetail(
  id: string,
): Promise<ListingDetail | null> {
  // On the server (SSR), localhost points to the web container itself, so we
  // must call the API gateway by its internal hostname. In the browser we use
  // the public URL.
  const base =
    typeof window === 'undefined'
      ? process.env.INTERNAL_API_URL || API_BASE_URL
      : API_BASE_URL;
  try {
    const res = await fetch(`${base}/api/listings/${id}`, {
      cache: 'no-store',
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Failed to load listing (${res.status})`);
    return (await res.json()) as ListingDetail;
  } catch {
    return null;
  }
}

/** Normalize amenities (object map or array) into a list of amenity keys. */
export function amenityKeys(
  amenities: Record<string, unknown> | string[] | null | undefined,
): string[] {
  if (!amenities) return [];
  if (Array.isArray(amenities)) return amenities.map(String);
  return Object.entries(amenities)
    .filter(([, v]) => Boolean(v))
    .map(([k]) => k);
}

// ─── Favorites (client) ──────────────────────────────────────────────────────

export async function getMyFavoriteIds(): Promise<string[]> {
  const res = await api.get('/api/listings/favorites/mine');
  return (res.data?.listingIds ?? []) as string[];
}

export async function addFavorite(listingId: string): Promise<void> {
  await api.post(`/api/listings/${listingId}/favorite`);
}

export async function removeFavorite(listingId: string): Promise<void> {
  await api.delete(`/api/listings/${listingId}/favorite`);
}
