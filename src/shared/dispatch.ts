import type { Coordinates, DriverProfile, TripStatus } from './types';

export const DISPATCH_RADII_KM = [1.0, 2.0, 3.5] as const;
export const OFFER_TIMEOUT_SECONDS = 20;
export const HEARTBEAT_TIMEOUT_MS = 30_000;
export const GPS_PING_INTERVAL_MS = 4_000;

export const TAXIMETER_NOTICE_TEXT =
  'Cước do tài xế tính theo đồng hồ hoặc thỏa thuận trực tiếp.';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance in kilometers (equivalent to PostGIS ST_DistanceSphere).
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_KM * c * 1000) / 1000;
}

export interface RankedDriverCandidate {
  driver: DriverProfile;
  distanceKm: number;
}

/**
 * Scans APPROVED + ONLINE drivers within radiusKm (mimics PostGIS ST_DWithin + Redis GEO),
 * excluding any drivers who already declined or timed out on this trip.
 * Note: Declining never incurs any penalty (Điều 75 Nghị định 158/2024/NĐ-CP).
 */
export function findCandidateDrivers(
  pickup: Coordinates,
  drivers: DriverProfile[],
  radiusKm: number,
  excludedDriverIds: string[] = []
): RankedDriverCandidate[] {
  const excluded = new Set(excludedDriverIds);
  const candidates: RankedDriverCandidate[] = [];

  for (const driver of drivers) {
    if (driver.verificationStatus !== 'APPROVED') continue;
    if (driver.shiftStatus !== 'ONLINE') continue;
    if (excluded.has(driver.id)) continue;

    const distanceKm = haversineDistanceKm(pickup, driver.location);
    if (distanceKm <= radiusKm) {
      candidates.push({ driver, distanceKm });
    }
  }

  candidates.sort((a, b) => a.distanceKm - b.distanceKm);
  return candidates;
}

/**
 * Selects the next candidate across the 3 expanding radius tiers (1.0 -> 2.0 -> 3.5 km).
 */
export function pickNextDispatchCandidate(
  pickup: Coordinates,
  drivers: DriverProfile[],
  excludedDriverIds: string[]
): { candidate: RankedDriverCandidate; tierRadiusKm: number } | null {
  for (const radiusKm of DISPATCH_RADII_KM) {
    const matches = findCandidateDrivers(pickup, drivers, radiusKm, excludedDriverIds);
    if (matches.length > 0) {
      return { candidate: matches[0], tierRadiusKm: radiusKm };
    }
  }
  return null;
}

/**
 * Strict Trip State Machine transitions.
 */
const ALLOWED_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  CREATED: ['SEARCHING', 'CANCELLED_BY_PASSENGER'],
  SEARCHING: ['ACCEPTED', 'CANCELLED_BY_PASSENGER', 'NO_DRIVER_FOUND'],
  ACCEPTED: ['ARRIVED', 'CANCELLED_BY_PASSENGER', 'CANCELLED_BY_DRIVER'],
  ARRIVED: ['IN_PROGRESS', 'CANCELLED_BY_PASSENGER', 'CANCELLED_BY_DRIVER'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED_BY_PASSENGER: [],
  CANCELLED_BY_DRIVER: [],
  NO_DRIVER_FOUND: [],
};

export function canTransitionTrip(from: TripStatus, to: TripStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Atomic Distributed Lock simulation (Redis SET NX PX semantics).
 * Guarantees strictly 1 driver can claim a trip at any moment.
 */
export class TripLockManager {
  private locks = new Map<string, { driverId: string; expiresAt: number }>();

  acquireLock(tripId: string, driverId: string, nowMs = Date.now(), ttlMs = 15_000): boolean {
    const existing = this.locks.get(tripId);
    if (existing && existing.expiresAt > nowMs) {
      return existing.driverId === driverId;
    }
    this.locks.set(tripId, { driverId, expiresAt: nowMs + ttlMs });
    return true;
  }

  getLockOwner(tripId: string, nowMs = Date.now()): string | null {
    const existing = this.locks.get(tripId);
    if (!existing || existing.expiresAt <= nowMs) {
      this.locks.delete(tripId);
      return null;
    }
    return existing.driverId;
  }

  releaseLock(tripId: string): void {
    this.locks.delete(tripId);
  }
}

/**
 * Checks if an ONLINE driver exceeded the 30s GPS heartbeat timeout.
 */
export function isDriverHeartbeatExpired(
  lastPingAt: number,
  nowMs: number,
  timeoutMs = HEARTBEAT_TIMEOUT_MS
): boolean {
  return nowMs - lastPingAt > timeoutMs;
}

/**
 * Luật 91/2025/QH15 PII masking for phone numbers in logs and exports.
 * Example: "0912345678" -> "091***5678"
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 7) return '***';
  const head = digits.slice(0, 3);
  const tail = digits.slice(-4);
  return `${head}***${tail}`;
}

/**
 * Luật 91/2025/QH15 PII masking for GPS coordinates in system logs.
 * Example: { lat: 9.17684, lng: 105.15203 } -> "9.17***, 105.15***"
 */
export function maskCoordinate(coords: Coordinates): string {
  const latPart = coords.lat.toFixed(2);
  const lngPart = coords.lng.toFixed(2);
  return `${latPart}***, ${lngPart}***`;
}

/**
 * Generates external turn-by-turn navigation link for Driver Mini App.
 */
export function buildExternalDirectionsUrl(dest: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=driving`;
}
