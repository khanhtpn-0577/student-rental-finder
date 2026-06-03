'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getApiErrorMessage } from '@/lib/api';
import { forgotPasswordSchema, ForgotPasswordInput } from '@/lib/validation';

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setServerError(null);
    try {
      await api.post('/api/auth/forgot-password', values);
      setSent(true);
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Kiểm tra email</h1>
        <p className="text-slate-600">
          Nếu email tồn tại trong hệ thống, bạn sẽ nhận được liên kết đặt lại mật
          khẩu trong vài phút. Liên kết có hiệu lực trong 30 phút.
        </p>
        <Link
          href="/login"
          className="inline-block font-medium text-brand-600 hover:underline"
        >
          Quay lại đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-slate-900">Quên mật khẩu</h1>
        <p className="text-sm text-slate-600">
          Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.
        </p>
      </div>

      {serverError && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1">
          <label className="text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            autoComplete="email"
            className={`w-full rounded-lg border px-3 py-2 text-slate-900 outline-none transition focus:ring-2 focus:ring-brand-500 ${
              errors.email ? 'border-red-400' : 'border-slate-300'
            }`}
            {...register('email')}
          />
          {errors.email && (
            <p className="text-sm text-red-600">{errors.email.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {isSubmitting ? 'Đang gửi...' : 'Gửi liên kết'}
        </button>
      </form>

      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}
