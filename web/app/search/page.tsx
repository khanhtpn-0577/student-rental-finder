'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import SearchBar from '@/components/SearchBar';
import SortSelect from '@/components/SortSelect';
import FilterSidebar, { FilterValue } from '@/components/FilterSidebar';
import ListingCard from '@/components/ListingCard';
import Pagination from '@/components/Pagination';
import { searchListings, RoomStatus, SortBy, SearchParams } from '@/lib/listings';

function numOrUndef(v: string | null): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
}

function SearchInner() {
  const router = useRouter();
  const sp = useSearchParams();

  const params: SearchParams = {
    q: sp.get('q') ?? undefined,
    minPrice: numOrUndef(sp.get('minPrice')),
    maxPrice: numOrUndef(sp.get('maxPrice')),
    city: sp.get('city') ?? undefined,
    district: sp.get('district') ?? undefined,
    minArea: numOrUndef(sp.get('minArea')),
    amenities: sp.get('amenities') ? sp.get('amenities')!.split(',') : [],
    roomStatus: (sp.get('roomStatus') as RoomStatus) || undefined,
    sortBy: (sp.get('sortBy') as SortBy) || 'newest',
    page: numOrUndef(sp.get('page')) ?? 1,
  };

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['listings', 'search', sp.toString()],
    queryFn: () => searchListings(params),
    placeholderData: keepPreviousData,
  });

  function updateUrl(next: Record<string, string | undefined>) {
    const usp = new URLSearchParams(sp.toString());
    Object.entries(next).forEach(([k, v]) => {
      if (v === undefined || v === '') usp.delete(k);
      else usp.set(k, v);
    });
    router.push(`/search?${usp.toString()}`);
  }

  const onKeyword = (q: string) => updateUrl({ q: q || undefined, page: undefined });
  const onSort = (sortBy: SortBy) => updateUrl({ sortBy, page: undefined });

  const onApplyFilters = (f: FilterValue) =>
    updateUrl({
      minPrice: f.minPrice?.toString(),
      maxPrice: f.maxPrice?.toString(),
      city: f.city,
      district: f.district,
      minArea: f.minArea?.toString(),
      amenities: f.amenities.length ? f.amenities.join(',') : undefined,
      roomStatus: f.roomStatus,
      page: undefined,
    });

  const onResetFilters = () =>
    updateUrl({
      minPrice: undefined,
      maxPrice: undefined,
      city: undefined,
      district: undefined,
      minArea: undefined,
      amenities: undefined,
      roomStatus: undefined,
      page: undefined,
    });

  const onPageChange = (p: number) => {
    updateUrl({ page: p > 1 ? String(p) : undefined });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filterInitial: FilterValue = {
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    city: params.city,
    district: params.district,
    minArea: params.minArea,
    amenities: params.amenities ?? [],
    roomStatus: params.roomStatus,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />

      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 max-w-2xl">
          <SearchBar
            initialValue={params.q ?? ''}
            onSearch={onKeyword}
            onDebouncedChange={onKeyword}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          <FilterSidebar
            initial={filterInitial}
            onApply={onApplyFilters}
            onReset={onResetFilters}
          />

          <main>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                {isLoading
                  ? 'Đang tìm kiếm...'
                  : data
                    ? `Tìm thấy ${data.total} kết quả`
                    : ''}
                {isFetching && !isLoading && (
                  <span className="ml-2 text-slate-400">(đang cập nhật...)</span>
                )}
              </p>
              <SortSelect value={params.sortBy ?? 'newest'} onChange={onSort} />
            </div>

            {isLoading && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-xl bg-slate-200/60"
                  />
                ))}
              </div>
            )}

            {isError && (
              <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                Đã có lỗi khi tìm kiếm. Vui lòng thử lại sau.
              </p>
            )}

            {data && data.listings.length === 0 && (
              <div className="rounded-xl bg-white p-10 text-center ring-1 ring-slate-200">
                <p className="text-lg font-medium text-slate-900">
                  Không tìm thấy kết quả phù hợp
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Hãy thử nới rộng khoảng giá, bỏ bớt tiện ích hoặc đổi khu vực.
                </p>
                <button
                  onClick={onResetFilters}
                  className="mt-4 rounded-lg border border-brand-600 px-4 py-2 text-sm font-medium text-brand-600 hover:bg-brand-50"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}

            {data && data.listings.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {data.listings.map((l) => (
                    <ListingCard key={l.id} listing={l} />
                  ))}
                </div>
                <div className="mt-8">
                  <Pagination
                    page={data.page}
                    totalPages={data.totalPages}
                    onChange={onPageChange}
                  />
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-slate-500">
          Đang tải...
        </div>
      }
    >
      <SearchInner />
    </Suspense>
  );
}
