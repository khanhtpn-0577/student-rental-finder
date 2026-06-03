'use client';

import { useQuery } from '@tanstack/react-query';
import { getListingReviews, Review } from '@/lib/reviews';
import { useAuthStore } from '@/lib/auth-store';
import ReportReviewButton from './ReportReviewButton';
import ReplyReviewButton from './ReplyReviewButton';

function Stars({ score }: { score: number }) {
  const full = Math.round(score);
  return (
    <span className="text-amber-500" aria-label={`${score} sao`}>
      {'★'.repeat(full)}
      <span className="text-slate-300">{'★'.repeat(Math.max(0, 5 - full))}</span>
    </span>
  );
}

const CRITERIA: { key: keyof Review; label: string }[] = [
  { key: 'cleanliness_score', label: 'Vệ sinh' },
  { key: 'security_score', label: 'An ninh' },
  { key: 'landlord_score', label: 'Chủ trọ' },
  { key: 'location_score', label: 'Vị trí' },
];

export default function ReviewsSection({
  listingId,
  ownerId,
}: {
  listingId: string;
  ownerId?: string;
}) {
  const currentUser = useAuthStore((s) => s.user);
  const isOwner = !!ownerId && currentUser?.id === ownerId;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['reviews', listingId],
    queryFn: () => getListingReviews(listingId),
  });

  return (
    <section id="reviews" className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-slate-900">Đánh giá</h2>
        {data && data.totalReviews > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <Stars score={data.averageScore} />
            <span className="font-semibold text-slate-900">
              {data.averageScore.toFixed(1)}
            </span>
            <span className="text-slate-500">({data.totalReviews} đánh giá)</span>
          </div>
        )}
      </div>

      {isLoading && <p className="text-slate-500">Đang tải đánh giá...</p>}
      {isError && (
        <p className="text-sm text-slate-500">Không tải được đánh giá.</p>
      )}

      {data && data.reviews.length === 0 && (
        <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          Chưa có đánh giá nào cho tin trọ này.
        </p>
      )}

      <div className="space-y-4">
        {data?.reviews.map((r) => (
          <article
            key={r.id}
            className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200"
          >
            <div className="flex items-center justify-between">
              <Stars score={r.overall_score} />
              <div className="flex items-center gap-3">
                <time className="text-xs text-slate-400">
                  {new Date(r.created_at).toLocaleDateString('vi-VN')}
                </time>
                <ReportReviewButton reviewId={r.id} />
              </div>
            </div>

            <p className="whitespace-pre-line text-sm text-slate-700">
              {r.content}
            </p>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              {CRITERIA.map(({ key, label }) => {
                const v = r[key] as number | null;
                if (v == null) return null;
                return (
                  <span key={label}>
                    {label}: <span className="font-medium text-slate-700">{v}/5</span>
                  </span>
                );
              })}
            </div>

            {r.reply ? (
              <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm">
                <p className="font-medium text-slate-700">Phản hồi từ chủ trọ:</p>
                <p className="text-slate-600">{r.reply.content}</p>
              </div>
            ) : (
              isOwner && (
                <ReplyReviewButton reviewId={r.id} listingId={listingId} />
              )
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
