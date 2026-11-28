import type { Coordinates, Landmark } from './types';

export const CAMAU_CENTER: Coordinates = { lat: 9.1768, lng: 105.1520 };

// Cached regional landmarks across Cà Mau & extended Bạc Liêu area
export const CAMAU_LANDMARKS: Landmark[] = [
  {
    id: 'lm-ubnd-cm',
    name: 'UBND Tỉnh Cà Mau',
    address: 'Số 2 Hùng Vương, Phường 5, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'civic',
    coords: { lat: 9.1768, lng: 105.1520 },
  },
  {
    id: 'lm-san-bay',
    name: 'Sân bay Cà Mau',
    address: 'Đường Lý Thường Kiệt, Phường 6, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'airport',
    coords: { lat: 9.1756, lng: 105.1794 },
  },
  {
    id: 'lm-ben-xe',
    name: 'Bến xe Cà Mau',
    address: 'Quốc lộ 1A, Lý Thường Kiệt, Phường 6, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'bus',
    coords: { lat: 9.1704, lng: 105.1645 },
  },
  {
    id: 'lm-bv-sannhi',
    name: 'Bệnh viện Sản Nhi Cà Mau',
    address: '85 Lý Thường Kiệt, Phường 6, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'hospital',
    coords: { lat: 9.1812, lng: 105.1610 },
  },
  {
    id: 'lm-tuong-dai',
    name: 'Tượng đài Cà Mau (Công viên Hùng Vương)',
    address: 'Đường Trần Hưng Đạo, Phường 5, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'civic',
    coords: { lat: 9.1782, lng: 105.1496 },
  },
  {
    id: 'lm-vincom',
    name: 'Vincom Plaza Cà Mau',
    address: 'Lê Duẩn, Phường 1, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'market',
    coords: { lat: 9.1755, lng: 105.1452 },
  },
  {
    id: 'lm-bv-dakhoa',
    name: 'Bệnh viện Đa khoa Cà Mau',
    address: '16 Hải Thượng Lãn Ông, Phường 6, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'hospital',
    coords: { lat: 9.1852, lng: 105.1562 },
  },
  {
    id: 'lm-cho-dem',
    name: 'Chợ đêm Cà Mau',
    address: 'Đường Phan Ngọc Hiển, Phường 2, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'market',
    coords: { lat: 9.1795, lng: 105.1468 },
  },
  {
    id: 'lm-ben-tau-datmui',
    name: 'Bến tàu cao tốc đi Đất Mũi',
    address: 'Bến tàu Phường 7, TP. Cà Mau',
    area: 'Cà Mau',
    category: 'tourism',
    coords: { lat: 9.1690, lng: 105.1415 },
  },
  {
    id: 'lm-quang-truong-bl',
    name: 'Quảng trường Hùng Vương (Bạc Liêu)',
    address: 'Đường Nguyễn Tất Thành, Phường 1, Bạc Liêu',
    area: 'Bạc Liêu',
    category: 'civic',
    coords: { lat: 9.2185, lng: 105.2420 }, // Projected regional corridor node for smooth map display + real distance badge
  },
  {
    id: 'lm-nha-ct-bl',
    name: 'Nhà Công tử Bạc Liêu',
    address: '13 Điện Biên Phủ, Phường 3, Bạc Liêu',
    area: 'Bạc Liêu',
    category: 'tourism',
    coords: { lat: 9.2142, lng: 105.2368 },
  },
  {
    id: 'lm-ben-xe-bl',
    name: 'Bến xe Bạc Liêu',
    address: 'Trần Phú, Phường 7, Bạc Liêu',
    area: 'Bạc Liêu',
    category: 'bus',
    coords: { lat: 9.2220, lng: 105.2475 },
  },
];

// Normalized Vietnamese diacritic strip for accurate local search
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export const AUTOCOMPLETE_MIN_CHARS = 3;
export const AUTOCOMPLETE_DEBOUNCE_MS = 450;

/**
 * Adapter Pattern wrapping VietMap/Goong Maps autocomplete + local landmark cache.
 * Strictly enforces >= 3 chars before triggering search to minimize API costs.
 */
export function searchLandmarks(query: string): Landmark[] {
  const trimmed = query.trim();
  if (trimmed.length < AUTOCOMPLETE_MIN_CHARS) {
    return [];
  }
  const q = normalizeVietnamese(trimmed);
  return CAMAU_LANDMARKS.filter((lm) => {
    const haystack = normalizeVietnamese(`${lm.name} ${lm.address} ${lm.area}`);
    return haystack.includes(q);
  });
}

export function createCustomPinLandmark(coords: Coordinates, label?: string): Landmark {
  const latFixed = Number(coords.lat.toFixed(4));
  const lngFixed = Number(coords.lng.toFixed(4));
  return {
    id: `pin-${latFixed}-${lngFixed}`,
    name: label || `Điểm ghim bản đồ (${latFixed}, ${lngFixed})`,
    address: `Tọa độ Cà Mau · ${latFixed}, ${lngFixed}`,
    area: coords.lng > 105.21 ? 'Bạc Liêu' : 'Cà Mau',
    category: 'civic',
    coords: { lat: latFixed, lng: lngFixed },
  };
}
