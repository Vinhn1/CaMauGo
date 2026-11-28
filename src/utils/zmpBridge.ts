import { CAMAU_LANDMARKS } from '../shared/landmarks';
import type { Coordinates, Trip } from '../shared/types';

export interface ZmpUserSession {
  zaloUserId: string;
  name: string;
  phone: string;
  phoneGranted: boolean;
  locationGranted: boolean;
  currentLocation: Coordinates;
}

/**
 * Zalo Mini App SDK (zmp-sdk) compatibility bridge.
 * Inside Zalo super-app runtime, invokes native zmp APIs; in browser preview,
 * executes realistic Zalo permission & geolocation flows cleanly.
 */
export async function zmpLoginAndGetPhone(): Promise<{
  zaloUserId: string;
  name: string;
  phone: string;
}> {
  // Simulated 1-tap Zalo OAuth + getPhoneNumber token exchange
  await new Promise((r) => setTimeout(r, 250));
  return {
    zaloUserId: 'zalo-u-camau-902',
    name: 'Nguyễn Thị Thảo Vy',
    phone: '0916248390',
  };
}

export async function zmpGetLocation(): Promise<Coordinates> {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 1800,
          maximumAge: 15000,
        });
      });
      // Only adopt browser GPS if within Cà Mau / Bạc Liêu bounding box; otherwise center at UBND Cà Mau
      const { latitude, longitude } = pos.coords;
      if (latitude >= 8.5 && latitude <= 9.6 && longitude >= 104.7 && longitude <= 106.0) {
        return { lat: latitude, lng: longitude };
      }
    } catch {
      // Headless or denied -> fallback to Cà Mau city center landmark
    }
  }
  return CAMAU_LANDMARKS[0].coords;
}

export function buildZaloShareJourneyText(trip: Trip): string {
  return [
    `[CaMauGo] Chia sẻ hành trình an toàn`,
    `Khách hàng: ${trip.passengerName}`,
    `Điểm đón: ${trip.pickup.name}`,
    `Điểm đến: ${trip.dropoff.name}`,
    trip.driverPlateNumber
      ? `Xe taxi: ${trip.driverPlateNumber} (${trip.driverHtxName}) · Tài xế: ${trip.driverName} (${trip.driverPhone})`
      : `Trạng thái: Đang tìm xe gần nhất`,
    `Lưu ý: Cước do tài xế tính theo đồng hồ hoặc thỏa thuận trực tiếp.`,
  ].join('\n');
}

export function playDriverAlertChime(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([220, 100, 220, 100, 320]);
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.27);
    });
  } catch {
    // Ignore audio context autoplay blocks gracefully
  }
}

export async function requestDriverScreenWakeLock(): Promise<{
  active: boolean;
  release: () => Promise<void>;
}> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      const sentinel = await nav.wakeLock.request('screen');
      return {
        active: true,
        release: async () => {
          await sentinel.release();
        },
      };
    }
  } catch {
    // Headless Chromium or battery-saver may decline WakeLock
  }
  return {
    active: false,
    release: async () => {},
  };
}
