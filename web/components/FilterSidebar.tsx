'use client';

import { useEffect, useState } from 'react';
import { RoomStatus } from '@/lib/listings';
import {
  AMENITIES,
  CITIES,
  CITY_DISTRICTS,
  formatPriceShort,
} from '@/lib/constants';

const PRICE_MIN = 0;
const PRICE_MAX = 20_000_000;
const PRICE_STEP = 500_000;

export interface FilterValue {
  minPrice?: number;
  maxPrice?: number;
  city?: string;
  district?: string;
  minArea?: number;
  amenities: string[];
  roomStatus?: RoomStatus;
}

export default function FilterSidebar({
  initial,
  onApply,
  onReset,
}: {
  initial: FilterValue;
  onApply: (value: FilterValue) => void;
  onReset: () => void;
}) {
  const [minPrice, setMinPrice] = useState<number>(initial.minPrice ?? PRICE_MIN);
  const [maxPrice, setMaxPrice] = useState<number>(initial.maxPrice ?? PRICE_MAX);
  const [city, setCity] = useState<string>(initial.city ?? '');
  const [district, setDistrict] = useState<string>(initial.district ?? '');
  const [minArea, setMinArea] = useState<string>(
    initial.minArea != null ? String(initial.minArea) : '',
  );
  const [amenities, setAmenities] = useState<string[]>(initial.amenities ?? []);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | ''>(
    initial.roomStatus ?? '',
  );

  // Re-seed when the parent (URL) changes, e.g. on reset.
  const initialAmenitiesKey = (initial.amenities ?? []).join(',');
  useEffect(() => {
    setMinPrice(initial.minPrice ?? PRICE_MIN);
    setMaxPrice(initial.maxPrice ?? PRICE_MAX);
    setCity(initial.city ?? '');
    setDistrict(initial.district ?? '');
    setMinArea(initial.minArea != null ? String(initial.minArea) : '');
    setAmenities(initial.amenities ?? []);
    setRoomStatus(initial.roomStatus ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initial.minPrice,
    initial.maxPrice,
    initial.city,
    initial.district,
    initial.minArea,
    initial.roomStatus,
    initialAmenitiesKey,
  ]);

  const toggleAmenity = (value: string) => {
    setAmenities((prev) =>
      prev.includes(value) ? prev.filter((a) => a !== value) : [...prev, value],
    );
  };

  const apply = () => {
    onApply({
      minPrice: minPrice > PRICE_MIN ? minPrice : undefined,
      maxPrice: maxPrice < PRICE_MAX ? maxPrice : undefined,
      city: city || undefined,
      district: district || undefined,
      minArea: minArea ? Number(minArea) : undefined,
      amenities,
      roomStatus: roomStatus || undefined,
    });
  };

  const reset = () => {
    setMinPrice(PRICE_MIN);
    setMaxPrice(PRICE_MAX);
    setCity('');
    setDistrict('');
    setMinArea('');
    setAmenities([]);
    setRoomStatus('');
    onReset();
  };

  const districts = city ? CITY_DISTRICTS[city] ?? [] : [];

  return (
    <aside className="space-y-6 rounded-xl bg-white p-5 ring-1 ring-slate-200">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Bộ lọc</h2>
        <button
          type="button"
          onClick={reset}
          className="text-sm text-brand-600 hover:underline"
        >
          Đặt lại
        </button>
      </div>

      {/* Price range */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-700">Khoảng giá / tháng</p>
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>{formatPriceShort(minPrice)}</span>
          <span>
            {maxPrice >= PRICE_MAX ? `${formatPriceShort(PRICE_MAX)}+` : formatPriceShort(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={PRICE_STEP}
          value={minPrice}
          onChange={(e) =>
            setMinPrice(Math.min(Number(e.target.value), maxPrice))
          }
          className="w-full accent-brand-600"
        />
        <input
          type="range"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={PRICE_STEP}
          value={maxPrice}
          onChange={(e) =>
            setMaxPrice(Math.max(Number(e.target.value), minPrice))
          }
          className="w-full accent-brand-600"
        />
      </div>

      {/* City / district */}
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-sm font-medium text-slate-700">Thành phố</label>
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setDistrict('');
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">Tất cả</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-slate-700">Quận / huyện</label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            disabled={!city}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-400"
          >
            <option value="">Tất cả</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Min area */}
      <div className="space-y-1">
        <label className="text-sm font-medium text-slate-700">
          Diện tích tối thiểu (m²)
        </label>
        <input
          type="number"
          min={0}
          value={minArea}
          onChange={(e) => setMinArea(e.target.value)}
          placeholder="vd: 20"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      {/* Room status */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-700">Trạng thái phòng</p>
        <div className="flex flex-col gap-1.5 text-sm text-slate-700">
          {[
            { value: '', label: 'Tất cả' },
            { value: 'available', label: 'Còn trống' },
            { value: 'rented', label: 'Đã thuê' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2">
              <input
                type="radio"
                name="roomStatus"
                checked={roomStatus === opt.value}
                onChange={() => setRoomStatus(opt.value as RoomStatus | '')}
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Amenities */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-700">Tiện ích</p>
        <div className="grid grid-cols-1 gap-1.5 text-sm text-slate-700">
          {AMENITIES.map((a) => (
            <label key={a.value} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={amenities.includes(a.value)}
                onChange={() => toggleAmenity(a.value)}
              />
              {a.label}
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={apply}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700"
      >
        Áp dụng bộ lọc
      </button>
    </aside>
  );
}
