import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuthUser } from './types';
import { deleteCookie, setCookie } from './cookies';

const ACCESS_COOKIE = 'access_token';
// The access token itself lives ~15 min, but we keep the cookie marker around
// for the lifetime of the refresh token (7 days); the API client refreshes
// the access token transparently on 401.
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  setAuth: (payload: {
    user: AuthUser;
    accessToken: string;
    refreshToken: string;
  }) => void;
  setAccessToken: (token: string) => void;
  clear: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,

      setAuth: ({ user, accessToken, refreshToken }) => {
        setCookie(ACCESS_COOKIE, accessToken, COOKIE_MAX_AGE);
        set({ user, accessToken, refreshToken });
      },

      setAccessToken: (token) => {
        setCookie(ACCESS_COOKIE, token, COOKIE_MAX_AGE);
        set({ accessToken: token });
      },

      clear: () => {
        deleteCookie(ACCESS_COOKIE);
        set({ user: null, accessToken: null, refreshToken: null });
      },

      isAuthenticated: () => !!get().accessToken,
    }),
    { name: 'srf-auth' },
  ),
);
