'use client';

import { useCallback, useEffect, useState } from 'react';
import { MediaItem } from '@/lib/listing-detail';

export default function Gallery({ media }: { media: MediaItem[] }) {
  const images = media
    .filter((m) => m.type === 'image')
    .sort((a, b) => a.sort_order - b.sort_order);
  const videos = media
    .filter((m) => m.type === 'video')
    .sort((a, b) => a.sort_order - b.sort_order);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const close = useCallback(() => setLightboxIndex(null), []);
  const prev = useCallback(
    () =>
      setLightboxIndex((i) =>
        i === null ? i : (i - 1 + images.length) % images.length,
      ),
    [images.length],
  );
  const next = useCallback(
    () => setLightboxIndex((i) => (i === null ? i : (i + 1) % images.length)),
    [images.length],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, close, prev, next]);

  if (images.length === 0 && videos.length === 0) {
    return (
      <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl bg-slate-100 text-slate-400">
        Chưa có hình ảnh
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className={`overflow-hidden rounded-lg bg-slate-100 ${
                i === 0 ? 'col-span-2 row-span-2 sm:col-span-2' : ''
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.medium_url ?? img.original_url}
                alt=""
                className="h-full w-full object-cover transition hover:opacity-90"
              />
            </button>
          ))}
        </div>
      )}

      {videos.map((vid) => (
        <video
          key={vid.id}
          controls
          className="w-full rounded-xl bg-black"
          src={vid.original_url}
        >
          Trình duyệt của bạn không hỗ trợ video.
        </video>
      ))}

      {lightboxIndex !== null && images[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={close}
        >
          <button
            type="button"
            onClick={close}
            className="absolute right-4 top-4 text-3xl text-white/80 hover:text-white"
            aria-label="Đóng"
          >
            ×
          </button>
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prev();
              }}
              className="absolute left-4 text-4xl text-white/80 hover:text-white"
              aria-label="Ảnh trước"
            >
              ‹
            </button>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[lightboxIndex].original_url}
            alt=""
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
              className="absolute right-4 text-4xl text-white/80 hover:text-white"
              aria-label="Ảnh sau"
            >
              ›
            </button>
          )}
          <span className="absolute bottom-4 text-sm text-white/70">
            {lightboxIndex + 1} / {images.length}
          </span>
        </div>
      )}
    </div>
  );
}
