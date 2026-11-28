import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, MessageSquareQuote, Route, Star } from 'lucide-react';
import {
  filterDriverReviews,
  summarizeDriverReviews,
  type DriverReviewStarFilter,
} from '../../shared/driverReviews';
import { getServiceMeta } from '../../shared/services';
import type { DriverProfile, Trip } from '../../shared/types';
import { Badge, Card } from '../ui';

interface DriverReviewsViewProps {
  activeDriver: DriverProfile;
  trips: Trip[];
  backLabel: string;
  onBack: () => void;
}

export const DriverReviewsView: React.FC<DriverReviewsViewProps> = ({
  activeDriver,
  trips,
  backLabel,
  onBack,
}) => {
  const [starFilter, setStarFilter] = useState<DriverReviewStarFilter>('all');

  const summary = useMemo(
    () => summarizeDriverReviews(trips, activeDriver.id, activeDriver.rating),
    [trips, activeDriver.id, activeDriver.rating]
  );

  const visibleReviews = useMemo(
    () => filterDriverReviews(summary.reviews, starFilter),
    [summary.reviews, starFilter]
  );

  const count5 = summary.distribution.find((d) => d.stars === 5)?.count ?? 0;
  const count4 = summary.distribution.find((d) => d.stars === 4)?.count ?? 0;
  const countLow = summary.reviews.filter((r) => r.stars <= 3).length;

  return (
    <div className="flex flex-col gap-4 pb-4" data-testid="driver-reviews-view">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl pr-2 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </button>
        <Badge tone="plate">{activeDriver.plateNumber}</Badge>
      </div>

      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Đánh giá từ khách hàng
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Tổng hợp nhận xét và điểm sao sau mỗi chuyến hoàn thành của bạn
        </p>
      </div>

      {/* Synchronized Emerald Rating Summary Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 p-4 text-white shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/12 px-4 py-3 text-center backdrop-blur-xs">
            <p className="font-display text-3xl font-extrabold leading-none text-amber-300 tabular-nums">
              {summary.averageStars.toFixed(1)}
            </p>
            <div className="mt-1.5 flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-3 w-3 ${
                    n <= Math.round(summary.averageStars)
                      ? 'fill-amber-300 text-amber-300'
                      : 'text-white/30'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-[11px] font-medium text-emerald-100/90 tabular-nums">
              {summary.totalReviews} lượt đánh giá
            </p>
          </div>

          <div className="flex-1 space-y-1.5">
            {summary.distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-2 text-[11px]">
                <span className="w-7 shrink-0 font-semibold text-emerald-100 tabular-nums">
                  {row.stars}★
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                  <div
                    style={{ width: `${row.pct}%` }}
                    className="h-full rounded-full bg-amber-300 transition-all"
                  />
                </div>
                <span className="w-6 shrink-0 text-right font-mono text-[11px] text-emerald-100/90 tabular-nums">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Compliment Tags from Customers */}
      {summary.topTags.length > 0 && (
        <Card padding="md">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Điểm khen nổi bật từ hành khách
            </h2>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {summary.topTags.map((item) => (
              <span
                key={item.tag}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <span>{item.tag}</span>
                <span className="rounded-md bg-emerald-700/10 px-1.5 py-0.2 text-[11px] font-bold tabular-nums dark:bg-emerald-400/15">
                  {item.count}
                </span>
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Filter Chips */}
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            { id: 'all', label: `Tất cả (${summary.totalReviews})` },
            { id: '5', label: `5★ (${count5})` },
            { id: '4', label: `4★ (${count4})` },
            { id: 'low', label: `≤3★ (${countLow})` },
          ] as const
        ).map((tab) => {
          const active = starFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setStarFilter(tab.id)}
              className={`min-h-[38px] rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Customer Reviews List */}
      {visibleReviews.length === 0 ? (
        <Card padding="lg" className="text-center">
          <MessageSquareQuote className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
          <p className="mt-2 font-display text-sm font-bold text-slate-800 dark:text-slate-200">
            Chưa có đánh giá trong mục này
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Khi hành khách chấm sao và gửi nhận xét sau chuyến đi, đánh giá sẽ hiển thị tại đây.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {visibleReviews.map((review) => (
            <Card key={review.tripId} padding="md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {review.passengerName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {new Date(review.ratedAt).toLocaleString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                    })}{' '}
                    · {getServiceMeta(review.serviceType).name} · {review.distanceKm.toFixed(1)} km
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {review.stars}/5
                </span>
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <Route className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span className="truncate">
                  {review.pickupName} → {review.dropoffName}
                </span>
              </div>

              {review.tags.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {review.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {review.comment && (
                <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                  “{review.comment}”
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
