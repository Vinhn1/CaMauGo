import {
  HEARTBEAT_TIMEOUT_MS,
  OFFER_TIMEOUT_SECONDS,
  TripLockManager,
  canTransitionTrip,
  haversineDistanceKm,
  isDriverHeartbeatExpired,
  maskCoordinate,
  maskPhone,
  pickNextDispatchCandidate,
} from '../shared/dispatch';
import {
  DRIVER_DOCUMENT_META,
  PARTNER_SUPPORT_ID,
  buildInitialDocumentReviews,
  canAccessApplicationDocuments,
  createEmptyDraft,
  isSafeDocumentImageUrl,
  maskCccd,
  validateAllSteps,
} from '../shared/driverApplication';
import { CAMAU_LANDMARKS } from '../shared/landmarks';
import { APP_VERSION, getServiceMeta, validateFeedbackInput } from '../shared/services';
import type {
  AppFeedback,
  AppSnapshot,
  AuditLogEntry,
  Complaint,
  Coordinates,
  DriverApplication,
  DriverApplicationDraft,
  DriverApplicationStatus,
  DriverDocumentKey,
  DriverProfile,
  Landmark,
  PartnerHTX,
  ServiceType,
  Trip,
  TripStatus,
} from '../shared/types';

export class CaMauGoStore {
  private partners: PartnerHTX[] = [];
  private drivers: DriverProfile[] = [];
  private trips: Trip[] = [];
  private complaints: Complaint[] = [];
  private auditLogs: AuditLogEntry[] = [];
  private feedbacks: AppFeedback[] = [];
  private driverApplications = new Map<string, DriverApplication>();
  private lockManager = new TripLockManager();
  private offerTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private onBroadcast?: () => void;

  constructor(onBroadcast?: () => void) {
    this.onBroadcast = onBroadcast;
    this.seedInitialData();
  }

  setBroadcastHandler(handler: () => void) {
    this.onBroadcast = handler;
  }

  private emitChange() {
    this.onBroadcast?.();
  }

  private addAudit(
    actorRole: AuditLogEntry['actorRole'],
    action: string,
    maskedTarget: string,
    detail: string
  ) {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      actorRole,
      action,
      maskedTarget,
      detail,
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 80) {
      this.auditLogs.length = 80;
    }
  }

  private seedInitialData() {
    const now = Date.now();

    this.partners = [
      {
        id: 'htx-cm',
        name: 'HTX Vận tải Taxi Cà Mau',
        shortName: 'HTX Taxi Cà Mau',
        hotline: '02903 838 838',
        province: 'Cà Mau',
        active: true,
        fleetCount: 48,
      },
      {
        id: 'htx-ml',
        name: 'Công ty TNHH Mai Linh Cà Mau',
        shortName: 'Mai Linh Cà Mau',
        hotline: '02903 787 878',
        province: 'Cà Mau',
        active: true,
        fleetCount: 64,
      },
      {
        id: 'htx-bl',
        name: 'HTX Dịch vụ Taxi Bạc Liêu',
        shortName: 'Taxi Bạc Liêu',
        hotline: '02913 828 282',
        province: 'Bạc Liêu (Mở rộng)',
        active: true,
        fleetCount: 35,
      },
      {
        id: 'htx-dm',
        name: 'HTX Vận tải Đường bộ Đất Mũi',
        shortName: 'HTX Đất Mũi',
        hotline: '02903 555 666',
        province: 'Cà Mau',
        active: true,
        fleetCount: 22,
      },
    ];

    const sharedDocs = {
      cccdUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
      licenseB2Url: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
      registrationUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      inspectionUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      insuranceUrl: '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
      taxiBadgePhotoUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      taximeterPhotoUrl: '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
    };

    this.drivers = [
      {
        id: 'drv-minh',
        zaloUserId: 'zalo-drv-minh',
        name: 'Nguyễn Văn Minh',
        phone: '0918452310',
        avatarUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
        htxId: 'htx-cm',
        htxName: 'HTX Taxi Cà Mau',
        licenseNumber: '690198442105',
        licenseClass: 'B2',
        plateNumber: '69E-001.24',
        vehicleModel: 'Toyota Vios Trắng',
        seats: 4,
        verificationStatus: 'APPROVED',
        htxRosterConfirmed: true,
        shiftStatus: 'ONLINE',
        location: { lat: 9.1779, lng: 105.1508 },
        headingDeg: 45,
        lastPingAt: now,
        isSimulatedBeacon: true,
        rating: 4.9,
        completedTripsToday: 7,
        completedTripsWeek: 42,
        totalDistanceKmToday: 38.4,
        onlineMinutesToday: 265,
        offersAcceptedCount: 9,
        offersTotalCount: 10,
        documents: sharedDocs,
        createdAt: now - 86_400_000 * 14,
      },
      {
        id: 'drv-bao',
        zaloUserId: 'zalo-drv-bao',
        name: 'Trần Quốc Bảo',
        phone: '0945781209',
        avatarUrl: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
        htxId: 'htx-ml',
        htxName: 'Mai Linh Cà Mau',
        licenseNumber: '690184320911',
        licenseClass: 'C',
        plateNumber: '69E-002.88',
        vehicleModel: 'Hyundai Accent',
        seats: 4,
        verificationStatus: 'APPROVED',
        htxRosterConfirmed: true,
        shiftStatus: 'ONLINE',
        location: { lat: 9.1715, lng: 105.1620 },
        headingDeg: 290,
        lastPingAt: now,
        isSimulatedBeacon: true,
        rating: 4.8,
        completedTripsToday: 5,
        completedTripsWeek: 31,
        totalDistanceKmToday: 29.2,
        onlineMinutesToday: 210,
        offersAcceptedCount: 7,
        offersTotalCount: 8,
        documents: {
          ...sharedDocs,
          cccdUrl: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
        },
        createdAt: now - 86_400_000 * 10,
      },
      {
        id: 'drv-nam',
        zaloUserId: 'zalo-drv-nam',
        name: 'Lê Hoàng Nam',
        phone: '0939112468',
        avatarUrl: '/src/assets/images/driver_avatar_nam_1795827354412.jpg',
        htxId: 'htx-bl',
        htxName: 'Taxi Bạc Liêu',
        licenseNumber: '940176554320',
        licenseClass: 'B2',
        plateNumber: '94E-005.19',
        vehicleModel: 'Mitsubishi Xpander',
        seats: 7,
        verificationStatus: 'APPROVED',
        htxRosterConfirmed: true,
        shiftStatus: 'ONLINE',
        location: { lat: 9.1842, lng: 105.1445 },
        headingDeg: 130,
        lastPingAt: now,
        isSimulatedBeacon: true,
        rating: 5.0,
        completedTripsToday: 4,
        completedTripsWeek: 28,
        totalDistanceKmToday: 44.6,
        onlineMinutesToday: 240,
        offersAcceptedCount: 5,
        offersTotalCount: 5,
        documents: {
          ...sharedDocs,
          cccdUrl: '/src/assets/images/driver_avatar_nam_1795827354412.jpg',
        },
        createdAt: now - 86_400_000 * 6,
      },
      {
        id: 'drv-tuan',
        zaloUserId: 'zalo-drv-tuan',
        name: 'Huỳnh Quốc Tuấn',
        phone: '0907334892',
        avatarUrl: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
        htxId: 'htx-cm',
        htxName: 'HTX Taxi Cà Mau',
        licenseNumber: '690192004512',
        licenseClass: 'B2',
        plateNumber: '69B1-582.19',
        vehicleModel: 'Honda Wave RSX',
        seats: 2,
        verificationStatus: 'APPROVED',
        htxRosterConfirmed: true,
        shiftStatus: 'ONLINE',
        location: { lat: 9.1818, lng: 105.1462 },
        headingDeg: 180,
        lastPingAt: now,
        isSimulatedBeacon: true,
        rating: 4.9,
        completedTripsToday: 6,
        completedTripsWeek: 37,
        totalDistanceKmToday: 21.5,
        onlineMinutesToday: 195,
        offersAcceptedCount: 8,
        offersTotalCount: 9,
        documents: sharedDocs,
        createdAt: now - 86_400_000 * 5,
      },
      {
        id: 'drv-pending',
        zaloUserId: 'zalo-drv-tai',
        name: 'Phạm Hữu Tài',
        phone: '0987654321',
        avatarUrl: '/src/assets/images/driver_avatar_nam_1795827354412.jpg',
        htxId: 'htx-dm',
        htxName: 'HTX Đất Mũi',
        licenseNumber: '690205118877',
        licenseClass: 'B2',
        plateNumber: '69E-007.45',
        vehicleModel: 'Kia Soluto',
        seats: 4,
        verificationStatus: 'PENDING_VERIFICATION',
        htxRosterConfirmed: false,
        shiftStatus: 'OFFLINE',
        location: { lat: 9.1740, lng: 105.1540 },
        headingDeg: 0,
        lastPingAt: now - 3600_000,
        isSimulatedBeacon: false,
        rating: 5.0,
        completedTripsToday: 0,
        completedTripsWeek: 0,
        totalDistanceKmToday: 0,
        onlineMinutesToday: 0,
        offersAcceptedCount: 0,
        offersTotalCount: 0,
        documents: sharedDocs,
        createdAt: now - 1800_000,
      },
    ];

    const lmUbnd = CAMAU_LANDMARKS[0];
    const lmSanBay = CAMAU_LANDMARKS[1];
    const lmBenXe = CAMAU_LANDMARKS[2];
    const lmBvSanNhi = CAMAU_LANDMARKS[3];
    const lmVincom = CAMAU_LANDMARKS[5];
    const lmChoDem = CAMAU_LANDMARKS[7];

    const dist1 = haversineDistanceKm(lmUbnd.coords, lmSanBay.coords);
    const svc1 = getServiceMeta('TAXI_4');

    const dist2 = haversineDistanceKm(lmVincom.coords, lmBvSanNhi.coords);
    const svc2 = getServiceMeta('BIKE');

    const dist3 = haversineDistanceKm(lmBenXe.coords, lmVincom.coords);
    const dist4 = haversineDistanceKm(lmChoDem.coords, lmUbnd.coords);

    this.trips = [
      {
        id: 'TRIP-CM-801',
        passengerId: 'zalo-u-camau-902',
        passengerName: 'Nguyễn Thị Thảo Vy',
        passengerPhone: '0916248390',
        serviceType: 'TAXI_4',
        driverId: 'drv-minh',
        driverName: 'Nguyễn Văn Minh',
        driverPhone: '0918452310',
        driverAvatarUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
        driverPlateNumber: '69E-001.24',
        driverVehicleModel: 'Toyota Vios Trắng',
        driverHtxName: 'HTX Taxi Cà Mau',
        driverRating: 4.9,
        pickup: lmUbnd,
        dropoff: lmSanBay,
        status: 'COMPLETED',
        currentRadiusTierKm: 1.0,
        declinedDriverIds: [],
        estimatedDistanceKm: dist1,
        pickupEtaMinutes: svc1.basePickupEtaMin,
        messages: [],
        rating: {
          stars: 5,
          tags: ['Lái xe an toàn', 'Đón đúng giờ', 'Thân thiện, lịch sự'],
          comment: 'Tài xế chạy êm, đón đúng giờ và rất thân thiện.',
          ratedAt: now - 3_400_000,
        },
        createdAt: now - 4_200_000,
        updatedAt: now - 3_500_000,
        completedAt: now - 3_500_000,
      },
      {
        id: 'TRIP-CM-799',
        passengerId: 'zalo-u-camau-902',
        passengerName: 'Nguyễn Thị Thảo Vy',
        passengerPhone: '0916248390',
        serviceType: 'BIKE',
        driverId: 'drv-tuan',
        driverName: 'Huỳnh Quốc Tuấn',
        driverPhone: '0907334892',
        driverAvatarUrl: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
        driverPlateNumber: '69B1-582.19',
        driverVehicleModel: 'Honda Wave RSX',
        driverHtxName: 'HTX Taxi Cà Mau',
        driverRating: 4.9,
        pickup: lmVincom,
        dropoff: lmBvSanNhi,
        status: 'COMPLETED',
        currentRadiusTierKm: 2.0,
        declinedDriverIds: ['drv-minh'],
        estimatedDistanceKm: dist2,
        pickupEtaMinutes: svc2.basePickupEtaMin,
        messages: [],
        createdAt: now - 9_200_000,
        updatedAt: now - 8_400_000,
        completedAt: now - 8_400_000,
      },
      {
        id: 'TRIP-CM-795',
        passengerId: 'zalo-u-camau-415',
        passengerName: 'Trần Minh Khôi',
        passengerPhone: '0939881204',
        serviceType: 'TAXI_4',
        driverId: 'drv-minh',
        driverName: 'Nguyễn Văn Minh',
        driverPhone: '0918452310',
        driverAvatarUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
        driverPlateNumber: '69E-001.24',
        driverVehicleModel: 'Toyota Vios Trắng',
        driverHtxName: 'HTX Taxi Cà Mau',
        driverRating: 4.9,
        pickup: lmBenXe,
        dropoff: lmVincom,
        status: 'COMPLETED',
        currentRadiusTierKm: 1.0,
        declinedDriverIds: [],
        estimatedDistanceKm: dist3,
        pickupEtaMinutes: svc1.basePickupEtaMin,
        messages: [],
        rating: {
          stars: 5,
          tags: ['Xe sạch sẽ', 'Lái xe an toàn', 'Đúng lộ trình'],
          comment: 'Xe máy lạnh mát, hỗ trợ xách hành lý rất chu đáo.',
          ratedAt: now - 14_500_000,
        },
        createdAt: now - 16_000_000,
        updatedAt: now - 14_800_000,
        completedAt: now - 14_800_000,
      },
      {
        id: 'TRIP-CM-791',
        passengerId: 'zalo-u-camau-588',
        passengerName: 'Phạm Ngọc Hân',
        passengerPhone: '0984120593',
        serviceType: 'TAXI_4',
        driverId: 'drv-minh',
        driverName: 'Nguyễn Văn Minh',
        driverPhone: '0918452310',
        driverAvatarUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
        driverPlateNumber: '69E-001.24',
        driverVehicleModel: 'Toyota Vios Trắng',
        driverHtxName: 'HTX Taxi Cà Mau',
        driverRating: 4.9,
        pickup: lmChoDem,
        dropoff: lmUbnd,
        status: 'COMPLETED',
        currentRadiusTierKm: 1.5,
        declinedDriverIds: [],
        estimatedDistanceKm: dist4,
        pickupEtaMinutes: svc1.basePickupEtaMin,
        messages: [],
        rating: {
          stars: 4,
          tags: ['Thân thiện, lịch sự', 'Xe sạch sẽ'],
          comment: 'Chú tài xế vui vẻ, chỉ hơi đông xe đoạn chợ đêm nên tới chậm 2 phút.',
          ratedAt: now - 28_000_000,
        },
        createdAt: now - 30_000_000,
        updatedAt: now - 28_600_000,
        completedAt: now - 28_600_000,
      },
    ];

    this.complaints = [
      {
        id: 'CMP-104',
        tripId: 'TRIP-CM-799',
        passengerName: 'Nguyễn Thị Thảo Vy',
        driverName: 'Huỳnh Quốc Tuấn',
        driverPlate: '69B1-582.19',
        htxName: 'HTX Taxi Cà Mau',
        reason: 'Quên hành lý trên xe',
        details: 'Khách để quên túi hồ sơ khám bệnh, cần HTX hỗ trợ liên hệ tài xế.',
        routeSummary: 'Vincom Plaza Cà Mau → Bệnh viện Sản Nhi Cà Mau (2.1 km)',
        status: 'OPEN',
        createdAt: now - 7_200_000,
      },
    ];

    this.addAudit(
      'SYSTEM',
      'SYSTEM_BOOT',
      'CaMauGo Core',
      'Khởi tạo hệ thống điều phối nội tỉnh Cà Mau - Bạc Liêu (chuẩn Nghị định 158/2024/NĐ-CP)'
    );
    this.addAudit(
      'DRIVER',
      'DRIVER_ONLINE',
      `69E-001.24 · ${maskPhone('0918452310')}`,
      `Bật ca trực tuyến tại ${maskCoordinate({ lat: 9.1779, lng: 105.1508 })}`
    );
    this.addAudit(
      'PASSENGER',
      'TRIP_COMPLETED',
      `TRIP-CM-801 · ${maskPhone('0916248390')}`,
      'Hoàn tất chuyến đi nội tỉnh thành công'
    );
  }

  getSnapshot(): AppSnapshot {
    return {
      partners: this.partners,
      drivers: this.drivers,
      trips: this.trips,
      complaints: this.complaints,
      auditLogs: this.auditLogs,
      feedbacks: this.feedbacks,
      serverTime: Date.now(),
    };
  }

  reapStaleDrivers(nowMs = Date.now()): boolean {
    let changed = false;
    for (const driver of this.drivers) {
      if (driver.isSimulatedBeacon) {
        driver.lastPingAt = nowMs;
        continue;
      }
      if (driver.shiftStatus === 'ONLINE' && isDriverHeartbeatExpired(driver.lastPingAt, nowMs, HEARTBEAT_TIMEOUT_MS)) {
        driver.shiftStatus = 'OFFLINE';
        changed = true;
        this.addAudit(
          'SYSTEM',
          'HEARTBEAT_TIMEOUT',
          `${driver.plateNumber} · ${maskPhone(driver.phone)}`,
          'Quá 30 giây không nhận tín hiệu GPS — tự động chuyển trạng thái OFFLINE'
        );
      }
    }
    if (changed) {
      this.emitChange();
    }
    return changed;
  }

  updateDriverPing(driverId: string, coords: Coordinates, headingDeg?: number): DriverProfile | null {
    const driver = this.drivers.find((d) => d.id === driverId);
    if (!driver) return null;
    driver.location = coords;
    if (typeof headingDeg === 'number') {
      driver.headingDeg = headingDeg;
    }
    driver.lastPingAt = Date.now();
    driver.isSimulatedBeacon = false;
    this.emitChange();
    return driver;
  }

  toggleDriverShift(driverId: string, online: boolean, coords?: Coordinates): { ok: boolean; error?: string; driver?: DriverProfile } {
    const driver = this.drivers.find((d) => d.id === driverId);
    if (!driver) return { ok: false, error: 'Không tìm thấy hồ sơ tài xế.' };
    if (driver.verificationStatus !== 'APPROVED') {
      return { ok: false, error: 'Hồ sơ chưa được duyệt 2 lớp bởi Quản trị & HTX.' };
    }
    if (driver.shiftStatus === 'ON_TRIP' && !online) {
      return { ok: false, error: 'Không thể tắt ca khi đang thực hiện cuốc xe.' };
    }
    driver.shiftStatus = online ? 'ONLINE' : 'OFFLINE';
    driver.lastPingAt = Date.now();
    driver.isSimulatedBeacon = false;
    if (coords) {
      driver.location = coords;
    }

    this.addAudit(
      'DRIVER',
      online ? 'DRIVER_ONLINE' : 'DRIVER_OFFLINE',
      `${driver.plateNumber} · ${maskPhone(driver.phone)}`,
      online ? `Sẵn sàng nhận khách tại ${maskCoordinate(driver.location)}` : 'Kết thúc ca làm việc'
    );
    this.emitChange();
    return { ok: true, driver };
  }

  registerDriver(input: {
    name: string;
    phone: string;
    htxId: string;
    licenseNumber: string;
    licenseClass: 'B2' | 'C' | 'D' | 'E';
    plateNumber: string;
    vehicleModel: string;
    seats: 2 | 4 | 7;
    documents?: Partial<DriverProfile['documents']>;
  }): DriverProfile {
    const htx = this.partners.find((p) => p.id === input.htxId) ?? this.partners[0];
    const id = `drv-${Date.now().toString().slice(-5)}`;
    const now = Date.now();
    const driver: DriverProfile = {
      id,
      zaloUserId: `zalo-${id}`,
      name: input.name.trim(),
      phone: input.phone.trim(),
      avatarUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
      htxId: htx.id,
      htxName: htx.shortName,
      licenseNumber: input.licenseNumber.trim(),
      licenseClass: input.licenseClass,
      plateNumber: input.plateNumber.trim().toUpperCase(),
      vehicleModel: input.vehicleModel.trim(),
      seats: input.seats,
      verificationStatus: 'PENDING_VERIFICATION',
      htxRosterConfirmed: false,
      shiftStatus: 'OFFLINE',
      location: { lat: 9.1772, lng: 105.1512 },
      headingDeg: 0,
      lastPingAt: now,
      isSimulatedBeacon: false,
      rating: 5.0,
      completedTripsToday: 0,
      completedTripsWeek: 0,
      totalDistanceKmToday: 0,
      onlineMinutesToday: 0,
      offersAcceptedCount: 0,
      offersTotalCount: 0,
      documents: {
        cccdUrl: input.documents?.cccdUrl || '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
        licenseB2Url: input.documents?.licenseB2Url || '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
        registrationUrl: input.documents?.registrationUrl || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
        inspectionUrl: input.documents?.inspectionUrl || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
        insuranceUrl: input.documents?.insuranceUrl || '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
        taxiBadgePhotoUrl: input.documents?.taxiBadgePhotoUrl || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
        taximeterPhotoUrl: input.documents?.taximeterPhotoUrl || '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
      },
      createdAt: now,
    };

    this.drivers.unshift(driver);
    this.addAudit(
      'DRIVER',
      'DRIVER_REGISTERED',
      `${driver.plateNumber} · ${maskPhone(driver.phone)}`,
      `Nộp hồ sơ trực tuyến thuộc ${driver.htxName} — chờ duyệt 2 lớp`
    );
    this.emitChange();
    return driver;
  }

  verifyDriver(
    driverId: string,
    decision: 'APPROVED' | 'REJECTED',
    htxRosterConfirmed: boolean,
    rejectionReason?: string
  ): { ok: boolean; error?: string; driver?: DriverProfile } {
    const driver = this.drivers.find((d) => d.id === driverId);
    if (!driver) return { ok: false, error: 'Không tìm thấy tài xế.' };
    if (decision === 'APPROVED' && !htxRosterConfirmed) {
      return { ok: false, error: 'Bắt buộc xác nhận tài xế thuộc danh sách quản lý của HTX/hãng đối tác.' };
    }
    driver.verificationStatus = decision;
    driver.htxRosterConfirmed = htxRosterConfirmed;
    driver.rejectionReason = decision === 'REJECTED' ? (rejectionReason?.trim() || 'Hồ sơ chưa hợp lệ') : undefined;
    if (decision === 'APPROVED') {
      driver.shiftStatus = 'OFFLINE';
    }

    this.addAudit(
      'ADMIN',
      decision === 'APPROVED' ? 'DRIVER_APPROVED' : 'DRIVER_REJECTED',
      `${driver.plateNumber} · ${maskPhone(driver.phone)}`,
      decision === 'APPROVED'
        ? `Duyệt 2 lớp thành công (${driver.htxName})`
        : `Từ chối hồ sơ: ${driver.rejectionReason}`
    );
    this.emitChange();
    return { ok: true, driver };
  }

  createTrip(input: {
    passengerId: string;
    passengerName: string;
    passengerPhone: string;
    pickup: Landmark;
    dropoff: Landmark;
    serviceType?: ServiceType;
    scheduledAt?: string;
  }): Trip {
    const now = Date.now();
    const id = `TRIP-CM-${Math.floor(100 + Math.random() * 899)}`;
    const distanceKm = haversineDistanceKm(input.pickup.coords, input.dropoff.coords);
    const serviceType: ServiceType = input.serviceType ?? 'TAXI_4';
    const serviceMeta = getServiceMeta(serviceType);

    const trip: Trip = {
      id,
      passengerId: input.passengerId,
      passengerName: input.passengerName,
      passengerPhone: input.passengerPhone,
      serviceType,
      scheduledAt: input.scheduledAt,
      pickup: input.pickup,
      dropoff: input.dropoff,
      status: 'CREATED',
      currentRadiusTierKm: 1.0,
      declinedDriverIds: [],
      estimatedDistanceKm: distanceKm,
      pickupEtaMinutes: serviceMeta.basePickupEtaMin,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };

    this.trips.unshift(trip);
    this.addAudit(
      'PASSENGER',
      'TRIP_CREATED',
      `${trip.id} · ${maskPhone(trip.passengerPhone)}`,
      `Đặt ${serviceMeta.name} từ ${trip.pickup.name} (${maskCoordinate(trip.pickup.coords)}) đến ${trip.dropoff.name}`
    );

    if (canTransitionTrip(trip.status, 'SEARCHING')) {
      trip.status = 'SEARCHING';
      trip.updatedAt = Date.now();
      this.dispatchNextDriver(trip.id);
    }

    this.emitChange();
    return trip;
  }

  private clearOfferTimer(tripId: string) {
    const timer = this.offerTimers.get(tripId);
    if (timer) {
      clearTimeout(timer);
      this.offerTimers.delete(tripId);
    }
  }

  private dispatchNextDriver(tripId: string) {
    this.clearOfferTimer(tripId);
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip || trip.status !== 'SEARCHING') return;

    const match = pickNextDispatchCandidate(
      trip.pickup.coords,
      this.drivers,
      trip.declinedDriverIds
    );

    if (!match) {
      trip.offeredDriverId = undefined;
      trip.offerExpiresAt = undefined;
      if (canTransitionTrip(trip.status, 'NO_DRIVER_FOUND')) {
        trip.status = 'NO_DRIVER_FOUND';
        trip.updatedAt = Date.now();
      }
      this.addAudit(
        'SYSTEM',
        'NO_DRIVER_FOUND',
        trip.id,
        'Không tìm thấy tài xế phù hợp trong bán kính 3.5 km'
      );
      this.emitChange();
      return;
    }

    const { candidate, tierRadiusKm } = match;
    trip.currentRadiusTierKm = tierRadiusKm;
    trip.offeredDriverId = candidate.driver.id;
    trip.offerExpiresAt = Date.now() + OFFER_TIMEOUT_SECONDS * 1000;
    trip.updatedAt = Date.now();

    this.addAudit(
      'SYSTEM',
      'TRIP_OFFER_SENT',
      `${trip.id} → ${candidate.driver.plateNumber}`,
      `Mời tài xế trong bán kính ${tierRadiusKm.toFixed(1)} km (cách ${candidate.distanceKm.toFixed(2)} km, chờ 20s)`
    );

    const timer = setTimeout(() => {
      const currentTrip = this.trips.find((t) => t.id === tripId);
      if (
        currentTrip &&
        currentTrip.status === 'SEARCHING' &&
        currentTrip.offeredDriverId === candidate.driver.id
      ) {
        currentTrip.declinedDriverIds.push(candidate.driver.id);
        currentTrip.offeredDriverId = undefined;
        currentTrip.offerExpiresAt = undefined;
        this.addAudit(
          'SYSTEM',
          'OFFER_TIMEOUT',
          `${currentTrip.id} · ${candidate.driver.plateNumber}`,
          'Hết 20 giây phản hồi — tự động chuyển tài xế kế tiếp (không xử phạt)'
        );
        this.dispatchNextDriver(tripId);
        this.emitChange();
      }
    }, OFFER_TIMEOUT_SECONDS * 1000);

    this.offerTimers.set(tripId, timer);
    this.emitChange();
  }

  handleDriverOfferResponse(
    tripId: string,
    driverId: string,
    action: 'ACCEPT' | 'DECLINE'
  ): { ok: boolean; error?: string; trip?: Trip } {
    const trip = this.trips.find((t) => t.id === tripId);
    const driver = this.drivers.find((d) => d.id === driverId);
    if (!trip || !driver) {
      return { ok: false, error: 'Không tìm thấy chuyến hoặc tài xế.' };
    }
    if (trip.status !== 'SEARCHING') {
      return { ok: false, error: 'Chuyến xe đã được nhận hoặc kết thúc.' };
    }

    if (action === 'DECLINE') {
      this.clearOfferTimer(tripId);
      driver.offersTotalCount += 1;
      if (!trip.declinedDriverIds.includes(driverId)) {
        trip.declinedDriverIds.push(driverId);
      }
      trip.offeredDriverId = undefined;
      trip.offerExpiresAt = undefined;
      this.addAudit(
        'DRIVER',
        'OFFER_DECLINED',
        `${trip.id} · ${driver.plateNumber}`,
        'Tài xế bỏ qua cuốc (tuân thủ Điều 75 NĐ 158/2024: không ép cuốc, không xử phạt)'
      );
      this.dispatchNextDriver(tripId);
      return { ok: true, trip };
    }

    const locked = this.lockManager.acquireLock(tripId, driverId);
    if (!locked) {
      return { ok: false, error: 'Chuyến xe vừa được tài xế khác nhận.' };
    }

    if (!canTransitionTrip(trip.status, 'ACCEPTED')) {
      this.lockManager.releaseLock(tripId);
      return { ok: false, error: 'Trạng thái chuyến xe không hợp lệ.' };
    }

    this.clearOfferTimer(tripId);
    trip.status = 'ACCEPTED';
    trip.driverId = driver.id;
    trip.driverName = driver.name;
    trip.driverPhone = driver.phone;
    trip.driverAvatarUrl = driver.avatarUrl;
    trip.driverPlateNumber = driver.plateNumber;
    trip.driverVehicleModel = driver.vehicleModel;
    trip.driverHtxName = driver.htxName;
    trip.driverRating = driver.rating;
    trip.offeredDriverId = undefined;
    trip.offerExpiresAt = undefined;
    trip.updatedAt = Date.now();

    driver.shiftStatus = 'ON_TRIP';
    driver.offersTotalCount += 1;
    driver.offersAcceptedCount += 1;

    this.addAudit(
      'DRIVER',
      'TRIP_ACCEPTED',
      `${trip.id} · ${driver.plateNumber}`,
      `Nhận chuyến thành công (${maskPhone(driver.phone)})`
    );
    this.emitChange();
    return { ok: true, trip };
  }

  updateTripStatus(
    tripId: string,
    nextStatus: TripStatus,
    actorRole: 'PASSENGER' | 'DRIVER',
    cancelReason?: string
  ): { ok: boolean; error?: string; trip?: Trip } {
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, error: 'Không tìm thấy chuyến đi.' };

    if (!canTransitionTrip(trip.status, nextStatus)) {
      return {
        ok: false,
        error: `Không thể chuyển trạng thái từ ${trip.status} sang ${nextStatus}.`,
      };
    }

    this.clearOfferTimer(tripId);
    trip.status = nextStatus;
    trip.updatedAt = Date.now();
    if (cancelReason) {
      trip.cancelReason = cancelReason;
    }

    if (
      nextStatus === 'COMPLETED' ||
      nextStatus === 'CANCELLED_BY_PASSENGER' ||
      nextStatus === 'CANCELLED_BY_DRIVER'
    ) {
      this.lockManager.releaseLock(tripId);
      if (trip.driverId) {
        const driver = this.drivers.find((d) => d.id === trip.driverId);
        if (driver) {
          driver.shiftStatus = 'ONLINE';
          driver.lastPingAt = Date.now();
          if (nextStatus === 'COMPLETED') {
            driver.completedTripsToday += 1;
            driver.completedTripsWeek += 1;
            driver.totalDistanceKmToday = Math.round((driver.totalDistanceKmToday + trip.estimatedDistanceKm) * 10) / 10;
            driver.onlineMinutesToday += 8;
            driver.location = {
              lat: trip.dropoff.coords.lat + 0.0005,
              lng: trip.dropoff.coords.lng - 0.0004,
            };
          }
        }
      }
      if (nextStatus === 'COMPLETED') {
        trip.completedAt = Date.now();
      }
    }

    this.addAudit(
      actorRole,
      `TRIP_${nextStatus}`,
      trip.id,
      cancelReason ? `Lý do: ${cancelReason}` : `Cập nhật trạng thái chuyến sang ${nextStatus}`
    );
    this.emitChange();
    return { ok: true, trip };
  }

  sendTripMessage(
    tripId: string,
    senderRole: 'PASSENGER' | 'DRIVER',
    senderName: string,
    text: string
  ): { ok: boolean; error?: string } {
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, error: 'Không tìm thấy chuyến đi.' };
    const clean = text.trim();
    if (!clean) return { ok: false, error: 'Tin nhắn không được rỗng.' };

    trip.messages.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderRole,
      senderName,
      text: clean,
      sentAt: Date.now(),
    });
    this.emitChange();
    return { ok: true };
  }

  rateTrip(
    tripId: string,
    stars: number,
    comment: string,
    tags?: string[]
  ): { ok: boolean; error?: string; trip?: Trip } {
    const trip = this.trips.find((t) => t.id === tripId);
    if (!trip || trip.status !== 'COMPLETED') {
      return { ok: false, error: 'Chỉ đánh giá được chuyến đã hoàn thành.' };
    }
    const clampedStars = Math.max(1, Math.min(5, Math.round(stars)));
    const cleanTags = Array.isArray(tags)
      ? tags
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t) => t.trim())
          .slice(0, 6)
      : undefined;
    trip.rating = {
      stars: clampedStars,
      tags: cleanTags && cleanTags.length > 0 ? cleanTags : undefined,
      comment: comment.trim().slice(0, 300),
      ratedAt: Date.now(),
    };
    if (trip.driverId) {
      const driver = this.drivers.find((d) => d.id === trip.driverId);
      if (driver) {
        const nextRating = Number(((driver.rating * 9 + clampedStars) / 10).toFixed(1));
        driver.rating = Math.max(1, Math.min(5, nextRating));
        trip.driverRating = driver.rating;
      }
    }
    this.addAudit(
      'PASSENGER',
      'TRIP_RATED',
      trip.id,
      `Đánh giá ${trip.rating.stars}/5 sao cho xe ${trip.driverPlateNumber || ''}`
    );
    this.emitChange();
    return { ok: true, trip };
  }

  addPartner(input: { name: string; shortName: string; hotline: string; province: string }): PartnerHTX {
    const partner: PartnerHTX = {
      id: `htx-${Date.now().toString().slice(-4)}`,
      name: input.name.trim(),
      shortName: input.shortName.trim(),
      hotline: input.hotline.trim(),
      province: input.province.trim(),
      active: true,
      fleetCount: 10,
    };
    this.partners.push(partner);
    this.addAudit('ADMIN', 'PARTNER_ADDED', partner.shortName, `Thêm đối tác HTX/hãng taxi mới (${partner.province})`);
    this.emitChange();
    return partner;
  }

  togglePartnerActive(partnerId: string): PartnerHTX | null {
    const partner = this.partners.find((p) => p.id === partnerId);
    if (!partner) return null;
    partner.active = !partner.active;
    this.addAudit(
      'ADMIN',
      'PARTNER_STATUS',
      partner.shortName,
      partner.active ? 'Kích hoạt liên kết HTX' : 'Tạm ngưng liên kết HTX'
    );
    this.emitChange();
    return partner;
  }

  createComplaint(input: { tripId: string; reason: string; details: string }): { ok: boolean; error?: string; complaint?: Complaint } {
    const trip = this.trips.find((t) => t.id === input.tripId);
    if (!trip) return { ok: false, error: 'Không tìm thấy mã chuyến đi.' };
    const complaint: Complaint = {
      id: `CMP-${Math.floor(200 + Math.random() * 799)}`,
      tripId: trip.id,
      passengerName: trip.passengerName,
      driverName: trip.driverName || 'Chưa gán tài xế',
      driverPlate: trip.driverPlateNumber || 'N/A',
      htxName: trip.driverHtxName || 'HTX đối tác',
      reason: input.reason.trim(),
      details: input.details.trim(),
      routeSummary: `${trip.pickup.name} → ${trip.dropoff.name} (${trip.estimatedDistanceKm.toFixed(1)} km)`,
      status: 'OPEN',
      createdAt: Date.now(),
    };
    this.complaints.unshift(complaint);
    this.addAudit(
      'PASSENGER',
      'COMPLAINT_SUBMITTED',
      `${complaint.id} · ${trip.id}`,
      `Gửi phản ánh: ${complaint.reason}`
    );
    this.emitChange();
    return { ok: true, complaint };
  }

  updateComplaintStatus(complaintId: string, status: Complaint['status']): Complaint | null {
    const item = this.complaints.find((c) => c.id === complaintId);
    if (!item) return null;
    item.status = status;
    this.addAudit(
      'ADMIN',
      'COMPLAINT_UPDATED',
      `${item.id} · ${item.htxName}`,
      status === 'FORWARDED_TO_HTX'
        ? `Trích xuất lộ trình gửi ${item.htxName} xử lý`
        : 'Đánh dấu đã giải quyết khiếu nại'
    );
    this.emitChange();
    return item;
  }

  submitFeedback(input: {
    stars: number;
    topic: string;
    content: string;
    surveyAnswers?: Array<{ questionId: string; question: string; answers: string[] }>;
    screenshotUrl?: string;
    actorRole: 'PASSENGER' | 'DRIVER';
    actorName: string;
  }): { ok: boolean; error?: string; feedback?: AppFeedback } {
    const validated = validateFeedbackInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error };
    }
    const cleanSurvey = Array.isArray(input.surveyAnswers)
      ? input.surveyAnswers
          .filter(
            (item) =>
              item &&
              typeof item.questionId === 'string' &&
              typeof item.question === 'string' &&
              Array.isArray(item.answers) &&
              item.answers.length > 0
          )
          .slice(0, 10)
          .map((item) => ({
            questionId: item.questionId.slice(0, 60),
            question: item.question.slice(0, 200),
            answers: item.answers
              .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
              .map((a) => a.trim().slice(0, 160))
              .slice(0, 8),
          }))
      : undefined;

    const feedback: AppFeedback = {
      id: `FB-${Date.now().toString().slice(-5)}`,
      stars: validated.stars,
      topic: validated.topic,
      content: validated.content,
      surveyAnswers: cleanSurvey && cleanSurvey.length > 0 ? cleanSurvey : undefined,
      screenshotUrl: input.screenshotUrl || undefined,
      actorRole: input.actorRole,
      actorName: input.actorName.trim() || 'Người dùng CaMauGo',
      appVersion: APP_VERSION,
      createdAt: Date.now(),
    };
    this.feedbacks.unshift(feedback);
    this.addAudit(
      input.actorRole,
      'APP_FEEDBACK_SUBMITTED',
      `${feedback.id} · ${feedback.stars}★`,
      `Khảo sát & góp ý [${feedback.topic}]: ${feedback.content || `${cleanSurvey?.length ?? 0} câu khảo sát`}`
    );
    this.emitChange();
    return { ok: true, feedback };
  }

  // --- Driver Onboarding & Application Lifecycle (Private per userId) ---

  private sanitizeDocuments(
    docs: Partial<Record<DriverDocumentKey, string>> | undefined
  ): Partial<Record<DriverDocumentKey, string>> {
    const clean: Partial<Record<DriverDocumentKey, string>> = {};
    if (!docs || typeof docs !== 'object') return clean;
    for (const key of Object.keys(DRIVER_DOCUMENT_META) as DriverDocumentKey[]) {
      const val = docs[key];
      if (typeof val === 'string' && val.length <= 7_000_000 && isSafeDocumentImageUrl(val)) {
        clean[key] = val;
      }
    }
    return clean;
  }

  getDriverApplicationByUser(userId: string): DriverApplication | null {
    const cleanId = userId.trim();
    if (!cleanId) return null;
    return this.driverApplications.get(cleanId) ?? null;
  }

  saveDriverApplicationDraft(
    userId: string,
    draftInput: Partial<DriverApplicationDraft>,
    currentStep: number
  ): { ok: boolean; error?: string; application?: DriverApplication } {
    const cleanId = userId.trim();
    if (!cleanId) return { ok: false, error: 'Thiếu mã người dùng.' };

    const now = Date.now();
    const existing = this.driverApplications.get(cleanId);
    const baseData = existing ? existing.data : createEmptyDraft();
    const mergedData: DriverApplicationDraft = {
      ...baseData,
      ...draftInput,
      documents: {
        ...baseData.documents,
        ...this.sanitizeDocuments(draftInput.documents),
      },
    };

    const nextStatus: DriverApplicationStatus =
      existing && ['PENDING_REVIEW', 'NEEDS_SUPPLEMENT', 'REJECTED', 'APPROVED'].includes(existing.status)
        ? existing.status
        : 'DRAFT';

    const app: DriverApplication = existing
      ? {
          ...existing,
          status: nextStatus,
          currentStep: Math.max(1, Math.min(6, Math.round(currentStep || existing.currentStep || 1))),
          data: mergedData,
          timestamps: {
            ...existing.timestamps,
            updatedAt: now,
          },
        }
      : {
          id: `APP-CM-${Date.now().toString().slice(-5)}`,
          userId: cleanId,
          status: 'DRAFT',
          currentStep: Math.max(1, Math.min(6, Math.round(currentStep || 1))),
          data: mergedData,
          documentReviews: [],
          timestamps: {
            createdAt: now,
            updatedAt: now,
          },
        };

    this.driverApplications.set(cleanId, app);
    return { ok: true, application: app };
  }

  submitDriverApplication(
    userId: string,
    draftInput: DriverApplicationDraft
  ): { ok: boolean; error?: string; firstErrorStep?: number | null; application?: DriverApplication } {
    const cleanId = userId.trim();
    if (!cleanId) return { ok: false, error: 'Thiếu thông tin người dùng.' };

    const sanitizedDraft: DriverApplicationDraft = {
      ...draftInput,
      fullName: String(draftInput.fullName || '').trim(),
      phone: String(draftInput.phone || '').trim(),
      address: String(draftInput.address || '').trim(),
      cccdNumber: String(draftInput.cccdNumber || '').trim(),
      licenseNumber: String(draftInput.licenseNumber || '').trim(),
      vehicleBrandModel: String(draftInput.vehicleBrandModel || '').trim(),
      plateNumber: String(draftInput.plateNumber || '').trim().toUpperCase(),
      manufactureYear: String(draftInput.manufactureYear || '').trim(),
      documents: this.sanitizeDocuments(draftInput.documents),
    };

    const validation = validateAllSteps(sanitizedDraft);
    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0] || 'Hồ sơ chưa đầy đủ thông tin bắt buộc.';
      return { ok: false, error: firstMsg, firstErrorStep: validation.firstErrorStep };
    }

    const now = Date.now();
    const existing = this.driverApplications.get(cleanId);
    const app: DriverApplication = {
      id: existing?.id || `APP-CM-${Date.now().toString().slice(-5)}`,
      userId: cleanId,
      status: 'PENDING_REVIEW',
      currentStep: 6,
      data: sanitizedDraft,
      documentReviews: buildInitialDocumentReviews(sanitizedDraft),
      reviewReason: undefined,
      reviewedBy: undefined,
      linkedDriverId: existing?.linkedDriverId,
      timestamps: {
        createdAt: existing?.timestamps.createdAt ?? now,
        updatedAt: now,
        submittedAt: now,
        reviewStartedAt: now,
        decidedAt: undefined,
      },
    };

    this.driverApplications.set(cleanId, app);
    this.addAudit(
      'DRIVER',
      'DRIVER_APPLICATION_SUBMITTED',
      `${app.id} · CCCD ${maskCccd(sanitizedDraft.cccdNumber)}`,
      `Nộp hồ sơ làm tài xế (${sanitizedDraft.plateNumber}) — chờ duyệt từ web quản trị`
    );
    this.emitChange();
    return { ok: true, application: app };
  }

  private ensureApprovedDriverProfile(app: DriverApplication): DriverProfile {
    const existing = this.drivers.find(
      (d) => d.id === app.linkedDriverId || d.zaloUserId === app.userId
    );
    const partner =
      this.partners.find((p) => p.id === app.data.partnerHtxId) ?? this.partners[0];
    const seats: 2 | 4 | 7 =
      app.data.vehicleCategory === 'CAR_7' ? 7 : app.data.vehicleCategory === 'MOTORBIKE' ? 2 : 4;
    const licenseClass: 'B2' | 'C' | 'D' | 'E' = ['B2', 'C', 'D', 'E'].includes(app.data.licenseClass)
      ? (app.data.licenseClass as 'B2' | 'C' | 'D' | 'E')
      : 'B2';

    const docs = {
      cccdUrl: app.data.documents.cccdFront || '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
      licenseB2Url: app.data.documents.driverLicense || '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
      registrationUrl: app.data.documents.vehicleRegistration || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      inspectionUrl: app.data.documents.vehicleFront || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      insuranceUrl: app.data.documents.vehicleInsurance || '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
      taxiBadgePhotoUrl: app.data.documents.vehicleFront || '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
      taximeterPhotoUrl: app.data.documents.vehicleBack || '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
    };

    if (existing) {
      existing.name = app.data.fullName || existing.name;
      existing.phone = app.data.phone || existing.phone;
      existing.avatarUrl = app.data.documents.portrait || existing.avatarUrl;
      existing.htxId = app.data.partnerHtxId === PARTNER_SUPPORT_ID ? 'htx-cm' : partner.id;
      existing.htxName =
        app.data.partnerHtxId === PARTNER_SUPPORT_ID ? 'HTX Hỗ trợ Cà Mau' : partner.shortName;
      existing.licenseNumber = app.data.licenseNumber || existing.licenseNumber;
      existing.licenseClass = licenseClass;
      existing.plateNumber = app.data.plateNumber || existing.plateNumber;
      existing.vehicleModel = app.data.vehicleBrandModel || existing.vehicleModel;
      existing.seats = seats;
      existing.verificationStatus = 'APPROVED';
      existing.htxRosterConfirmed = true;
      existing.documents = docs;
      return existing;
    }

    const now = Date.now();
    const created: DriverProfile = {
      id: `drv-app-${Date.now().toString().slice(-5)}`,
      zaloUserId: app.userId,
      name: app.data.fullName || 'Tài xế CaMauGo',
      phone: app.data.phone || '0916248390',
      avatarUrl: app.data.documents.portrait || '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
      htxId: app.data.partnerHtxId === PARTNER_SUPPORT_ID ? 'htx-cm' : partner.id,
      htxName:
        app.data.partnerHtxId === PARTNER_SUPPORT_ID ? 'HTX Hỗ trợ Cà Mau' : partner.shortName,
      licenseNumber: app.data.licenseNumber || '690201889900',
      licenseClass,
      plateNumber: app.data.plateNumber || '69E-009.88',
      vehicleModel: app.data.vehicleBrandModel || 'Toyota Vios',
      seats,
      verificationStatus: 'APPROVED',
      htxRosterConfirmed: true,
      shiftStatus: 'OFFLINE',
      location: { lat: 9.1774, lng: 105.1516 },
      headingDeg: 0,
      lastPingAt: now,
      isSimulatedBeacon: false,
      rating: 5.0,
      completedTripsToday: 0,
      completedTripsWeek: 0,
      totalDistanceKmToday: 0,
      onlineMinutesToday: 0,
      offersAcceptedCount: 0,
      offersTotalCount: 0,
      documents: docs,
      createdAt: now,
    };

    this.drivers.unshift(created);
    return created;
  }

  /**
   * Giả lập kết quả duyệt từ Web Quản trị (chỉ phục vụ kiểm thử khi cờ ENABLE_APPLICATION_APPROVAL_DEBUG bật).
   */
  simulateDriverApplicationStatus(
    userId: string,
    targetStatus: DriverApplicationStatus,
    fallbackProfile?: { name?: string; phone?: string }
  ): { ok: boolean; error?: string; application: DriverApplication | null } {
    const cleanId = userId.trim();
    if (!cleanId) return { ok: false, error: 'Thiếu mã người dùng.', application: null };

    if (targetStatus === 'NOT_REGISTERED') {
      const prev = this.driverApplications.get(cleanId);
      if (prev?.linkedDriverId) {
        const drv = this.drivers.find((d) => d.id === prev.linkedDriverId);
        if (drv) {
          drv.verificationStatus = 'PENDING_VERIFICATION';
          drv.shiftStatus = 'OFFLINE';
        }
      }
      this.driverApplications.delete(cleanId);
      this.emitChange();
      return { ok: true, application: null };
    }

    const now = Date.now();
    let app = this.driverApplications.get(cleanId);
    if (!app) {
      const sampleDraft: DriverApplicationDraft = {
        ...createEmptyDraft({
          fullName: fallbackProfile?.name || 'Nguyễn Thị Thảo Vy',
          phone: fallbackProfile?.phone || '0916248390',
        }),
        services: ['TAXI_4'],
        dateOfBirth: '1994-05-12',
        address: 'Số 18 Hùng Vương, Phường 5, TP. Cà Mau',
        operatingArea: 'Cà Mau',
        cccdNumber: '079201001123',
        licenseNumber: '690198442105',
        licenseClass: 'B2',
        deferCriminalRecord: true,
        vehicleCategory: 'CAR_4',
        vehicleBrandModel: 'Toyota Vios 2023',
        plateNumber: '69E-008.68',
        manufactureYear: '2023',
        partnerHtxId: 'htx-cm',
        agreedTerms: true,
        documents: {
          portrait: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
          cccdFront: '/src/assets/images/driver_avatar_minh_1795827353484.jpg',
          cccdBack: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
          driverLicense: '/src/assets/images/driver_avatar_bao_1795827353328.jpg',
          vehicleRegistration: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
          vehicleInsurance: '/src/assets/images/taxi_digital_meter_1795827355073.jpg',
          vehicleFront: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
          vehicleBack: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg',
        },
      };
      app = {
        id: `APP-CM-${Date.now().toString().slice(-5)}`,
        userId: cleanId,
        status: 'DRAFT',
        currentStep: 2,
        data: sampleDraft,
        documentReviews: buildInitialDocumentReviews(sampleDraft),
        timestamps: { createdAt: now - 3600_000, updatedAt: now },
      };
    }

    const baseReviews =
      app.documentReviews.length > 0
        ? app.documentReviews
        : buildInitialDocumentReviews(app.data);

    if (targetStatus === 'DRAFT') {
      app.status = 'DRAFT';
      app.currentStep = Math.max(1, Math.min(5, app.currentStep || 2));
      app.reviewReason = undefined;
      app.reviewedBy = undefined;
      app.timestamps.updatedAt = now;
    } else if (targetStatus === 'PENDING_REVIEW') {
      app.status = 'PENDING_REVIEW';
      app.documentReviews = baseReviews.map((item) => ({
        ...item,
        status: item.status === 'DEFERRED' ? 'DEFERRED' : 'PENDING',
        note: undefined,
      }));
      app.reviewReason = undefined;
      app.reviewedBy = undefined;
      app.timestamps.submittedAt = app.timestamps.submittedAt ?? now;
      app.timestamps.reviewStartedAt = now;
      app.timestamps.decidedAt = undefined;
      app.timestamps.updatedAt = now;
    } else if (targetStatus === 'NEEDS_SUPPLEMENT') {
      app.status = 'NEEDS_SUPPLEMENT';
      app.documentReviews = baseReviews.map((item) => {
        if (item.key === 'cccdBack') {
          return {
            ...item,
            status: 'NEEDS_SUPPLEMENT',
            note: 'Ảnh CCCD mặt sau bị lóa góc, chưa đọc rõ mã QR. Vui lòng chụp lại nơi đủ sáng.',
          };
        }
        if (item.key === 'vehicleInsurance') {
          return {
            ...item,
            status: 'NEEDS_SUPPLEMENT',
            note: 'Ảnh bảo hiểm xe bị cắt mất ngày hết hạn. Vui lòng chụp trọn trang.',
          };
        }
        return {
          ...item,
          status: item.status === 'DEFERRED' ? 'DEFERRED' : 'APPROVED',
          note: undefined,
        };
      });
      app.reviewReason = 'Cần chụp lại CCCD mặt sau và Bảo hiểm xe để thấy rõ thông tin.';
      app.reviewedBy = 'Quản trị viên HTX Cà Mau';
      app.timestamps.submittedAt = app.timestamps.submittedAt ?? now - 1800_000;
      app.timestamps.reviewStartedAt = app.timestamps.reviewStartedAt ?? now - 900_000;
      app.timestamps.decidedAt = now;
      app.timestamps.updatedAt = now;
    } else if (targetStatus === 'REJECTED') {
      app.status = 'REJECTED';
      app.documentReviews = baseReviews.map((item) =>
        item.key === 'driverLicense'
          ? {
              ...item,
              status: 'NEEDS_SUPPLEMENT',
              note: 'Hạng giấy phép lái xe chưa phù hợp với loại xe đã đăng ký.',
            }
          : {
              ...item,
              status: item.status === 'DEFERRED' ? 'DEFERRED' : 'APPROVED',
              note: undefined,
            }
      );
      app.reviewReason =
        'Giấy phép lái xe chưa phù hợp với loại dịch vụ Taxi đã chọn. Vui lòng cập nhật lại dịch vụ hoặc giấy phép lái xe rồi nộp lại.';
      app.reviewedBy = 'Quản trị viên CaMauGo';
      app.timestamps.submittedAt = app.timestamps.submittedAt ?? now - 1800_000;
      app.timestamps.reviewStartedAt = app.timestamps.reviewStartedAt ?? now - 900_000;
      app.timestamps.decidedAt = now;
      app.timestamps.updatedAt = now;
    } else if (targetStatus === 'APPROVED') {
      app.status = 'APPROVED';
      app.documentReviews = baseReviews.map((item) => ({
        ...item,
        status: item.status === 'DEFERRED' ? 'DEFERRED' : 'APPROVED',
        note: undefined,
      }));
      app.reviewReason = undefined;
      app.reviewedBy = 'Quản trị viên CaMauGo';
      app.timestamps.submittedAt = app.timestamps.submittedAt ?? now - 3600_000;
      app.timestamps.reviewStartedAt = app.timestamps.reviewStartedAt ?? now - 1800_000;
      app.timestamps.decidedAt = now;
      app.timestamps.updatedAt = now;

      const driverProfile = this.ensureApprovedDriverProfile(app);
      app.linkedDriverId = driverProfile.id;
    }

    if (targetStatus !== 'APPROVED' && app.linkedDriverId) {
      const drv = this.drivers.find((d) => d.id === app.linkedDriverId);
      if (drv) {
        drv.verificationStatus =
          targetStatus === 'REJECTED' ? 'REJECTED' : 'PENDING_VERIFICATION';
        drv.shiftStatus = 'OFFLINE';
      }
    }

    this.driverApplications.set(cleanId, app);
    this.addAudit(
      'ADMIN',
      `APPLICATION_${targetStatus}`,
      `${app.id} · CCCD ${maskCccd(app.data.cccdNumber)}`,
      `Cập nhật trạng thái hồ sơ sang ${targetStatus}`
    );
    this.emitChange();
    return { ok: true, application: app };
  }

  getApplicationDocument(
    appId: string,
    docKey: DriverDocumentKey,
    callerUserId: string | undefined,
    isAdmin = false
  ): { ok: boolean; statusCode: number; error?: string; imageUrl?: string } {
    const app = Array.from(this.driverApplications.values()).find((a) => a.id === appId);
    if (!app) {
      return { ok: false, statusCode: 404, error: 'Không tìm thấy hồ sơ.' };
    }
    if (!canAccessApplicationDocuments(app.userId, callerUserId, isAdmin)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Bạn không có quyền xem ảnh giấy tờ của hồ sơ này.',
      };
    }
    const imageUrl = app.data.documents[docKey];
    if (!imageUrl) {
      return { ok: false, statusCode: 404, error: 'Chưa có ảnh cho mục giấy tờ này.' };
    }
    return { ok: true, statusCode: 200, imageUrl };
  }
}
