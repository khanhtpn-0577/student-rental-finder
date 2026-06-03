'use client';

import { useState } from 'react';
import { CITIES, CITY_DISTRICTS, AMENITIES } from '@/lib/constants';
import { ListingFormValues } from '@/lib/landlord';

const MAX_IMAGES = 20;

type Props = {
  defaultValues?: Partial<ListingFormValues>;
  showMedia?: boolean;
  submitting?: boolean;
  submitLabel?: string;
  error?: string | null;
  onSubmit: (
    values: ListingFormValues,
    images: File[],
    video: File | null,
  ) => void;
};

export default function ListingForm({
  defaultValues = {},
  showMedia = false,
  submitting = false,
  submitLabel = 'Lưu',
  error,
  onSubmit,
}: Props) {
  const [title, setTitle] = useState(defaultValues.title ?? '');
  const [address, setAddress] = useState(defaultValues.address ?? '');
  const [city, setCity] = useState(defaultValues.city ?? '');
  const [district, setDistrict] = useState(defaultValues.district ?? '');
  const [latitude, setLatitude] = useState(
    defaultValues.latitude != null ? String(defaultValues.latitude) : '',
  );
  const [longitude, setLongitude] = useState(
    defaultValues.longitude != null ? String(defaultValues.longitude) : '',
  );
  const [price, setPrice] = useState(
    defaultValues.price != null ? String(defaultValues.price) : '',
  );
  const [area, setArea] = useState(
    defaultValues.area != null ? String(defaultValues.area) : '',
  );
  const [availableRooms, setAvailableRooms] = useState(
    defaultValues.available_rooms != null
      ? String(defaultValues.available_rooms)
      : '1',
  );
  const [amenities, setAmenities] = useState<Record<string, boolean>>(
    defaultValues.amenities ?? {},
  );
  const [houseRules, setHouseRules] = useState(defaultValues.house_rules ?? '');
  const [transportInfo, setTransportInfo] = useState(
    defaultValues.transport_info ?? '',
  );
  const [electricityCost, setElectricityCost] = useState(
    defaultValues.electricity_cost != null
      ? String(defaultValues.electricity_cost)
      : '',
  );
  const [waterCost, setWaterCost] = useState(
    defaultValues.water_cost != null ? String(defaultValues.water_cost) : '',
  );

  const [images, setImages] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const districts = city ? CITY_DISTRICTS[city] ?? [] : [];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!title.trim()) return setLocalError('Vui lòng nhập tiêu đề.');
    if (!address.trim()) return setLocalError('Vui lòng nhập địa chỉ.');
    if (!city) return setLocalError('Vui lòng chọn thành phố.');
    if (!district) return setLocalError('Vui lòng chọn quận/huyện.');
    if (!price || Number(price) <= 0)
      return setLocalError('Giá thuê phải lớn hơn 0.');
    if (!area || Number(area) <= 0)
      return setLocalError('Diện tích phải lớn hơn 0.');
    if (!latitude || !longitude)
      return setLocalError('Vui lòng nhập tọa độ (vĩ độ & kinh độ).');
    if (showMedia && images.length < 3)
      return setLocalError('Vui lòng tải lên ít nhất 3 ảnh thực tế.');
    if (showMedia && images.length > MAX_IMAGES)
      return setLocalError(`Tối đa ${MAX_IMAGES} ảnh.`);

    const values: ListingFormValues = {
      title: title.trim(),
      address: address.trim(),
      city,
      district,
      latitude: Number(latitude),
      longitude: Number(longitude),
      price: Number(price),
      area: Number(area),
      available_rooms: Number(availableRooms) || 0,
      amenities,
      house_rules: houseRules.trim() || undefined,
      transport_info: transportInfo.trim() || undefined,
      electricity_cost: electricityCost ? Number(electricityCost) : undefined,
      water_cost: waterCost ? Number(waterCost) : undefined,
    };
    onSubmit(values, images, video);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      {(error || localError) && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {localError || error}
        </div>
      )}

      <Field label="Tiêu đề *">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>

      <Field label="Địa chỉ đầy đủ *">
        <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Thành phố *">
          <select
            className={inputCls}
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setDistrict('');
            }}
          >
            <option value="">Chọn thành phố</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Quận / huyện *">
          <select
            className={inputCls}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            disabled={!city}
          >
            <option value="">Chọn quận/huyện</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Vĩ độ (latitude) *">
          <input
            type="number"
            step="any"
            className={inputCls}
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            placeholder="vd: 21.0285"
          />
        </Field>
        <Field label="Kinh độ (longitude) *">
          <input
            type="number"
            step="any"
            className={inputCls}
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            placeholder="vd: 105.8542"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Giá thuê / tháng (VNĐ) *">
          <input type="number" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Diện tích (m²) *">
          <input type="number" className={inputCls} value={area} onChange={(e) => setArea(e.target.value)} />
        </Field>
        <Field label="Số phòng trống *">
          <input type="number" className={inputCls} value={availableRooms} onChange={(e) => setAvailableRooms(e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Tiền điện (VNĐ)">
          <input type="number" className={inputCls} value={electricityCost} onChange={(e) => setElectricityCost(e.target.value)} />
        </Field>
        <Field label="Tiền nước (VNĐ)">
          <input type="number" className={inputCls} value={waterCost} onChange={(e) => setWaterCost(e.target.value)} />
        </Field>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-700">Tiện ích</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AMENITIES.map((a) => (
            <label key={a.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={!!amenities[a.value]}
                onChange={(e) =>
                  setAmenities((prev) => ({ ...prev, [a.value]: e.target.checked }))
                }
              />
              {a.label}
            </label>
          ))}
        </div>
      </div>

      <Field label="Nội quy nhà trọ">
        <textarea className={inputCls} rows={3} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} />
      </Field>

      <Field label="Thông tin giao thông gần nhất">
        <textarea className={inputCls} rows={2} value={transportInfo} onChange={(e) => setTransportInfo(e.target.value)} />
      </Field>

      {showMedia && (
        <>
          <Field label={`Ảnh thực tế * (ít nhất 3, tối đa ${MAX_IMAGES})`}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) =>
                setImages(Array.from(e.target.files ?? []).slice(0, MAX_IMAGES))
              }
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5"
            />
            {images.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">Đã chọn {images.length} ảnh</p>
            )}
          </Field>
          <Field label="Video thực tế (tùy chọn, tối đa 1)">
            <input
              type="file"
              accept="video/mp4,video/quicktime"
              onChange={(e) => setVideo(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5"
            />
          </Field>
        </>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700 disabled:opacity-60 sm:w-auto"
      >
        {submitting ? 'Đang lưu...' : submitLabel}
      </button>
    </form>
  );
}

const inputCls =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-brand-500';

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-slate-700">{label}</label>
      {children}
    </div>
  );
}
