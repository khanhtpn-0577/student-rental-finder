'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import SearchBar from '@/components/SearchBar';
import ListingCard from '@/components/ListingCard';
import { searchListings } from '@/lib/listings';

export default function Home() {
  const router = useRouter();

  const goSearch = (q: string) => {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    router.push(`/search${query}`);
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['listings', 'latest'],
    queryFn: () => searchListings({ sortBy: 'newest', limit: 8 }),
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />

      <section className="bg-gradient-to-b from-brand-50 to-slate-50 px-4 py-16">
        <div className="mx-auto max-w-3xl space-y-6 text-center">
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            Tìm phòng trọ phù hợp cho sinh viên
          </h1>
          <p className="text-lg text-slate-600">
            Thông tin chuẩn hóa, hình ảnh thực tế, đánh giá từ người từng ở — tất
            cả trong một nơi.
          </p>
          <div className="mx-auto max-w-xl">
            <SearchBar onSearch={goSearch} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-900">Tin mới nhất</h2>
          <Link
            href="/search"
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            Xem tất cả →
          </Link>
        </div>

        {isLoading && <GridSkeleton />}

        {isError && (
          <p className="text-slate-500">
            Không tải được danh sách tin trọ. Vui lòng thử lại sau.
          </p>
        )}

        {data && data.listings.length === 0 && (
          <p className="text-slate-500">Chưa có tin trọ nào.</p>
        )}

        {data && data.listings.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.listings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="h-72 animate-pulse rounded-xl bg-slate-200/60"
        />
      ))}
    </div>
  );
}
