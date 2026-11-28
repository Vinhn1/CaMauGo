import { useCallback, useEffect, useRef, useState } from 'react';
import { DriverMiniApp } from './components/DriverMiniApp';
import { FeedbackSheet } from './components/FeedbackSheet';
import { NotificationSheet } from './components/NotificationSheet';
import { PassengerMiniApp } from './components/PassengerMiniApp';
import type { AppRole } from './components/debug/RoleSwitchDebugCard';
import { DriverApprovedOnboarding } from './components/driver-onboarding/DriverApprovedOnboarding';
import { ENABLE_ROLE_SWITCH_DEBUG } from './config/debugFlags';
import { getStatusNotificationCopy } from './shared/driverApplication';
import type {
  AppNotification,
  DriverApplication,
  DriverApplicationDraft,
  DriverApplicationStatus,
  FeedbackTopic,
} from './shared/types';
import { useCaMauSocket } from './utils/useCaMauSocket';

const CURRENT_USER_ID = 'zalo-u-camau-902';
const CURRENT_USER_NAME = 'Nguyễn Thị Thảo Vy';
const CURRENT_USER_PHONE = '0916248390';

export default function App() {
  // Mặc định mở thẳng chế độ Hành khách (Home), không có màn hình chọn vai trò
  const [appRole, setAppRole] = useState<AppRole>('passenger');
  const [roleViaDebug, setRoleViaDebug] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cmg_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  const [driverApplication, setDriverApplication] = useState<DriverApplication | null>(null);
  const [approvedGuideOpen, setApprovedGuideOpen] = useState<boolean>(false);
  const [hasSeenDriverWelcome, setHasSeenDriverWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`cmg_driver_welcome_seen_${CURRENT_USER_ID}`) === 'true';
    } catch {
      return false;
    }
  });

  const lastNotifiedAppStatusRef = useRef<DriverApplicationStatus>('NOT_REGISTERED');

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(() => [
    {
      id: 'notif-boot-1',
      category: 'trip',
      title: 'Chuyến xe đã hoàn thành',
      body: 'UBND tỉnh Cà Mau → Sân bay Cà Mau · Cảm ơn bạn đã đồng hành cùng CaMauGo.',
      createdAt: Date.now() - 3_500_000,
      read: false,
    },
    {
      id: 'notif-boot-2',
      category: 'system',
      title: 'Tuyến kết nối Cà Mau – Bạc Liêu',
      body: 'Đặt taxi 4 chỗ, 7 chỗ và xe máy nội tỉnh qua Quốc lộ 1A nhanh chóng trên Zalo.',
      createdAt: Date.now() - 7_200_000,
      read: true,
    },
  ]);

  const seenTripNotifRef = useRef<Set<string>>(new Set(['TRIP-CM-801:COMPLETED']));

  const {
    snapshot,
    connected,
    refreshState,
    createTrip,
    sendTripMessage,
    respondToOffer,
    updateTripStatus,
    toggleDriverShift,
    sendDriverPing,
  } = useCaMauSocket();

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const pushDriverAppNotification = useCallback(
    (nextApp: DriverApplication | null) => {
      const nextStatus: DriverApplicationStatus = nextApp?.status ?? 'NOT_REGISTERED';
      if (nextStatus === lastNotifiedAppStatusRef.current) return;
      lastNotifiedAppStatusRef.current = nextStatus;

      const copy = getStatusNotificationCopy(nextStatus, nextApp?.reviewReason);
      if (!copy) return;

      setNotifications((prev) => [
        {
          id: `notif-driver-app-${nextStatus}-${Date.now()}`,
          category: 'driver_app',
          title: copy.title,
          body: copy.body,
          createdAt: Date.now(),
          read: false,
        },
        ...prev,
      ]);
    },
    []
  );

  // Load current user's driver application from server (strictly user-scoped)
  const fetchMyApplication = useCallback(async () => {
    try {
      const res = await fetch('/api/driver-applications/me', {
        headers: { 'x-zalo-user-id': CURRENT_USER_ID },
      });
      if (res.ok) {
        const data = await res.json();
        const app: DriverApplication | null = data.application ?? null;
        setDriverApplication(app);
        lastNotifiedAppStatusRef.current = app?.status ?? 'NOT_REGISTERED';
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetchMyApplication();
  }, [fetchMyApplication]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('cmg_dark_mode', String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Push real-time trip status notifications cleanly
  useEffect(() => {
    if (!snapshot) return;
    for (const trip of snapshot.trips) {
      const key = `${trip.id}:${trip.status}`;
      if (seenTripNotifRef.current.has(key)) continue;
      if (trip.status === 'ACCEPTED') {
        seenTripNotifRef.current.add(key);
        setNotifications((prev) => [
          {
            id: `notif-${trip.id}-accepted-${Date.now()}`,
            category: 'trip',
            title: 'Tài xế đã nhận chuyến',
            body: `${trip.driverName || 'Tài xế'} (${trip.driverPlateNumber || ''}) đang đến đón bạn.`,
            createdAt: Date.now(),
            read: false,
          },
          ...prev,
        ]);
      } else if (trip.status === 'ARRIVED') {
        seenTripNotifRef.current.add(key);
        setNotifications((prev) => [
          {
            id: `notif-${trip.id}-arrived-${Date.now()}`,
            category: 'trip',
            title: 'Xe đã đến điểm đón',
            body: `Tài xế ${trip.driverName || ''} đã có mặt tại ${trip.pickup.name}.`,
            createdAt: Date.now(),
            read: false,
          },
          ...prev,
        ]);
      } else if (trip.status === 'COMPLETED') {
        seenTripNotifRef.current.add(key);
        setNotifications((prev) => [
          {
            id: `notif-${trip.id}-completed-${Date.now()}`,
            category: 'trip',
            title: 'Chuyến đi hoàn thành',
            body: `${trip.pickup.name} → ${trip.dropoff.name}. Vui lòng thanh toán trực tiếp cho tài xế.`,
            createdAt: Date.now(),
            read: false,
          },
          ...prev,
        ]);
      }
    }
  }, [snapshot]);

  const handleSaveDriverDraft = useCallback(
    async (draft: DriverApplicationDraft, currentStep: number) => {
      try {
        const res = await fetch('/api/driver-applications/draft', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-zalo-user-id': CURRENT_USER_ID,
          },
          body: JSON.stringify({ data: draft, currentStep }),
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload.application) {
            setDriverApplication(payload.application);
          }
        }
      } catch {
        // ignore offline draft save failures
      }
    },
    []
  );

  const handleSubmitDriverApplication = useCallback(
    async (
      draft: DriverApplicationDraft
    ): Promise<{ ok: boolean; error?: string; firstErrorStep?: number | null }> => {
      try {
        const res = await fetch('/api/driver-applications/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-zalo-user-id': CURRENT_USER_ID,
          },
          body: JSON.stringify({ data: draft }),
        });
        const payload = await res.json();
        if (!res.ok) {
          return {
            ok: false,
            error: payload.error || 'Không thể gửi hồ sơ.',
            firstErrorStep: payload.firstErrorStep ?? null,
          };
        }
        const submittedApp: DriverApplication = payload.application;
        setDriverApplication(submittedApp);
        pushDriverAppNotification(submittedApp);
        showToast('Đã gửi hồ sơ đăng ký làm tài xế!');
        await refreshState();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Lỗi kết nối mạng, vui lòng thử lại.' };
      }
    },
    [pushDriverAppNotification, refreshState, showToast]
  );

  const handleSimulateApplicationStatus = useCallback(
    async (nextStatus: DriverApplicationStatus) => {
      try {
        const res = await fetch('/api/debug/driver-applications/simulate-status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-zalo-user-id': CURRENT_USER_ID,
          },
          body: JSON.stringify({
            status: nextStatus,
            fallbackProfile: { name: CURRENT_USER_NAME, phone: CURRENT_USER_PHONE },
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          const updatedApp: DriverApplication | null = payload.application ?? null;
          setDriverApplication(updatedApp);
          pushDriverAppNotification(updatedApp);
          if (nextStatus === 'NOT_REGISTERED') {
            setHasSeenDriverWelcome(false);
            try {
              localStorage.removeItem(`cmg_driver_welcome_seen_${CURRENT_USER_ID}`);
            } catch {
              // ignore
            }
          }
          if (nextStatus !== 'APPROVED' && appRole === 'driver' && !roleViaDebug) {
            setAppRole('passenger');
          }
          await refreshState();
          const labels: Record<DriverApplicationStatus, string> = {
            NOT_REGISTERED: 'Chưa đăng ký',
            DRAFT: 'Đang soạn nháp',
            PENDING_REVIEW: 'Chờ duyệt',
            NEEDS_SUPPLEMENT: 'Cần bổ sung',
            APPROVED: 'Đã duyệt',
            REJECTED: 'Bị từ chối',
          };
          showToast(`Đã cập nhật trạng thái hồ sơ: ${labels[nextStatus]}`);
        }
      } catch {
        showToast('Không thể cập nhật trạng thái giả lập.');
      }
    },
    [appRole, pushDriverAppNotification, refreshState, roleViaDebug, showToast]
  );

  const handleToggleDarkMode = () => setDarkMode((d) => !d);

  // Chuyển vai trò từ khối thử nghiệm (RoleSwitchDebugCard)
  const handleSwitchRoleDebug = (nextRole: AppRole) => {
    setRoleViaDebug(true);
    setAppRole(nextRole);
    showToast(
      nextRole === 'driver'
        ? 'Đang ở chế độ Tài xế (thử nghiệm)'
        : 'Đang ở chế độ Hành khách (thử nghiệm)'
    );
  };

  // Chuyển sang Chế độ tài xế cho người dùng thật (chỉ cho phép khi hồ sơ đã APPROVED)
  const handleEnterApprovedDriverMode = () => {
    if (driverApplication?.status !== 'APPROVED') {
      showToast('Hồ sơ tài xế cần được duyệt trước khi bật chế độ Tài xế.');
      return;
    }
    if (!hasSeenDriverWelcome) {
      setApprovedGuideOpen(true);
      return;
    }
    setRoleViaDebug(false);
    setAppRole('driver');
    showToast('Đã chuyển sang Chế độ tài xế');
  };

  const handleConfirmEnterDriverAfterGuide = () => {
    setHasSeenDriverWelcome(true);
    try {
      localStorage.setItem(`cmg_driver_welcome_seen_${CURRENT_USER_ID}`, 'true');
    } catch {
      // ignore
    }
    setApprovedGuideOpen(false);
    setRoleViaDebug(false);
    setAppRole('driver');
    showToast('Chào mừng bạn đến với Chế độ tài xế CaMauGo!');
  };


  const handleCancelTrip = (tripId: string, reason: string) => {
    return updateTripStatus(tripId, 'CANCELLED_BY_PASSENGER', 'PASSENGER', reason);
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleMarkOneNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleFeedbackSubmitted = async ({
    stars,
    topic,
  }: {
    stars: number;
    topic: FeedbackTopic;
  }) => {
    setNotifications((prev) => [
      {
        id: `notif-fb-${Date.now()}`,
        category: 'feedback',
        title: 'Đã tiếp nhận góp ý của bạn',
        body: `Cảm ơn bạn đã đánh giá ${stars} sao (${topic}) cho CaMauGo.`,
        createdAt: Date.now(),
        read: false,
      },
      ...prev,
    ]);
    showToast('Cảm ơn bạn đã góp ý cho CaMauGo!');
    await refreshState();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeFeedbackActorName =
    appRole === 'driver'
      ? driverApplication?.data.fullName || snapshot?.drivers[0]?.name || 'Tài xế CaMauGo'
      : CURRENT_USER_NAME;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-[#060b14] dark:text-slate-100 transition-colors">
      {/* Centered Mobile-First Zalo Mini App Shell (no fixed header bar, no footer) */}
      <div className="mx-auto min-h-screen w-full max-w-[480px] bg-[#F8FAFC] dark:bg-slate-950 sm:border-x sm:border-slate-200/70 sm:shadow-xl dark:sm:border-slate-800/80">
        {!snapshot ? (
          <div className="flex min-h-screen items-center justify-center px-4 text-sm text-slate-500 dark:text-slate-400">
            Đang kết nối CaMauGo...
          </div>
        ) : (
          <>
            {!connected && (
              <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:border-amber-900 dark:text-amber-200">
                Mạng đang gián đoạn — đang tự động kết nối lại...
              </div>
            )}

            {appRole === 'passenger' ? (
              <PassengerMiniApp
                snapshot={snapshot}
                driverApplication={driverApplication}
                onSaveDriverDraft={handleSaveDriverDraft}
                onSubmitDriverApplication={handleSubmitDriverApplication}
                onSimulateApplicationStatus={handleSimulateApplicationStatus}
                onEnterApprovedDriverMode={handleEnterApprovedDriverMode}
                onOpenApprovedGuide={() => setApprovedGuideOpen(true)}
                onCreateTrip={createTrip}
                onCancelTrip={handleCancelTrip}
                onSendMessage={sendTripMessage}
                onRefreshState={refreshState}
                onSwitchRole={handleSwitchRoleDebug}
                darkMode={darkMode}
                onToggleDarkMode={handleToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={() => setNotificationsOpen(true)}
                onOpenFeedback={() => setFeedbackOpen(true)}
              />
            ) : (
              <DriverMiniApp
                snapshot={snapshot}
                linkedDriverId={
                  driverApplication?.status === 'APPROVED'
                    ? driverApplication.linkedDriverId
                    : undefined
                }
                onToggleShift={toggleDriverShift}
                onSendPing={sendDriverPing}
                onRespondOffer={respondToOffer}
                onUpdateTripStatus={updateTripStatus}
                onSendMessage={sendTripMessage}
                onSwitchRole={handleSwitchRoleDebug}
                isDebugRoleMode={roleViaDebug && ENABLE_ROLE_SWITCH_DEBUG}
                darkMode={darkMode}
                onToggleDarkMode={handleToggleDarkMode}
                unreadCount={unreadCount}
                onOpenNotifications={() => setNotificationsOpen(true)}
                onOpenFeedback={() => setFeedbackOpen(true)}
              />
            )}
          </>
        )}
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2"
        >
          <div className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-amber-300 shadow-lg whitespace-nowrap dark:border dark:border-amber-500/40">
            {toastMessage}
          </div>
        </div>
      )}

      {/* Notifications Bottom Sheet */}
      <NotificationSheet
        open={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onMarkOneRead={handleMarkOneNotificationRead}
      />

      {/* App Feedback & Rating Bottom Sheet */}
      <FeedbackSheet
        open={feedbackOpen}
        actorRole={appRole === 'driver' ? 'DRIVER' : 'PASSENGER'}
        actorName={activeFeedbackActorName}
        onClose={() => setFeedbackOpen(false)}
        onSubmitted={handleFeedbackSubmitted}
      />

      {/* Approved Driver 3-Step Welcome & Confirmation Guide */}
      <DriverApprovedOnboarding
        open={approvedGuideOpen}
        driverName={driverApplication?.data.fullName || CURRENT_USER_NAME}
        onConfirmEnterDriverMode={handleConfirmEnterDriverAfterGuide}
        onClose={() => setApprovedGuideOpen(false)}
      />
    </div>
  );
}

