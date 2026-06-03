'use client';

import { SortBy } from '@/lib/listings';
import { SORT_OPTIONS } from '@/lib/constants';

export default function SortSelect({
  value,
  onChange,
}: {
  value: SortBy;
  onChange: (value: SortBy) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="whitespace-nowrap">Sắp xếp:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortBy)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-brand-500"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
