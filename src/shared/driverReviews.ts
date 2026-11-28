import type { ServiceType, Trip } from './types';

export type DriverReviewStarFilter = 'all' | '5' | '4' | 'low';

export interface DriverReviewItem {
  tripId: string;
  passengerName: string;
  serviceType: ServiceType;
  pickupName: string;
  dropoffName: string;
  distanceKm: number;
  stars: number;
  tags: string[];
  comment: string;
  ratedAt: number;
}

export interface StarBreakdownRow {
  stars: 5 | 4 | 3 | 2 | 1;
  count: number;
  pct: number;
}

export interface TagCountItem {
  tag: string;
  count: number;
}

export interface DriverReviewsSummary {
  reviews: DriverReviewItem[];
  totalReviews: number;
  averageStars: number;
  distribution: StarBreakdownRow[];
  topTags: TagCountItem[];
}

export function summarizeDriverReviews(
  trips: Trip[],
  driverId: string,
  fallbackRating: number
): DriverReviewsSummary {
  const ratedTrips = trips
    .filter((t) => t.driverId === driverId && t.status === 'COMPLETED' && Boolean(t.rating))
    .sort((a, b) => (b.rating?.ratedAt ?? b.updatedAt) - (a.rating?.ratedAt ?? a.updatedAt));

  const reviews: DriverReviewItem[] = ratedTrips.map((t) => ({
    tripId: t.id,
    passengerName: t.passengerName,
    serviceType: t.serviceType,
    pickupName: t.pickup.name,
    dropoffName: t.dropoff.name,
    distanceKm: t.estimatedDistanceKm,
    stars: t.rating!.stars,
    tags: t.rating!.tags ?? [],
    comment: t.rating!.comment ?? '',
    ratedAt: t.rating!.ratedAt,
  }));

  const totalReviews = reviews.length;
  const averageStars =
    totalReviews > 0
      ? Math.round(
          (reviews.reduce((sum, item) => sum + item.stars, 0) / totalReviews + Number.EPSILON) * 10
        ) / 10
      : Math.round((fallbackRating + Number.EPSILON) * 10) / 10;

  const starBuckets: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
  const distribution: StarBreakdownRow[] = starBuckets.map((starLevel) => {
    const count = reviews.filter((r) => r.stars === starLevel).length;
    const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
    return { stars: starLevel, count, pct };
  });

  const tagCounts = new Map<string, number>();
  for (const review of reviews) {
    for (const tag of review.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  const topTags: TagCountItem[] = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'vi'));

  return {
    reviews,
    totalReviews,
    averageStars,
    distribution,
    topTags,
  };
}

export function filterDriverReviews(
  reviews: DriverReviewItem[],
  filter: DriverReviewStarFilter
): DriverReviewItem[] {
  if (filter === '5') return reviews.filter((r) => r.stars === 5);
  if (filter === '4') return reviews.filter((r) => r.stars === 4);
  if (filter === 'low') return reviews.filter((r) => r.stars <= 3);
  return reviews;
}
