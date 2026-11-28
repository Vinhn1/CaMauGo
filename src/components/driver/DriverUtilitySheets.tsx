import React from 'react';
import {
  Bell,
  CalendarClock,
  ExternalLink,
  Flame,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react';
import { buildExternalDirectionsUrl, haversineDistanceKm } from '../../shared/dispatch';
import { CAMAU_LANDMARKS } from '../../shared/landmarks';
import type { Coordinates, DriverProfile, PartnerHTX, Trip } from '../../shared/types';
import { Badge, Button } from '../ui';

export type DriverUtilitySheetKind =
  | null
  | 'hotspots'
  | 'scheduled'
  | 'preferences'
  | 'safety';

export interface DriverShiftPreferences {
  soundAlert: boolean;
  keepScreenAwake: boolean;
  acceptInterprovince: boolean;
  preferredArea: 'Cà Mau' | 'Bạc Liêu' | 'Cả hai';
}

interface DriverUtilitySheetsProps {
  activeSheet: DriverUtilitySheetKind;
  activeDriver: DriverProfile;
  partners: PartnerHTX[];
  scheduledTrips: Trip[];
  preferences: DriverShiftPreferences;
  onUpdatePreferences: (next: DriverShiftPreferences) => void;
  onMoveToCoords: (coords: Coordinates, placeName: string) => void;
  onClose: () => void;
}

const HOTSPOT_IDS = [
  'lm-san-bay',
  'lm-bv-sannhi',
  'lm-vincom',
  'lm-ben-xe',
  'lm-ben-tau-datmui',
  'lm-quang-truong-bl',
];

export const DriverUtilitySheets: React.FC<DriverUtilitySheetsProps> = ({
  activeSheet,
  activeDriver,
  partners,
  scheduledTrips,
  preferences,
  onUpdatePreferences,
  onMoveToCoords,
  onClose,
}) => {
  if (!activeSheet) return null;

  const hotspots = CAMAU_LANDMARKS.filter((lm) => HOTSPOT_IDS.includes(lm.id));
  const driverPartner =
    partners.find((p) => p.id === activeDriver.htxId) ?? partners[0];

  const metaMap: Record<
    Exclude<DriverUtilitySheetKind, null>,
    { title: string; subtitle: string; icon: React.ReactNode }
  > = {
    hotspots: {
      title: 'Điểm đón đông tại Cà Mau',
      subtitle: 'Gợi ý các khu vực thường xuyên có khách đặt xe',
      icon: <Flame className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
    },
    scheduled: {
      title: 'Lịch đặt trước',
      subtitle: 'Các chuyến hẹn giờ đón sắp tới trong khu vực',
      icon: <CalendarClock className="h-5 w-5 text-sky-600 dark:text-sky-400" />,
    },
    preferences: {
      title: 'Cài đặt nhận cuốc',
      subtitle: 'Tùy chỉnh trải nghiệm khi bật Online',
      icon: <SlidersHorizontal className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />,
    },
    safety: {
      title: 'An toàn & Hỗ trợ khẩn cấp',
      subtitle: 'Liên hệ nhanh khi gặp sự cố trên đường',
      icon: <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />,
    },
  };

  const currentMeta = metaMap[activeSheet];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={currentMeta.title}
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
              {currentMeta.icon}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                {currentMeta.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sheet Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeSheet === 'hotspots' && (
            <div className="flex flex-col gap-2.5">
              {hotspots.map((lm) => {
                const distKm = haversineDistanceKm(activeDriver.location, lm.coords);
                return (
                  <div
                    key={lm.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {lm.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {lm.address}
                        </p>
                      </div>
                      <Badge tone="emerald">{distKm.toFixed(1)} km</Badge>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <a
                        href={buildExternalDirectionsUrl(lm.coords)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>Chỉ đường</span>
                      </a>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onMoveToCoords(lm.coords, lm.name);
                          onClose();
                        }}
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Tới khu vực này</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeSheet === 'scheduled' && (
            <div className="flex flex-col gap-3">
              {scheduledTrips.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
                  <CalendarClock className="mx-auto h-7 w-7 text-emerald-700 dark:text-emerald-400" />
                  <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                    Chưa có chuyến đặt trước phù hợp
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Khi hành khách đặt lịch đón sân bay, bến xe hoặc bệnh viện trong khu vực của bạn, chuyến sẽ hiển thị tại đây.
                  </p>
                </div>
              ) : (
                scheduledTrips.map((trip) => (
                  <div
                    key={trip.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="amber">Hẹn lúc {trip.scheduledAt || 'Sắp tới'}</Badge>
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {trip.estimatedDistanceKm.toFixed(1)} km
                      </span>
                    </div>
                    <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {trip.pickup.name} → {trip.dropoff.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Hành khách: {trip.passengerName}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSheet === 'preferences' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Khu vực ưu tiên nhận cuốc
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['Cà Mau', 'Bạc Liêu', 'Cả hai'] as const).map((area) => {
                    const active = preferences.preferredArea === area;
                    return (
                      <button
                        key={area}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdatePreferences({ ...preferences, preferredArea: area })
                        }
                        className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/40">
                <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        Âm báo khi có cuốc mới
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Phát chuông nhắc trong 20 giây nhận cuốc
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.soundAlert}
                    onChange={(e) =>
                      onUpdatePreferences({ ...preferences, soundAlert: e.target.checked })
                    }
                    className="h-5 w-5 accent-emerald-700"
                  />
                </label>

                <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        Giữ sáng màn hình khi Online
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Tự bật WakeLock để không lỡ cuốc xe
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.keepScreenAwake}
                    onChange={(e) =>
                      onUpdatePreferences({
                        ...preferences,
                        keepScreenAwake: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-emerald-700"
                  />
                </label>

                <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        Nhận chuyến tuyến Quốc lộ 1A
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Kết nối giữa TP. Cà Mau và Bạc Liêu
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.acceptInterprovince}
                    onChange={(e) =>
                      onUpdatePreferences({
                        ...preferences,
                        acceptInterprovince: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-emerald-700"
                  />
                </label>
              </div>

              <Button variant="primary" fullWidth onClick={onClose}>
                Lưu cài đặt
              </Button>
            </div>
          )}

          {activeSheet === 'safety' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                <p className="font-bold">Ưu tiên an toàn khi lái xe</p>
                <p className="mt-1 leading-relaxed">
                  Chỉ chạm màn hình khi xe đã dừng đỗ an toàn. Bạn có toàn quyền bỏ qua cuốc xe trong 20 giây mà không bị tính lỗi.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href="tel:113"
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                >
                  <Phone className="h-4 w-4" />
                  <span>Công an 113</span>
                </a>
                <a
                  href="tel:115"
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-3 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Phone className="h-4 w-4" />
                  <span>Cấp cứu 115</span>
                </a>
              </div>

              {driverPartner && (
                <a
                  href={`tel:${driverPartner.hotline.replace(/\s+/g, '')}`}
                  className="flex min-h-[54px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Tổng đài {driverPartner.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {driverPartner.hotline}
                    </p>
                  </div>
                  <Phone className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
