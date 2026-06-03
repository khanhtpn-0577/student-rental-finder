'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import { getApiErrorMessage } from '@/lib/api';
import {
  MyListing,
  deleteListing,
  getMyListings,
  isRenewable,
  LISTING_STATUS_CLASS,
  LISTING_STATUS_LABEL,
  renewListing,
  updateRoomStatus,
} from '@/lib/landlord';
import { formatPrice } from '@/lib/constants';

export default function DashboardListingsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['listings', 'mine-dashboard'],
    queryFn: getMyListings,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['listings', 'mine-dashboard'] });

  const roomStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'available' | 'rented' }) =>
      updateRoomStatus(id, status),
    onSuccess: invalidate,
    onError: (e) => setError(getApiErrorMessage(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteListing(id),
    onSuccess: () => {
      setConfirmDelete(null);
      invalidate();
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  });

  const renewMut = useMutation({
    mutationFn: (id: string) => renewListing(id),
    onSuccess: invalidate,
    onError: (e) => setError(getApiErrorMessage(e)),
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Tin đăng của tôi</h1>
          <Link
            href="/dashboard/listings/new"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + Đăng tin mới
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {isLoading && <p className="text-slate-500">Đang tải...</p>}
        {isError && <p className="text-slate-500">Không tải được danh sách tin.</p>}

        {data && data.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center ring-1 ring-slate-200">
            <p className="text-slate-600">Bạn chưa đăng tin nào.</p>
            <Link
              href="/dashboard/listings/new"
              className="mt-3 inline-block font-medium text-brand-600 hover:underline"
            >
              Đăng tin đầu tiên →
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {data?.map((l) => (
            <ListingRow
              key={l.id}
              listing={l}
              onToggleRoom={(status) =>
                roomStatusMut.mutate({ id: l.id, status })
              }
              onRenew={() => renewMut.mutate(l.id)}
              onAskDelete={() => setConfirmDelete(l.id)}
              busy={roomStatusMut.isPending || renewMut.isPending}
            />
          ))}
        </div>
      </main>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900">Xóa tin trọ?</h3>
            <p className="text-sm text-slate-600">
              Tin sẽ bị ẩn khỏi kết quả tìm kiếm. Bạn có chắc chắn muốn xóa?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                onClick={() => deleteMut.mutate(confirmDelete)}
                disabled={deleteMut.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteMut.isPending ? 'Đang xóa...' : 'Xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ListingRow({
  listing: l,
  onToggleRoom,
  onRenew,
  onAskDelete,
  busy,
}: {
  listing: MyListing;
  onToggleRoom: (status: 'available' | 'rented') => void;
  onRenew: () => void;
  onAskDelete: () => void;
  busy: boolean;
}) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${LISTING_STATUS_CLASS[l.status]}`}
            >
              {LISTING_STATUS_LABEL[l.status]}
            </span>
            <Link
              href={`/listings/${l.id}`}
              className="font-semibold text-slate-900 hover:text-brand-600"
            >
              {l.title}
            </Link>
          </div>
          <p className="text-sm text-slate-500">
            {formatPrice(l.price)}/tháng · {l.area} m² · {l.district}, {l.city}
          </p>
          <p className="text-xs text-slate-400">
            {l.view_count} lượt xem · {l.contact_view_count} lượt xem liên hệ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 13.4 — room status toggle */}
          <select
            value={l.room_status}
            disabled={busy}
            onChange={(e) =>
              onToggleRoom(e.target.value as 'available' | 'rented')
            }
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="available">Còn trống</option>
            <option value="rented">Đã thuê</option>
          </select>

          {/* 13.6 — renew (only when < 7 days) */}
          {isRenewable(l) && (
            <button
              onClick={onRenew}
              disabled={busy}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-60"
            >
              Gia hạn
            </button>
          )}

          <Link
            href={`/dashboard/listings/${l.id}/edit`}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Sửa
          </Link>

          {/* 13.5 — delete with confirm */}
          <button
            onClick={onAskDelete}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Xóa
          </button>
        </div>
      </div>
    </div>
  );
}
