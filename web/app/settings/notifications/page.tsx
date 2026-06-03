'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import { getApiErrorMessage } from '@/lib/api';
import {
  getNotificationSettings,
  updateNotificationSettings,
  NotificationSettingsInput,
} from '@/lib/notifications';

const TOGGLES: { key: keyof NotificationSettingsInput; label: string; desc: string }[] = [
  {
    key: 'listing_approved',
    label: 'Tin trọ được duyệt / từ chối',
    desc: 'Nhận thông báo khi tin trọ của bạn được phê duyệt hoặc bị từ chối.',
  },
  {
    key: 'listing_expiry',
    label: 'Tin trọ sắp hết hạn',
    desc: 'Nhắc nhở khi tin trọ của bạn còn 7 ngày trước khi hết hạn.',
  },
  {
    key: 'appointment_updates',
    label: 'Cập nhật lịch hẹn',
    desc: 'Thông báo khi có lịch hẹn mới, được xác nhận, từ chối hoặc nhắc nhở.',
  },
  {
    key: 'favorite_status_change',
    label: 'Tin đã lưu đổi trạng thái',
    desc: 'Thông báo khi tin trọ bạn đã lưu thay đổi trạng thái phòng.',
  },
];

export default function NotificationSettingsPage() {
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['notification-settings'],
    queryFn: getNotificationSettings,
  });

  useEffect(() => {
    if (data) {
      setValues({
        listing_approved: data.listing_approved,
        listing_expiry: data.listing_expiry,
        appointment_updates: data.appointment_updates,
        favorite_status_change: data.favorite_status_change,
      });
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: (input: NotificationSettingsInput) =>
      updateNotificationSettings(input),
    onSuccess: () => {
      setSaved(true);
      setError(null);
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  });

  const toggle = (key: string) => {
    const next = { ...values, [key]: !values[key] };
    setValues(next);
    mutation.mutate(next as NotificationSettingsInput);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">
          Cài đặt thông báo
        </h1>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {saved && (
          <div className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            Đã lưu cài đặt.
          </div>
        )}

        {isLoading && <p className="text-slate-500">Đang tải...</p>}
        {isError && <p className="text-slate-500">Không tải được cài đặt.</p>}

        {data && (
          <div className="divide-y divide-slate-100 rounded-xl bg-white ring-1 ring-slate-200">
            {TOGGLES.map((t) => (
              <div
                key={t.key}
                className="flex items-center justify-between gap-4 p-4"
              >
                <div>
                  <p className="font-medium text-slate-900">{t.label}</p>
                  <p className="text-sm text-slate-500">{t.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!!values[t.key]}
                  onClick={() => toggle(t.key)}
                  className={`relative h-6 w-11 flex-shrink-0 rounded-full transition ${
                    values[t.key] ? 'bg-brand-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                      values[t.key] ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
