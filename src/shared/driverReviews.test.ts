import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMAU_LANDMARKS } from './landmarks';
import { filterDriverReviews, summarizeDriverReviews } from './driverReviews';
import type { Trip } from './types';

function makeTrip(overrides: Partial<Trip>): Trip {
  return {
    id: 'T-1',
    passengerId: 'p-1',
    passengerName: 'Nguyễn Thị Thảo Vy',
    passengerPhone: '0916248390',
    serviceType: 'TAXI_4',
    driverId: 'drv-minh',
    pickup: CAMAU_LANDMARKS[0],
    dropoff: CAMAU_LANDMARKS[1],
    status: 'COMPLETED',
    currentRadiusTierKm: 1,
    declinedDriverIds: [],
    estimatedDistanceKm: 3.0,
    pickupEtaMinutes: 4,
    messages: [],
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_100_000,
    ...overrides,
  };
}

test('summarizeDriverReviews computes average, star distribution, top tags, and newest-first order', () => {
  const trips: Trip[] = [
    makeTrip({
      id: 'T-old',
      passengerName: 'Trần Minh Khôi',
      rating: {
        stars: 4,
        tags: ['Lái xe an toàn', 'Xe sạch sẽ'],
        comment: 'Đi êm, mát mẻ.',
        ratedAt: 1000,
      },
    }),
    makeTrip({
      id: 'T-new',
      passengerName: 'Nguyễn Thị Thảo Vy',
      rating: {
        stars: 5,
        tags: ['Lái xe an toàn', 'Đón đúng giờ'],
        comment: 'Rất hài lòng!',
        ratedAt: 3000,
      },
    }),
    makeTrip({
      id: 'T-other-driver',
      driverId: 'drv-bao',
      rating: {
        stars: 2,
        tags: ['Đúng lộ trình'],
        comment: 'Khác tài xế',
        ratedAt: 4000,
      },
    }),
    makeTrip({
      id: 'T-unrated',
      rating: undefined,
    }),
  ];

  const summary = summarizeDriverReviews(trips, 'drv-minh', 4.9);
  assert.equal(summary.totalReviews, 2);
  assert.equal(summary.averageStars, 4.5);
  assert.equal(summary.reviews[0].tripId, 'T-new');
  assert.equal(summary.reviews[1].tripId, 'T-old');
  assert.equal(summary.distribution.find((d) => d.stars === 5)?.count, 1);
  assert.equal(summary.distribution.find((d) => d.stars === 5)?.pct, 50);
  assert.equal(summary.distribution.find((d) => d.stars === 4)?.count, 1);
  assert.equal(summary.topTags[0].tag, 'Lái xe an toàn');
  assert.equal(summary.topTags[0].count, 2);
});

test('summarizeDriverReviews falls back to profile rating when driver has no rated trips yet', () => {
  const summary = summarizeDriverReviews([], 'drv-minh', 4.85);
  assert.equal(summary.totalReviews, 0);
  assert.equal(summary.averageStars, 4.9);
  assert.equal(summary.topTags.length, 0);
});

test('filterDriverReviews filters cleanly by 5, 4, and <=3 stars', () => {
  const trips: Trip[] = [
    makeTrip({ id: 'A', rating: { stars: 5, comment: '', ratedAt: 3 } }),
    makeTrip({ id: 'B', rating: { stars: 4, comment: '', ratedAt: 2 } }),
    makeTrip({ id: 'C', rating: { stars: 3, comment: '', ratedAt: 1 } }),
  ];
  const { reviews } = summarizeDriverReviews(trips, 'drv-minh', 5);
  assert.equal(filterDriverReviews(reviews, 'all').length, 3);
  assert.equal(filterDriverReviews(reviews, '5').length, 1);
  assert.equal(filterDriverReviews(reviews, '4').length, 1);
  assert.equal(filterDriverReviews(reviews, 'low').length, 1);
  assert.equal(filterDriverReviews(reviews, 'low')[0].tripId, 'C');
});
