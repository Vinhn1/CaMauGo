import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  Bookmark,
  CalendarClock,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Gift,
  Headphones,
  Home,
  Info,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  User,
  X,
} from 'lucide-react';
import { TAXIMETER_NOTICE_TEXT, haversineDistanceKm } from '../shared/dispatch';
import {
  AUTOCOMPLETE_DEBOUNCE_MS,
  AUTOCOMPLETE_MIN_CHARS,
  CAMAU_LANDMARKS,
  createCustomPinLandmark,
  searchLandmarks,
} from '../shared/landmarks';
import {
  SERVICE_OPTIONS,
  countReadyVehicles,
  formatMaskedZaloPhone,
  getServiceMeta,
  getShortGreetingName,
} from '../shared/services';
import {
  createEmptyDraft,
  getHomeDriverTileMeta,
} from '../shared/driverApplication';
import { TRIP_RATING_TAGS } from '../shared/feedbackSurvey';
import type {
  AppSnapshot,
  Coordinates,
  DriverApplication,
  DriverApplicationDraft,
  DriverApplicationStatus,
  Landmark,
  ServiceType,
  Trip,
} from '../shared/types';
import type { CreateTripInput } from '../utils/useCaMauSocket';
import {
  buildZaloShareJourneyText,
  zmpGetLocation,
  zmpLoginAndGetPhone,
  type ZmpUserSession,
} from '../utils/zmpBridge';
import { BannerCarousel, type BannerActionType } from './BannerCarousel';
import { CaMauMap } from './CaMauMap';
import { TopActionPair } from './TopActionPair';
import { ApplicationApprovalDebugCard } from './debug/ApplicationApprovalDebugCard';
import { RoleSwitchDebugCard, type AppRole } from './debug/RoleSwitchDebugCard';
import { DriverApplicationStatusScreen } from './driver-onboarding/DriverApplicationStatusScreen';
import { DriverIntroScreen } from './driver-onboarding/DriverIntroScreen';
import { DriverRegistrationWizard } from './driver-onboarding/DriverRegistrationWizard';
import { SteeringWheelIcon } from './driver-onboarding/SteeringWheelIcon';
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  Input,
  QuickActionTile,
  RideCard,
} from './ui';

interface PassengerMiniAppProps {
  snapshot: AppSnapshot;
  driverApplication: DriverApplication | null;
  onSaveDriverDraft: (draft: DriverApplicationDraft, step: number) => Promise<void>;
  onSubmitDriverApplication: (
    draft: DriverApplicationDraft
  ) => Promise<{ ok: boolean; error?: string; firstErrorStep?: number | null }>;
  onSimulateApplicationStatus: (nextStatus: DriverApplicationStatus) => Promise<void>;
  onEnterApprovedDriverMode: () => void;
  onOpenApprovedGuide: () => void;
  onCreateTrip: (payload: CreateTripInput) => Promise<{ ok: boolean; tripId?: string; error?: string }>;
  onCancelTrip: (tripId: string, reason: string) => Promise<{ ok: boolean; error?: string }>;
  onSendMessage: (
    tripId: string,
    senderRole: 'PASSENGER' | 'DRIVER',
    senderName: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onRefreshState: () => Promise<void>;
  onSwitchRole?: (nextRole: AppRole) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenFeedback: () => void;
}

type PassengerBottomTab = 'home' | 'activity' | 'offers' | 'account';
type ActivityFilter = 'all' | 'completed' | 'cancelled';

interface InfoOfferCardItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  actionType: BannerActionType;
  toneClass: string;
}

const INFO_OFFER_ITEMS: InfoOfferCardItem[] = [
  {
    id: 'offer-baclieu',
    category: 'Tin địa phương',
    title: 'Kết nối Cà Mau – Bạc Liêu qua Quốc lộ 1A',
    subtitle: 'Xe biển vàng HTX và xe máy đối tác đón trả tận nơi hai khu vực.',
    ctaLabel: 'Đặt chuyến ngay',
    actionType: 'book_baclieu',
    toneClass: 'bg-gradient-to-br from-emerald-600 to-teal-800 text-white',
  },
  {
    id: 'offer-safety',
    category: 'Hướng dẫn an toàn',
    title: 'Kiểm tra biển vàng & chia sẻ hành trình Zalo',
    subtitle: 'Đối chiếu biển số xe trước khi lên xe và chia sẻ lộ trình cho người thân.',
    ctaLabel: 'Xem hướng dẫn',
    actionType: 'safety',
    toneClass: 'bg-gradient-to-br from-sky-600 to-cyan-800 text-white',
  },
  {
    id: 'offer-driver',
    category: 'Mời tài xế',
    title: 'Đăng ký lái xe cùng CaMauGo',
    subtitle: 'Kết nối minh bạch, không ép cuốc cho tài xế Cà Mau – Bạc Liêu.',
    ctaLabel: 'Đăng ký ngay',
    actionType: 'driver_register',
    toneClass: 'bg-gradient-to-br from-slate-800 to-indigo-950 text-white',
  },
  {
    id: 'offer-feedback',
    category: 'Góp ý',
    title: 'Mời bạn đánh giá và góp ý ứng dụng',
    subtitle: 'Ý kiến của bạn giúp CaMauGo hoàn thiện trải nghiệm đặt xe mỗi ngày.',
    ctaLabel: 'Góp ý ngay',
    actionType: 'feedback',
    toneClass: 'bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950',
  },
];

const FAMILIAR_PLACES = CAMAU_LANDMARKS.filter((lm) =>
  ['lm-bv-dakhoa', 'lm-san-bay', 'lm-ben-xe', 'lm-cho-dem', 'lm-ubnd-cm', 'lm-ben-tau-datmui'].includes(
    lm.id
  )
);

const CANCEL_REASONS = [
  'Thay đổi lịch trình cá nhân',
  'Thời gian chờ xe lâu hơn dự kiến',
  'Chọn nhầm điểm đón trên bản đồ',
  'Đã bắt được xe trực tiếp trên đường',
];

export const PassengerMiniApp: React.FC<PassengerMiniAppProps> = ({
  snapshot,
  driverApplication,
  onSaveDriverDraft,
  onSubmitDriverApplication,
  onSimulateApplicationStatus,
  onEnterApprovedDriverMode,
  onOpenApprovedGuide,
  onCreateTrip,
  onCancelTrip,
  onSendMessage,
  onRefreshState,
  onSwitchRole,
  darkMode,
  onToggleDarkMode,
  unreadCount,
  onOpenNotifications,
  onOpenFeedback,
}) => {
  const [bottomTab, setBottomTab] = useState<PassengerBottomTab>('home');
  const [inBookingFlow, setInBookingFlow] = useState(false);
  const [driverFlowView, setDriverFlowView] = useState<'none' | 'intro' | 'wizard' | 'status'>('none');
  const [wizardStartStep, setWizardStartStep] = useState<number>(1);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [showFullMapModal, setShowFullMapModal] = useState(false);
  const [selectedTripDetail, setSelectedTripDetail] = useState<Trip | null>(null);
  const [legalExpanded, setLegalExpanded] = useState(false);

  const [session, setSession] = useState<ZmpUserSession>({
    zaloUserId: 'zalo-u-camau-902',
    name: 'Nguyễn Thị Thảo Vy',
    phone: '0916248390',
    phoneGranted: true,
    locationGranted: true,
    currentLocation: CAMAU_LANDMARKS[0].coords,
  });
  const [authLoading, setAuthLoading] = useState(false);

  // Booking form state
  const [pickup, setPickup] = useState<Landmark>(CAMAU_LANDMARKS[0]);
  const [dropoff, setDropoff] = useState<Landmark | null>(null);
  const [activeField, setActiveField] = useState<'pickup' | 'dropoff'>('dropoff');
  const [serviceType, setServiceType] = useState<ServiceType>('TAXI_4');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('Hôm nay · 18:30');

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Modals & In-Trip Chat
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedCancelReason, setSelectedCancelReason] = useState(CANCEL_REASONS[0]);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatText, setChatText] = useState('');
  const [shareSuccessText, setShareSuccessText] = useState<string | null>(null);

  // Post-trip Rating & Complaint
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingTags, setRatingTags] = useState<string[]>([]);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [detailRatingStars, setDetailRatingStars] = useState(5);
  const [detailRatingTags, setDetailRatingTags] = useState<string[]>([]);
  const [detailRatingComment, setDetailRatingComment] = useState('');
  const [detailRatingSaving, setDetailRatingSaving] = useState(false);
  const [editingDetailRating, setEditingDetailRating] = useState(false);
  const [complaintTrip, setComplaintTrip] = useState<Trip | null>(null);
  const [complaintReason, setComplaintReason] = useState('Thái độ phục vụ / Lộ trình');
  const [complaintDetails, setComplaintDetails] = useState('');
  const [complaintFeedback, setComplaintFeedback] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), AUTOCOMPLETE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const searchResults = useMemo(() => searchLandmarks(debouncedQuery), [debouncedQuery]);

  const passengerTrips = useMemo(
    () =>
      snapshot.trips.filter(
        (t) => t.passengerId === session.zaloUserId || t.id === activeTripId
      ),
    [snapshot.trips, session.zaloUserId, activeTripId]
  );

  const currentTrip = useMemo(() => {
    if (activeTripId) {
      return snapshot.trips.find((t) => t.id === activeTripId) ?? null;
    }
    return (
      passengerTrips.find((t) =>
        ['CREATED', 'SEARCHING', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].includes(t.status)
      ) ?? null
    );
  }, [activeTripId, snapshot.trips, passengerTrips]);

  const liveSelectedTripDetail = useMemo(() => {
    if (!selectedTripDetail) return null;
    return snapshot.trips.find((t) => t.id === selectedTripDetail.id) ?? selectedTripDetail;
  }, [selectedTripDetail, snapshot.trips]);

  const unratedCompletedTrip = useMemo(
    () => passengerTrips.find((t) => t.status === 'COMPLETED' && !t.rating) ?? null,
    [passengerTrips]
  );

  const openTripDetail = (
    trip: Trip,
    options?: { preselectedStars?: number; editRating?: boolean }
  ) => {
    setDetailRatingStars(options?.preselectedStars ?? trip.rating?.stars ?? 5);
    setDetailRatingTags(trip.rating?.tags ?? []);
    setDetailRatingComment(trip.rating?.comment ?? '');
    setEditingDetailRating(Boolean(options?.editRating));
    setSelectedTripDetail(trip);
  };

  const toggleTagInList = (list: string[], tag: string) =>
    list.includes(tag) ? list.filter((item) => item !== tag) : [...list, tag];

  const filteredHistoryTrips = useMemo(() => {
    if (activityFilter === 'completed') {
      return passengerTrips.filter((t) => t.status === 'COMPLETED');
    }
    if (activityFilter === 'cancelled') {
      return passengerTrips.filter((t) =>
        ['CANCELLED_BY_PASSENGER', 'CANCELLED_BY_DRIVER', 'NO_DRIVER_FOUND'].includes(t.status)
      );
    }
    return passengerTrips;
  }, [passengerTrips, activityFilter]);

  const routeDistanceKm = useMemo(() => {
    if (!dropoff) return 2.8;
    return Math.max(0.8, haversineDistanceKm(pickup.coords, dropoff.coords));
  }, [pickup, dropoff]);

  const selectedService = useMemo(() => getServiceMeta(serviceType), [serviceType]);
  const shortName = useMemo(() => getShortGreetingName(session.name), [session.name]);
  const maskedPhone = useMemo(() => formatMaskedZaloPhone(session.phone), [session.phone]);

  const handleZaloAuth = async () => {
    setAuthLoading(true);
    try {
      const user = await zmpLoginAndGetPhone();
      const coords = await zmpGetLocation();
      setSession({
        ...user,
        phoneGranted: true,
        locationGranted: true,
        currentLocation: coords,
      });
      setPickup(createCustomPinLandmark(coords, 'Vị trí hiện tại (UBND Cà Mau)'));
    } finally {
      setAuthLoading(false);
    }
  };

  const startBookingWith = (opts: {
    service?: ServiceType;
    destination?: Landmark;
    scheduled?: boolean;
  }) => {
    if (opts.service) setServiceType(opts.service);
    if (opts.destination) setDropoff(opts.destination);
    if (typeof opts.scheduled === 'boolean') setIsScheduled(opts.scheduled);
    setBookingError(null);
    setShowFullMapModal(false);
    setBottomTab('home');
    setInBookingFlow(true);
  };

  const appStatus: DriverApplicationStatus = driverApplication?.status ?? 'NOT_REGISTERED';
  const driverTileMeta = useMemo(() => getHomeDriverTileMeta(appStatus), [appStatus]);

  const handleOpenDriverFlow = (preferStatusView = false) => {
    setInBookingFlow(false);
    setShowFullMapModal(false);

    if (preferStatusView && appStatus !== 'NOT_REGISTERED' && appStatus !== 'DRAFT') {
      setDriverFlowView('status');
      return;
    }

    if (appStatus === 'NOT_REGISTERED') {
      setDriverFlowView('intro');
    } else if (appStatus === 'DRAFT') {
      setWizardStartStep(driverApplication?.currentStep || 1);
      setDriverFlowView('wizard');
    } else if (appStatus === 'APPROVED') {
      onEnterApprovedDriverMode();
    } else {
      // PENDING_REVIEW, NEEDS_SUPPLEMENT, REJECTED
      setDriverFlowView('status');
    }
  };

  const handleBannerAction = (actionType: BannerActionType) => {
    if (actionType === 'book_baclieu') {
      const bl = CAMAU_LANDMARKS.find((l) => l.area === 'Bạc Liêu') ?? CAMAU_LANDMARKS[1];
      startBookingWith({ service: 'TAXI_7', destination: bl });
    } else if (actionType === 'safety') {
      setShowSupportModal(true);
    } else if (actionType === 'driver_register') {
      handleOpenDriverFlow(false);
    } else if (actionType === 'feedback') {
      onOpenFeedback();
    }
  };

  const handleSelectLandmark = (lm: Landmark) => {
    setBookingError(null);
    if (activeField === 'pickup') {
      setPickup(lm);
      setActiveField('dropoff');
    } else {
      setDropoff(lm);
    }
    setSearchQuery('');
    setShowFullMapModal(false);
    setInBookingFlow(true);
  };

  const handleSelectMapPoint = (coords: Coordinates) => {
    const pin = createCustomPinLandmark(coords);
    if (activeField === 'pickup') {
      setPickup(pin);
    } else {
      setDropoff(pin);
    }
    setShowFullMapModal(false);
    setInBookingFlow(true);
  };

  const handleCallRide = async () => {
    if (!dropoff) {
      setBookingError('Vui lòng chọn điểm đến trước khi đặt chuyến.');
      return;
    }
    if (pickup.id === dropoff.id) {
      setBookingError('Điểm đón và điểm đến không được trùng nhau.');
      return;
    }
    setBookingError(null);
    setIsSubmitting(true);
    setRatingSubmitted(false);
    setRatingStars(5);
    setRatingTags([]);
    setRatingComment('');
    try {
      const res = await onCreateTrip({
        passengerId: session.zaloUserId,
        passengerName: session.name,
        passengerPhone: session.phone,
        pickup,
        dropoff,
        serviceType,
        scheduledAt: isScheduled ? scheduledAt : undefined,
      });
      if (!res.ok || !res.tripId) {
        setBookingError(res.error || 'Không thể tạo yêu cầu đặt xe.');
      } else {
        setActiveTripId(res.tripId);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrip || !chatText.trim()) return;
    const text = chatText;
    setChatText('');
    await onSendMessage(currentTrip.id, 'PASSENGER', session.name, text);
  };

  const handleConfirmCancel = async () => {
    if (!currentTrip) return;
    await onCancelTrip(currentTrip.id, selectedCancelReason);
    setShowCancelModal(false);
  };

  const handleShareJourney = async (trip: Trip) => {
    const text = buildZaloShareJourneyText(trip);
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setShareSuccessText(text);
  };

  const handleSubmitRating = async (
    tripId: string,
    override?: { stars: number; comment: string; tags: string[]; isDetailModal?: boolean }
  ) => {
    const payload = override ?? {
      stars: ratingStars,
      comment: ratingComment,
      tags: ratingTags,
      isDetailModal: false,
    };
    if (payload.isDetailModal) {
      setDetailRatingSaving(true);
    } else {
      setRatingSaving(true);
    }
    try {
      const res = await fetch(`/api/trips/${tripId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stars: payload.stars,
          comment: payload.comment,
          tags: payload.tags,
        }),
      });
      if (res.ok) {
        if (!payload.isDetailModal) {
          setRatingSubmitted(true);
        } else {
          setEditingDetailRating(false);
        }
        await onRefreshState();
      }
    } finally {
      if (payload.isDetailModal) {
        setDetailRatingSaving(false);
      } else {
        setRatingSaving(false);
      }
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintTrip) return;
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tripId: complaintTrip.id,
        reason: complaintReason,
        details: complaintDetails,
      }),
    });
    if (res.ok) {
      setComplaintFeedback('Đã gửi phản ánh tới Bộ phận hỗ trợ & HTX đối tác.');
      setComplaintDetails('');
      await onRefreshState();
      setTimeout(() => {
        setComplaintTrip(null);
        setComplaintFeedback(null);
      }, 1200);
    }
  };

  const offerRemainingSec =
    currentTrip?.offerExpiresAt ? Math.max(0, Math.ceil((currentTrip.offerExpiresAt - nowMs) / 1000)) : 0;

  const isLiveTripActive =
    currentTrip &&
    !['COMPLETED', 'CANCELLED_BY_PASSENGER', 'CANCELLED_BY_DRIVER', 'NO_DRIVER_FOUND'].includes(
      currentTrip.status
    );

  const renderServiceIcon = (type: ServiceType) => {
    if (type === 'BIKE') return <Bike className="h-5 w-5" />;
    if (type === 'EXPRESS') return <Package className="h-5 w-5" />;
    return <Car className="h-5 w-5" />;
  };

  const getTripStatusBadge = (status: Trip['status']) => {
    if (status === 'COMPLETED') return <Badge tone="emerald">Hoàn thành</Badge>;
    if (status === 'SEARCHING' || status === 'ACCEPTED' || status === 'ARRIVED' || status === 'IN_PROGRESS') {
      return <Badge tone="amber">Đang thực hiện</Badge>;
    }
    return <Badge tone="rose">Đã hủy</Badge>;
  };

  const renderCompactTripCard = (trip: Trip, showActions: boolean) => {
    const timeStr = new Date(trip.createdAt).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return (
      <div
        key={trip.id}
        role="button"
        tabIndex={0}
        onClick={() => openTripDetail(trip)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openTripDetail(trip);
          }
        }}
        className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-xs transition-colors hover:border-emerald-200 cursor-pointer dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-emerald-800"
      >
        {/* Line 1: Route */}
        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
          {trip.pickup.name} → {trip.dropoff.name}
        </p>

        {/* Line 2: Time · Service · Distance */}
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {timeStr} · {getServiceMeta(trip.serviceType).name} · {trip.estimatedDistanceKm.toFixed(1)} km
        </p>

        {/* Line 3: Driver + Plate chip + Rating/Status badge */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
              {trip.driverName || 'Đang điều phối'}
            </span>
            {trip.driverPlateNumber && (
              <Badge tone="plate">{trip.driverPlateNumber}</Badge>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!showActions && trip.status === 'COMPLETED' && trip.rating && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {trip.rating.stars}/5
              </span>
            )}
            {getTripStatusBadge(trip.status)}
          </div>
        </div>

        {/* Inline rate CTA on Home compact card for unrated completed trips */}
        {!showActions && trip.status === 'COMPLETED' && !trip.rating && (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Bạn thấy chuyến đi này thế nào?
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openTripDetail(trip, { editRating: true });
              }}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>Đánh giá cuốc xe</span>
            </button>
          </div>
        )}

        {/* Optional inline actions (Hoạt động tab) */}
        {showActions && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            {trip.status === 'COMPLETED' && (
              <Button
                size="sm"
                variant={trip.rating ? 'outline' : 'primary'}
                onClick={(e) => {
                  e.stopPropagation();
                  openTripDetail(trip, { editRating: !trip.rating });
                }}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    trip.rating ? 'fill-amber-400 text-amber-400' : 'fill-white text-white'
                  }`}
                />
                <span>{trip.rating ? `Đã chấm ${trip.rating.stars}★` : 'Đánh giá tài xế'}</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                setPickup(trip.pickup);
                setDropoff(trip.dropoff);
                startBookingWith({ service: trip.serviceType, destination: trip.dropoff });
              }}
            >
              Đặt lại
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                setComplaintTrip(trip);
              }}
            >
              Phản ánh
            </Button>
          </div>
        )}
      </div>
    );
  };

  const renderContent = () => {
    // 0. UNIFIED DRIVER ONBOARDING SCREENS (Intro / 6-Step Wizard / My Application Status)
    if (driverFlowView === 'intro') {
      return (
        <DriverIntroScreen
          onStart={() => {
            setWizardStartStep(1);
            setDriverFlowView('wizard');
          }}
          onLater={() => setDriverFlowView('none')}
        />
      );
    }

    if (driverFlowView === 'wizard') {
      const baseDraft =
        driverApplication?.data ??
        createEmptyDraft({ fullName: session.name, phone: session.phone });
      return (
        <DriverRegistrationWizard
          initialDraft={baseDraft}
          initialStep={wizardStartStep}
          existingApplication={driverApplication}
          partners={snapshot.partners}
          onSaveDraft={onSaveDriverDraft}
          onSubmit={async (draft) => {
            const res = await onSubmitDriverApplication(draft);
            if (res.ok) {
              setDriverFlowView('status');
            }
            return res;
          }}
          onClose={() => setDriverFlowView('none')}
        />
      );
    }

    if (driverFlowView === 'status') {
      return (
        <DriverApplicationStatusScreen
          application={driverApplication}
          partners={snapshot.partners}
          onBack={() => setDriverFlowView('none')}
          onEditStep={(stepNum) => {
            setWizardStartStep(stepNum);
            setDriverFlowView('wizard');
          }}
          onStartNewRegistration={() => setDriverFlowView('intro')}
          onEnterDriverMode={() => {
            setDriverFlowView('none');
            onEnterApprovedDriverMode();
          }}
          onOpenApprovedGuide={onOpenApprovedGuide}
          onSimulateStatus={onSimulateApplicationStatus}
        />
      );
    }

    // 1. LIVE TRIP OR COMPLETED TRIP ON HOME
    if (bottomTab === 'home' && currentTrip) {
      if (isLiveTripActive) {
        return (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Theo dõi chuyến
              </h1>
              <TopActionPair
                darkMode={darkMode}
                onToggleDarkMode={onToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={onOpenNotifications}
                tone="on-light"
              />
            </div>

            <CaMauMap
              drivers={snapshot.drivers}
              pickup={pickup}
              dropoff={dropoff}
              activeTrip={currentTrip}
              onExpand={() => setShowFullMapModal(true)}
              heightClass="h-[220px]"
            />

            <BottomSheet
              title={
                currentTrip.status === 'SEARCHING'
                  ? 'Đang tìm tài xế gần bạn'
                  : currentTrip.status === 'ACCEPTED'
                  ? 'Tài xế đang trên đường đón'
                  : currentTrip.status === 'ARRIVED'
                  ? 'Xe đã đến điểm đón'
                  : 'Đang trong hành trình'
              }
              subtitle={`${currentTrip.pickup.name} → ${currentTrip.dropoff.name}`}
            >
              {currentTrip.status === 'SEARCHING' ? (
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <Badge tone="emerald">Quét bán kính {currentTrip.currentRadiusTierKm.toFixed(1)} km</Badge>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {getServiceMeta(currentTrip.serviceType).name} · {currentTrip.estimatedDistanceKm.toFixed(1)} km · Đón ~
                        {currentTrip.pickupEtaMinutes} phút
                      </p>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 font-mono text-sm font-bold text-amber-800 tabular-nums dark:bg-amber-950 dark:text-amber-300">
                      {offerRemainingSec}s
                    </div>
                  </div>

                  <Button variant="outline" fullWidth onClick={() => setShowCancelModal(true)}>
                    Hủy tìm xe
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {/* Driver Info Card */}
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                    <Avatar
                      src={currentTrip.driverAvatarUrl}
                      name={currentTrip.driverName || 'Tài xế'}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                          {currentTrip.driverName}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {(currentTrip.driverRating ?? 4.9).toFixed(1)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {currentTrip.driverHtxName} · {currentTrip.driverVehicleModel}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Badge tone="plate">{currentTrip.driverPlateNumber}</Badge>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Đón ~{currentTrip.pickupEtaMinutes} phút
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Call & Zalo Chat Actions */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`tel:${currentTrip.driverPhone}`}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                    >
                      <Phone className="h-4 w-4" />
                      <span>Gọi tài xế</span>
                    </a>
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() => setShowChatDrawer((v) => !v)}
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      <span>Nhắn Zalo ({currentTrip.messages.length})</span>
                    </Button>
                  </div>

                  {showChatDrawer && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                      <div className="max-h-32 space-y-2 overflow-y-auto text-xs">
                        {currentTrip.messages.length === 0 ? (
                          <p className="text-slate-500 dark:text-slate-400">
                            Nhắn nhanh cho tài xế (VD: Tôi đứng ở cổng trước UBND)...
                          </p>
                        ) : (
                          currentTrip.messages.map((m) => (
                            <div
                              key={m.id}
                              className={`rounded-lg px-2.5 py-1.5 ${
                                m.senderRole === 'PASSENGER'
                                  ? 'ml-6 bg-emerald-700 text-white'
                                  : 'mr-6 bg-white text-slate-900 border border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700'
                              }`}
                            >
                              <span className="font-semibold">{m.senderName}: </span>
                              <span>{m.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                      <form onSubmit={handleSendChat} className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          placeholder="Nhập tin nhắn..."
                          className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <Button type="submit" size="sm">
                          <Send className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    </div>
                  )}

                  {/* Meter / Direct Agreement Notice */}
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 p-2.5 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <p>{TAXIMETER_NOTICE_TEXT}</p>
                  </div>

                  {/* Share & SOS */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button variant="outline" size="sm" onClick={() => handleShareJourney(currentTrip)}>
                      <Share2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      <span>Chia sẻ chuyến đi</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                      onClick={() => setShowSosModal(true)}
                    >
                      <ShieldAlert className="h-4 w-4" />
                      <span>SOS Khẩn cấp</span>
                    </Button>
                  </div>

                  {currentTrip.status !== 'IN_PROGRESS' && (
                    <Button variant="ghost" fullWidth size="sm" onClick={() => setShowCancelModal(true)}>
                      Hủy chuyến đi
                    </Button>
                  )}
                </div>
              )}
            </BottomSheet>
          </div>
        );
      }

      if (currentTrip.status === 'COMPLETED') {
        return (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Hoàn thành chuyến
              </h1>
              <TopActionPair
                darkMode={darkMode}
                onToggleDarkMode={onToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={onOpenNotifications}
                tone="on-light"
              />
            </div>

            <Card padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Chuyến đi đã hoàn thành
                </h2>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {currentTrip.pickup.name} → {currentTrip.dropoff.name}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {currentTrip.driverName} · {currentTrip.driverPlateNumber} · {currentTrip.estimatedDistanceKm.toFixed(1)} km
                </p>
                <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Vui lòng thanh toán trực tiếp cho tài xế.
                </p>
              </div>
              {!ratingSubmitted && !currentTrip.rating ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Đánh giá tài xế & chuyến đi
                  </p>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingStars(star)}
                        aria-label={`Chấm ${star} sao`}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                          star <= ratingStars
                            ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TRIP_RATING_TAGS.map((tag) => {
                      const active = ratingTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRatingTags((prev) => toggleTagInList(prev, tag))}
                          className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Nhận xét về tài xế và chất lượng xe (không bắt buộc)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <Button
                    fullWidth
                    disabled={ratingSaving}
                    onClick={() => handleSubmitRating(currentTrip.id)}
                  >
                    {ratingSaving ? 'Đang gửi...' : 'Gửi đánh giá tài xế'}
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  Cảm ơn bạn đã đánh giá tài xế!
                </div>
              )}
              <Button
                variant="outline"
                fullWidth
                onClick={() => {
                  setActiveTripId(null);
                  setDropoff(null);
                  setInBookingFlow(false);
                }}
              >
                Về trang chủ CaMauGo
              </Button>
            </Card>
          </div>
        );
      }
    }

    // 2. BOOKING FLOW
    if (bottomTab === 'home' && inBookingFlow) {
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setInBookingFlow(false);
                setActiveTripId(null);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại</span>
            </button>
            <TopActionPair
              darkMode={darkMode}
              onToggleDarkMode={onToggleDarkMode}
              unreadCount={unreadCount}
              onOpenNotifications={onOpenNotifications}
              tone="on-light"
            />
          </div>

          <CaMauMap
            drivers={snapshot.drivers}
            pickup={pickup}
            dropoff={dropoff}
            activeTrip={currentTrip}
            onSelectLandmark={handleSelectLandmark}
            onSelectMapPoint={handleSelectMapPoint}
            heightClass="h-[220px]"
          />

          <BottomSheet
            title="Chọn lộ trình & loại xe"
            subtitle={
              dropoff
                ? `${routeDistanceKm.toFixed(1)} km · Đón dự kiến ~${selectedService.basePickupEtaMin} phút`
                : 'Nhập điểm đón và điểm đến tại Cà Mau'
            }
          >
            <div className="flex flex-col gap-3.5">
              {/* Pickup / Dropoff selectors */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveField('pickup')}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${
                    activeField === 'pickup'
                      ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50'
                  }`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Điểm đón</span>
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {pickup.name}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveField('dropoff')}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${
                    activeField === 'dropoff'
                      ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50'
                  }`}
                >
                  <MapPin className="h-4 w-4 shrink-0 text-rose-600" />
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Điểm đến</span>
                    <span
                      className={`block truncate text-sm font-semibold ${
                        dropoff ? 'text-slate-900 dark:text-white' : 'text-slate-400'
                      }`}
                    >
                      {dropoff ? dropoff.name : 'Chọn điểm đến ở Cà Mau – Bạc Liêu'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Search Input (>= 400ms debounce, >= 3 chars) */}
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Tìm địa chỉ điểm đón hoặc điểm đến"
                leftIcon={<Search className="h-4 w-4" />}
                placeholder="Tìm địa điểm (từ 3 ký tự: Sân bay, Bến xe, Vincom...)"
              />

              {searchQuery.trim().length > 0 && searchQuery.trim().length < AUTOCOMPLETE_MIN_CHARS && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nhập từ {AUTOCOMPLETE_MIN_CHARS} ký tự để tìm kiếm địa chỉ.
                </p>
              )}

              {debouncedQuery.trim().length >= AUTOCOMPLETE_MIN_CHARS && (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 dark:border-slate-700 dark:divide-slate-800">
                  {searchResults.length === 0 ? (
                    <p className="p-3 text-xs text-slate-500 dark:text-slate-400">
                      Không tìm thấy kết quả. Chạm vào bản đồ để chọn điểm trực tiếp.
                    </p>
                  ) : (
                    searchResults.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => handleSelectLandmark(lm)}
                        className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-emerald-50/50 dark:hover:bg-slate-800"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{lm.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{lm.address}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Quick Suggestions */}
              {!dropoff && (
                <div className="flex flex-wrap gap-1.5">
                  {FAMILIAR_PLACES.map((lm) => (
                    <Chip key={lm.id} onClick={() => handleSelectLandmark(lm)}>
                      {lm.name}
                    </Chip>
                  ))}
                </div>
              )}

              {/* Optional Scheduled Pickup */}
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <CalendarClock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <input
                    type="checkbox"
                    checked={isScheduled}
                    onChange={(e) => setIsScheduled(e.target.checked)}
                    className="accent-emerald-700"
                  />
                  <span>Đặt xe hẹn giờ trước</span>
                </label>
                {isScheduled && (
                  <select
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="Hôm nay · 18:30">Hôm nay · 18:30</option>
                    <option value="Hôm nay · 20:00">Hôm nay · 20:00</option>
                    <option value="Ngày mai · 06:30 (Sân bay)">Ngày mai · 06:30</option>
                  </select>
                )}
              </div>

              {/* Service Tiers Selection (Bike, Taxi 4, Taxi 7, Express) - Zero Price */}
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Chọn loại xe phù hợp
                </p>
                {SERVICE_OPTIONS.map((opt) => {
                  const readyCount = countReadyVehicles(opt.type, snapshot.drivers);
                  return (
                    <RideCard
                      key={opt.type}
                      title={opt.name}
                      subtitle={`${opt.capacityLabel} · ${opt.subtitle}`}
                      rightTitle={`Đón ~${opt.basePickupEtaMin} phút`}
                      metaText={`${readyCount} xe sẵn sàng gần bạn`}
                      selected={serviceType === opt.type}
                      icon={renderServiceIcon(opt.type)}
                      onClick={() => setServiceType(opt.type)}
                    />
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {TAXIMETER_NOTICE_TEXT}
              </p>

              {bookingError && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {bookingError}
                </p>
              )}

              <Button
                variant="accent"
                size="lg"
                fullWidth
                onClick={handleCallRide}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang gửi yêu cầu...' : `Xác nhận đặt ${selectedService.name}`}
              </Button>
            </div>
          </BottomSheet>
        </div>
      );
    }

    // 3. HOME TAB (Exact Top-to-Bottom Section Order per Spec)
    if (bottomTab === 'home') {
      const recentTrips = passengerTrips.slice(0, 2);

      return (
        <div className="flex flex-col gap-4">
          {/* Block 1: Green Gradient Greeting Card + Top-Right Light/Dark & Bell Pair */}
          <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-4 text-white shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                  CaMauGo
                </span>
                <h1 className="mt-0.5 font-display text-xl font-extrabold tracking-tight text-white">
                  Xin chào, {shortName}
                </h1>
                <p className="mt-0.5 text-xs text-emerald-50/90">
                  Hôm nay bạn đi đâu ở Cà Mau?
                </p>
              </div>
              <TopActionPair
                darkMode={darkMode}
                onToggleDarkMode={onToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={onOpenNotifications}
                tone="on-dark"
              />
            </div>

            {/* Search Input Trigger + Primary CTA */}
            <button
              type="button"
              onClick={() => startBookingWith({ service: 'TAXI_4' })}
              className="mt-4 flex min-h-[50px] w-full items-center gap-2.5 rounded-2xl bg-white px-3.5 text-left text-slate-900 shadow-sm hover:bg-emerald-50 transition-colors"
            >
              <Search className="h-5 w-5 shrink-0 text-emerald-700" />
              <span className="flex-1 text-sm font-semibold text-slate-600 truncate">
                Bạn muốn đi đâu?
              </span>
              <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950">
                Đặt xe ngay
              </span>
            </button>
          </div>

          {/* Block 2: 4x2 Quick Action Grid (Xe máy, Taxi, Giao hàng, Đặt trước, Điểm hay đi, Hỗ trợ, Góp ý, Làm tài xế) */}
          <div className="grid grid-cols-4 gap-2.5" data-testid="home-quick-grid">
            <QuickActionTile
              label="Xe máy"
              accent="emerald"
              icon={<Bike className="h-5 w-5" />}
              onClick={() => startBookingWith({ service: 'BIKE' })}
            />
            <QuickActionTile
              label="Taxi"
              accent="emerald"
              icon={<Car className="h-5 w-5" />}
              onClick={() => startBookingWith({ service: 'TAXI_4' })}
            />
            <QuickActionTile
              label="Giao hàng"
              accent="sky"
              icon={<Package className="h-5 w-5" />}
              onClick={() => startBookingWith({ service: 'EXPRESS' })}
            />
            <QuickActionTile
              label="Đặt trước"
              accent="amber"
              icon={<CalendarClock className="h-5 w-5" />}
              onClick={() => startBookingWith({ service: 'TAXI_4', scheduled: true })}
            />
            <QuickActionTile
              label="Điểm hay đi"
              accent="slate"
              icon={<Bookmark className="h-5 w-5" />}
              onClick={() => startBookingWith({ destination: CAMAU_LANDMARKS[1] })}
            />
            <QuickActionTile
              label="Hỗ trợ"
              accent="sky"
              icon={<Headphones className="h-5 w-5" />}
              onClick={() => setShowSupportModal(true)}
            />
            <QuickActionTile
              label="Góp ý"
              accent="amber"
              icon={<Star className="h-5 w-5" />}
              onClick={onOpenFeedback}
            />
            <QuickActionTile
              label={driverTileMeta.label}
              highlighted
              badgeText={driverTileMeta.badgeText}
              badgeTone={driverTileMeta.badgeTone}
              showRedDot={driverTileMeta.showRedDot}
              icon={<SteeringWheelIcon className="h-5 w-5" />}
              onClick={() => handleOpenDriverFlow(false)}
            />
          </div>

          {/* Block 3: Auto-Playing Banner Carousel */}
          <BannerCarousel onAction={handleBannerAction} />

          {/* Quick Prompt: Rate Unrated Completed Trip right from Home */}
          {unratedCompletedTrip && (
            <div
              data-testid="home-rate-trip-prompt"
              className="rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70 p-3.5 shadow-xs dark:border-amber-900/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-emerald-950/30"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Đánh giá cuốc xe vừa hoàn thành
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {unratedCompletedTrip.driverName || 'Tài xế CaMauGo'}
                    {unratedCompletedTrip.driverPlateNumber
                      ? ` · ${unratedCompletedTrip.driverPlateNumber}`
                      : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {unratedCompletedTrip.pickup.name} → {unratedCompletedTrip.dropoff.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTripDetail(unratedCompletedTrip, { editRating: true })}
                  className="shrink-0 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                >
                  Đánh giá
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-amber-200/60 pt-2.5 dark:border-amber-900/40">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Chạm sao để chấm nhanh:
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Đánh giá nhanh ${star} sao`}
                      onClick={() =>
                        openTripDetail(unratedCompletedTrip, {
                          preselectedStars: star,
                          editRating: true,
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200/80 bg-white text-amber-400 hover:scale-105 hover:border-amber-400 transition-transform dark:border-amber-800 dark:bg-slate-800"
                    >
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Block 4: Compact Clean Map (240px, tap to open fullscreen) */}
          <CaMauMap
            drivers={snapshot.drivers}
            pickup={pickup}
            dropoff={dropoff}
            activeTrip={currentTrip}
            onExpand={() => setShowFullMapModal(true)}
            heightClass="h-[240px]"
            compactLabels
          />

          {/* Block 5: Chuyến gần đây (Max 2 compact cards + "Xem tất cả") */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Chuyến gần đây
              </h2>
              <button
                type="button"
                onClick={() => setBottomTab('activity')}
                className="min-h-[36px] text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Xem tất cả
              </button>
            </div>
            {recentTrips.length === 0 ? (
              <Card padding="md" className="text-center text-xs text-slate-500 dark:text-slate-400">
                Bạn chưa có chuyến đi nào gần đây.
              </Card>
            ) : (
              <div className="flex flex-col gap-2.5">
                {recentTrips.map((trip) => renderCompactTripCard(trip, false))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // 4. ACTIVITY TAB ("Hoạt động")
    if (bottomTab === 'activity') {
      return (
        <div className="flex flex-col gap-3.5 pb-16">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Hoạt động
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
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'completed', label: 'Hoàn thành' },
                { id: 'cancelled', label: 'Đã hủy' },
              ] as const
            ).map((f) => (
              <Chip
                key={f.id}
                active={activityFilter === f.id}
                onClick={() => setActivityFilter(f.id)}
              >
                {f.label}
              </Chip>
            ))}
          </div>

          {filteredHistoryTrips.length === 0 ? (
            <Card padding="lg" className="text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Không có chuyến đi nào trong mục này
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Chạm nút Đặt chuyến mới để bắt đầu hành trình tại Cà Mau.
              </p>
            </Card>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredHistoryTrips.map((trip) => renderCompactTripCard(trip, true))}
            </div>
          )}

          {/* Compact Fixed FAB for "Đặt chuyến mới" */}
          <div className="fixed bottom-20 left-1/2 z-30 -translate-x-1/2">
            <button
              type="button"
              onClick={() => startBookingWith({ service: 'TAXI_4' })}
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-amber-500 px-5 text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-400 active:scale-95 transition-transform"
            >
              <Plus className="h-4 w-4" />
              <span>Đặt chuyến mới</span>
            </button>
          </div>
        </div>
      );
    }

    // 5. OFFERS / INFO TAB ("Ưu đãi" — Zero monetary discounts, strictly informational)
    if (bottomTab === 'offers') {
      return (
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Ưu đãi & Thông tin
            </h1>
            <TopActionPair
              darkMode={darkMode}
              onToggleDarkMode={onToggleDarkMode}
              unreadCount={unreadCount}
              onOpenNotifications={onOpenNotifications}
              tone="on-light"
            />
          </div>

          {INFO_OFFER_ITEMS.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl p-4 shadow-xs ${item.toneClass}`}
            >
              <span className="inline-block rounded-md bg-black/15 px-2 py-0.5 text-[11px] font-bold">
                {item.category}
              </span>
              <h2 className="mt-2 font-display text-base font-bold leading-snug">{item.title}</h2>
              <p className="mt-1 text-xs opacity-90">{item.subtitle}</p>
              <button
                type="button"
                onClick={() => handleBannerAction(item.actionType)}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/95 px-3.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-white"
              >
                <span>{item.ctaLabel}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      );
    }

    // 6. ACCOUNT TAB ("Tài khoản")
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

        {/* Compact Single-Row Profile Card */}
        <Card padding="none" className="px-3.5 py-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={session.name} size="md" />
              <div className="min-w-0">
                <p className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-tight truncate">
                  {session.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                  <span>{maskedPhone}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        session.locationGranted ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {session.locationGranted ? 'GPS bật' : 'Chưa bật GPS'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleZaloAuth}
              disabled={authLoading}
              aria-label="Đồng bộ Zalo"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 ${authLoading ? 'animate-spin' : ''}`} />
              <span>{authLoading ? 'Đang đồng bộ' : 'Đồng bộ'}</span>
            </button>
          </div>
        </Card>

        {/* Clean List Menu (No duplicate Light/Dark button; Collapsible Legal Info) */}
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Góp ý & Đánh giá ứng dụng */}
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

            {/* Giới thiệu & Pháp lý (Accordion - Collapsed by default) */}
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
                    CaMauGo là nền tảng công nghệ kết nối hành khách với tài xế và HTX địa phương tại Cà Mau – Bạc Liêu, không trực tiếp điều hành phương tiện.
                  </p>
                  <p className="mt-1.5">
                    Cước chuyến đi do tài xế tính theo đồng hồ niêm phong trên xe hoặc thỏa thuận minh bạch giữa tài xế và khách.
                  </p>
                  <p className="mt-1.5 text-slate-500 dark:text-slate-400">
                    Tuân thủ Điều 75 NĐ 158/2024/NĐ-CP & Luật 91/2025/QH15.
                  </p>
                </div>
              )}
            </div>

            {/* Hỗ trợ */}
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  <Headphones className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Hỗ trợ
                </span>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {/* Làm tài xế / Hồ sơ tài xế (Unified Entry Point) */}
            <button
              type="button"
              onClick={() =>
                handleOpenDriverFlow(appStatus === 'APPROVED' ? true : false)
              }
              className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <SteeringWheelIcon className="h-4 w-4" />
                  {driverTileMeta.showRedDot && (
                    <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {appStatus === 'NOT_REGISTERED' || appStatus === 'DRAFT'
                        ? 'Làm tài xế'
                        : 'Hồ sơ tài xế'}
                    </span>
                    {driverTileMeta.badgeText && (
                      <Badge tone={driverTileMeta.badgeTone}>{driverTileMeta.badgeText}</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {driverTileMeta.accountSubtitle}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          </div>
        </Card>

        {/* Giả lập duyệt hồ sơ (tách biệt theo cờ ENABLE_APPLICATION_APPROVAL_DEBUG) */}
        <ApplicationApprovalDebugCard
          currentStatus={appStatus}
          onSimulateStatus={onSimulateApplicationStatus}
        />

        {/* Khối thử nghiệm chuyển vai trò (tách biệt theo cờ ENABLE_ROLE_SWITCH_DEBUG) */}
        <RoleSwitchDebugCard currentRole="passenger" onSwitchRole={onSwitchRole} />
      </div>
    );
  };

  return (
    <section aria-label="Zalo Mini App Hành khách" className="px-4 pt-4 pb-24">
      {renderContent()}

      {/* Fixed Bottom Navigation Bar (hidden during 6-step wizard so wizard sticky CTA stays clean) */}
      {driverFlowView !== 'wizard' && (
        <nav
          aria-label="Thanh điều hướng hành khách"
          className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[480px] -translate-x-1/2 grid-cols-4 border-t border-slate-200/80 bg-white/95 backdrop-blur-md px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900/95"
        >
          {(
            [
              { id: 'home', label: 'Trang chủ', icon: Home },
              { id: 'activity', label: 'Hoạt động', icon: Clock },
              { id: 'offers', label: 'Ưu đãi', icon: Gift },
              { id: 'account', label: 'Tài khoản', icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = bottomTab === item.id && driverFlowView === 'none';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDriverFlowView('none');
                  setBottomTab(item.id);
                  if (item.id !== 'home') setInBookingFlow(false);
                }}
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
      )}

      {/* Full-Screen Map Modal */}
      {showFullMapModal && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#F8FAFC] dark:bg-slate-950"
          role="dialog"
          aria-modal="true"
          aria-label="Bản đồ toàn màn hình Cà Mau – Bạc Liêu"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Bản đồ Cà Mau – Bạc Liêu
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chạm địa điểm hoặc vị trí bất kỳ để chọn điểm đến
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
              pickup={pickup}
              dropoff={dropoff}
              activeTrip={currentTrip}
              onSelectLandmark={handleSelectLandmark}
              onSelectMapPoint={handleSelectMapPoint}
              heightClass="h-full min-h-[420px]"
              compactLabels={false}
            />
          </div>
        </div>
      )}

      {/* Trip Detail Bottom Sheet (Reveals Trip ID only on tap!) */}
      {liveSelectedTripDetail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết chuyến đi"
          onClick={() => setSelectedTripDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Chi tiết chuyến đi
                </h3>
                {getTripStatusBadge(liveSelectedTripDetail.status)}
              </div>
              <button
                type="button"
                onClick={() => setSelectedTripDetail(null)}
                aria-label="Đóng chi tiết chuyến đi"
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl bg-slate-50 p-3.5 text-sm dark:bg-slate-800/60">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Mã chuyến
                </span>
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {liveSelectedTripDetail.id}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Lộ trình
                </span>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {liveSelectedTripDetail.pickup.name} → {liveSelectedTripDetail.dropoff.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {getServiceMeta(liveSelectedTripDetail.serviceType).name} ·{' '}
                  {liveSelectedTripDetail.estimatedDistanceKm.toFixed(1)} km ·{' '}
                  {new Date(liveSelectedTripDetail.createdAt).toLocaleString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </p>
              </div>
              {liveSelectedTripDetail.driverName && (
                <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-slate-700">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {liveSelectedTripDetail.driverName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {liveSelectedTripDetail.driverHtxName} · {liveSelectedTripDetail.driverVehicleModel}
                    </p>
                  </div>
                  {liveSelectedTripDetail.driverPlateNumber && (
                    <Badge tone="plate">{liveSelectedTripDetail.driverPlateNumber}</Badge>
                  )}
                </div>
              )}
            </div>

            {/* Inline Driver & Trip Rating for Completed Trips */}
            {liveSelectedTripDetail.status === 'COMPLETED' && (
              <div
                data-testid="trip-detail-rating-section"
                className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                {liveSelectedTripDetail.rating && !editingDetailRating ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Đánh giá của bạn về tài xế
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {liveSelectedTripDetail.rating.stars}/5 sao
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailRatingStars(liveSelectedTripDetail.rating?.stars ?? 5);
                            setDetailRatingTags(liveSelectedTripDetail.rating?.tags ?? []);
                            setDetailRatingComment(liveSelectedTripDetail.rating?.comment ?? '');
                            setEditingDetailRating(true);
                          }}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          Sửa
                        </button>
                      </div>
                    </div>
                    {liveSelectedTripDetail.rating.tags &&
                      liveSelectedTripDetail.rating.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {liveSelectedTripDetail.rating.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    {liveSelectedTripDetail.rating.comment && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        “{liveSelectedTripDetail.rating.comment}”
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Đánh giá tài xế chuyến này
                      </span>
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                        {detailRatingStars}/5 sao
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setDetailRatingStars(star)}
                          aria-label={`Chấm tài xế ${star} sao`}
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                            star <= detailRatingStars
                              ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30'
                              : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                          }`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= detailRatingStars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {TRIP_RATING_TAGS.map((tag) => {
                        const active = detailRatingTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setDetailRatingTags((prev) => toggleTagInList(prev, tag))
                            }
                            className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={detailRatingComment}
                      onChange={(e) => setDetailRatingComment(e.target.value)}
                      placeholder="Nhận xét thêm về tài xế hoặc chất lượng xe (không bắt buộc)..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <Button
                      size="sm"
                      fullWidth
                      disabled={detailRatingSaving}
                      onClick={() =>
                        handleSubmitRating(liveSelectedTripDetail.id, {
                          stars: detailRatingStars,
                          comment: detailRatingComment,
                          tags: detailRatingTags,
                          isDetailModal: true,
                        })
                      }
                    >
                      {detailRatingSaving ? 'Đang gửi đánh giá...' : 'Gửi đánh giá tài xế'}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                onClick={() => {
                  const t = liveSelectedTripDetail;
                  setSelectedTripDetail(null);
                  setPickup(t.pickup);
                  setDropoff(t.dropoff);
                  startBookingWith({ service: t.serviceType, destination: t.dropoff });
                }}
              >
                Đặt lại lộ trình
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const t = liveSelectedTripDetail;
                  setSelectedTripDetail(null);
                  setComplaintTrip(t);
                }}
              >
                Gửi phản ánh
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Trip Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <Card padding="lg" className="w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Chọn lý do hủy chuyến
              </h3>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                aria-label="Đóng hộp thoại hủy chuyến"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {CANCEL_REASONS.map((reason) => (
                <label
                  key={reason}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <input
                    type="radio"
                    name="cancelReason"
                    checked={selectedCancelReason === reason}
                    onChange={() => setSelectedCancelReason(reason)}
                    className="accent-emerald-700"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>
            <div className="mt-4 flex gap-2.5">
              <Button variant="outline" fullWidth onClick={() => setShowCancelModal(false)}>
                Giữ chuyến
              </Button>
              <Button variant="danger" fullWidth onClick={handleConfirmCancel}>
                Xác nhận hủy
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* SOS Emergency Modal */}
      {showSosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <Card padding="lg" className="w-full max-w-sm border-rose-200 shadow-xl dark:border-rose-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="font-display text-base font-bold">Hỗ trợ khẩn cấp SOS</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSosModal(false)}
                aria-label="Đóng hộp thoại SOS"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Chạm để gọi khẩn cấp hoặc liên hệ trực tiếp Hợp tác xã taxi tại Cà Mau.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <a
                href="tel:113"
                className="flex min-h-[48px] items-center justify-between rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
              >
                <span>Gọi Công an khẩn cấp</span>
                <span className="font-mono text-base font-bold">113</span>
              </a>
              <a
                href="tel:115"
                className="flex min-h-[48px] items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <span>Gọi Cấp cứu y tế</span>
                <span className="font-mono text-base font-bold">115</span>
              </a>
              <a
                href="tel:02903838838"
                className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <span>Tổng đài điều hành HTX</span>
                <span className="font-mono text-xs">02903 838 838</span>
              </a>
            </div>
          </Card>
        </div>
      )}

      {/* Support Quick Modal */}
      {showSupportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <Card padding="lg" className="w-full max-w-sm shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Trung tâm hỗ trợ CaMauGo
              </h3>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                aria-label="Đóng hỗ trợ"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Đội ngũ hỗ trợ Cà Mau tiếp nhận tìm đồ thất lạc, hướng dẫn an toàn biển vàng và phản ánh chất lượng 24/7.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button
                fullWidth
                onClick={() => {
                  setShowSupportModal(false);
                  setBottomTab('activity');
                }}
              >
                Gửi phản ánh từ lịch sử chuyến
              </Button>
              <Button variant="outline" fullWidth onClick={() => setShowSupportModal(false)}>
                Đóng
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Share Journey Modal */}
      {shareSuccessText && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <Card padding="lg" className="w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Chia sẻ hành trình qua Zalo
              </h3>
              <button
                type="button"
                onClick={() => setShareSuccessText(null)}
                aria-label="Đóng chia sẻ hành trình"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Đã sao chép thông tin chuyến xe để gửi người thân qua Zalo:
            </p>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {shareSuccessText}
            </pre>
            <Button className="mt-4" fullWidth onClick={() => setShareSuccessText(null)}>
              Xong
            </Button>
          </Card>
        </div>
      )}

      {/* Complaint Modal */}
      {complaintTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <Card padding="lg" className="w-full max-w-md shadow-xl">
            <form onSubmit={handleSubmitComplaint}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Gửi phản ánh chuyến {complaintTrip.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setComplaintTrip(null)}
                  aria-label="Đóng phản ánh"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nội dung phản ánh
                  <select
                    value={complaintReason}
                    onChange={(e) => setComplaintReason(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="Thái độ phục vụ / Lộ trình">Thái độ phục vụ / Lộ trình</option>
                    <option value="Quên hành lý trên xe">Quên hành lý trên xe</option>
                    <option value="Nghi vấn đồng hồ trên xe">Nghi vấn đồng hồ trên xe</option>
                    <option value="Vấn đề an toàn phương tiện">Vấn đề an toàn phương tiện</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Mô tả chi tiết
                  <textarea
                    required
                    rows={3}
                    value={complaintDetails}
                    onChange={(e) => setComplaintDetails(e.target.value)}
                    placeholder="Mô tả sự việc để gửi HTX đối tác hỗ trợ xử lý..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                {complaintFeedback && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {complaintFeedback}
                  </p>
                )}
                <Button type="submit" fullWidth>
                  Gửi phản ánh
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </section>
  );
};
