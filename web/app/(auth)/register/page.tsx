'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getApiErrorMessage } from '@/lib/api';
import { registerSchema, RegisterInput } from '@/lib/validation';

export default function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'student' },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      await api.post('/api/auth/register', {
        email: values.email,
        password: values.password,
        full_name: values.full_name,
        phone: values.phone || undefined,
        role: values.role,
      });
      setSuccess(true);
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  if (success) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Đăng ký thành công!
        </h1>
        <p className="text-slate-600">
          Chúng tôi đã gửi một email xác nhận đến hộp thư của bạn. Vui lòng kiểm
          tra và nhấn vào liên kết để kích hoạt tài khoản.
        </p>
        <Link
          href="/login"
          className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
        >
          Đến trang đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Tạo tài khoản</h1>

      {serverError && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Họ và tên" error={errors.full_name?.message}>
          <input
            type="text"
            autoComplete="name"
            className={inputCls(!!errors.full_name)}
            {...register('full_name')}
          />
        </Field>

        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            className={inputCls(!!errors.email)}
            {...register('email')}
          />
        </Field>

        <Field label="Số điện thoại" error={errors.phone?.message}>
          <input
            type="tel"
            autoComplete="tel"
            className={inputCls(!!errors.phone)}
            {...register('phone')}
          />
        </Field>

        <Field label="Mật khẩu" error={errors.password?.message}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputCls(!!errors.password)}
            {...register('password')}
          />
        </Field>

        <fieldset className="space-y-1">
          <legend className="text-sm font-medium text-slate-700">Vai trò</legend>
          <div className="flex gap-3">
            <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" value="student" {...register('role')} />
              Sinh viên
            </label>
            <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" value="landlord" {...register('role')} />
              Chủ trọ
            </label>
          </div>
          {errors.role && (
            <p className="text-sm text-red-600">{errors.role.message}</p>
          )}
        </fieldset>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {isSubmitting ? 'Đang xử lý...' : 'Đăng ký'}
        </button>
      </form>

      <p className="text-center text-sm text-slate-600">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-slate-700">{label}</label>
      {children}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function inputCls(hasError: boolean): string {
  return `w-full rounded-lg border px-3 py-2 text-slate-900 outline-none transition focus:ring-2 focus:ring-brand-500 ${
    hasError ? 'border-red-400' : 'border-slate-300'
  }`;
}
