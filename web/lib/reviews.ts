import { api } from './api';

export interface ReviewReply {
  id: string;
  content: string;
  created_at: string;
}

export interface Review {
  id: string;
  student_id: string;
  overall_score: number;
  cleanliness_score: number | null;
  security_score: number | null;
  landlord_score: number | null;
  location_score: number | null;
  content: string;
  created_at: string;
  reply?: ReviewReply | null;
}

export interface ListingReviews {
  averageScore: number;
  totalReviews: number;
  reviews: Review[];
}

export async function getListingReviews(
  listingId: string,
): Promise<ListingReviews> {
  const res = await api.get(`/api/reviews/listing/${listingId}`);
  return res.data as ListingReviews;
}

/**
 * Create a review. `form` is multipart/form-data containing listing_id,
 * overall_score, content, optional criteria scores, and image/video files.
 * The browser sets the multipart boundary automatically for FormData.
 */
export async function createReview(form: FormData): Promise<void> {
  await api.post('/api/reviews', form);
}

export async function reportReview(
  reviewId: string,
  reason: string,
): Promise<void> {
  await api.post(`/api/reviews/${reviewId}/report`, { reason });
}

/** Landlord replies to a review (once per review). */
export async function replyToReview(
  reviewId: string,
  content: string,
): Promise<void> {
  await api.post(`/api/reviews/${reviewId}/reply`, { content });
}
