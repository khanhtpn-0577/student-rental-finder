'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/lib/auth-store';

/**
 * Landlord contact card. Contact details are only revealed to authenticated
 * users (Requirement 3.x). The `phone` prop is optional because the listing
 * detail API does not yet expose landlord contact info — when it does, pass it
 * here and the call/copy actions light up.
 */
export default function ContactCard({
  listingId,
  phone,
}: {
  listingId: string;
  phone?: string | null;
}) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setMounted(true), []);
  const isLoggedIn = mounted && !!accessToken;

  const copy = async () => {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
      <h3 className="font-semibold text-slate-900">Liên hệ chủ trọ</h3>

      {!isLoggedIn ? (
        <div className="mt-3 space-y-3">
          <p className="select-none text-lg font-semibold tracking-wide text-slate-300 blur-sm">
            0123 456 789
          </p>
          <p className="text-sm text-slate-500">
            Đăng nhập để xem thông tin liên hệ của chủ trọ.
          </p>
          <Link
            href={`/login?redirect=/listings/${listingId}`}
            className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Đăng nhập để xem
          </Link>
        </div>
      ) : phone ? (
        <div className="mt-3 space-y-3">
          <p className="text-lg font-semibold text-slate-900">{phone}</p>
          <div className="flex gap-2">
            <a
              href={`tel:${phone}`}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Gọi điện
            </a>
            <button
              type="button"
              onClick={copy}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {copied ? 'Đã sao chép' : 'Sao chép số'}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          Chủ trọ chưa cung cấp thông tin liên hệ.
        </p>
      )}
    </div>
  );
}
