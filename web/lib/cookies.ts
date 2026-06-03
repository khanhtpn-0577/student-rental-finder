/**
 * Minimal client-side cookie helpers. We mirror the access token into a cookie
 * so the Next.js middleware (which runs on the server and cannot read
 * localStorage / the Zustand store) can gate protected routes.
 */
export function setCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${encodeURIComponent(
    value,
  )}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}
