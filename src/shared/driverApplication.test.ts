import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PARTNER_SUPPORT_ID,
  buildInitialDocumentReviews,
  canAccessApplicationDocuments,
  createEmptyDraft,
  getFirstIssueStep,
  getHomeDriverTileMeta,
  isLicenseCompatibleWithServices,
  isSafeDocumentImageUrl,
  maskCccd,
  validateAllSteps,
  validateCccd,
  validatePhoneVn,
  validateStep,
  validateVietnamesePlate,
} from './driverApplication';
import type { DriverApplication } from './types';

const SAMPLE_IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeCompleteDraft() {
  return {
    ...createEmptyDraft({ fullName: 'Nguyễn Thị Thảo Vy', phone: '0916248390' }),
    services: ['TAXI_4'] as ('TAXI_4' | 'TAXI_7' | 'BIKE' | 'EXPRESS')[],
    dateOfBirth: '1994-05-12',
    address: '12 Hùng Vương, Phường 5, TP. Cà Mau',
    operatingArea: 'Cà Mau' as const,
    cccdNumber: '079201001123',
    licenseNumber: '690198442105',
    licenseClass: 'B2' as const,
    deferCriminalRecord: true,
    vehicleCategory: 'CAR_4' as const,
    vehicleBrandModel: 'Toyota Vios 2023',
    plateNumber: '69E-009.88',
    manufactureYear: '2023',
    partnerHtxId: 'htx-cm',
    agreedTerms: true,
    documents: {
      portrait: SAMPLE_IMG,
      cccdFront: SAMPLE_IMG,
      cccdBack: SAMPLE_IMG,
      driverLicense: SAMPLE_IMG,
      vehicleRegistration: SAMPLE_IMG,
      vehicleInsurance: SAMPLE_IMG,
      vehicleFront: SAMPLE_IMG,
      vehicleBack: SAMPLE_IMG,
    },
  };
}

test('maskCccd hides middle digits in the format 079*****123', () => {
  assert.equal(maskCccd('079201001123'), '079*****123');
  assert.equal(maskCccd('096094000456'), '096*****456');
  assert.equal(maskCccd('123'), '************');
  assert.equal(maskCccd(''), 'Chưa nhập');
});

test('validateCccd enforces exact 12 numeric digits', () => {
  assert.equal(validateCccd('079201001123'), true);
  assert.equal(validateCccd('07920100112'), false);
  assert.equal(validateCccd('0792010011234'), false);
  assert.equal(validateCccd('07920100112A'), false);
});

test('validateVietnamesePlate accepts valid car and motorbike plates and rejects malformed text', () => {
  assert.equal(validateVietnamesePlate('69E-001.24'), true);
  assert.equal(validateVietnamesePlate('94A-123.45'), true);
  assert.equal(validateVietnamesePlate('69B1-582.19'), true);
  assert.equal(validateVietnamesePlate('69-F1 12345'), true);
  assert.equal(validateVietnamesePlate('ABC-123'), false);
  assert.equal(validateVietnamesePlate('69'), false);
});

test('validatePhoneVn validates Vietnamese phone formats', () => {
  assert.equal(validatePhoneVn('0916248390'), true);
  assert.equal(validatePhoneVn('+84916248390'), true);
  assert.equal(validatePhoneVn('012345'), false);
});

test('isLicenseCompatibleWithServices enforces B2+ for Taxi 4/7 while allowing A1/A2 for Bike/Express', () => {
  assert.equal(isLicenseCompatibleWithServices('A1', ['BIKE', 'EXPRESS']), true);
  assert.equal(isLicenseCompatibleWithServices('A1', ['TAXI_4']), false);
  assert.equal(isLicenseCompatibleWithServices('B2', ['TAXI_4', 'TAXI_7']), true);
});

test('isSafeDocumentImageUrl blocks SVG/HTML/JS URLs and accepts valid raster images', () => {
  assert.equal(isSafeDocumentImageUrl(SAMPLE_IMG), true);
  assert.equal(isSafeDocumentImageUrl('/src/assets/images/camau_taxi_vehicle_1795827354847.jpg'), true);
  assert.equal(isSafeDocumentImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeDocumentImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeDocumentImageUrl(''), false);
});

test('6-step validation catches missing fields and passes when complete', () => {
  const empty = createEmptyDraft();
  assert.ok(validateStep(1, empty).services);
  assert.ok(validateStep(2, empty).fullName);
  assert.ok(validateStep(3, empty).cccdNumber);
  assert.ok(validateStep(4, empty).plateNumber);
  assert.ok(validateStep(6, empty).agreedTerms);

  const complete = makeCompleteDraft();
  const res = validateAllSteps(complete);
  assert.equal(res.valid, true);
  assert.equal(res.firstErrorStep, null);

  // Supports "Chưa có, cần hỗ trợ" on step 5
  const withSupport = { ...complete, partnerHtxId: PARTNER_SUPPORT_ID };
  assert.equal(Object.keys(validateStep(5, withSupport)).length, 0);

  // Unchecking deferCriminalRecord without uploading photo triggers error on step 3
  const needCriminal = { ...complete, deferCriminalRecord: false };
  assert.ok(validateStep(3, needCriminal).criminalRecord);
});

test('getHomeDriverTileMeta returns exact Vietnamese labels, badges and red dot per status', () => {
  assert.deepEqual(
    {
      label: getHomeDriverTileMeta('NOT_REGISTERED').label,
      badge: getHomeDriverTileMeta('NOT_REGISTERED').badgeText,
      dot: getHomeDriverTileMeta('NOT_REGISTERED').showRedDot,
    },
    { label: 'Làm tài xế', badge: undefined, dot: false }
  );
  assert.equal(getHomeDriverTileMeta('DRAFT').badgeText, 'Nháp');
  assert.equal(getHomeDriverTileMeta('PENDING_REVIEW').label, 'Hồ sơ tài xế');
  assert.equal(getHomeDriverTileMeta('PENDING_REVIEW').badgeText, 'Chờ duyệt');
  assert.equal(getHomeDriverTileMeta('NEEDS_SUPPLEMENT').showRedDot, true);
  assert.equal(getHomeDriverTileMeta('NEEDS_SUPPLEMENT').badgeText, 'Bổ sung');
  assert.equal(getHomeDriverTileMeta('REJECTED').badgeText, 'Nộp lại');
  assert.equal(getHomeDriverTileMeta('APPROVED').label, 'Chế độ tài xế');
  assert.equal(getHomeDriverTileMeta('APPROVED').badgeText, 'Sẵn sàng');
});

test('getFirstIssueStep jumps straight to the step containing the flagged document', () => {
  const draft = makeCompleteDraft();
  const reviews = buildInitialDocumentReviews(draft).map((item) =>
    item.key === 'vehicleInsurance'
      ? { ...item, status: 'NEEDS_SUPPLEMENT' as const, note: 'Bảo hiểm đã hết hạn' }
      : item
  );
  const app: DriverApplication = {
    id: 'APP-1',
    userId: 'zalo-u-camau-902',
    status: 'NEEDS_SUPPLEMENT',
    currentStep: 6,
    data: draft,
    documentReviews: reviews,
    timestamps: { createdAt: 1000, updatedAt: 2000 },
  };
  assert.equal(getFirstIssueStep(app), 4);
});

test('canAccessApplicationDocuments restricts viewing documents strictly to owner or admin', () => {
  assert.equal(canAccessApplicationDocuments('user-1', 'user-1', false), true);
  assert.equal(canAccessApplicationDocuments('user-1', 'user-2', false), false);
  assert.equal(canAccessApplicationDocuments('user-1', undefined, false), false);
  assert.equal(canAccessApplicationDocuments('user-1', 'admin-99', true), true);
});
