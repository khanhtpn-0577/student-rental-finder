'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import SiteHeader from '@/components/SiteHeader';
import ListingForm from '@/components/dashboard/ListingForm';
import { getApiErrorMessage } from '@/lib/api';
import { ListingFormValues, updateListing } from '@/lib/landlord';
import { amenityKeys, getListingDetail } from '@/lib/listing-detail';

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: listing, isLoading } = useQuery({
    queryKey: ['listing-detail', id],
    queryFn: () => getListingDetail(id),
    enabled: !!id,
  });

  const onSubmit = async (values: ListingFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      await updateListing(id, values);
      router.push('/dashboard/listings');
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">
          Chỉnh sửa tin trọ
        </h1>
        <p className="mb-6 text-sm text-slate-500">
          Cập nhật nội dung sẽ chuyển tin về trạng thái “Chờ duyệt”.
        </p>

        {isLoading && <p className="text-slate-500">Đang tải...</p>}
        {!isLoading && !listing && (
          <p className="text-slate-500">Không tìm thấy tin trọ.</p>
        )}

        {listing && (
          <ListingForm
            submitting={submitting}
            submitLabel="Lưu thay đổi"
            error={error}
            defaultValues={{
              title: listing.title,
              address: listing.address,
              city: listing.city,
              district: listing.district,
              latitude: listing.latitude,
              longitude: listing.longitude,
              price: listing.price,
              area: listing.area,
              available_rooms: listing.available_rooms,
              amenities: Object.fromEntries(
                amenityKeys(listing.amenities).map((k) => [k, true]),
              ),
              house_rules: listing.house_rules ?? undefined,
              transport_info: listing.transport_info ?? undefined,
              electricity_cost: listing.electricity_cost ?? undefined,
              water_cost: listing.water_cost ?? undefined,
            }}
            onSubmit={onSubmit}
          />
        )}
      </main>
    </div>
  );
}
