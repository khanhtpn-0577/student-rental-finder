'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import SiteHeader from '@/components/SiteHeader';
import ListingForm from '@/components/dashboard/ListingForm';
import { getApiErrorMessage } from '@/lib/api';
import {
  ListingFormValues,
  createListing,
  uploadMedia,
} from '@/lib/landlord';

export default function NewListingPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const onSubmit = async (
    values: ListingFormValues,
    images: File[],
    video: File | null,
  ) => {
    setError(null);
    setSubmitting(true);
    try {
      const listing = await createListing(values);

      // Upload media after the listing exists (each file is a separate request).
      const files = [...images, ...(video ? [video] : [])];
      for (let i = 0; i < files.length; i++) {
        setProgress(`Đang tải media ${i + 1}/${files.length}...`);
        await uploadMedia(listing.id, files[i], i);
      }

      router.push('/dashboard/listings');
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSubmitting(false);
      setProgress(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Đăng tin trọ mới</h1>
        <p className="mb-6 text-sm text-slate-500">
          Tin sẽ ở trạng thái “Chờ duyệt” cho đến khi được quản trị viên phê duyệt.
        </p>

        {progress && (
          <div className="mb-4 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
            {progress}
          </div>
        )}

        <ListingForm
          showMedia
          submitting={submitting}
          submitLabel="Đăng tin"
          error={error}
          onSubmit={onSubmit}
        />
      </main>
    </div>
  );
}
