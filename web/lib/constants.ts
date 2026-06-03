import { SortBy } from './listings';

/** Amenity options shown in the filter sidebar and listing form. */
export const AMENITIES: { value: string; label: string }[] = [
  { value: 'wifi', label: 'Wifi' },
  { value: 'air_conditioner', label: 'Điều hòa' },
  { value: 'water_heater', label: 'Nóng lạnh' },
  { value: 'parking', label: 'Chỗ để xe' },
  { value: 'washing_machine', label: 'Máy giặt' },
  { value: 'fridge', label: 'Tủ lạnh' },
  { value: 'kitchen', label: 'Bếp' },
  { value: 'private_bathroom', label: 'WC riêng' },
  { value: 'security', label: 'An ninh / bảo vệ' },
  { value: 'balcony', label: 'Ban công' },
];

export const AMENITY_LABELS: Record<string, string> = Object.fromEntries(
  AMENITIES.map((a) => [a.value, a.label]),
);

/** A small static set of cities and their districts for the filter dropdowns. */
export const CITY_DISTRICTS: Record<string, string[]> = {
  'Hà Nội': [
    'Cầu Giấy',
    'Đống Đa',
    'Hai Bà Trưng',
    'Thanh Xuân',
    'Hà Đông',
    'Bắc Từ Liêm',
    'Nam Từ Liêm',
    'Hoàng Mai',
  ],
  'TP. Hồ Chí Minh': [
    'Quận 1',
    'Quận 3',
    'Quận 5',
    'Quận 7',
    'Quận 10',
    'Bình Thạnh',
    'Gò Vấp',
    'Thủ Đức',
    'Tân Bình',
    'Phú Nhuận',
  ],
  'Đà Nẵng': ['Hải Châu', 'Thanh Khê', 'Sơn Trà', 'Ngũ Hành Sơn', 'Liên Chiểu'],
};

export const CITIES = Object.keys(CITY_DISTRICTS);

export const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
  { value: 'area_desc', label: 'Diện tích lớn nhất' },
];

const vndFormatter = new Intl.NumberFormat('vi-VN');

/** Format a VND amount, e.g. 3500000 → "3.500.000đ". */
export function formatPrice(value: number): string {
  return `${vndFormatter.format(value)}đ`;
}

/** Compact price for sliders/labels, e.g. 3500000 → "3.5 triệu". */
export function formatPriceShort(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)} triệu`;
  }
  return vndFormatter.format(value);
}
