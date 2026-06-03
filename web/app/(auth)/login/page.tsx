'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { loginSchema, LoginInput } from '@/lib/validation';
import { AuthUser } from '@/lib/types';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const res = await api.post('/api/auth/login', values);
      const { access_token, refresh_token, user } = res.data as {
        access_token: string;
        refresh_token: string;
        user: AuthUser;
      };
      setAuth({ user, accessToken: access_token, refreshToken: refresh_token });

      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (err) {
      // A locked account returns 403 with a message that includes the
      // remaining wait time, e.g. "Tài khoản bị khóa. Vui lòng thử lại sau 12 phút."
      setServerError(getApiErrorMessage(err, 'Email hoặc mật khẩu không đúng.'));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Đăng nhập</h1>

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
            className={inputCls(!!errors.email)}
            {...register('email')}
          />
          {errors.email && (
            <p className="text-sm text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700">
              Mật khẩu
            </label>
            <Link
              href="/forgot-password"
              className="text-sm text-brand-600 hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <input
            type="password"
            autoComplete="current-password"
            className={inputCls(!!errors.password)}
            {...register('password')}
          />
          {errors.password && (
            <p className="text-sm text-red-600">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      <p className="text-center text-sm text-slate-600">
        Chưa có tài khoản?{' '}
        <Link
          href="/register"
          className="font-medium text-brand-600 hover:underline"
        >
          Đăng ký
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="text-center text-slate-500">Đang tải...</p>}>
      <LoginForm />
    </Suspense>
  );
}

function inputCls(hasError: boolean): string {
  return `w-full rounded-lg border px-3 py-2 text-slate-900 outline-none transition focus:ring-2 focus:ring-brand-500 ${
    hasError ? 'border-red-400' : 'border-slate-300'
  }`;
}
