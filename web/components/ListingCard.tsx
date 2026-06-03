import Link from 'next/link';
import { ListingSearchResult } from '@/lib/listings';
import { AMENITY_LABELS, formatPrice } from '@/lib/constants';

export default function ListingCard({
  listing,
}: {
  listing: ListingSearchResult;
}) {
  const isAvailable = listing.room_status === 'available';

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 transition hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {listing.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={listing.thumbnail_url}
            alt={listing.title}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400">
            <span className="text-sm">Chưa có ảnh</span>
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium ${
            isAvailable
              ? 'bg-green-100 text-green-700'
              : 'bg-slate-200 text-slate-600'
          }`}
        >
          {isAvailable ? 'Còn trống' : 'Đã thuê'}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-brand-600">
          {listing.title}
        </h3>

        <p className="line-clamp-1 text-sm text-slate-500">
          {listing.address}
          {listing.district ? `, ${listing.district}` : ''}
          {listing.city ? `, ${listing.city}` : ''}
        </p>

        <div className="mt-auto flex items-end justify-between pt-2">
          <span className="text-lg font-bold text-brand-600">
            {formatPrice(listing.price)}
            <span className="text-sm font-normal text-slate-500">/tháng</span>
          </span>
          <span className="text-sm text-slate-600">{listing.area} m²</span>
        </div>

        {typeof listing.average_score === 'number' && (
          <div className="flex items-center gap-1 text-sm text-amber-500">
            <span aria-hidden>★</span>
            <span className="font-medium text-slate-700">
              {listing.average_score.toFixed(1)}
            </span>
          </div>
        )}

        {listing.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {listing.amenities.slice(0, 3).map((a) => (
              <span
                key={a}
                className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
              >
                {AMENITY_LABELS[a] ?? a}
              </span>
            ))}
            {listing.amenities.length > 3 && (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                +{listing.amenities.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
