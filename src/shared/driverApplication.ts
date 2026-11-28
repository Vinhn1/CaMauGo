import type {
  DocumentReviewStatus,
  DriverApplication,
  DriverApplicationDraft,
  DriverApplicationStatus,
  DriverDocumentKey,
  DriverDocumentReviewItem,
  DriverLicenseClass,
  ServiceType,
  VehicleCategory,
} from './types';

export const PARTNER_SUPPORT_ID = 'NEED_SUPPORT';
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const DRIVER_DOCUMENT_META: Record<
  DriverDocumentKey,
  {
    label: string;
    step: number;
    required: boolean;
    guide: string;
  }
> = {
  portrait: {
    label: 'Ảnh chân dung rõ mặt',
    step: 2,
    required: true,
    guide: 'Chụp thẳng mặt, đủ sáng, không đeo kính râm hoặc khẩu trang.',
  },
  cccdFront: {
    label: 'CCCD mặt trước',
    step: 3,
    required: true,
    guide: 'Đặt CCCD trên nền phẳng, đủ sáng, thấy rõ chữ và đủ 4 góc.',
  },
  cccdBack: {
    label: 'CCCD mặt sau',
    step: 3,
    required: true,
    guide: 'Chụp rõ mặt sau có mã QR/chip, không bị chói lóa.',
  },
  driverLicense: {
    label: 'Giấy phép lái xe (GPLX)',
    step: 3,
    required: true,
    guide: 'Chụp rõ mặt trước GPLX còn hạn, thấy rõ hạng bằng và số GPLX.',
  },
  criminalRecord: {
    label: 'Giấy xác nhận nhân sự / Lý lịch tư pháp',
    step: 3,
    required: false,
    guide: 'Chụp rõ toàn bộ văn bản xác nhận. Có thể chọn "Bổ sung sau".',
  },
  vehicleRegistration: {
    label: 'Giấy đăng ký xe (Cà vẹt)',
    step: 4,
    required: true,
    guide: 'Chụp rõ thông tin chủ xe, số khung, số máy và biển số.',
  },
  vehicleInsurance: {
    label: 'Bảo hiểm xe còn hạn',
    step: 4,
    required: true,
    guide: 'Chụp rõ thời hạn hiệu lực bảo hiểm TNDS bắt buộc.',
  },
  vehicleFront: {
    label: 'Ảnh xe phía trước (rõ biển số)',
    step: 4,
    required: true,
    guide: 'Chụp chính diện đầu xe ngoài trời đủ sáng, thấy rõ biển số.',
  },
  vehicleBack: {
    label: 'Ảnh xe phía sau (rõ biển số)',
    step: 4,
    required: true,
    guide: 'Chụp chính diện đuôi xe đủ sáng, thấy rõ biển số.',
  },
  htxMembership: {
    label: 'Giấy xác nhận xã viên HTX',
    step: 5,
    required: false,
    guide: 'Chụp rõ giấy xác nhận hoặc thẻ xã viên (nếu đã có).',
  },
};

export const DRIVER_SERVICE_CHOICES: {
  id: ServiceType;
  label: string;
  desc: string;
}[] = [
  {
    id: 'BIKE',
    label: 'Xe máy',
    desc: 'Chở khách nhanh gọn nội ô Cà Mau – Bạc Liêu',
  },
  {
    id: 'TAXI_4',
    label: 'Taxi 4 chỗ',
    desc: 'Xe 4 chỗ biển vàng thuộc HTX hoặc hãng đối tác',
  },
  {
    id: 'TAXI_7',
    label: 'Taxi 7 chỗ',
    desc: 'Xe 7 chỗ đi gia đình, sân bay, tuyến Bạc Liêu',
  },
  {
    id: 'EXPRESS',
    label: 'Giao hàng',
    desc: 'Giao bưu kiện, giấy tờ trong ngày nội tỉnh',
  },
];

export const VEHICLE_CATEGORY_OPTIONS: {
  id: VehicleCategory;
  label: string;
  seats: 2 | 4 | 7;
}[] = [
  { id: 'MOTORBIKE', label: 'Xe máy', seats: 2 },
  { id: 'CAR_4', label: 'Ô tô 4 chỗ', seats: 4 },
  { id: 'CAR_7', label: 'Ô tô 7 chỗ', seats: 7 },
];

export function createEmptyDraft(prefill?: {
  fullName?: string;
  phone?: string;
}): DriverApplicationDraft {
  return {
    services: [],
    fullName: prefill?.fullName ?? '',
    phone: prefill?.phone ?? '',
    dateOfBirth: '',
    address: '',
    operatingArea: 'Cà Mau',
    cccdNumber: '',
    licenseNumber: '',
    licenseClass: 'B2',
    deferCriminalRecord: false,
    vehicleCategory: 'CAR_4',
    vehicleBrandModel: '',
    plateNumber: '',
    manufactureYear: String(new Date().getFullYear() - 3),
    partnerHtxId: 'htx-cm',
    agreedTerms: false,
    documents: {},
  };
}

/**
 * Che bớt số CCCD khi hiển thị trên màn hình (VD: 079201001123 -> 079*****123)
 */
export function maskCccd(cccd: string): string {
  const digits = cccd.replace(/\D/g, '');
  if (digits.length < 6) return cccd ? '************' : 'Chưa nhập';
  return `${digits.slice(0, 3)}*****${digits.slice(-3)}`;
}

export function validateCccd(value: string): boolean {
  return /^\d{12}$/.test(value.trim());
}

export function validatePhoneVn(value: string): boolean {
  const digits = value.replace(/\s+/g, '');
  return /^(0|\+84)(3|5|7|8|9)\d{8}$/.test(digits);
}

/**
 * Kiểm tra định dạng biển số xe Việt Nam (ô tô & xe máy).
 * Ví dụ hợp lệ: 69E-001.24, 69A-12345, 69B1-582.19, 94F1-123.45, 69-B1 582.19
 */
export function validateVietnamesePlate(value: string): boolean {
  const normalized = value.trim().toUpperCase().replace(/\s+/g, '');
  // Car: 2 digits + 1-2 letters + optional dash + 4-5 digits (with optional dot after 3rd)
  // Motorbike: 2 digits + 1 letter + 1 digit/letter + optional dash + 4-5 digits (with optional dot)
  const carPattern = /^\d{2}[A-Z]{1,2}-?\d{3}\.?\d{2}$|^\d{2}[A-Z]{1,2}-?\d{4}$/;
  const bikePattern = /^\d{2}-?[A-Z][0-9A-Z]-?\d{3}\.?\d{2}$|^\d{2}-?[A-Z][0-9A-Z]-?\d{4}$/;
  return carPattern.test(normalized) || bikePattern.test(normalized);
}

export function validateDobAge18(dob: string, now = new Date()): string | null {
  if (!dob.trim()) return 'Vui lòng chọn ngày sinh.';
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 'Ngày sinh không hợp lệ.';
  let age = now.getFullYear() - parsed.getFullYear();
  const monthDiff = now.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  if (age < 18) return 'Tài xế phải từ đủ 18 tuổi trở lên.';
  if (age > 75) return 'Ngày sinh chưa hợp lệ, vui lòng kiểm tra lại.';
  return null;
}

export function isLicenseCompatibleWithServices(
  licenseClass: DriverLicenseClass,
  services: ServiceType[]
): boolean {
  const needsCarLicense = services.includes('TAXI_4') || services.includes('TAXI_7');
  if (!needsCarLicense) {
    return ['A1', 'A2', 'B2', 'C', 'D', 'E'].includes(licenseClass);
  }
  return ['B2', 'C', 'D', 'E'].includes(licenseClass);
}

export function isSafeDocumentImageUrl(url: string | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return true;
  // Strictly allow jpeg, png, webp base64 data URLs (blocks SVG/HTML XSS)
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

export function suggestVehicleCategoryForServices(services: ServiceType[]): VehicleCategory {
  if (services.includes('TAXI_7')) return 'CAR_7';
  if (services.includes('TAXI_4')) return 'CAR_4';
  return 'MOTORBIKE';
}

export type StepValidationErrors = Record<string, string>;

export function validateStep(
  step: number,
  draft: DriverApplicationDraft,
  now = new Date()
): StepValidationErrors {
  const errors: StepValidationErrors = {};

  if (step === 1) {
    if (!draft.services || draft.services.length === 0) {
      errors.services = 'Vui lòng chọn ít nhất một dịch vụ bạn muốn đăng ký.';
    }
    return errors;
  }

  if (step === 2) {
    if (!draft.fullName.trim() || draft.fullName.trim().length < 2) {
      errors.fullName = 'Vui lòng nhập đầy đủ họ và tên.';
    }
    if (!validatePhoneVn(draft.phone)) {
      errors.phone = 'Số điện thoại chưa đúng định dạng (VD: 0912345678).';
    }
    const dobErr = validateDobAge18(draft.dateOfBirth, now);
    if (dobErr) {
      errors.dateOfBirth = dobErr;
    }
    if (!draft.address.trim() || draft.address.trim().length < 5) {
      errors.address = 'Vui lòng nhập địa chỉ cư trú hiện tại.';
    }
    if (draft.operatingArea !== 'Cà Mau' && draft.operatingArea !== 'Bạc Liêu') {
      errors.operatingArea = 'Vui lòng chọn khu vực hoạt động.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.portrait)) {
      errors.portrait = 'Vui lòng tải ảnh chân dung rõ mặt.';
    }
    return errors;
  }

  if (step === 3) {
    if (!validateCccd(draft.cccdNumber)) {
      errors.cccdNumber = 'Số CCCD phải gồm đúng 12 chữ số.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.cccdFront)) {
      errors.cccdFront = 'Vui lòng tải ảnh CCCD mặt trước.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.cccdBack)) {
      errors.cccdBack = 'Vui lòng tải ảnh CCCD mặt sau.';
    }
    if (!draft.licenseNumber.trim() || draft.licenseNumber.trim().length < 8) {
      errors.licenseNumber = 'Vui lòng nhập số giấy phép lái xe hợp lệ.';
    }
    if (!isLicenseCompatibleWithServices(draft.licenseClass, draft.services)) {
      errors.licenseClass = 'Dịch vụ Taxi 4 chỗ/7 chỗ yêu cầu GPLX hạng B2 trở lên.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.driverLicense)) {
      errors.driverLicense = 'Vui lòng tải ảnh giấy phép lái xe.';
    }
    if (!draft.deferCriminalRecord && !isSafeDocumentImageUrl(draft.documents.criminalRecord)) {
      errors.criminalRecord =
        'Vui lòng tải giấy xác nhận nhân sự/lý lịch tư pháp hoặc chọn "Bổ sung sau".';
    }
    return errors;
  }

  if (step === 4) {
    if (!['MOTORBIKE', 'CAR_4', 'CAR_7'].includes(draft.vehicleCategory)) {
      errors.vehicleCategory = 'Vui lòng chọn loại xe.';
    }
    if (!draft.vehicleBrandModel.trim() || draft.vehicleBrandModel.trim().length < 2) {
      errors.vehicleBrandModel = 'Vui lòng nhập hãng và dòng xe (VD: Toyota Vios).';
    }
    if (!validateVietnamesePlate(draft.plateNumber)) {
      errors.plateNumber = 'Biển số chưa đúng định dạng (VD: 69E-001.24 hoặc 69B1-582.19).';
    }
    const year = Number(draft.manufactureYear);
    const maxYear = now.getFullYear() + 1;
    if (!Number.isInteger(year) || year < 2000 || year > maxYear) {
      errors.manufactureYear = `Năm sản xuất phải từ 2000 đến ${maxYear}.`;
    }
    if (!isSafeDocumentImageUrl(draft.documents.vehicleRegistration)) {
      errors.vehicleRegistration = 'Vui lòng tải ảnh giấy đăng ký xe.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.vehicleInsurance)) {
      errors.vehicleInsurance = 'Vui lòng tải ảnh bảo hiểm xe còn hạn.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.vehicleFront)) {
      errors.vehicleFront = 'Vui lòng tải ảnh phía trước xe thấy rõ biển số.';
    }
    if (!isSafeDocumentImageUrl(draft.documents.vehicleBack)) {
      errors.vehicleBack = 'Vui lòng tải ảnh phía sau xe thấy rõ biển số.';
    }
    return errors;
  }

  if (step === 5) {
    if (!draft.partnerHtxId.trim()) {
      errors.partnerHtxId = 'Vui lòng chọn đơn vị đối tác hoặc chọn "Chưa có, cần hỗ trợ".';
    }
    return errors;
  }

  if (step === 6) {
    if (!draft.agreedTerms) {
      errors.agreedTerms = 'Vui lòng xác nhận đồng ý điều khoản trước khi gửi hồ sơ.';
    }
    return errors;
  }

  return errors;
}

export function validateAllSteps(
  draft: DriverApplicationDraft,
  now = new Date()
): { valid: boolean; firstErrorStep: number | null; errors: StepValidationErrors } {
  for (let s = 1; s <= 6; s += 1) {
    const stepErrors = validateStep(s, draft, now);
    if (Object.keys(stepErrors).length > 0) {
      return { valid: false, firstErrorStep: s, errors: stepErrors };
    }
  }
  return { valid: true, firstErrorStep: null, errors: {} };
}

export function buildInitialDocumentReviews(
  draft: DriverApplicationDraft
): DriverDocumentReviewItem[] {
  const keys: DriverDocumentKey[] = [
    'portrait',
    'cccdFront',
    'cccdBack',
    'driverLicense',
    'criminalRecord',
    'vehicleRegistration',
    'vehicleInsurance',
    'vehicleFront',
    'vehicleBack',
  ];
  if (draft.partnerHtxId !== PARTNER_SUPPORT_ID && draft.documents.htxMembership) {
    keys.push('htxMembership');
  }
  return keys.map((key) => {
    let status: DocumentReviewStatus = 'PENDING';
    if (key === 'criminalRecord' && draft.deferCriminalRecord && !draft.documents.criminalRecord) {
      status = 'DEFERRED';
    }
    return { key, status };
  });
}

export interface HomeDriverTileMeta {
  label: string;
  badgeText?: string;
  badgeTone: 'emerald' | 'amber' | 'rose' | 'neutral';
  showRedDot: boolean;
  accountSubtitle: string;
}

export function getHomeDriverTileMeta(status: DriverApplicationStatus): HomeDriverTileMeta {
  switch (status) {
    case 'DRAFT':
      return {
        label: 'Làm tài xế',
        badgeText: 'Nháp',
        badgeTone: 'amber',
        showRedDot: false,
        accountSubtitle: 'Tiếp tục hoàn thiện hồ sơ đang soạn',
      };
    case 'PENDING_REVIEW':
      return {
        label: 'Hồ sơ tài xế',
        badgeText: 'Chờ duyệt',
        badgeTone: 'amber',
        showRedDot: false,
        accountSubtitle: 'Đã gửi hồ sơ · Đang chờ xét duyệt',
      };
    case 'NEEDS_SUPPLEMENT':
      return {
        label: 'Hồ sơ tài xế',
        badgeText: 'Bổ sung',
        badgeTone: 'rose',
        showRedDot: true,
        accountSubtitle: 'Có giấy tờ cần bổ sung lại',
      };
    case 'REJECTED':
      return {
        label: 'Hồ sơ tài xế',
        badgeText: 'Nộp lại',
        badgeTone: 'rose',
        showRedDot: false,
        accountSubtitle: 'Xem lý do và cập nhật để nộp lại',
      };
    case 'APPROVED':
      return {
        label: 'Chế độ tài xế',
        badgeText: 'Sẵn sàng',
        badgeTone: 'emerald',
        showRedDot: false,
        accountSubtitle: 'Hồ sơ đã duyệt · Chuyển sang chế độ tài xế',
      };
    case 'NOT_REGISTERED':
    default:
      return {
        label: 'Làm tài xế',
        badgeText: undefined,
        badgeTone: 'emerald',
        showRedDot: false,
        accountSubtitle: 'Tự chủ thời gian',
      };
  }
}

export function getStatusDisplayMeta(status: DriverApplicationStatus): {
  title: string;
  subtitle: string;
  tone: 'emerald' | 'amber' | 'rose' | 'neutral';
} {
  switch (status) {
    case 'DRAFT':
      return {
        title: 'Đang soạn nháp',
        subtitle: 'Hồ sơ chưa gửi. Bạn có thể tiếp tục hoàn thiện bất cứ lúc nào.',
        tone: 'neutral',
      };
    case 'PENDING_REVIEW':
      return {
        title: 'Đã gửi, chờ duyệt',
        subtitle: 'Bộ phận quản trị đang kiểm tra hồ sơ và giấy tờ của bạn.',
        tone: 'amber',
      };
    case 'NEEDS_SUPPLEMENT':
      return {
        title: 'Cần bổ sung hồ sơ',
        subtitle: 'Một số giấy tờ chưa đạt yêu cầu. Vui lòng chụp lại và gửi bổ sung.',
        tone: 'rose',
      };
    case 'APPROVED':
      return {
        title: 'Hồ sơ đã được duyệt',
        subtitle: 'Chúc mừng bạn đã trở thành đối tác tài xế CaMauGo!',
        tone: 'emerald',
      };
    case 'REJECTED':
      return {
        title: 'Hồ sơ chưa được duyệt',
        subtitle: 'Vui lòng xem lý do chi tiết bên dưới và điều chỉnh trước khi nộp lại.',
        tone: 'rose',
      };
    case 'NOT_REGISTERED':
    default:
      return {
        title: 'Chưa đăng ký',
        subtitle: 'Đăng ký trở thành đối tác tài xế CaMauGo tại Cà Mau – Bạc Liêu.',
        tone: 'neutral',
      };
  }
}

export function getFirstIssueStep(application: DriverApplication | null): number {
  if (!application) return 1;
  const issueDoc = application.documentReviews.find((d) => d.status === 'NEEDS_SUPPLEMENT');
  if (issueDoc) {
    return DRIVER_DOCUMENT_META[issueDoc.key]?.step ?? 3;
  }
  if (application.status === 'REJECTED') {
    const reason = (application.reviewReason || '').toLowerCase();
    if (reason.includes('biển số') || reason.includes('xe') || reason.includes('bảo hiểm')) return 4;
    if (reason.includes('htx') || reason.includes('đối tác')) return 5;
    if (reason.includes('cccd') || reason.includes('gplx') || reason.includes('giấy phép')) return 3;
    return 1;
  }
  return Math.max(1, Math.min(6, application.currentStep || 1));
}

export function getStatusNotificationCopy(
  status: DriverApplicationStatus,
  reason?: string
): { title: string; body: string } | null {
  switch (status) {
    case 'PENDING_REVIEW':
      return {
        title: 'Đã tiếp nhận hồ sơ tài xế',
        body: 'Hồ sơ đăng ký tài xế của bạn đã được gửi. Thời gian xét duyệt dự kiến 1–2 ngày làm việc.',
      };
    case 'NEEDS_SUPPLEMENT':
      return {
        title: 'Hồ sơ tài xế cần bổ sung',
        body: reason || 'Một số giấy tờ cần chụp lại rõ nét hơn. Chạm Hồ sơ tài xế để bổ sung ngay.',
      };
    case 'APPROVED':
      return {
        title: 'Chúc mừng! Hồ sơ tài xế đã được duyệt',
        body: 'Bạn đã có thể chuyển sang Chế độ tài xế ngay trên màn hình chính CaMauGo.',
      };
    case 'REJECTED':
      return {
        title: 'Hồ sơ tài xế chưa được duyệt',
        body: reason || 'Vui lòng xem lý do chi tiết trong mục Hồ sơ tài xế để cập nhật và nộp lại.',
      };
    default:
      return null;
  }
}

/**
 * Kiểm tra quyền truy cập ảnh giấy tờ: chỉ chủ hồ sơ hoặc quản trị viên mới được xem.
 */
export function canAccessApplicationDocuments(
  applicationUserId: string,
  callerUserId: string | undefined,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  if (!callerUserId || !applicationUserId) return false;
  return applicationUserId === callerUserId;
}
