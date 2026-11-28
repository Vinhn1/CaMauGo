import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Navigation,
  Phone,
  Power,
  Send,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import {
  GPS_PING_INTERVAL_MS,
  buildExternalDirectionsUrl,
  haversineDistanceKm,
} from '../shared/dispatch';
import { formatMaskedZaloPhone, formatOnlineDuration, getServiceMeta } from '../shared/services';
import type { AppSnapshot, Coordinates, TripStatus } from '../shared/types';
import { playDriverAlertChime, requestDriverScreenWakeLock } from '../utils/zmpBridge';
import { CaMauMap } from './CaMauMap';
import { DriverRegistrationCard } from './DriverRegistrationCard';
import { TopActionPair } from './TopActionPair';
import { RoleSwitchDebugCard, type AppRole } from './debug/RoleSwitchDebugCard';
import { Avatar, Badge, Button, Card } from './ui';

interface DriverMiniAppProps {
  snapshot: AppSnapshot;
  onToggleShift: (driverId: string, online: boolean, coords?: Coordinates) => Promise<{ ok: boolean; error?: string }>;
  onSendPing: (driverId: string, coords: Coordinates, headingDeg?: number) => void;
  onRespondOffer: (tripId: string, driverId: string, action: 'ACCEPT' | 'DECLINE') => Promise<{ ok: boolean; error?: string }>;
  onUpdateTripStatus: (tripId: string, nextStatus: TripStatus, actorRole: 'DRIVER', cancelReason?: string) => Promise<{ ok: boolean; error?: string }>;
  onSendMessage?: (
    tripId: string,
    senderRole: 'PASSENGER' | 'DRIVER',
    senderName: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onRefreshState: () => Promise<void>;
  onSwitchRole?: (nextRole: AppRole) => void;
  isDebugRoleMode?: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenFeedback: () => void;
}

type DriverBottomTab = 'orders' | 'stats' | 'history' | 'account';

const QUICK_DRIVER_CHATS = [
  'Tôi đang di chuyển tới điểm đón ngay.',
  'Tôi đã tới điểm đón, xe biển vàng bật đèn báo.',
  'Quý khách đứng chờ giúp tôi 2 phút nhé.',
];

export const DriverMiniApp: React.FC<DriverMiniAppProps> = ({
  snapshot,
  onToggleShift,
  onSendPing,
  onRespondOffer,
  onUpdateTripStatus,
  onSendMessage,
  onRefreshState,
  onSwitchRole,
  isDebugRoleMode = false,
  darkMode,
  onToggleDarkMode,
  unreadCount,
  onOpenNotifications,
  onOpenFeedback,
}) => {
  const [bottomTab, setBottomTab] = useState<DriverBottomTab>('orders');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('drv-minh');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showFullMapModal, setShowFullMapModal] = useState(false);
  const [legalExpanded, setLegalExpanded] = useState(false);
  const [showDriverRegSection, setShowDriverRegSection] = useState(false);
  const wakeLockReleaseRef = useRef<(() => Promise<void>) | null>(null);
  const lastAlertedTripRef = useRef<string | null>(null);

  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);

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

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (incomingOfferTrip && lastAlertedTripRef.current !== incomingOfferTrip.id) {
      lastAlertedTripRef.current = incomingOfferTrip.id;
      playDriverAlertChime();
    }
  }, [incomingOfferTrip]);

  const [liveGpsActive, setLiveGpsActive] = useState(false);
  useEffect(() => {
    if (!liveGpsActive || !activeDriver || activeDriver.shiftStatus === 'OFFLINE') {
      return;
    }
    const interval = setInterval(() => {
      onSendPing(activeDriver.id, activeDriver.location, activeDriver.headingDeg);
    }, GPS_PING_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [liveGpsActive, activeDriver?.id, activeDriver?.shiftStatus, activeDriver?.location, activeDriver?.headingDeg, onSendPing]);

  const handleToggleShift = async () => {
    if (!activeDriver) return;
    setShiftError(null);
    const nextOnline = activeDriver.shiftStatus === 'OFFLINE';

    if (nextOnline) {
      const wl = await requestDriverScreenWakeLock();
      wakeLockReleaseRef.current = wl.release;
      setWakeLockActive(wl.active);
    } else {
      await wakeLockReleaseRef.current?.();
      wakeLockReleaseRef.current = null;
      setWakeLockActive(false);
    }

    const res = await onToggleShift(activeDriver.id, nextOnline, activeDriver.location);
    if (!res.ok) {
      setShiftError(res.error || 'Không thể đổi trạng thái ca.');
    } else {
      setLiveGpsActive(nextOnline);
    }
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

  const renderMainPanel = () => {
    if (!activeDriver) return null;

    // TAB 1: NHẬN CUỐC
    if (bottomTab === 'orders') {
      return (
        <div className="flex flex-col gap-4">
          {/* Driver Cockpit Card (Slate-Navy + Amber Accent + TopActionPair at Top-Right) */}
          <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-4 text-white shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={activeDriver.avatarUrl} name={activeDriver.name} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-white break-words">
                      {activeDriver.name}
                    </span>
                    {isDebugRoleMode && <Badge tone="amber">Thử nghiệm</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone="plate">{activeDriver.plateNumber}</Badge>
                    <span className="text-xs text-slate-300 truncate">{activeDriver.htxName}</span>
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

            {/* Large Online/Offline Switch */}
            <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        activeDriver.shiftStatus === 'OFFLINE'
                          ? 'bg-slate-400'
                          : activeDriver.shiftStatus === 'ON_TRIP'
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      }`}
                    />
                    <p className="font-display text-sm font-bold text-white">
                      {activeDriver.shiftStatus === 'OFFLINE'
                        ? 'Đang ngoại tuyến (Offline)'
                        : activeDriver.shiftStatus === 'ON_TRIP'
                        ? 'Đang thực hiện chuyến xe'
                        : 'Đang trực tuyến · Sẵn sàng nhận cuốc'}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    <Smartphone className="mr-1 inline h-3 w-3 text-amber-300" />
                    WakeLock: {wakeLockActive || activeDriver.shiftStatus !== 'OFFLINE' ? 'Đang bật' : 'Tắt'} · GPS 4s
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleShift}
                disabled={activeDriver.verificationStatus !== 'APPROVED' || activeDriver.shiftStatus === 'ON_TRIP'}
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors whitespace-nowrap disabled:opacity-50 ${
                  activeDriver.shiftStatus === 'OFFLINE'
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-white text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Power className="h-4 w-4" />
                <span>{activeDriver.shiftStatus === 'OFFLINE' ? 'Bật Online nhận cuốc' : 'Chuyển Offline'}</span>
              </button>
            </div>
            {shiftError && (
              <p className="mt-2 text-xs font-medium text-rose-300">{shiftError}</p>
            )}
          </div>

          {/* 4 Non-Money Performance Metrics */}
          <div className="grid grid-cols-2 gap-2.5">
            <Card padding="sm">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Số chuyến hôm nay
              </span>
              <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {activeDriver.completedTripsToday} chuyến
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Tổng quãng đường
              </span>
              <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {activeDriver.totalDistanceKmToday.toFixed(1)} km
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Thời gian online
              </span>
              <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatOnlineDuration(activeDriver.onlineMinutesToday)}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Điểm đánh giá
              </span>
              <p className="mt-1 font-display text-lg font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {activeDriver.rating.toFixed(1)}★
              </p>
            </Card>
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
            <div className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {actionMessage}
            </div>
          )}

          {/* Incoming 20-Second Ride Offer (Zero Price) */}
          {incomingOfferTrip && (
            <div
              data-testid="driver-incoming-offer"
              className="flex flex-col gap-4 rounded-2xl border-2 border-amber-500 bg-amber-50/80 p-4 shadow-sm dark:border-amber-500/80 dark:bg-amber-950/30"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-950 dark:text-amber-300">
                  <BellRing className="h-5 w-5 shrink-0" />
                  <div>
                    <span className="font-display text-base font-bold">Có cuốc xe mới gần bạn!</span>
                    <p className="text-[11px] text-amber-800 dark:text-amber-400">
                      {getServiceLabel(incomingOfferTrip.serviceType)} · Chạm nhận trước khi hết giờ
                    </p>
                  </div>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 font-mono text-base font-extrabold text-amber-400 tabular-nums dark:bg-amber-500 dark:text-slate-950">
                  {offerRemainingSec}s
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-white p-3.5 text-sm dark:border-amber-900/60 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <Badge tone="amber">{getServiceLabel(incomingOfferTrip.serviceType)}</Badge>
                  <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    Lộ trình {incomingOfferTrip.estimatedDistanceKm.toFixed(1)} km · Cách{' '}
                    {haversineDistanceKm(activeDriver.location, incomingOfferTrip.pickup.coords).toFixed(2)} km
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Điểm đón
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-white">{incomingOfferTrip.pickup.name}</p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Điểm đến
                    </span>
                    <p className="font-semibold text-slate-900 dark:text-white">{incomingOfferTrip.dropoff.name}</p>
                  </div>
                </div>
                {incomingOfferTrip.scheduledAt && (
                  <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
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
                <Button size="lg" variant="accent" onClick={() => handleOfferDecision('ACCEPT')}>
                  Nhận chuyến
                </Button>
              </div>
            </div>
          )}

          {/* Active Trip Execution Controls */}
          {currentTrip && (
            <Card padding="md" className="border-amber-200 dark:border-amber-800/70">
              <div data-testid="driver-active-trip" className="flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="amber">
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
                          {formatMaskedZaloPhone(currentTrip.passengerPhone)} · {getServiceLabel(currentTrip.serviceType)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`tel:${currentTrip.passengerPhone}`}
                        aria-label="Gọi cho hành khách"
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-400"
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
                          <MessageCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span>Nhắn tin</span>
                          {currentTrip.messages.length > 0 && (
                            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-bold text-amber-400 dark:bg-amber-500 dark:text-slate-950">
                              {currentTrip.messages.length}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300">
                    <p>
                      Đón: <strong className="text-slate-900 dark:text-white">{currentTrip.pickup.name}</strong>
                    </p>
                    <p className="mt-1">
                      Đến: <strong className="text-slate-900 dark:text-white">{currentTrip.dropoff.name}</strong>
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
                                ? 'self-end bg-slate-900 text-amber-300 dark:bg-amber-500 dark:text-slate-950'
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
                          className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
                      <Button size="sm" variant="accent" disabled={chatSending} onClick={() => handleSendChat()}>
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
                    <ExternalLink className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span>Chỉ đường</span>
                  </a>
                  <Button variant="outline" onClick={handleSimulateMovement} className="min-h-[44px]">
                    <Navigation className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span>Cập nhật GPS</span>
                  </Button>
                </div>

                {/* Step Progression CTA */}
                {currentTrip.status === 'ACCEPTED' && (
                  <Button
                    size="lg"
                    variant="accent"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'ARRIVED', 'DRIVER')}
                  >
                    Đã đến điểm đón
                  </Button>
                )}
                {currentTrip.status === 'ARRIVED' && (
                  <Button
                    size="lg"
                    variant="accent"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'IN_PROGRESS', 'DRIVER')}
                  >
                    Đã đón khách · Bắt đầu
                  </Button>
                )}
                {currentTrip.status === 'IN_PROGRESS' && (
                  <Button
                    size="lg"
                    variant="accent"
                    fullWidth
                    onClick={() => onUpdateTripStatus(currentTrip.id, 'COMPLETED', 'DRIVER')}
                  >
                    Hoàn thành chuyến
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* Compact Live Map (Tap to expand fullscreen) */}
          <CaMauMap
            drivers={snapshot.drivers}
            activeTrip={focusedTripForMap}
            focusCoords={activeDriver.location}
            onExpand={() => setShowFullMapModal(true)}
            heightClass="h-[220px]"
            compactLabels
          />

          {!incomingOfferTrip && !currentTrip && activeDriver.verificationStatus === 'APPROVED' && (
            <Card padding="md" className="text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-amber-500" />
              <p className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                {activeDriver.shiftStatus === 'ONLINE'
                  ? 'Đang chờ cuốc xe quanh khu vực Cà Mau'
                  : 'Bật Online để bắt đầu nhận cuốc'}
              </p>
            </Card>
          )}
        </div>
      );
    }

    // TAB 2: THỐNG KÊ HOẠT ĐỘNG (Non-Money)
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

          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 text-white">
            <p className="text-xs text-slate-300">Hoạt động hôm nay</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Số chuyến hôm nay</p>
                <p className="mt-1 font-display text-xl font-extrabold text-amber-400 tabular-nums">
                  {activeDriver.completedTripsToday} chuyến
                </p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Tổng quãng đường</p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {activeDriver.totalDistanceKmToday.toFixed(1)} km
                </p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Thời gian online</p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {formatOnlineDuration(activeDriver.onlineMinutesToday)}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Điểm đánh giá</p>
                <p className="mt-1 font-display text-xl font-extrabold text-amber-400 tabular-nums">
                  {activeDriver.rating.toFixed(1)}★
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span>{activeDriver.completedTripsWeek} chuyến tuần này</span>
              <span aria-hidden="true">·</span>
              <span>Tỷ lệ nhận cuốc: {acceptancePct}%</span>
            </div>
          </div>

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
                        {getServiceLabel(trip.serviceType)} · {trip.estimatedDistanceKm.toFixed(1)} km
                      </p>
                    </div>
                    <Badge tone="emerald">Hoàn thành</Badge>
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

          {driverHistoryTrips.length === 0 ? (
            <Card padding="lg" className="text-center text-xs text-slate-500 dark:text-slate-400">
              Chưa có lịch sử cuốc xe nào cho xe này.
            </Card>
          ) : (
            <div className="flex flex-col gap-2.5">
              {driverHistoryTrips.map((trip) => (
                <Card key={trip.id} padding="md">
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
                    <Badge tone={trip.status === 'COMPLETED' ? 'emerald' : 'rose'}>
                      {trip.status === 'COMPLETED' ? 'Hoàn thành' : 'Đã hủy'}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      );
    }

    // TAB 4: TÀI KHOẢN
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

        {/* Driver Profile & Vehicle Switcher */}
        <Card padding="md">
          <div className="flex items-start gap-3">
            <Avatar src={activeDriver.avatarUrl} name={activeDriver.name} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-display text-base font-bold text-slate-900 dark:text-white break-words">
                  {activeDriver.name}
                </p>
                {isDebugRoleMode && <Badge tone="amber">Thử nghiệm</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatMaskedZaloPhone(activeDriver.phone)} · {activeDriver.htxName}
              </p>
            </div>
          </div>

          <label className="mt-3 block text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="mb-1 block">Xe đang chọn</span>
            <select
              aria-label="Chọn tài khoản tài xế"
              value={activeDriver.id}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {snapshot.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.plateNumber})
                </option>
              ))}
            </select>
          </label>
        </Card>

        {/* Vehicle & Document Verification Status (Updated by External Web Admin) */}
        <Card padding="md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Phương tiện & Hồ sơ
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activeDriver.vehicleModel} ({activeDriver.seats === 2 ? 'Xe máy' : `${activeDriver.seats} chỗ`}) ·{' '}
                {activeDriver.plateNumber}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeDriver.htxName} · GPLX Hạng {activeDriver.licenseClass}
              </p>
            </div>
            <Badge
              tone={
                activeDriver.verificationStatus === 'APPROVED'
                  ? 'emerald'
                  : activeDriver.verificationStatus === 'PENDING_VERIFICATION'
                  ? 'amber'
                  : 'rose'
              }
            >
              {activeDriver.verificationStatus === 'APPROVED'
                ? 'Đã duyệt'
                : activeDriver.verificationStatus === 'PENDING_VERIFICATION'
                ? 'Chờ duyệt'
                : 'Bị từ chối'}
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-700">
              <img
                src={activeDriver.documents.taxiBadgePhotoUrl}
                alt="Phù hiệu xe taxi"
                referrerPolicy="no-referrer"
                className="h-16 w-full object-cover"
              />
              <p className="bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                Xe & Phù hiệu
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-700">
              <img
                src={activeDriver.documents.taximeterPhotoUrl}
                alt="Đồng hồ taxi niêm phong"
                referrerPolicy="no-referrer"
                className="h-16 w-full object-cover"
              />
              <p className="bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                Đồng hồ taxi
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-700">
              <img
                src={activeDriver.documents.cccdUrl}
                alt="CCCD và GPLX"
                referrerPolicy="no-referrer"
                className="h-16 w-full object-cover"
              />
              <p className="bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                CCCD & GPLX
              </p>
            </div>
          </div>
        </Card>

        {/* Clean Menu List (No duplicate Dark Mode toggle) */}
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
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

            <button
              type="button"
              onClick={() => setShowDriverRegSection((v) => !v)}
              aria-expanded={showDriverRegSection}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Đăng ký làm tài xế / Thêm xe mới
                </span>
              </div>
              {showDriverRegSection ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
          </div>
        </Card>

        {showDriverRegSection && (
          <DriverRegistrationCard
            partners={snapshot.partners}
            onRefreshState={onRefreshState}
            title="Nộp hồ sơ tài xế / Phương tiện mới"
            subtitle="Hồ sơ được xét duyệt 2 lớp từ hệ thống quản trị web và HTX."
            onRegistered={(drv) => setSelectedDriverId(drv.id)}
          />
        )}

        {/* Khối thử nghiệm chuyển vai trò (tách biệt) */}
        <RoleSwitchDebugCard currentRole="driver" onSwitchRole={onSwitchRole} />
      </div>
    );
  };

  return (
    <section aria-label="Zalo Mini App Tài xế" className="px-4 pt-4 pb-24">
      {renderMainPanel()}

      {/* Driver 4-Tab Bottom Navigation: Nhận cuốc / Thống kê / Lịch sử / Tài khoản */}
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
              onClick={() => setBottomTab(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                active
                  ? 'text-slate-900 font-bold bg-amber-100/80 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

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
