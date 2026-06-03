'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getApiErrorMessage } from '@/lib/api';
import { resetPasswordSchema, ResetPasswordInput } from '@/lib/validation';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    setServerError(null);
    try {
      await api.post('/api/auth/reset-password', {
        token,
        new_password: values.new_password,
      });
      setDone(true);
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Liên kết không hợp lệ
        </h1>
        <p className="text-slate-600">
          Liên kết đặt lại mật khẩu thiếu mã thông báo hoặc đã hết hạn.
        </p>
        <Link
          href="/forgot-password"
          className="inline-block font-medium text-brand-600 hover:underline"
        >
          Yêu cầu liên kết mới
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Đặt lại mật khẩu thành công
        </h1>
        <p className="text-slate-600">
          Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.
        </p>
        <Link
          href="/login"
          className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Đặt lại mật khẩu</h1>

      {serverError && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1">
          <label className="text-sm font-medium text-slate-700">
            Mật khẩu mới
          </label>
          <input
            type="password"
            autoComplete="new-password"
            className={inputCls(!!errors.new_password)}
            {...register('new_password')}
          />
          {errors.new_password && (
            <p className="text-sm text-red-600">{errors.new_password.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-slate-700">
            Xác nhận mật khẩu
          </label>
          <input
            type="password"
            autoComplete="new-password"
            className={inputCls(!!errors.confirm_password)}
            {...register('confirm_password')}
          />
          {errors.confirm_password && (
            <p className="text-sm text-red-600">
              {errors.confirm_password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {isSubmitting ? 'Đang xử lý...' : 'Đặt lại mật khẩu'}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="text-center text-slate-500">Đang tải...</p>}>
      <ResetPasswordForm />
    </Suspense>
  );
}

function inputCls(hasError: boolean): string {
  return `w-full rounded-lg border px-3 py-2 text-slate-900 outline-none transition focus:ring-2 focus:ring-brand-500 ${
    hasError ? 'border-red-400' : 'border-slate-300'
  }`;
}
