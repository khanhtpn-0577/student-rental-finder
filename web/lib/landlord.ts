import { api } from './api';
import { RoomStatus } from './listings';

export type ListingStatus =
  | 'pending'
  | 'active'
  | 'rejected'
  | 'expired'
  | 'deleted';

export interface MyListing {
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
  status: ListingStatus;
  room_status: RoomStatus;
  expires_at: string | null;
  view_count: number;
  contact_view_count: number;
  created_at: string;
  updated_at: string;
}

export interface ListingFormValues {
  title: string;
  address: string;
  city: string;
  district: string;
  latitude: number;
  longitude: number;
  price: number;
  area: number;
  available_rooms: number;
  amenities: Record<string, boolean>;
  house_rules?: string;
  transport_info?: string;
  electricity_cost?: number;
  water_cost?: number;
}

export interface ListingStats {
  view_count: number;
  contact_view_count: number;
  review_count: number;
}

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  pending: 'Chờ duyệt',
  active: 'Đang hiển thị',
  rejected: 'Bị từ chối',
  expired: 'Hết hạn',
  deleted: 'Đã xóa',
};

export const LISTING_STATUS_CLASS: Record<ListingStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  active: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  expired: 'bg-slate-200 text-slate-600',
  deleted: 'bg-slate-200 text-slate-500',
};

export async function getMyListings(): Promise<MyListing[]> {
  const res = await api.get('/api/listings/my');
  return (res.data ?? []) as MyListing[];
}

export async function createListing(
  values: ListingFormValues,
): Promise<MyListing> {
  const res = await api.post('/api/listings', values);
  return res.data as MyListing;
}

export async function updateListing(
  id: string,
  values: ListingFormValues,
): Promise<MyListing> {
  const res = await api.put(`/api/listings/${id}`, values);
  return res.data as MyListing;
}

export async function deleteListing(id: string): Promise<void> {
  await api.delete(`/api/listings/${id}`);
}

export async function updateRoomStatus(
  id: string,
  room_status: RoomStatus,
): Promise<void> {
  await api.patch(`/api/listings/${id}/status`, { room_status });
}

export async function renewListing(id: string): Promise<void> {
  await api.post(`/api/listings/${id}/renew`);
}

export async function getListingStats(id: string): Promise<ListingStats> {
  const res = await api.get(`/api/listings/${id}/stats`);
  return res.data as ListingStats;
}

/** Upload a single media file (image or video) for a listing. */
export async function uploadMedia(
  listingId: string,
  file: File,
  sortOrder: number,
): Promise<void> {
  const form = new FormData();
  form.append('file', file);
  form.append('listing_id', listingId);
  form.append('sort_order', String(sortOrder));
  await api.post('/api/media/upload', form);
}

/** Returns true when a listing is within 7 days of expiry (renew eligible). */
export function isRenewable(listing: MyListing): boolean {
  if (listing.status !== 'active' || !listing.expires_at) return false;
  const daysLeft =
    (new Date(listing.expires_at).getTime() - Date.now()) /
    (1000 * 60 * 60 * 24);
  return daysLeft < 7;
}
