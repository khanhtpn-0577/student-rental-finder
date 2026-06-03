'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api';
import { getMyAppointments } from '@/lib/appointments';
import { createReview } from '@/lib/reviews';
import StarRatingInput from '@/components/StarRatingInput';

const CRITERIA = [
  { key: 'cleanliness_score', label: 'Vệ sinh' },
  { key: 'security_score', label: 'An ninh' },
  { key: 'landlord_score', label: 'Chủ trọ' },
  { key: 'location_score', label: 'Vị trí' },
] as const;

const MAX_IMAGES = 5;

export default function ReviewModal({
  listingId,
  open,
  onClose,
}: {
  listingId: string;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const { data: appointments, isLoading: checking } = useQuery({
    queryKey: ['appointments', 'mine'],
    queryFn: getMyAppointments,
    enabled: open,
  });

  const eligible =
    !!appointments &&
    appointments.some(
      (a) => a.listing_id === listingId && a.status === 'completed',
    );

  const [overall, setOverall] = useState(0);
  const [criteria, setCriteria] = useState<Record<string, number>>({});
  const [content, setContent] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (overall < 1) return setError('Vui lòng chọn điểm tổng thể.');
    if (content.trim().length < 20)
      return setError('Nhận xét phải có ít nhất 20 ký tự.');
    if (images.length > MAX_IMAGES)
      return setError(`Tối đa ${MAX_IMAGES} ảnh.`);

    const form = new FormData();
    form.append('listing_id', listingId);
    form.append('overall_score', String(overall));
    form.append('content', content.trim());
    for (const { key } of CRITERIA) {
      if (criteria[key]) form.append(key, String(criteria[key]));
    }
    images.forEach((img) => form.append('files', img));
    if (video) form.append('files', video);

    setSubmitting(true);
    try {
      await createReview(form);
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ['reviews', listingId] });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {checking ? (
          <p className="text-slate-500">Đang kiểm tra điều kiện...</p>
        ) : done ? (
          <div className="space-y-4 text-center">
            <h3 className="text-lg font-semibold text-slate-900">
              Cảm ơn bạn đã đánh giá!
            </h3>
            <button
              onClick={onClose}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Đóng
            </button>
          </div>
        ) : !eligible ? (
          // Requirement 5.2 / Task 12.5
          <div className="space-y-4 text-center">
            <h3 className="text-lg font-semibold text-slate-900">
              Chưa thể đánh giá
            </h3>
            <p className="text-sm text-slate-600">
              Bạn cần đến xem trọ trực tiếp qua tính năng Đặt Lịch Xem Trọ và hoàn
              thành lịch hẹn trước khi có thể gửi đánh giá.
            </p>
            <div className="flex justify-center gap-2">
              <button
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Đóng
              </button>
              <Link
                href="/appointments"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Xem lịch hẹn của tôi
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Viết đánh giá</h3>

            {error && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Điểm tổng thể
              </label>
              <StarRatingInput value={overall} onChange={setOverall} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {CRITERIA.map(({ key, label }) => (
                <div key={key} className="space-y-1">
                  <label className="text-sm text-slate-600">{label}</label>
                  <StarRatingInput
                    size="sm"
                    value={criteria[key] ?? 0}
                    onChange={(v) =>
                      setCriteria((prev) => ({ ...prev, [key]: v }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Nhận xét
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                placeholder="Chia sẻ trải nghiệm của bạn (tối thiểu 20 ký tự)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              />
              <p
                className={`text-right text-xs ${
                  content.trim().length < 20 ? 'text-slate-400' : 'text-green-600'
                }`}
              >
                {content.trim().length}/20
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Ảnh (tối đa {MAX_IMAGES})
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) =>
                  setImages(Array.from(e.target.files ?? []).slice(0, MAX_IMAGES))
                }
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Video (tối đa 1)
              </label>
              <input
                type="file"
                accept="video/mp4,video/quicktime"
                onChange={(e) => setVideo(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
