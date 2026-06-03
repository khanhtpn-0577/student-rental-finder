const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

/**
 * Interactive map showing the listing location via the Google Maps Embed API
 * (no JS SDK / extra dependency needed). Falls back to a static link when no
 * API key is configured.
 */
export default function ListingMap({
  lat,
  lng,
  title,
}: {
  lat: number;
  lng: number;
  title?: string;
}) {
  if (!lat && !lng) return null;

  if (!MAPS_KEY) {
    return (
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 ring-1 ring-slate-200">
        Bản đồ chưa được cấu hình.{' '}
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand-600 hover:underline"
        >
          Xem trên Google Maps →
        </a>
      </div>
    );
  }

  const src = `https://www.google.com/maps/embed/v1/place?key=${MAPS_KEY}&q=${lat},${lng}&zoom=16`;

  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
      <iframe
        title={title ? `Bản đồ: ${title}` : 'Bản đồ vị trí nhà trọ'}
        src={src}
        width="100%"
        height="320"
        style={{ border: 0 }}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
