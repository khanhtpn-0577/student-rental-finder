'use client';

import { useState } from 'react';

export default function StarRatingInput({
  value,
  onChange,
  size = 'md',
}: {
  value: number;
  onChange: (value: number) => void;
  size?: 'sm' | 'md';
}) {
  const [hover, setHover] = useState(0);
  const active = hover || value;
  const textSize = size === 'sm' ? 'text-xl' : 'text-2xl';

  return (
    <div className={`flex gap-1 ${textSize}`} role="radiogroup">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} sao`}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(star)}
          className={`transition ${
            star <= active ? 'text-amber-500' : 'text-slate-300'
          } hover:scale-110`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
