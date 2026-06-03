'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import { getApiErrorMessage } from '@/lib/api';
import {
  Appointment,
  confirmAppointment,
  getLandlordAppointments,
  rejectAppointment,
  STATUS_CLASS,
  STATUS_LABEL,
} from '@/lib/appointments';

export default function LandlordAppointmentsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['appointments', 'landlord'],
    queryFn: getLandlordAppointments,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['appointments', 'landlord'] });

  const confirmMut = useMutation({
    mutationFn: (id: string) => confirmAppointment(id),
    onSuccess: invalidate,
    onError: (e) => setError(getApiErrorMessage(e)),
  });
  const rejectMut = useMutation({
    mutationFn: (id: string) => rejectAppointment(id),
    onSuccess: invalidate,
    onError: (e) => setError(getApiErrorMessage(e)),
  });

  const busy = confirmMut.isPending || rejectMut.isPending;

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">
          Lịch hẹn xem trọ
        </h1>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {isLoading && <p className="text-slate-500">Đang tải...</p>}
        {isError && <p className="text-slate-500">Không tải được lịch hẹn.</p>}

        {data && data.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center text-slate-600 ring-1 ring-slate-200">
            Chưa có lịch hẹn nào cho tin trọ của bạn.
          </div>
        )}

        <div className="space-y-3">
          {data?.map((a) => (
            <Row
              key={a.id}
              appointment={a}
              onConfirm={() => confirmMut.mutate(a.id)}
              onReject={() => rejectMut.mutate(a.id)}
              busy={busy}
            />
          ))}
        </div>
      </main>
    </div>
  );
}

function Row({
  appointment: a,
  onConfirm,
  onReject,
  busy,
}: {
  appointment: Appointment;
  onConfirm: () => void;
  onReject: () => void;
  busy: boolean;
}) {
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
          {new Date(a.scheduled_at).toLocaleString('vi-VN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </p>
        {a.student && (
          <div className="mt-1 text-sm text-slate-600 space-y-0.5">
            <p><span className="font-medium">Sinh viên:</span> {a.student.full_name}</p>
            <p><span className="font-medium">Email:</span> {a.student.email}</p>
            {a.student.phone && <p><span className="font-medium">SĐT:</span> {a.student.phone}</p>}
          </div>
        )}
      </div>

      {a.status === 'pending' && (
        <div className="flex gap-2">
          <button
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60"
          >
            Xác nhận
          </button>
          <button
            onClick={onReject}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            Từ chối
          </button>
        </div>
      )}
    </div>
  );
}
