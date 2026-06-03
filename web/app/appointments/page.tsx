'use client';

import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import SiteHeader from '@/components/SiteHeader';
import { getApiErrorMessage } from '@/lib/api';
import {
  Appointment,
  canCancel,
  cancelAppointment,
  getMyAppointments,
  STATUS_CLASS,
  STATUS_LABEL,
} from '@/lib/appointments';

export default function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['appointments', 'mine'],
    queryFn: getMyAppointments,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelAppointment(id),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['appointments', 'mine'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">
          Lịch hẹn của tôi
        </h1>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {isLoading && <p className="text-slate-500">Đang tải...</p>}
        {isError && (
          <p className="text-slate-500">Không tải được danh sách lịch hẹn.</p>
        )}

        {data && data.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center ring-1 ring-slate-200">
            <p className="text-slate-600">Bạn chưa có lịch hẹn nào.</p>
            <Link
              href="/search"
              className="mt-3 inline-block font-medium text-brand-600 hover:underline"
            >
              Tìm phòng để đặt lịch xem →
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {data?.map((a) => (
            <AppointmentRow
              key={a.id}
              appointment={a}
              onCancel={() => cancelMutation.mutate(a.id)}
              cancelling={cancelMutation.isPending}
            />
          ))}
        </div>
      </main>
    </div>
  );
}

function AppointmentRow({
  appointment: a,
  onCancel,
  cancelling,
}: {
  appointment: Appointment;
  onCancel: () => void;
  cancelling: boolean;
}) {
  const cancellable = canCancel(a);
  const isActive = a.status === 'pending' || a.status === 'confirmed';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_CLASS[a.status]}`}
          >
            {STATUS_LABEL[a.status]}
          </span>
          <Link
            href={`/listings/${a.listing_id}`}
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            Xem tin trọ →
          </Link>
        </div>
        <p className="text-sm text-slate-700">
          Lịch hẹn:{' '}
          <span className="font-medium">
            {new Date(a.scheduled_at).toLocaleString('vi-VN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </span>
        </p>
      </div>

      {isActive && (
        <div className="text-right">
          <button
            type="button"
            onClick={onCancel}
            disabled={!cancellable || cancelling}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hủy lịch
          </button>
          {!cancellable && (
            <p className="mt-1 text-xs text-slate-400">
              Chỉ hủy được trước ≥ 2 tiếng
            </p>
          )}
        </div>
      )}
    </div>
  );
}
