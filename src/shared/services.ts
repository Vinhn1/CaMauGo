import type { DriverProfile, FeedbackTopic, ServiceType } from './types';

export const APP_VERSION = '1.2.0';

export const FEEDBACK_TOPICS: FeedbackTopic[] = [
  'Giao diện',
  'Tính năng',
  'Lỗi',
  'Tài xế/Chuyến đi',
  'Khác',
];

export interface ServiceOptionMeta {
  type: ServiceType;
  name: string;
  subtitle: string;
  capacityLabel: string;
  seatCount: 2 | 4 | 7;
  basePickupEtaMin: number;
}

export const SERVICE_OPTIONS: ServiceOptionMeta[] = [
  {
    type: 'BIKE',
    name: 'CaMau Bike',
    subtitle: 'Xe máy nhanh gọn nội ô TP. Cà Mau',
    capacityLabel: '1 khách',
    seatCount: 2,
    basePickupEtaMin: 3,
  },
  {
    type: 'TAXI_4',
    name: 'Taxi 4 chỗ',
    subtitle: 'Xe biển vàng HTX chính quy',
    capacityLabel: '4 chỗ',
    seatCount: 4,
    basePickupEtaMin: 4,
  },
  {
    type: 'TAXI_7',
    name: 'Taxi 7 chỗ',
    subtitle: 'Rộng rãi đi gia đình, sân bay, Bạc Liêu',
    capacityLabel: '7 chỗ',
    seatCount: 7,
    basePickupEtaMin: 6,
  },
  {
    type: 'EXPRESS',
    name: 'Giao hàng nội tỉnh',
    subtitle: 'Giao hỏa tốc bưu kiện trong ngày tại Cà Mau',
    capacityLabel: 'Hàng nhỏ ≤20kg',
    seatCount: 2,
    basePickupEtaMin: 5,
  },
];

export function getServiceMeta(serviceType: ServiceType): ServiceOptionMeta {
  return SERVICE_OPTIONS.find((s) => s.type === serviceType) ?? SERVICE_OPTIONS[1];
}

export function countReadyVehicles(serviceType: ServiceType, drivers: DriverProfile[]): number {
  const meta = getServiceMeta(serviceType);
  return drivers.filter(
    (d) =>
      d.verificationStatus === 'APPROVED' &&
      d.shiftStatus === 'ONLINE' &&
      d.seats === meta.seatCount
  ).length;
}

export function formatOnlineDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} giờ`;
  return `${hours}g ${mins}p`;
}

export function formatMaskedZaloPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return phone;
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export function getShortGreetingName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ') || 'bạn';
  return parts.slice(-2).join(' ');
}

export function validateFeedbackInput(input: {
  stars: number;
  topic: string;
  content: string;
}): { ok: boolean; error?: string; stars: number; topic: FeedbackTopic; content: string } {
  const stars = Math.round(Number(input.stars));
  if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
    return {
      ok: false,
      error: 'Vui lòng chọn số sao từ 1 đến 5.',
      stars: 5,
      topic: 'Khác',
      content: '',
    };
  }
  const topic = FEEDBACK_TOPICS.includes(input.topic as FeedbackTopic)
    ? (input.topic as FeedbackTopic)
    : 'Khác';
  const content = String(input.content ?? '').trim();
  if (content.length > 500) {
    return {
      ok: false,
      error: 'Nội dung góp ý tối đa 500 ký tự.',
      stars,
      topic,
      content: content.slice(0, 500),
    };
  }
  return { ok: true, stars, topic, content };
}
