import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISPATCH_RADII_KM,
  HEARTBEAT_TIMEOUT_MS,
  TripLockManager,
  buildExternalDirectionsUrl,
  canTransitionTrip,
  findCandidateDrivers,
  haversineDistanceKm,
  isDriverHeartbeatExpired,
  maskCoordinate,
  maskPhone,
  pickNextDispatchCandidate,
} from './dispatch';
import { AUTOCOMPLETE_MIN_CHARS, searchLandmarks } from './landmarks';
import {
  SERVICE_OPTIONS,
  countReadyVehicles,
  formatMaskedZaloPhone,
  formatOnlineDuration,
  getServiceMeta,
  getShortGreetingName,
  validateFeedbackInput,
} from './services';
import type { DriverProfile } from './types';

function makeDriver(overrides: Partial<DriverProfile>): DriverProfile {
  return {
    id: 'drv-1',
    zaloUserId: 'z-1',
    name: 'Nguyễn Văn A',
    phone: '0912345678',
    avatarUrl: '/avatar.jpg',
    htxId: 'htx-1',
    htxName: 'HTX Taxi Cà Mau',
    licenseNumber: '690123456',
    licenseClass: 'B2',
    plateNumber: '69E-001.24',
    vehicleModel: 'Toyota Vios',
    seats: 4,
    verificationStatus: 'APPROVED',
    htxRosterConfirmed: true,
    shiftStatus: 'ONLINE',
    location: { lat: 9.1768, lng: 105.1520 },
    headingDeg: 0,
    lastPingAt: 100_000,
    rating: 4.9,
    completedTripsToday: 3,
    completedTripsWeek: 24,
    totalDistanceKmToday: 18.5,
    onlineMinutesToday: 145,
    offersAcceptedCount: 4,
    offersTotalCount: 5,
    documents: {
      cccdUrl: '/doc.jpg',
      licenseB2Url: '/doc.jpg',
      registrationUrl: '/doc.jpg',
      inspectionUrl: '/doc.jpg',
      insuranceUrl: '/doc.jpg',
      taxiBadgePhotoUrl: '/doc.jpg',
      taximeterPhotoUrl: '/doc.jpg',
    },
    createdAt: 100_000,
    ...overrides,
  };
}

test('haversineDistanceKm calculates short intra-city Cà Mau distances accurately', () => {
  const ubnd = { lat: 9.1768, lng: 105.1520 };
  const sanBay = { lat: 9.1756, lng: 105.1794 };
  const dist = haversineDistanceKm(ubnd, sanBay);
  assert.ok(dist > 2.5 && dist < 3.5, `Expected ~3.0 km, got ${dist}`);
});

test('3-tier expanding radius dispatch picks nearest ONLINE APPROVED driver and respects exclusions', () => {
  const pickup = { lat: 9.1768, lng: 105.1520 };
  const nearDriver = makeDriver({
    id: 'drv-near',
    location: { lat: 9.1780, lng: 105.1530 }, // ~0.17 km
  });
  const midDriver = makeDriver({
    id: 'drv-mid',
    location: { lat: 9.1880, lng: 105.1600 }, // ~1.5 km (Tier 2: 2.0km)
  });
  const farDriver = makeDriver({
    id: 'drv-far',
    location: { lat: 9.1756, lng: 105.1794 }, // ~3.0 km (Tier 3: 3.5km)
  });
  const unapprovedDriver = makeDriver({
    id: 'drv-pending',
    verificationStatus: 'PENDING_VERIFICATION',
    location: { lat: 9.1769, lng: 105.1521 },
  });
  const offlineDriver = makeDriver({
    id: 'drv-offline',
    shiftStatus: 'OFFLINE',
    location: { lat: 9.1769, lng: 105.1521 },
  });

  const all = [farDriver, unapprovedDriver, offlineDriver, midDriver, nearDriver];
  assert.deepEqual(DISPATCH_RADII_KM, [1.0, 2.0, 3.5]);

  const tier1 = findCandidateDrivers(pickup, all, 1.0);
  assert.equal(tier1.length, 1);
  assert.equal(tier1[0].driver.id, 'drv-near');

  // If drv-near declines (zero penalty), pickNextDispatchCandidate expands to Tier 2 (2.0km)
  const secondPick = pickNextDispatchCandidate(pickup, all, ['drv-near']);
  assert.ok(secondPick);
  assert.equal(secondPick.candidate.driver.id, 'drv-mid');
  assert.equal(secondPick.tierRadiusKm, 2.0);

  // If drv-mid also declines, expands to Tier 3 (3.5km)
  const thirdPick = pickNextDispatchCandidate(pickup, all, ['drv-near', 'drv-mid']);
  assert.ok(thirdPick);
  assert.equal(thirdPick.candidate.driver.id, 'drv-far');
  assert.equal(thirdPick.tierRadiusKm, 3.5);

  // If all decline, returns null -> NO_DRIVER_FOUND
  const exhausted = pickNextDispatchCandidate(pickup, all, ['drv-near', 'drv-mid', 'drv-far']);
  assert.equal(exhausted, null);
});

test('Trip state machine enforces valid sequential transitions', () => {
  assert.equal(canTransitionTrip('CREATED', 'SEARCHING'), true);
  assert.equal(canTransitionTrip('SEARCHING', 'ACCEPTED'), true);
  assert.equal(canTransitionTrip('ACCEPTED', 'ARRIVED'), true);
  assert.equal(canTransitionTrip('ARRIVED', 'IN_PROGRESS'), true);
  assert.equal(canTransitionTrip('IN_PROGRESS', 'COMPLETED'), true);

  // Invalid jumps
  assert.equal(canTransitionTrip('CREATED', 'COMPLETED'), false);
  assert.equal(canTransitionTrip('SEARCHING', 'IN_PROGRESS'), false);
  assert.equal(canTransitionTrip('COMPLETED', 'CANCELLED_BY_PASSENGER'), false);
  assert.equal(canTransitionTrip('IN_PROGRESS', 'CANCELLED_BY_DRIVER'), false);
});

test('TripLockManager guarantees strictly 1 driver claims a trip atomically', () => {
  const locks = new TripLockManager();
  assert.equal(locks.acquireLock('trip-1', 'drv-A', 1000, 10_000), true);
  assert.equal(locks.acquireLock('trip-1', 'drv-B', 1500, 10_000), false);
  assert.equal(locks.getLockOwner('trip-1', 1500), 'drv-A');

  // Same driver re-acquiring idempotently succeeds
  assert.equal(locks.acquireLock('trip-1', 'drv-A', 2000, 10_000), true);

  // After release or expiry, another driver could acquire
  locks.releaseLock('trip-1');
  assert.equal(locks.acquireLock('trip-1', 'drv-B', 2500, 10_000), true);
});

test('30-second heartbeat timeout detects stale drivers accurately', () => {
  const lastPing = 50_000;
  assert.equal(isDriverHeartbeatExpired(lastPing, lastPing + 29_999, HEARTBEAT_TIMEOUT_MS), false);
  assert.equal(isDriverHeartbeatExpired(lastPing, lastPing + 30_000, HEARTBEAT_TIMEOUT_MS), false);
  assert.equal(isDriverHeartbeatExpired(lastPing, lastPing + 30_001, HEARTBEAT_TIMEOUT_MS), true);
});

test('Luật 91/2025/QH15 PII masking protects phone numbers and GPS coordinates in logs', () => {
  assert.equal(maskPhone('0912345678'), '091***5678');
  assert.equal(maskCoordinate({ lat: 9.17684, lng: 105.15203 }), '9.18***, 105.15***');
});

test('Map autocomplete enforces >= 3 char rule and matches Vietnamese landmarks without accents', () => {
  assert.equal(AUTOCOMPLETE_MIN_CHARS, 3);
  assert.deepEqual(searchLandmarks('sa'), []);
  const airportResults = searchLandmarks('san bay');
  assert.ok(airportResults.some((l) => l.id === 'lm-san-bay'));
});

test('External directions URL targets Google Maps driving mode', () => {
  const url = buildExternalDirectionsUrl({ lat: 9.1756, lng: 105.1794 });
  assert.equal(url, 'https://www.google.com/maps/dir/?api=1&destination=9.1756,105.1794&travelmode=driving');
});

test('Service metadata exposes zero monetary fields and counts ready vehicles per capacity', () => {
  const fleet = [
    makeDriver({ id: 'd1', seats: 4, shiftStatus: 'ONLINE', verificationStatus: 'APPROVED' }),
    makeDriver({ id: 'd2', seats: 4, shiftStatus: 'ON_TRIP', verificationStatus: 'APPROVED' }),
    makeDriver({ id: 'd3', seats: 7, shiftStatus: 'ONLINE', verificationStatus: 'APPROVED' }),
    makeDriver({ id: 'd4', seats: 2, shiftStatus: 'ONLINE', verificationStatus: 'APPROVED' }),
    makeDriver({ id: 'd5', seats: 4, shiftStatus: 'ONLINE', verificationStatus: 'PENDING_VERIFICATION' }),
  ];

  assert.equal(countReadyVehicles('TAXI_4', fleet), 1);
  assert.equal(countReadyVehicles('TAXI_7', fleet), 1);
  assert.equal(countReadyVehicles('BIKE', fleet), 1);
  assert.equal(getServiceMeta('TAXI_4').capacityLabel, '4 chỗ');
  assert.equal(formatOnlineDuration(265), '4g 25p');

  for (const svc of SERVICE_OPTIONS) {
    assert.equal('baseFareVnd' in svc, false);
    assert.equal('perKmVnd' in svc, false);
  }
});

test('Passenger display helpers mask Zalo phone and shorten greeting name properly', () => {
  assert.equal(formatMaskedZaloPhone('0916248390'), '091****390');
  assert.equal(getShortGreetingName('Nguyễn Thị Thảo Vy'), 'Thảo Vy');
  assert.equal(getShortGreetingName('Minh'), 'Minh');
});

test('App feedback validator enforces 1-5 stars and max 500 characters', () => {
  const valid = validateFeedbackInput({ stars: 5, topic: 'Giao diện', content: 'Rất mượt và dễ dùng' });
  assert.equal(valid.ok, true);
  assert.equal(valid.stars, 5);

  const tooLong = validateFeedbackInput({ stars: 4, topic: 'Lỗi', content: 'a'.repeat(501) });
  assert.equal(tooLong.ok, false);

  const badStars = validateFeedbackInput({ stars: 0, topic: 'Khác', content: 'Test' });
  assert.equal(badStars.ok, false);
});
