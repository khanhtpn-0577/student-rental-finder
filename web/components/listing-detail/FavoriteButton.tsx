'use client';

import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import {
  addFavorite,
  getMyFavoriteIds,
  removeFavorite,
} from '@/lib/listing-detail';

export default function FavoriteButton({ listingId }: { listingId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isLoggedIn = mounted && !!accessToken;

  const { data: favoriteIds } = useQuery({
    queryKey: ['favorites', 'mine'],
    queryFn: getMyFavoriteIds,
    enabled: isLoggedIn,
  });

  const isFavorited = (favoriteIds ?? []).includes(listingId);

  const mutation = useMutation({
    mutationFn: () =>
      isFavorited ? removeFavorite(listingId) : addFavorite(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites', 'mine'] });
    },
  });

  const onClick = () => {
    if (!isLoggedIn) {
      router.push(`/login?redirect=/listings/${listingId}`);
      return;
    }
    mutation.mutate();
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={mutation.isPending}
      className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition disabled:opacity-60 ${
        isFavorited
          ? 'border-red-200 bg-red-50 text-red-600'
          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
      }`}
    >
      <span aria-hidden>{isFavorited ? '♥' : '♡'}</span>
      {isFavorited ? 'Đã lưu' : 'Lưu yêu thích'}
    </button>
  );
}
