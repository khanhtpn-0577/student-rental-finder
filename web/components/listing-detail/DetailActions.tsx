'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import BookingModal from './BookingModal';
import ReviewModal from './ReviewModal';

/**
 * The "Đặt lịch xem trọ" and "Viết đánh giá" actions, with client-side
 * condition checks (Requirement: only authenticated students can book; a
 * review requires a completed viewing).
 */
export default function DetailActions({ listingId }: { listingId: string }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isLoggedIn = mounted && !!accessToken;
  const isStudent = mounted && user?.role === 'student';

  const [showBooking, setShowBooking] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const requireLogin = () => {
    router.push(`/login?redirect=/listings/${listingId}`);
  };

  const onBook = () => {
    if (!isLoggedIn) return requireLogin();
    setShowBooking(true);
  };

  const onReview = () => {
    if (!isLoggedIn) return requireLogin();
    setShowReview(true);
  };

  // Landlords don't book viewings or review listings.
  const showStudentActions = !mounted || isStudent || !isLoggedIn;

  return (
    <div className="space-y-3">
      {showStudentActions && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onBook}
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700"
          >
            Đặt lịch xem trọ
          </button>
          <button
            type="button"
            onClick={onReview}
            className="w-full rounded-lg border border-brand-600 px-4 py-2.5 font-medium text-brand-600 transition hover:bg-brand-50"
          >
            Viết đánh giá
          </button>
        </div>
      )}

      <BookingModal
        listingId={listingId}
        open={showBooking}
        onClose={() => setShowBooking(false)}
      />
      <ReviewModal
        listingId={listingId}
        open={showReview}
        onClose={() => setShowReview(false)}
      />
    </div>
  );
}
