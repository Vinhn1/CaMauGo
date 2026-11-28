import React, { useState } from 'react';
import { BellRing, CheckCircle2, ChevronLeft, ChevronRight, Power, ShieldCheck, X } from 'lucide-react';
import { Button } from '../ui';

interface DriverApprovedOnboardingProps {
  open: boolean;
  driverName: string;
  onConfirmEnterDriverMode: () => void;
  onClose: () => void;
}

const GUIDE_SLIDES = [
  {
    step: 1,
    icon: Power,
    badge: 'Bước 1 / 3 · Sẵn sàng chạy',
    title: 'Cách bật Online nhận cuốc',
    body: 'Tại màn hình Nhận cuốc, bấm nút "Bật Online nhận cuốc" khi bạn đã sẵn sàng. Hệ thống tự giữ sáng màn hình và cập nhật vị trí GPS để tìm khách gần nhất.',
    tip: 'Khi nghỉ ca hoặc bận việc riêng, chỉ cần bấm "Chuyển Offline" để ngừng nhận cuốc.',
  },
  {
    step: 2,
    icon: BellRing,
    badge: 'Bước 2 / 3 · Chủ động hoàn toàn',
    title: 'Nhận hoặc bỏ cuốc trong 20 giây',
    body: 'Mỗi khi có hành khách gần bạn, thông báo sẽ hiện điểm đón, điểm đến và khoảng cách kèm đồng hồ 20 giây. Bạn có toàn quyền bấm "Nhận chuyến" hoặc "Bỏ qua".',
    tip: 'CaMauGo không ép cuốc và không xử phạt khi bạn bỏ qua chuyến không phù hợp.',
  },
  {
    step: 3,
    icon: ShieldCheck,
    badge: 'Bước 3 / 3 · An toàn & minh bạch',
    title: 'An toàn khi chạy xe',
    body: 'Luôn xác nhận đúng hành khách tại điểm đón, tuân thủ luật giao thông và liên hệ qua nút Gọi hoặc Nhắn Zalo trong ứng dụng khi cần trao đổi.',
    tip: 'Cước chuyến đi do bạn tự tính theo đồng hồ kiểm định hoặc thỏa thuận trực tiếp với khách.',
  },
];

export const DriverApprovedOnboarding: React.FC<DriverApprovedOnboardingProps> = ({
  open,
  driverName,
  onConfirmEnterDriverMode,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);

  if (!open) return null;

  const slide = GUIDE_SLIDES[slideIdx];
  const Icon = slide.icon;
  const isLast = slideIdx === GUIDE_SLIDES.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chào mừng tài xế CaMauGo"
    >
      <div className="flex w-full max-w-[460px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        {/* Top Congrats Header */}
        <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 px-5 pt-5 pb-4 text-white">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-amber-300 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-100">
                Hồ sơ đã được duyệt
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn tài xế"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <h2 className="mt-2 font-display text-lg font-extrabold leading-snug">
            Chúc mừng {driverName} trở thành tài xế CaMauGo!
          </h2>
          <p className="mt-1 text-xs text-emerald-50/90">
            Xem nhanh 3 bước hướng dẫn trước khi chuyển sang chế độ tài xế.
          </p>
        </div>

        {/* Slide Body */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {slide.badge}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {GUIDE_SLIDES.map((s, i) => (
                <span
                  key={s.step}
                  className={`h-1.5 rounded-full transition-all ${
                    i === slideIdx
                      ? 'w-6 bg-emerald-700 dark:bg-emerald-400'
                      : 'w-2 bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Icon className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
              {slide.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {slide.body}
            </p>
            <p className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              {slide.tip}
            </p>
          </div>

          {/* Navigation Controls */}
          <div className="mt-5 flex items-center gap-2.5">
            {slideIdx > 0 ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => setSlideIdx((idx) => Math.max(0, idx - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trước</span>
              </Button>
            ) : (
              <Button variant="ghost" size="md" onClick={onClose}>
                Để sau
              </Button>
            )}

            {!isLast ? (
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => setSlideIdx((idx) => Math.min(GUIDE_SLIDES.length - 1, idx + 1))}
              >
                <span>Tiếp theo</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  setSlideIdx(0);
                  onConfirmEnterDriverMode();
                }}
              >
                <span>Vào chế độ tài xế</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
