import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SiteHeader from '@/components/SiteHeader';
import Gallery from '@/components/listing-detail/Gallery';
import ListingMap from '@/components/listing-detail/ListingMap';
import FavoriteButton from '@/components/listing-detail/FavoriteButton';
import ContactCard from '@/components/listing-detail/ContactCard';
import ReviewsSection from '@/components/listing-detail/ReviewsSection';
import DetailActions from '@/components/listing-detail/DetailActions';
import {
  amenityKeys,
  getListingDetail,
  ListingDetail,
} from '@/lib/listing-detail';
import { AMENITY_LABELS, formatPrice } from '@/lib/constants';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const listing = await getListingDetail(params.id);
  if (!listing) return { title: 'Không tìm thấy tin trọ' };
  return {
    title: `${listing.title} — Student Rental Finder`,
    description: `${listing.title} tại ${listing.address}, ${listing.district}, ${listing.city}. Giá ${formatPrice(
      listing.price,
    )}/tháng, diện tích ${listing.area} m².`,
  };
}

export default async function ListingDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const listing = await getListingDetail(params.id);
  if (!listing) notFound();

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
          {/* Main column */}
          <div className="space-y-8">
            <Gallery media={listing.media ?? []} />

            <div className="space-y-2">
              <RoomStatusBadge status={listing.room_status} />
              <h1 className="text-2xl font-bold text-slate-900">
                {listing.title}
              </h1>
              <p className="text-slate-600">
                {listing.address}, {listing.district}, {listing.city}
              </p>
              <p className="text-sm text-slate-400">
                Đăng ngày{' '}
                {new Date(listing.created_at).toLocaleDateString('vi-VN')} · Cập
                nhật {new Date(listing.updated_at).toLocaleDateString('vi-VN')}
              </p>
            </div>

            <InfoGrid listing={listing} />

            <Amenities listing={listing} />

            {(listing.house_rules || listing.transport_info) && (
              <div className="space-y-4">
                {listing.house_rules && (
                  <Section title="Nội quy nhà trọ">
                    <p className="whitespace-pre-line text-sm text-slate-600">
                      {listing.house_rules}
                    </p>
                  </Section>
                )}
                {listing.transport_info && (
                  <Section title="Giao thông gần nhất">
                    <p className="whitespace-pre-line text-sm text-slate-600">
                      {listing.transport_info}
                    </p>
                  </Section>
                )}
              </div>
            )}

            <Section title="Vị trí">
              <ListingMap
                lat={listing.latitude}
                lng={listing.longitude}
                title={listing.title}
              />
            </Section>

            <ReviewsSection listingId={listing.id} ownerId={listing.landlord_id} />
          </div>

          {/* Sticky sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="space-y-4 rounded-xl bg-white p-5 ring-1 ring-slate-200">
              <div>
                <p className="text-2xl font-bold text-brand-600">
                  {formatPrice(listing.price)}
                  <span className="text-base font-normal text-slate-500">
                    /tháng
                  </span>
                </p>
                <p className="text-sm text-slate-500">
                  {listing.area} m² · {listing.available_rooms} phòng trống
                </p>
              </div>
              <FavoriteButton listingId={listing.id} />
              <DetailActions listingId={listing.id} />
            </div>

            <ContactCard listingId={listing.id} />
          </aside>
        </div>
      </main>
    </div>
  );
}

function RoomStatusBadge({ status }: { status: string }) {
  const available = status === 'available';
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
        available
          ? 'bg-green-100 text-green-700'
          : 'bg-slate-200 text-slate-600'
      }`}
    >
      {available ? '● Còn trống' : '● Đã thuê'}
    </span>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function InfoGrid({ listing }: { listing: ListingDetail }) {
  const items: { label: string; value: string }[] = [
    { label: 'Giá thuê', value: `${formatPrice(listing.price)}/tháng` },
    { label: 'Diện tích', value: `${listing.area} m²` },
    { label: 'Phòng trống', value: String(listing.available_rooms) },
  ];
  if (listing.electricity_cost != null)
    items.push({
      label: 'Tiền điện',
      value: `${formatPrice(listing.electricity_cost)}`,
    });
  if (listing.water_cost != null)
    items.push({
      label: 'Tiền nước',
      value: `${formatPrice(listing.water_cost)}`,
    });

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-xs text-slate-500">{it.label}</p>
          <p className="mt-1 font-semibold text-slate-900">{it.value}</p>
        </div>
      ))}
    </div>
  );
}

function Amenities({ listing }: { listing: ListingDetail }) {
  const keys = amenityKeys(listing.amenities);
  if (keys.length === 0) return null;
  return (
    <Section title="Tiện ích">
      <div className="flex flex-wrap gap-2">
        {keys.map((k) => (
          <span
            key={k}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700"
          >
            {AMENITY_LABELS[k] ?? k}
          </span>
        ))}
      </div>
    </Section>
  );
}
