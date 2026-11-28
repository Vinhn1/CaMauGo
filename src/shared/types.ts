export type ServiceType = 'TAXI_4' | 'TAXI_7' | 'BIKE' | 'EXPRESS';

export type TripStatus =
  | 'CREATED'
  | 'SEARCHING'
  | 'ACCEPTED'
  | 'ARRIVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED_BY_PASSENGER'
  | 'CANCELLED_BY_DRIVER'
  | 'NO_DRIVER_FOUND';

export type DriverShiftStatus = 'OFFLINE' | 'ONLINE' | 'ON_TRIP';

export type VerificationStatus = 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Landmark {
  id: string;
  name: string;
  address: string;
  area: 'Cà Mau' | 'Bạc Liêu';
  category: 'airport' | 'bus' | 'hospital' | 'civic' | 'market' | 'tourism';
  coords: Coordinates;
}

export interface PartnerHTX {
  id: string;
  name: string;
  shortName: string;
  hotline: string;
  province: string;
  active: boolean;
  fleetCount: number;
}

export interface DriverDocuments {
  cccdUrl: string;
  licenseB2Url: string;
  registrationUrl: string;
  inspectionUrl: string;
  insuranceUrl: string;
  taxiBadgePhotoUrl: string;
  taximeterPhotoUrl: string;
}

export interface DriverProfile {
  id: string;
  zaloUserId: string;
  name: string;
  phone: string;
  avatarUrl: string;
  htxId: string;
  htxName: string;
  licenseNumber: string;
  licenseClass: 'B2' | 'C' | 'D' | 'E';
  plateNumber: string;
  vehicleModel: string;
  seats: 2 | 4 | 7;
  verificationStatus: VerificationStatus;
  htxRosterConfirmed: boolean;
  rejectionReason?: string;
  shiftStatus: DriverShiftStatus;
  location: Coordinates;
  headingDeg: number;
  lastPingAt: number;
  isSimulatedBeacon?: boolean;
  rating: number;
  completedTripsToday: number;
  completedTripsWeek: number;
  totalDistanceKmToday: number;
  onlineMinutesToday: number;
  offersAcceptedCount: number;
  offersTotalCount: number;
  documents: DriverDocuments;
  createdAt: number;
}

export interface PassengerSession {
  zaloUserId: string;
  name: string;
  phone: string;
  phoneGranted: boolean;
  locationGranted: boolean;
  currentLocation: Coordinates;
}

export interface TripRating {
  stars: number;
  tags?: string[];
  comment: string;
  ratedAt: number;
}

export interface TripMessage {
  id: string;
  senderRole: 'PASSENGER' | 'DRIVER';
  senderName: string;
  text: string;
  sentAt: number;
}

export interface Trip {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  serviceType: ServiceType;
  scheduledAt?: string;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  driverAvatarUrl?: string;
  driverPlateNumber?: string;
  driverVehicleModel?: string;
  driverHtxName?: string;
  driverRating?: number;
  pickup: Landmark;
  dropoff: Landmark;
  status: TripStatus;
  currentRadiusTierKm: number;
  offeredDriverId?: string;
  offerExpiresAt?: number;
  declinedDriverIds: string[];
  estimatedDistanceKm: number;
  pickupEtaMinutes: number;
  messages: TripMessage[];
  cancelReason?: string;
  rating?: TripRating;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface Complaint {
  id: string;
  tripId: string;
  passengerName: string;
  driverName: string;
  driverPlate: string;
  htxName: string;
  reason: string;
  details: string;
  routeSummary: string;
  status: 'OPEN' | 'FORWARDED_TO_HTX' | 'RESOLVED';
  createdAt: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  actorRole: 'PASSENGER' | 'DRIVER' | 'ADMIN' | 'SYSTEM';
  action: string;
  maskedTarget: string;
  detail: string;
}

export type FeedbackTopic =
  | 'Giao diện'
  | 'Tính năng'
  | 'Lỗi'
  | 'Tài xế/Chuyến đi'
  | 'Khác';

export interface FeedbackSurveyAnswer {
  questionId: string;
  question: string;
  answers: string[];
}

export interface AppFeedback {
  id: string;
  stars: number;
  topic: FeedbackTopic;
  content: string;
  surveyAnswers?: FeedbackSurveyAnswer[];
  screenshotUrl?: string;
  actorRole: 'PASSENGER' | 'DRIVER';
  actorName: string;
  appVersion: string;
  createdAt: number;
}

export type DriverApplicationStatus =
  | 'NOT_REGISTERED'
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'NEEDS_SUPPLEMENT'
  | 'APPROVED'
  | 'REJECTED';

export type DocumentReviewStatus = 'PENDING' | 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'DEFERRED';

export type DriverDocumentKey =
  | 'portrait'
  | 'cccdFront'
  | 'cccdBack'
  | 'driverLicense'
  | 'criminalRecord'
  | 'vehicleRegistration'
  | 'vehicleInsurance'
  | 'vehicleFront'
  | 'vehicleBack'
  | 'htxMembership';

export type DriverLicenseClass = 'A1' | 'A2' | 'B2' | 'C' | 'D' | 'E';

export type VehicleCategory = 'MOTORBIKE' | 'CAR_4' | 'CAR_7';

export interface DriverDocumentReviewItem {
  key: DriverDocumentKey;
  status: DocumentReviewStatus;
  note?: string;
}

export interface DriverApplicationDraft {
  services: ServiceType[];
  // Step 2: Personal
  fullName: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  operatingArea: 'Cà Mau' | 'Bạc Liêu';
  // Step 3: Personal Docs
  cccdNumber: string;
  licenseNumber: string;
  licenseClass: DriverLicenseClass;
  deferCriminalRecord: boolean;
  // Step 4: Vehicle
  vehicleCategory: VehicleCategory;
  vehicleBrandModel: string;
  plateNumber: string;
  manufactureYear: string;
  // Step 5: Partner HTX
  partnerHtxId: string; // 'NEED_SUPPORT' or PartnerHTX.id
  // Step 6: Consent
  agreedTerms: boolean;
  // Documents (stored as validated data URLs or server asset paths)
  documents: Partial<Record<DriverDocumentKey, string>>;
}

export interface DriverApplicationTimestamps {
  createdAt: number;
  updatedAt: number;
  submittedAt?: number;
  reviewStartedAt?: number;
  decidedAt?: number;
}

export interface DriverApplication {
  id: string;
  userId: string;
  status: DriverApplicationStatus;
  currentStep: number; // 1..6
  data: DriverApplicationDraft;
  documentReviews: DriverDocumentReviewItem[];
  reviewReason?: string;
  reviewedBy?: string;
  linkedDriverId?: string;
  timestamps: DriverApplicationTimestamps;
}

export interface AppNotification {
  id: string;
  category: 'trip' | 'system' | 'feedback' | 'driver_app';
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
}

export interface AppSnapshot {
  partners: PartnerHTX[];
  drivers: DriverProfile[];
  trips: Trip[];
  complaints: Complaint[];
  auditLogs: AuditLogEntry[];
  feedbacks: AppFeedback[];
  serverTime: number;
}
