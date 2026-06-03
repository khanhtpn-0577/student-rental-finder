'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api, getApiErrorMessage } from '@/lib/api';

type Status = 'verifying' | 'success' | 'error' | 'missing';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState<string>('');
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;

    api
      .get(`/api/auth/verify-email/${encodeURIComponent(token)}`)
      .then((res) => {
        setStatus('success');
        setMessage(res.data?.message ?? 'Xác thực email thành công.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(
          getApiErrorMessage(
            err,
            'Liên kết xác thực không hợp lệ hoặc đã hết hạn.',
          ),
        );
      });
  }, [token]);

  if (status === 'missing') {
    return (
      <Result
        title="Liên kết không hợp lệ"
        body="Liên kết xác thực thiếu mã thông báo."
      />
    );
  }

  if (status === 'verifying') {
    return (
      <Result title="Đang xác thực..." body="Vui lòng đợi trong giây lát." />
    );
  }

  if (status === 'success') {
    return (
      <Result title="Xác thực thành công!" body={message}>
        <Link
          href="/login"
          className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
        >
          Đăng nhập
        </Link>
      </Result>
    );
  }

  return (
    <Result title="Xác thực thất bại" body={message}>
      <Link
        href="/login"
        className="inline-block font-medium text-brand-600 hover:underline"
      >
        Quay lại đăng nhập
      </Link>
    </Result>
  );
}

function Result({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
      <p className="text-slate-600">{body}</p>
      {children}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<p className="text-center text-slate-500">Đang tải...</p>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
