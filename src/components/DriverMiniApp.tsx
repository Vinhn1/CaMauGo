import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  BellRing,
  CalendarClock,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Flame,
  Info,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Navigation,
  Phone,
  Power,
  Route,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Star,
  User,
  X,
} from 'lucide-react';
import {
  GPS_PING_INTERVAL_MS,
  buildExternalDirectionsUrl,
  haversineDistanceKm,
} from '../shared/dispatch';
import { summarizeDriverReviews } from '../shared/driverReviews';
import { formatMaskedZaloPhone, formatOnlineDuration, getServiceMeta } from '../shared/services';
import type { AppSnapshot, Coordinates, Trip, TripStatus } from '../shared/types';
import { playDriverAlertChime, requestDriverScreenWakeLock } from '../utils/zmpBridge';
import { CaMauMap } from './CaMauMap';
import { TopActionPair } from './TopActionPair';
import { RoleSwitchDebugCard, type AppRole } from './debug/RoleSwitchDebugCard';
import { DriverReviewsView } from './driver/DriverReviewsView';
import {
  DriverUtilitySheets,
  type DriverShiftPreferences,
  type DriverUtilitySheetKind,
} from './driver/DriverUtilitySheets';
import { DriverVehicleProfileView } from './driver/DriverVehicleProfileView';
import { Avatar, Badge, Button, Card, QuickActionTile } from './ui';

interface DriverMiniAppProps {
  snapshot: AppSnapshot;
  linkedDriverId?: string;
  onToggleShift: (
    driverId: string,
    online: boolean,
    coords?: Coordinates
  ) => Promise<{ ok: boolean; error?: string }>;
  onSendPing: (driverId: string, coords: Coordinates, headingDeg?: number) => void;
  onRespondOffer: (
    tripId: string,
    driverId: string,
    action: 'ACCEPT' | 'DECLINE'
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTripStatus: (
    tripId: string,
    nextStatus: TripStatus,
    actorRole: 'DRIVER',
    cancelReason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSendMessage?: (
    tripId: string,
    senderRole: 'PASSENGER' | 'DRIVER',
    senderName: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSwitchRole?: (nextRole: AppRole) => void;
  isDebugRoleMode?: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenFeedback: () => void;
}

type DriverBottomTab = 'orders' | 'stats' | 'history' | 'account';
type HistoryFilter = 'all' | 'completed' | 'cancelled';

const QUICK_DRIVER_CHATS = [
  'Tôi đang di chuyển tới điểm đón ngay.',
  'Tôi đã tới điểm đón, xe biển vàng bật đèn báo.',
  'Quý khách đứng chờ giúp tôi 2 phút nhé.',
];

export const DriverMiniApp: React.FC<DriverMiniAppProps> = ({
  snapshot,
  linkedDriverId,
  onToggleShift,
  onSendPing,
  onRespondOffer,
  onUpdateTripStatus,
  onSendMessage,
  onSwitchRole,
  isDebugRoleMode = false,
  darkMode,
  onToggleDarkMode,
  unreadCount,
  onOpenNotifications,
  onOpenFeedback,
}) => {
  const [bottomTab, setBottomTab] = useState<DriverBottomTab>('orders');
  const [accountSubView, setAccountSubView] = useState<'main' | 'vehicle_profile' | 'reviews'>('main');
  const [reviewsReturnTab, setReviewsReturnTab] = useState<'account' | 'stats'>('account');
  const [selectedDriverId, setSelectedDriverId] = useState<string>(linkedDriverId || 'drv-minh');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showFullMapModal, setShowFullMapModal] = useState(false);
  const [legalExpanded, setLegalExpanded] = useState(false);
  const [activeUtilitySheet, setActiveUtilitySheet] = useState<DriverUtilitySheetKind>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [selectedHistoryTrip, setSelectedHistoryTrip] = useState<Trip | null>(null);
  const [preferences, setPreferences] = useState<DriverShiftPreferences>({
    soundAlert: true,
    keepScreenAwake: true,
    acceptInterprovince: true,
    preferredArea: 'Cà Mau',
  });

  const wakeLockReleaseRef = useRef<(() => Promise<void>) | null>(null);
  const lastAlertedTripRef = useRef<string | null>(null);

  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);

  useEffect(() => {
    if (linkedDriverId && snapshot.drivers.some((d) => d.id === linkedDriverId)) {
      setSelectedDriverId(linkedDriverId);
    }
  }, [linkedDriverId, snapshot.drivers]);

  const activeDriver = useMemo(
    () => snapshot.drivers.find((d) => d.id === selectedDriverId) ?? snapshot.drivers[0],
    [snapshot.drivers, selectedDriverId]
  );

  const incomingOfferTrip = useMemo(
    () =>
      snapshot.trips.find(
        (t) => t.status === 'SEARCHING' && t.offeredDriverId === activeDriver?.id
      ) ?? null,
    [snapshot.trips, activeDriver?.id]
  );

  const currentTrip = useMemo(
    () =>
      snapshot.trips.find(
        (t) =>
          t.driverId === activeDriver?.id &&
          ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].includes(t.status)
      ) ?? null,
    [snapshot.trips, activeDriver?.id]
  );

  const scheduledTrips = useMemo(
    () =>
      snapshot.trips.filter(
        (t) =>
          Boolean(t.scheduledAt) &&
          ['SEARCHING', 'ACCEPTED', 'ARRIVED'].includes(t.status)
      ),
    [snapshot.trips]
  );

  const driverHistoryTrips = useMemo(
    () =>
      snapshot.trips.filter(
        (t) =>
          t.driverId === activeDriver?.id &&
          ['COMPLETED', 'CANCELLED_BY_PASSENGER', 'CANCELLED_BY_DRIVER'].includes(t.status)
      ),
    [snapshot.trips, activeDriver?.id]
  );

  const completedTrips = useMemo(
    () => driverHistoryTrips.filter((t) => t.status === 'COMPLETED'),
    [driverHistoryTrips]
  );

  const filteredHistoryTrips = useMemo(() => {
    if (historyFilter === 'completed') {
      return driverHistoryTrips.filter((t) => t.status === 'COMPLETED');
    }
    if (historyFilter === 'cancelled') {
      return driverHistoryTrips.filter((t) => t.status !== 'COMPLETED');
    }
    return driverHistoryTrips;
  }, [driverHistoryTrips, historyFilter]);

  const reviewsSummary = useMemo(
    () =>
      activeDriver
        ? summarizeDriverReviews(snapshot.trips, activeDriver.id, activeDriver.rating)
        : { reviews: [], totalReviews: 0, averageStars: 5, distribution: [], topTags: [] },
    [snapshot.trips, activeDriver]
  );

  const openDriverReviews = (fromTab: 'account' | 'stats') => {
    setReviewsReturnTab(fromTab);
    setBottomTab('account');
    setAccountSubView('reviews');
  };

  // Deterministic 7-day non-monetary trip volume distribution derived from driver stats
  const weeklyTripBars = useMemo(() => {
    const todayCount = activeDriver?.completedTripsToday ?? 0;
    const weekTotal = Math.max(activeDriver?.completedTripsWeek ?? 0, todayCount);
    const remaining = Math.max(0, weekTotal - todayCount);
    const weights = [0.16, 0.14, 0.18, 0.15, 0.2, 0.17];
    const priorDays = weights.map((w) => Math.max(0, Math.round(remaining * w)));
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'HN'];
    const values = [...priorDays, todayCount];
    const maxVal = Math.max(1, ...values);
    return labels.map((label, idx) => ({
      label,
      count: values[idx],
      pct: Math.max(10, Math.round((values[idx] / maxVal) * 100)),
      isToday: idx === 6,
    }));
  }, [activeDriver?.completedTripsToday, activeDriver?.completedTripsWeek]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (incomingOfferTrip && lastAlertedTripRef.current !== incomingOfferTrip.id) {
      lastAlertedTripRef.current = incomingOfferTrip.id;
      if (preferences.soundAlert) {
        playDriverAlertChime();
      }
    }
  }, [incomingOfferTrip, preferences.soundAlert]);

  const [liveGpsActive, setLiveGpsActive] = useState(false);
  useEffect(() => {
    if (!liveGpsActive || !activeDriver || activeDriver.shiftStatus === 'OFFLINE') {
      return;
    }
    const interval = setInterval(() => {
      onSendPing(activeDriver.id, activeDriver.location, activeDriver.headingDeg);
    }, GPS_PING_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [
    liveGpsActive,
    activeDriver?.id,
    activeDriver?.shiftStatus,
    activeDriver?.location,
    activeDriver?.headingDeg,
    onSendPing,
  ]);

  const handleToggleShift = async () => {
    if (!activeDriver) return;
    setShiftError(null);
    const nextOnline = activeDriver.shiftStatus === 'OFFLINE';

    if (nextOnline && preferences.keepScreenAwake) {
      const wl = await requestDriverScreenWakeLock();
      wakeLockReleaseRef.current = wl.release;
      setWakeLockActive(wl.active);
    } else if (!nextOnline) {
      await wakeLockReleaseRef.current?.();
      wakeLockReleaseRef.current = null;
      setWakeLockActive(false);
    }

    const res = await onToggleShift(activeDriver.id, nextOnline, activeDriver.location);
    if (!res.ok) {
      setShiftError(res.error || 'Không thể đổi trạng thái ca.');
    } else {
      setLiveGpsActive(nextOnline);
      setActionMessage(
        nextOnline
          ? 'Đã bật Online — hệ thống sẵn sàng gửi cuốc gần bạn.'
          : 'Đã chuyển sang Offline nghỉ ca.'
      );
    }
  };

  const handleRefreshGps = () => {
    if (!activeDriver) return;
    onSendPing(activeDriver.id, activeDriver.location, activeDriver.headingDeg);
    setActionMessage('Đã đồng bộ vị trí GPS hiện tại trên bản đồ Cà Mau.');
  };

  const handleMoveToHotspot = (coords: Coordinates, placeName: string) => {
    if (!activeDriver) return;
    const angle =
      (Math.atan2(coords.lng - activeDriver.location.lng, coords.lat - activeDriver.location.lat) *
        180) /
      Math.PI;
    onSendPing(activeDriver.id, coords, Math.round(angle));
    setActionMessage(`Đã cập nhật vị trí xe tại khu vực ${placeName}.`);
  };

  const handleSimulateMovement = () => {
    if (!activeDriver || !currentTrip) return;
    const target =
      currentTrip.status === 'ACCEPTED' ? currentTrip.pickup.coords : currentTrip.dropoff.coords;
    const nextLat = activeDriver.location.lat + (target.lat - activeDriver.location.lat) * 0.45;
    const nextLng = activeDriver.location.lng + (target.lng - activeDriver.location.lng) * 0.45;
    const angle =
      (Math.atan2(target.lng - activeDriver.location.lng, target.lat - activeDriver.location.lat) *
        180) /
      Math.PI;
    onSendPing(activeDriver.id, { lat: nextLat, lng: nextLng }, Math.round(angle));
    setActionMessage('Đã cập nhật tọa độ GPS xe di chuyển trên bản đồ.');
  };

  const handleOfferDecision = async (action: 'ACCEPT' | 'DECLINE') => {
    if (!incomingOfferTrip || !activeDriver) return;
    setActionMessage(null);
    const res = await onRespondOffer(incomingOfferTrip.id, activeDriver.id, action);
    if (!res.ok) {
      setActionMessage(res.error || 'Thao tác không thành công.');
    } else if (action === 'DECLINE') {
      setActionMessage('Đã bỏ qua cuốc xe — không tính lỗi theo Điều 75 NĐ 158/2024.');
    }
  };

  const handleSendChat = async (textOverride?: string) => {
    if (!currentTrip || !activeDriver || !onSendMessage) return;
    const content = (textOverride ?? chatText).trim();
    if (!content) return;
    setChatSending(true);
    const res = await onSendMessage(currentTrip.id, 'DRIVER', activeDriver.name, content);
    setChatSending(false);
    if (res.ok && !textOverride) {
      setChatText('');
    }
  };

  const offerRemainingSec =
    incomingOfferTrip?.offerExpiresAt
      ? Math.max(0, Math.ceil((incomingOfferTrip.offerExpiresAt - nowMs) / 1000))
      : 0;

  const getServiceLabel = (type?: string) =>
    getServiceMeta((type as 'TAXI_4' | 'TAXI_7' | 'BIKE' | 'EXPRESS') ?? 'TAXI_4').name;

  const focusedTripForMap = currentTrip ?? incomingOfferTrip ?? null;

  const handleSwitchBottomTab = (nextTab: DriverBottomTab) => {
    setBottomTab(nextTab);
    if (nextTab !== 'account') {
      setAccountSubView('main');
    }
  };

  const renderMainPanel = () => {
    if (!activeDriver) return null;

    // TAB 1: NHẬN CUỐC
    if (bottomTab === 'orders') {
      return (
        <div className="flex flex-col gap-4">
          {/* Compact Synchronized Emerald Hero Banner (matches Passenger Home proportions) */}
          <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 p-3.5 text-white shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <Avatar src={activeDriver.avatarUrl} name={activeDriver.name} size="sm" />
                  <span
                    aria-hidden="true"
                    className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-emerald-800 ${
                      activeDriver.shiftStatus === 'OFFLINE'
                        ? 'bg-slate-300'
                        : activeDriver.shiftStatus === 'ON_TRIP'
                        ? 'bg-amber-400'
                        : 'bg-emerald-300'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-[15px] font-extrabold leading-tight text-white truncate">
                    {activeDriver.name}
                  </h1>
                  <div className="mt-1 flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0 rounded-md bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-slate-950">
                      {activeDriver.plateNumber}
                    </span>
                    <span className="text-[11px] text-emerald-100/90 truncate">
                      {activeDriver.htxName}
                    </span>
                  </div>
                </div>
              </div>

              <TopActionPair
                darkMode={darkMode}
                onToggleDarkMode={onToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={onOpenNotifications}
                tone="on-dark"
              />
            </div>

            {/* Single-Row Compact Shift Control Bar */}
            <div className="mt-3 flex items-center justify-between gap-2.5 rounded-2xl bg-white/12 px-3 py-2 backdrop-blur-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      activeDriver.shiftStatus === 'OFFLINE'
                        ? 'bg-slate-300'
                        : activeDriver.shiftStatus === 'ON_TRIP'
                        ? 'bg-amber-400'
                        : 'bg-emerald-300'
                    }`}
                  />
                  <p className="font-display text-xs font-bold text-white truncate">
                    {activeDriver.shiftStatus === 'OFFLINE'
                      ? 'Đang ngoại tuyến'
                      : activeDriver.shiftStatus === 'ON_TRIP'
                      ? 'Đang chở khách'
                      : 'Trực tuyến · Sẵn sàng'}
                  </p>
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-100/85 truncate">
                  <Smartphone className="mr-1 inline h-3 w-3 text-amber-300" />
                  {preferences.preferredArea} ·{' '}
                  {wakeLockActive || activeDriver.shiftStatus !== 'OFFLINE'
                    ? 'GPS 4s'
                    : 'GPS tạm dừng'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleShift}
                disabled={
                  activeDriver.verificationStatus !== 'APPROVED' ||
                  activeDriver.shiftStatus === 'ON_TRIP'
                }
                className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold shadow-xs transition-colors whitespace-nowrap disabled:opacity-50 ${
                  activeDriver.shiftStatus === 'OFFLINE'
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'bg-white text-emerald-900 hover:bg-emerald-50'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>
                  {activeDriver.shiftStatus === 'OFFLINE' ? 'Bật Online' : 'Tắt Online'}
                </span>
              </button>
            </div>
            {shiftError && (
              <p className="mt-2 text-xs font-medium text-amber-200">{shiftError}</p>
            )}
          </div>

          {/* 4x2 Driver Functional Quick-Action Grid (Exact unified style with Passenger Home) */}
          <div className="grid grid-cols-4 gap-2.5">
            <QuickActionTile
              label="Điểm đón đông"
              accent="amber"
              icon={<Flame className="h-5 w-5" />}
              onClick={() => setActiveUtilitySheet('hotspots')}
            />
            <QuickActionTile
              label="Đặt trước"
              accent="sky"
              badgeText={scheduledTrips.length > 0 ? `${scheduledTrips.length} lịch` : undefined}
              badgeTone="emerald"
              icon={<CalendarClock className="h-5 w-5" />}
              onClick={() => setActiveUtilitySheet('scheduled')}
            />
            <QuickActionTile
              label="Định vị GPS"
              accent="emerald"
              icon={<LocateFixed className="h-5 w-5" />}
              onClick={handleRefreshGps}
            />
            <QuickActionTile
              label="Bản đồ lớn"
              accent="emerald"
              icon={<MapIcon className="h-5 w-5" />}
              onClick={() => setShowFullMapModal(true)}
            />
            <QuickActionTile
              label="Cài đặt ca"
              accent="slate"
              icon={<SlidersHorizontal className="h-5 w-5" />}
              onClick={() => setActiveUtilitySheet('preferences')}
            />
            <QuickActionTile
              label="An toàn SOS"
              accent="amber"
              icon={<ShieldAlert className="h-5 w-5" />}
              onClick={() => setActiveUtilitySheet('safety')}
            />
            <QuickActionTile
              label="Hồ sơ & Xe"
              accent="emerald"
              icon={<Car className="h-5 w-5" />}
              onClick={() => {
                setBottomTab('account');
                setAccountSubView('vehicle_profile');
              }}
            />
            <QuickActionTile
              label="Góp ý"
              accent="amber"
              icon={<Star className="h-5 w-5" />}
              onClick={onOpenFeedback}
            />
          </div>

          {activeDriver.verificationStatus !== 'APPROVED' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-semibold">
                {activeDriver.verificationStatus === 'PENDING_VERIFICATION'
                  ? 'Hồ sơ tài xế đang chờ duyệt 2 lớp từ trang quản trị.'
                  : `Hồ sơ bị từ chối: ${activeDriver.rejectionReason || 'Chưa đạt yêu cầu'}`}
              </p>
            </div>
          )}

          {actionMessage && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/75 px-3.5 py-2.5 text-xs font-medium text-emerald-950 dark:border-emerald-800/80 dark:bg-emerald-950/45 dark:text-emerald-200"
            >
              <span>{actionMessage}</span>
              <button
                type="button"
                aria-label="Ẩn thông báo"
                onClick={() => setActionMessage(null)}
                className="shrink-0 text-emerald-700 hover:text-emerald-900 dark:text-emerald-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Incoming 20-Second Ride Offer (Zero Price) */}
          {incomingOfferTrip && (
            <div
              data-testid="driver-incoming-offer"
              className="flex flex-col gap-3.5 rounded-2xl border-2 border-emerald-600 bg-emerald-50/80 p-4 shadow-sm dark:border-emerald-500 dark:bg-emerald-950/40"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-emerald-950 dark:text-emerald-200">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950">
                    <BellRing className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-display text-base font-bold">
                      Có cuốc xe mới gần bạn!
                    </span>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                      {getServiceLabel(incomingOfferTrip.serviceType)} · Chạm nhận trước khi hết giờ
                    </p>
                  </div>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 font-mono text-base font-extrabold text-slate-950 tabular-nums">
                  {offerRemainingSec}s
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200/80 bg-white p-3.5 text-sm dark:border-emerald-900/60 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <Badge tone="emerald">{getServiceLabel(incomingOfferTrip.serviceType)}</Badge>
                  <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    {incomingOfferTrip.estimatedDistanceKm.toFixed(1)} km · Cách{' '}
                    {haversineDistanceKm(activeDriver.location, incomingOfferTrip.pickup.coords).toFixed(2)}{' '}
                    km
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Điểm đón</span>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {incomingOfferTrip.pickup.name}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Điểm đến</span>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {incomingOfferTrip.dropoff.name}
                    </p>
                  </div>
                </div>
                {incomingOfferTrip.scheduledAt && (
                  <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Đặt trước lúc: {incomingOfferTrip.scheduledAt}
                  </p>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                Điều 75 NĐ 158/2024: Bạn có toàn quyền bỏ qua cuốc xe mà không bị xử phạt.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <Button size="lg" variant="outline" onClick={() => handleOfferDecision('DECLINE')}>
                  Bỏ qua
                </Button>
                <Button size="lg" variant="primary" onClick={() => handleOfferDecision('ACCEPT')}>
                  Nhận chuyến
                </Button>
              </div>
            </div>
          )}

          {/* Active Trip Execution Controls */}
          {currentTrip && (
            <Card padding="md" className="border-emerald-200 dark:border-emerald-800/80">
              <div data-testid="driver-active-trip" className="flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="emerald">
                    {currentTrip.status === 'ACCEPTED' && 'Đang đến đón'}
                    {currentTrip.status === 'ARRIVED' && 'Đã đến điểm đón'}
                    {currentTrip.status === 'IN_PROGRESS' && 'Đã đón khách · Đang di chuyển'}
                  </Badge>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {currentTrip.estimatedDistanceKm.toFixed(1)} km
                  </span>
                </div>

                {/* Passenger Card & Quick Call / Chat */}
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={currentTrip.passengerName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {currentTrip.passengerName}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {formatMaskedZaloPhone(currentTrip.passengerPhone)} ·{' '}
                          {getServiceLabel(currentTrip.serviceType)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`tel:${currentTrip.passengerPhone}`}
                        aria-label="Gọi cho hành khách"
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                      {onSendMessage && (
                        <button
                          type="button"
                          onClick={() => setShowChat((s) => !s)}
                          aria-label="Nhắn Zalo cho hành khách"
                          className="relative flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <MessageCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                          <span>Nhắn tin</span>
                          {currentTrip.messages.length > 0 && (
                            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white dark:bg-emerald-500 dark:text-slate-950">
                              {currentTrip.messages.length}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300">
                    <p>
                      Đón:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {currentTrip.pickup.name}
                      </strong>
                    </p>
                    <p className="mt-1">
                      Đến:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {currentTrip.dropoff.name}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* In-Trip Chat Drawer */}
                {showChat && onSendMessage && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                    <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                      Tin nhắn chuyến đi
                    </p>
                    <div className="flex max-h-36 flex-col gap-1.5 overflow-y-auto pb-2">
                      {currentTrip.messages.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Chưa có tin nhắn. Chọn câu nhanh bên dưới.
                        </p>
                      ) : (
                        currentTrip.messages.map((m) => (
                          <div
                            key={m.id}
                            className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs ${
                              m.senderRole === 'DRIVER'
                                ? 'self-end bg-emerald-700 text-white dark:bg-emerald-600'
                                : 'self-start bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <p>{m.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="mt-2 flex gap-1.5 overflow-x-auto pb-2">
                      {QUICK_DRIVER_CHATS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleSendChat(preset)}
                          className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                        placeholder="Nhắn cho hành khách..."
                        className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={chatSending}
                        onClick={() => handleSendChat()}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={buildExternalDirectionsUrl(
                      currentTrip.status === 'IN_PROGRESS'
                        ? currentTrip.dropoff.coords
                        : currentTrip.pickup.coords
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <span>Chỉ đường</span>
                  </a>
                  <Button
                    variant="outline"
                    onClick={handleSimulateMovement}
                    className="min-h-[44px]"
                  >
                    <Navigation className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span>Cập nhật GPS</span>
                  </Button>
                </div>

                {/* Step Progression CTA */}
                {currentTrip.status === 'ACCEPTED' && (
                  <Button
                    size="lg"
                    variant="primary"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'ARRIVED', 'DRIVER')}
                  >
                    Đã đến điểm đón
                  </Button>
                )}
                {currentTrip.status === 'ARRIVED' && (
                  <Button
                    size="lg"
                    variant="primary"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'IN_PROGRESS', 'DRIVER')}
                  >
                    Đã đón khách · Bắt đầu
                  </Button>
                )}
                {currentTrip.status === 'IN_PROGRESS' && (
                  <Button
                    size="lg"
                    variant="primary"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'COMPLETED', 'DRIVER')}
                  >
                    Hoàn thành chuyến
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* 4 Polished Non-Money KPI Cards with subtle icon chips */}
          <div className="grid grid-cols-2 gap-2.5">
            <Card padding="sm">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Số chuyến hôm nay
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Car className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {activeDriver.completedTripsToday} chuyến
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Tổng quãng đường
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  <Route className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {activeDriver.totalDistanceKmToday.toFixed(1)} km
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Thời gian online
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Clock className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatOnlineDuration(activeDriver.onlineMinutesToday)}
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Điểm đánh giá
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Star className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {activeDriver.rating.toFixed(1)}★
              </p>
            </Card>
          </div>

          {/* Live Regional Map */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Bản đồ khu vực hoạt động
              </h2>
              <button
                type="button"
                onClick={() => setShowFullMapModal(true)}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
              >
                Mở toàn màn hình
              </button>
            </div>
            <CaMauMap
              drivers={snapshot.drivers}
              activeTrip={focusedTripForMap}
              focusCoords={activeDriver.location}
              onExpand={() => setShowFullMapModal(true)}
              heightClass="h-[220px]"
              compactLabels
            />
          </div>

          {!incomingOfferTrip && !currentTrip && activeDriver.verificationStatus === 'APPROVED' && (
            <Card padding="md" className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {activeDriver.shiftStatus === 'ONLINE'
                    ? 'Đang chờ cuốc xe quanh khu vực Cà Mau'
                    : 'Bật Online để bắt đầu nhận cuốc'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Mở "Điểm đón đông" để xem các khu vực nhiều khách gần bạn.
                </p>
              </div>
            </Card>
          )}
        </div>
      );
    }

    // TAB 2: THỐNG KÊ HOẠT ĐỘNG (Non-Money, Emerald synced)
    if (bottomTab === 'stats') {
      const acceptancePct =
        activeDriver.offersTotalCount > 0
          ? Math.round((activeDriver.offersAcceptedCount / activeDriver.offersTotalCount) * 100)
          : 100;
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Thống kê
            </h1>
            <TopActionPair
              darkMode={darkMode}
              onToggleDarkMode={onToggleDarkMode}
              unreadCount={unreadCount}
              onOpenNotifications={onOpenNotifications}
              tone="on-light"
            />
          </div>

          {/* Synchronized Emerald Stats Hero */}
          <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 p-4 text-white shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-emerald-100">Hiệu suất hôm nay</p>
              <Badge tone="plate">{activeDriver.plateNumber}</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-xs">
                <p className="text-[11px] text-emerald-100/90">Số chuyến hôm nay</p>
                <p className="mt-1 font-display text-xl font-extrabold text-amber-300 tabular-nums">
                  {activeDriver.completedTripsToday} chuyến
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-xs">
                <p className="text-[11px] text-emerald-100/90">Tổng quãng đường</p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {activeDriver.totalDistanceKmToday.toFixed(1)} km
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-xs">
                <p className="text-[11px] text-emerald-100/90">Thời gian online</p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {formatOnlineDuration(activeDriver.onlineMinutesToday)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openDriverReviews('stats')}
                className="rounded-2xl bg-white/12 p-3 text-left backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <p className="text-[11px] text-emerald-100/90">Điểm đánh giá</p>
                <p className="mt-1 font-display text-xl font-extrabold text-amber-300 tabular-nums">
                  {reviewsSummary.averageStars.toFixed(1)}★
                </p>
                <p className="mt-0.5 text-[10px] font-semibold text-emerald-100/90">
                  {reviewsSummary.totalReviews} nhận xét · Xem →
                </p>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-emerald-100/90">
              <span>{activeDriver.completedTripsWeek} chuyến tuần này</span>
              <span aria-hidden="true">·</span>
              <span>Tỷ lệ nhận cuốc: {acceptancePct}%</span>
            </div>
          </div>

          {/* 7-Day Trip Volume Bar Chart (Zero Money) */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Số chuyến 7 ngày gần nhất
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tổng {activeDriver.completedTripsWeek} chuyến hoàn thành trong tuần
                </p>
              </div>
              <Badge tone="emerald">Hoạt động</Badge>
            </div>

            <div className="mt-4 grid h-32 grid-cols-7 items-end gap-2 pt-3">
              {weeklyTripBars.map((bar) => (
                <div key={bar.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {bar.count}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      style={{ height: `${bar.pct}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        bar.isToday
                          ? 'bg-emerald-700 dark:bg-emerald-500'
                          : 'bg-emerald-100 dark:bg-emerald-950/80'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      bar.isToday
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Customer Reviews Preview Card inside Thống kê */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Đánh giá từ khách hàng
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {reviewsSummary.totalReviews > 0
                    ? `${reviewsSummary.averageStars.toFixed(1)}★ trung bình từ ${reviewsSummary.totalReviews} chuyến`
                    : 'Chưa có nhận xét nào từ hành khách'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openDriverReviews('stats')}
                className="min-h-[34px] rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
              >
                Xem tất cả
              </button>
            </div>
            <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
              {reviewsSummary.reviews.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Các đánh giá sao và lời khen của hành khách sẽ hiển thị tại đây.
                </p>
              ) : (
                reviewsSummary.reviews.slice(0, 2).map((rev) => (
                  <div key={rev.tripId} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {rev.passengerName}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {rev.stars}/5
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {rev.pickupName} → {rev.dropoffName}
                    </p>
                    {rev.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {rev.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {rev.comment && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        “{rev.comment}”
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card padding="md">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Các chuyến hoàn thành gần đây
            </h2>
            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
              {completedTrips.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Chưa có chuyến hoàn thành nào.
                </p>
              ) : (
                completedTrips.map((trip) => (
                  <div key={trip.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {trip.pickup.name} → {trip.dropoff.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {getServiceLabel(trip.serviceType)} · {trip.estimatedDistanceKm.toFixed(1)}{' '}
                        km
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {trip.rating && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {trip.rating.stars}
                        </span>
                      )}
                      <Badge tone="emerald">Hoàn thành</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      );
    }

    // TAB 3: LỊCH SỬ
    if (bottomTab === 'history') {
      return (
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Lịch sử
            </h1>
            <TopActionPair
              darkMode={darkMode}
              onToggleDarkMode={onToggleDarkMode}
              unreadCount={unreadCount}
              onOpenNotifications={onOpenNotifications}
              tone="on-light"
            />
          </div>

          {/* Filter Chips */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'all', label: `Tất cả (${driverHistoryTrips.length})` },
                { id: 'completed', label: `Hoàn thành (${completedTrips.length})` },
                {
                  id: 'cancelled',
                  label: `Đã hủy (${driverHistoryTrips.length - completedTrips.length})`,
                },
              ] as const
            ).map((tab) => {
              const active = historyFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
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

          {filteredHistoryTrips.length === 0 ? (
            <Card padding="lg" className="text-center text-xs text-slate-500 dark:text-slate-400">
              Chưa có chuyến xe nào trong mục này.
            </Card>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredHistoryTrips.map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedHistoryTrip(trip)}
                  className="w-full rounded-2xl border border-slate-100 bg-white p-3.5 text-left shadow-xs transition-colors hover:border-emerald-200 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-emerald-800"
                >
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {trip.pickup.name} → {trip.dropoff.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {new Date(trip.createdAt).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {getServiceLabel(trip.serviceType)} · {trip.estimatedDistanceKm.toFixed(1)} km
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Khách: {trip.passengerName}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {trip.rating && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {trip.rating.stars}
                        </span>
                      )}
                      <Badge tone={trip.status === 'COMPLETED' ? 'emerald' : 'rose'}>
                        {trip.status === 'COMPLETED' ? 'Hoàn thành' : 'Đã hủy'}
                      </Badge>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    // TAB 4: TÀI KHOẢN (Sub-view: Phương tiện & Hồ sơ)
    if (accountSubView === 'vehicle_profile') {
      return (
        <DriverVehicleProfileView
          activeDriver={activeDriver}
          allDrivers={snapshot.drivers}
          onSelectDriver={setSelectedDriverId}
          onBack={() => setAccountSubView('main')}
        />
      );
    }

    // TAB 4: TÀI KHOẢN (Sub-view: Đánh giá từ khách hàng)
    if (accountSubView === 'reviews') {
      return (
        <DriverReviewsView
          activeDriver={activeDriver}
          trips={snapshot.trips}
          backLabel={reviewsReturnTab === 'stats' ? 'Thống kê' : 'Tài khoản'}
          onBack={() => {
            setAccountSubView('main');
            setBottomTab(reviewsReturnTab);
          }}
        />
      );
    }

    // TAB 4: TÀI KHOẢN (Main compact view — no Chế độ khách, Phương tiện & Hồ sơ consolidated into 1 tab entry)
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Tài khoản
          </h1>
          <TopActionPair
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
            unreadCount={unreadCount}
            onOpenNotifications={onOpenNotifications}
            tone="on-light"
          />
        </div>

        {/* Synchronized Emerald Driver Profile Card */}
        <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 p-4 text-white shadow-sm">
          <div className="flex items-center gap-3.5">
            <Avatar src={activeDriver.avatarUrl} name={activeDriver.name} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-display text-base font-extrabold text-white break-words">
                  {activeDriver.name}
                </p>
                {isDebugRoleMode && <Badge tone="amber">Thử nghiệm</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-emerald-100/90 tabular-nums">
                {formatMaskedZaloPhone(activeDriver.phone)} · {activeDriver.htxName}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge tone="plate">{activeDriver.plateNumber}</Badge>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                  <BadgeCheck className="h-3.5 w-3.5 text-amber-300" />
                  {activeDriver.verificationStatus === 'APPROVED'
                    ? 'Tài xế đã xác minh'
                    : activeDriver.verificationStatus === 'PENDING_VERIFICATION'
                    ? 'Hồ sơ chờ duyệt'
                    : 'Cần kiểm tra hồ sơ'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Grouped Menu List (Phương tiện & Hồ sơ consolidated into 1 tab entry) */}
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={() => setAccountSubView('vehicle_profile')}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Car className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Phương tiện & Hồ sơ
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {activeDriver.vehicleModel} · {activeDriver.plateNumber} · GPLX {activeDriver.licenseClass}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openDriverReviews('account')}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Đánh giá từ khách hàng
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {reviewsSummary.averageStars.toFixed(1)}★ · {reviewsSummary.totalReviews} nhận xét từ hành khách
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setActiveUtilitySheet('preferences')}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Cài đặt nhận cuốc
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Khu vực ưu tiên: {preferences.preferredArea}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onOpenFeedback}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <MessageSquareHeart className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Góp ý & Đánh giá ứng dụng
                </span>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <div>
              <button
                type="button"
                onClick={() => setLegalExpanded((v) => !v)}
                aria-expanded={legalExpanded}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Info className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Giới thiệu & Pháp lý
                  </span>
                </div>
                {legalExpanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>
              {legalExpanded && (
                <div className="bg-slate-50/70 px-4 pb-4 pt-1 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/40 dark:text-slate-300">
                  <p>
                    CaMauGo là nền tảng kết nối mở giữa hành khách và tài xế/HTX địa phương tại Cà Mau – Bạc Liêu, không trực tiếp điều hành phương tiện.
                  </p>
                  <p className="mt-1.5">
                    Cước chuyến đi do tài xế tính theo đồng hồ kiểm định hoặc thỏa thuận minh bạch với hành khách. Tuân thủ Điều 75 NĐ 158/2024/NĐ-CP & Luật 91/2025/QH15.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Khối thử nghiệm chuyển vai trò (tách biệt) */}
        <RoleSwitchDebugCard currentRole="driver" onSwitchRole={onSwitchRole} />
      </div>
    );
  };

  return (
    <section aria-label="Zalo Mini App Tài xế" className="px-4 pt-4 pb-24">
      {renderMainPanel()}

      {/* Driver 4-Tab Bottom Navigation — Synchronized Emerald active style with Passenger */}
      <nav
        aria-label="Thanh điều hướng tài xế"
        className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[480px] -translate-x-1/2 grid-cols-4 border-t border-slate-200/80 bg-white/95 backdrop-blur-md px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900/95"
      >
        {(
          [
            { id: 'orders', label: 'Nhận cuốc', icon: Navigation },
            { id: 'stats', label: 'Thống kê', icon: BarChart3 },
            { id: 'history', label: 'Lịch sử', icon: Clock },
            { id: 'account', label: 'Tài khoản', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = bottomTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchBottomTab(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                active
                  ? 'text-emerald-700 font-bold dark:text-emerald-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Driver Utility Bottom Sheets */}
      {activeDriver && (
        <DriverUtilitySheets
          activeSheet={activeUtilitySheet}
          activeDriver={activeDriver}
          partners={snapshot.partners}
          scheduledTrips={scheduledTrips}
          preferences={preferences}
          onUpdatePreferences={setPreferences}
          onMoveToCoords={handleMoveToHotspot}
          onClose={() => setActiveUtilitySheet(null)}
        />
      )}

      {/* History Trip Detail Modal */}
      {selectedHistoryTrip && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết chuyến xe"
          onClick={() => setSelectedHistoryTrip(null)}
        >
          <div
            className="w-full max-w-[440px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone={selectedHistoryTrip.status === 'COMPLETED' ? 'emerald' : 'rose'}>
                  {selectedHistoryTrip.status === 'COMPLETED' ? 'Hoàn thành' : 'Đã hủy'}
                </Badge>
                <h2 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  Chi tiết chuyến xe
                </h2>
              </div>
              <button
                type="button"
                aria-label="Đóng chi tiết chuyến xe"
                onClick={() => setSelectedHistoryTrip(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-start gap-2.5">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Điểm đón</span>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedHistoryTrip.pickup.name}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Điểm đến</span>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedHistoryTrip.dropoff.name}
                  </p>
                </div>
              </div>
            </div>

            <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Hành khách</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {selectedHistoryTrip.passengerName}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Dịch vụ</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {getServiceLabel(selectedHistoryTrip.serviceType)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Quãng đường ước tính</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {selectedHistoryTrip.estimatedDistanceKm.toFixed(1)} km
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Thời gian tạo</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {new Date(selectedHistoryTrip.createdAt).toLocaleString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </dd>
              </div>
            </dl>

            {selectedHistoryTrip.status === 'COMPLETED' && (
              <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/45">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Đánh giá từ hành khách
                  </span>
                  {selectedHistoryTrip.rating ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {selectedHistoryTrip.rating.stars}/5 sao
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400">Chưa đánh giá</span>
                  )}
                </div>
                {selectedHistoryTrip.rating ? (
                  <div className="mt-2 flex flex-col gap-2">
                    {selectedHistoryTrip.rating.tags &&
                      selectedHistoryTrip.rating.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedHistoryTrip.rating.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    {selectedHistoryTrip.rating.comment && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        “{selectedHistoryTrip.rating.comment}”
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Hành khách chưa gửi đánh giá cho chuyến này.
                  </p>
                )}
              </div>
            )}

            <div className="mt-4">
              <Button variant="primary" fullWidth onClick={() => setSelectedHistoryTrip(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Driver Map Modal */}
      {showFullMapModal && activeDriver && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#F8FAFC] dark:bg-slate-950"
          role="dialog"
          aria-modal="true"
          aria-label="Bản đồ tài xế toàn màn hình"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Bản đồ điều phối tài xế
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeDriver.plateNumber} · {activeDriver.htxName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowFullMapModal(false)}
              aria-label="Đóng bản đồ toàn màn hình"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 p-3">
            <CaMauMap
              drivers={snapshot.drivers}
              activeTrip={focusedTripForMap}
              focusCoords={activeDriver.location}
              heightClass="h-full min-h-[420px]"
              compactLabels={false}
            />
          </div>
        </div>
      )}
    </section>
  );
};
