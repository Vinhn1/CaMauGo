import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

export type BannerActionType = 'book_baclieu' | 'safety' | 'driver_register' | 'feedback';

export interface HomeBannerItem {
  id: string;
  category: string;
  title: string;
  ctaLabel: string;
  actionType: BannerActionType;
  surfaceClass: string;
  ctaClass: string;
}

export const HOME_BANNERS: HomeBannerItem[] = [
  {
    id: 'banner-baclieu',
    category: 'Tin địa phương',
    title: 'Kết nối Cà Mau – Bạc Liêu qua Quốc lộ 1A',
    ctaLabel: 'Đặt xe ngay',
    actionType: 'book_baclieu',
    surfaceClass: 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white',
    ctaClass: 'bg-white text-emerald-800 hover:bg-emerald-50',
  },
  {
    id: 'banner-safety',
    category: 'An toàn',
    title: 'Kiểm tra biển vàng & chia sẻ hành trình Zalo',
    ctaLabel: 'Xem hướng dẫn',
    actionType: 'safety',
    surfaceClass: 'bg-gradient-to-br from-sky-600 via-sky-700 to-cyan-800 text-white',
    ctaClass: 'bg-white text-sky-800 hover:bg-sky-50',
  },
  {
    id: 'banner-driver',
    category: 'Mời tài xế',
    title: 'Đăng ký lái xe cùng CaMauGo (miễn phí 6 tháng đầu)',
    ctaLabel: 'Đăng ký ngay',
    actionType: 'driver_register',
    surfaceClass: 'bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white',
    ctaClass: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
  },
  {
    id: 'banner-feedback',
    category: 'Góp ý',
    title: 'Mời bạn đánh giá và góp ý ứng dụng',
    ctaLabel: 'Góp ý ngay',
    actionType: 'feedback',
    surfaceClass: 'bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950',
    ctaClass: 'bg-slate-900 text-white hover:bg-slate-800',
  },
];

interface BannerCarouselProps {
  onAction: (actionType: BannerActionType) => void;
}

export const BannerCarousel: React.FC<BannerCarouselProps> = ({ onAction }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const child = el.children[index] as HTMLElement | undefined;
    if (!child) return;
    el.scrollTo({
      left: child.offsetLeft,
      behavior: 'smooth',
    });
    setActiveIndex(index);
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % HOME_BANNERS.length;
        const el = scrollerRef.current;
        const child = el?.children[next] as HTMLElement | undefined;
        if (el && child) {
          el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
        }
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.children.length === 0) return;
    const firstChild = el.children[0] as HTMLElement;
    const step = firstChild.offsetWidth + 12;
    if (step <= 0) return;
    const idx = Math.round(el.scrollLeft / step);
    const bounded = Math.max(0, Math.min(HOME_BANNERS.length - 1, idx));
    if (bounded !== activeIndex) {
      setActiveIndex(bounded);
    }
  };

  return (
    <div
      data-testid="home-banner-carousel"
      onPointerDown={() => setPaused(true)}
      onPointerUp={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth"
      >
        {HOME_BANNERS.map((banner) => (
          <div
            key={banner.id}
            className={`flex min-h-[126px] w-[calc(100%-20px)] shrink-0 snap-start flex-col justify-between rounded-2xl p-4 shadow-xs ${banner.surfaceClass}`}
          >
            <div>
              <span className="inline-block rounded-md bg-black/15 px-2 py-0.5 text-[11px] font-semibold">
                {banner.category}
              </span>
              <h3 className="mt-2 font-display text-sm font-bold leading-snug line-clamp-2">
                {banner.title}
              </h3>
            </div>
            <div className="mt-3">
              <button
                type="button"
                onClick={() => onAction(banner.actionType)}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${banner.ctaClass}`}
              >
                <span>{banner.ctaLabel}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Dot Indicators */}
      <div className="mt-2.5 flex items-center justify-center gap-1.5">
        {HOME_BANNERS.map((banner, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={banner.id}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Xem bảng tin ${idx + 1}: ${banner.category}`}
              className={`h-1.5 rounded-full transition-all ${
                active
                  ? 'w-5 bg-emerald-700 dark:bg-emerald-400'
                  : 'w-1.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
