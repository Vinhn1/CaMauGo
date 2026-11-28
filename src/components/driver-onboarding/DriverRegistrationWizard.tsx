import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Building2,
  Car,
  Check,
  CheckCircle2,
  Edit3,
  Package,
  ShieldCheck,
} from 'lucide-react';
import {
  DRIVER_DOCUMENT_META,
  DRIVER_SERVICE_CHOICES,
  PARTNER_SUPPORT_ID,
  VEHICLE_CATEGORY_OPTIONS,
  maskCccd,
  suggestVehicleCategoryForServices,
  validateAllSteps,
  validateStep,
  type StepValidationErrors,
} from '../../shared/driverApplication';
import type {
  DriverApplication,
  DriverApplicationDraft,
  DriverDocumentKey,
  DriverLicenseClass,
  PartnerHTX,
  ServiceType,
  VehicleCategory,
} from '../../shared/types';
import { Badge, Button, Card, Input } from '../ui';
import { PhotoUploadField } from './PhotoUploadField';

interface DriverRegistrationWizardProps {
  initialDraft: DriverApplicationDraft;
  initialStep: number;
  existingApplication: DriverApplication | null;
  partners: PartnerHTX[];
  onSaveDraft: (draft: DriverApplicationDraft, step: number) => Promise<void>;
  onSubmit: (
    draft: DriverApplicationDraft
  ) => Promise<{ ok: boolean; error?: string; firstErrorStep?: number | null }>;
  onClose: () => void;
}

const STEP_TITLES = [
  'Chọn dịch vụ',
  'Thông tin cá nhân',
  'Giấy tờ cá nhân',
  'Thông tin phương tiện',
  'Đơn vị đối tác',
  'Xác nhận & Gửi hồ sơ',
];

const LICENSE_CLASSES: DriverLicenseClass[] = ['A1', 'A2', 'B2', 'C', 'D', 'E'];

export const DriverRegistrationWizard: React.FC<DriverRegistrationWizardProps> = ({
  initialDraft,
  initialStep,
  existingApplication,
  partners,
  onSaveDraft,
  onSubmit,
  onClose,
}) => {
  const [step, setStep] = useState<number>(Math.max(1, Math.min(6, initialStep || 1)));
  const [draft, setDraft] = useState<DriverApplicationDraft>(initialDraft);
  const [errors, setErrors] = useState<StepValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [draftSavedLabel, setDraftSavedLabel] = useState<string>('Tự động lưu nháp');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didMountRef = useRef(false);

  const reviewNoteByKey = useMemo(() => {
    const map: Partial<Record<DriverDocumentKey, string>> = {};
    for (const item of existingApplication?.documentReviews ?? []) {
      if (item.status === 'NEEDS_SUPPLEMENT' && item.note) {
        map[item.key] = item.note;
      }
    }
    return map;
  }, [existingApplication]);

  // Auto-save draft whenever draft or step changes (debounced 450ms)
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setDraftSavedLabel('Đang lưu nháp...');
    saveTimerRef.current = setTimeout(async () => {
      await onSaveDraft(draft, step);
      setDraftSavedLabel('Đã lưu nháp');
    }, 450);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [draft, step, onSaveDraft]);

  const updateField = <K extends keyof DriverApplicationDraft>(
    key: K,
    value: DriverApplicationDraft[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const updateDoc = (docKey: DriverDocumentKey, dataUrl: string | undefined) => {
    setDraft((prev) => ({
      ...prev,
      documents: {
        ...prev.documents,
        [docKey]: dataUrl,
      },
    }));
    setErrors((prev) => {
      if (!prev[docKey]) return prev;
      const next = { ...prev };
      delete next[docKey];
      return next;
    });
  };

  const toggleService = (serviceId: ServiceType) => {
    setDraft((prev) => {
      const exists = prev.services.includes(serviceId);
      const nextServices = exists
        ? prev.services.filter((s) => s !== serviceId)
        : [...prev.services, serviceId];

      const suggestedCategory =
        nextServices.length > 0
          ? suggestVehicleCategoryForServices(nextServices)
          : prev.vehicleCategory;

      const needsCar = nextServices.includes('TAXI_4') || nextServices.includes('TAXI_7');
      const nextLicenseClass: DriverLicenseClass =
        needsCar && (prev.licenseClass === 'A1' || prev.licenseClass === 'A2')
          ? 'B2'
          : prev.licenseClass;

      return {
        ...prev,
        services: nextServices,
        vehicleCategory: suggestedCategory,
        licenseClass: nextLicenseClass,
      };
    });
    setErrors((prev) => {
      if (!prev.services) return prev;
      const next = { ...prev };
      delete next.services;
      return next;
    });
  };

  const handleBack = async () => {
    setSubmitError(null);
    if (step > 1) {
      const prevStep = step - 1;
      setStep(prevStep);
      setErrors({});
      await onSaveDraft(draft, prevStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      await onSaveDraft(draft, step);
      onClose();
    }
  };

  const handleNext = async () => {
    setSubmitError(null);
    const stepErrors = validateStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (step < 6) {
      const nextStep = step + 1;
      setStep(nextStep);
      await onSaveDraft(draft, nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmitAll = async () => {
    setSubmitError(null);
    const step6Errors = validateStep(6, draft);
    if (Object.keys(step6Errors).length > 0) {
      setErrors(step6Errors);
      return;
    }

    const fullCheck = validateAllSteps(draft);
    if (!fullCheck.valid && fullCheck.firstErrorStep) {
      setStep(fullCheck.firstErrorStep);
      setErrors(fullCheck.errors);
      setSubmitError('Vui lòng kiểm tra lại thông tin còn thiếu ở bước này.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmit(draft);
      if (!res.ok) {
        setSubmitError(res.error || 'Không thể gửi hồ sơ, vui lòng thử lại.');
        if (res.firstErrorStep) {
          setStep(res.firstErrorStep);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderServiceIcon = (id: ServiceType) => {
    if (id === 'BIKE') return <Bike className="h-5 w-5" />;
    if (id === 'EXPRESS') return <Package className="h-5 w-5" />;
    return <Car className="h-5 w-5" />;
  };

  const selectedPartnerName = useMemo(() => {
    if (draft.partnerHtxId === PARTNER_SUPPORT_ID) {
      return 'Chưa có, cần CaMauGo hỗ trợ kết nối HTX';
    }
    return partners.find((p) => p.id === draft.partnerHtxId)?.name || 'Chưa chọn';
  }, [draft.partnerHtxId, partners]);

  const progressPct = Math.round((step / 6) * 100);

  return (
    <div className="flex flex-col gap-4 pb-28">
      {/* Top Bar: Back + Step Indicator + Auto-save status */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{step === 1 ? 'Đóng' : 'Quay lại'}</span>
        </button>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {draftSavedLabel}
        </span>
      </div>

      {/* Progress Header */}
      <Card padding="md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            Bước {step}/6
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {progressPct}%
          </span>
        </div>
        <h1 className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">
          {STEP_TITLES[step - 1]}
        </h1>
        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={6}
          aria-label={`Tiến độ đăng ký bước ${step} trên 6`}
        >
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </Card>

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {submitError}
        </div>
      )}

      {/* STEP 1: DỊCH VỤ */}
      {step === 1 && (
        <Card padding="md" className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Chọn dịch vụ bạn muốn chạy <span className="text-rose-600">*</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Có thể chọn nhiều dịch vụ phù hợp với phương tiện của bạn.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {DRIVER_SERVICE_CHOICES.map((svc) => {
              const selected = draft.services.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => toggleService(svc.id)}
                  aria-pressed={selected}
                  className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-emerald-700 bg-emerald-50/75 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        selected
                          ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {renderServiceIcon(svc.id)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {svc.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {svc.desc}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                      selected
                        ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500'
                        : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>

          {errors.services && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {errors.services}
            </p>
          )}
        </Card>
      )}

      {/* STEP 2: THÔNG TIN CÁ NHÂN */}
      {step === 2 && (
        <Card padding="md" className="flex flex-col gap-4">
          <Input
            label="Họ và tên *"
            type="text"
            value={draft.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            placeholder="VD: Nguyễn Văn Minh"
            error={errors.fullName}
            className="min-h-[48px]"
          />

          <Input
            label="Số điện thoại (tự lấy từ Zalo, có thể sửa) *"
            type="tel"
            value={draft.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="0912345678"
            error={errors.phone}
            className="min-h-[48px] tabular-nums"
          />

          <Input
            label="Ngày sinh *"
            type="date"
            value={draft.dateOfBirth}
            onChange={(e) => updateField('dateOfBirth', e.target.value)}
            error={errors.dateOfBirth}
            className="min-h-[48px]"
          />

          <Input
            label="Địa chỉ cư trú *"
            type="text"
            value={draft.address}
            onChange={(e) => updateField('address', e.target.value)}
            placeholder="Số nhà, đường, phường/xã, TP. Cà Mau"
            error={errors.address}
            className="min-h-[48px]"
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Khu vực hoạt động chính <span className="text-rose-600">*</span>
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Cà Mau', 'Bạc Liêu'] as const).map((area) => {
                const active = draft.operatingArea === area;
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => updateField('operatingArea', area)}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-3 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
            {errors.operatingArea && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errors.operatingArea}
              </p>
            )}
          </div>

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.portrait.label}
            required
            guide={DRIVER_DOCUMENT_META.portrait.guide}
            value={draft.documents.portrait}
            error={errors.portrait}
            reviewNote={reviewNoteByKey.portrait}
            onChange={(url) => updateDoc('portrait', url)}
          />
        </Card>
      )}

      {/* STEP 3: GIẤY TỜ CÁ NHÂN */}
      {step === 3 && (
        <Card padding="md" className="flex flex-col gap-4">
          <Input
            label="Số CCCD gắn chip (12 số) *"
            type="text"
            inputMode="numeric"
            maxLength={12}
            value={draft.cccdNumber}
            onChange={(e) => updateField('cccdNumber', e.target.value.replace(/\D/g, '').slice(0, 12))}
            placeholder="VD: 079201001123"
            error={errors.cccdNumber}
            className="min-h-[48px] font-mono tabular-nums"
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.cccdFront.label}
            required
            guide={DRIVER_DOCUMENT_META.cccdFront.guide}
            value={draft.documents.cccdFront}
            error={errors.cccdFront}
            reviewNote={reviewNoteByKey.cccdFront}
            onChange={(url) => updateDoc('cccdFront', url)}
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.cccdBack.label}
            required
            guide={DRIVER_DOCUMENT_META.cccdBack.guide}
            value={draft.documents.cccdBack}
            error={errors.cccdBack}
            reviewNote={reviewNoteByKey.cccdBack}
            onChange={(url) => updateDoc('cccdBack', url)}
          />

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="driver-license-class"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hạng giấy phép lái xe <span className="text-rose-600">*</span>
                </label>
                <select
                  id="driver-license-class"
                  value={draft.licenseClass}
                  onChange={(e) => updateField('licenseClass', e.target.value as DriverLicenseClass)}
                  className={`min-h-[48px] w-full rounded-xl border bg-white px-3.5 text-sm font-medium text-slate-900 dark:bg-slate-900 dark:text-slate-100 ${
                    errors.licenseClass
                      ? 'border-rose-500'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {LICENSE_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      Hạng {cls}
                    </option>
                  ))}
                </select>
                {errors.licenseClass && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                    {errors.licenseClass}
                  </p>
                )}
              </div>

              <Input
                label="Số giấy phép lái xe *"
                type="text"
                inputMode="numeric"
                value={draft.licenseNumber}
                onChange={(e) => updateField('licenseNumber', e.target.value.replace(/\s+/g, ''))}
                placeholder="VD: 690198442105"
                error={errors.licenseNumber}
                className="min-h-[48px] font-mono tabular-nums"
              />

              <PhotoUploadField
                label={DRIVER_DOCUMENT_META.driverLicense.label}
                required
                guide={DRIVER_DOCUMENT_META.driverLicense.guide}
                value={draft.documents.driverLicense}
                error={errors.driverLicense}
                reviewNote={reviewNoteByKey.driverLicense}
                onChange={(url) => updateDoc('driverLicense', url)}
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="mb-3 flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <input
                type="checkbox"
                checked={draft.deferCriminalRecord}
                onChange={(e) => updateField('deferCriminalRecord', e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
              <span>Chưa có giấy xác nhận nhân sự / lý lịch tư pháp — Bổ sung sau</span>
            </label>

            {!draft.deferCriminalRecord && (
              <PhotoUploadField
                label={DRIVER_DOCUMENT_META.criminalRecord.label}
                required
                guide={DRIVER_DOCUMENT_META.criminalRecord.guide}
                value={draft.documents.criminalRecord}
                error={errors.criminalRecord}
                reviewNote={reviewNoteByKey.criminalRecord}
                onChange={(url) => updateDoc('criminalRecord', url)}
              />
            )}
          </div>
        </Card>
      )}

      {/* STEP 4: PHƯƠNG TIỆN */}
      {step === 4 && (
        <Card padding="md" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Loại xe <span className="text-rose-600">*</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {VEHICLE_CATEGORY_OPTIONS.map((opt) => {
                const active = draft.vehicleCategory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateField('vehicleCategory', opt.id as VehicleCategory)}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {errors.vehicleCategory && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errors.vehicleCategory}
              </p>
            )}
          </div>

          <Input
            label="Hãng và dòng xe *"
            type="text"
            value={draft.vehicleBrandModel}
            onChange={(e) => updateField('vehicleBrandModel', e.target.value)}
            placeholder="VD: Toyota Vios, Honda Wave RSX..."
            error={errors.vehicleBrandModel}
            className="min-h-[48px]"
          />

          <Input
            label="Biển số xe *"
            type="text"
            value={draft.plateNumber}
            onChange={(e) => updateField('plateNumber', e.target.value.toUpperCase())}
            placeholder="VD: 69E-001.24 hoặc 69B1-582.19"
            error={errors.plateNumber}
            className="min-h-[48px] font-mono uppercase"
          />

          <Input
            label="Năm sản xuất *"
            type="number"
            inputMode="numeric"
            min={2000}
            max={new Date().getFullYear() + 1}
            value={draft.manufactureYear}
            onChange={(e) => updateField('manufactureYear', e.target.value)}
            placeholder="VD: 2022"
            error={errors.manufactureYear}
            className="min-h-[48px] tabular-nums"
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.vehicleRegistration.label}
            required
            guide={DRIVER_DOCUMENT_META.vehicleRegistration.guide}
            value={draft.documents.vehicleRegistration}
            error={errors.vehicleRegistration}
            reviewNote={reviewNoteByKey.vehicleRegistration}
            onChange={(url) => updateDoc('vehicleRegistration', url)}
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.vehicleInsurance.label}
            required
            guide={DRIVER_DOCUMENT_META.vehicleInsurance.guide}
            value={draft.documents.vehicleInsurance}
            error={errors.vehicleInsurance}
            reviewNote={reviewNoteByKey.vehicleInsurance}
            onChange={(url) => updateDoc('vehicleInsurance', url)}
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.vehicleFront.label}
            required
            guide={DRIVER_DOCUMENT_META.vehicleFront.guide}
            value={draft.documents.vehicleFront}
            error={errors.vehicleFront}
            reviewNote={reviewNoteByKey.vehicleFront}
            onChange={(url) => updateDoc('vehicleFront', url)}
          />

          <PhotoUploadField
            label={DRIVER_DOCUMENT_META.vehicleBack.label}
            required
            guide={DRIVER_DOCUMENT_META.vehicleBack.guide}
            value={draft.documents.vehicleBack}
            error={errors.vehicleBack}
            reviewNote={reviewNoteByKey.vehicleBack}
            onChange={(url) => updateDoc('vehicleBack', url)}
          />
        </Card>
      )}

      {/* STEP 5: ĐƠN VỊ ĐỐI TÁC */}
      {step === 5 && (
        <Card padding="md" className="flex flex-col gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Chọn HTX / Hãng taxi đối tác <span className="text-rose-600">*</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Nếu bạn chưa trực thuộc HTX nào, chọn "Chưa có, cần hỗ trợ" để đội ngũ CaMauGo hướng dẫn.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {partners.map((partner) => {
              const selected = draft.partnerHtxId === partner.id;
              return (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => updateField('partnerHtxId', partner.id)}
                  aria-pressed={selected}
                  className={`flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-emerald-700 bg-emerald-50/75 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {partner.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {partner.province} · Tổng đài {partner.hotline}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected
                        ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => updateField('partnerHtxId', PARTNER_SUPPORT_ID)}
              aria-pressed={draft.partnerHtxId === PARTNER_SUPPORT_ID}
              className={`flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                draft.partnerHtxId === PARTNER_SUPPORT_ID
                  ? 'border-emerald-700 bg-emerald-50/75 dark:border-emerald-500 dark:bg-emerald-950/40'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Chưa có, cần hỗ trợ
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  CaMauGo sẽ giới thiệu bạn tới HTX địa phương phù hợp (không thu phí kết nối).
                </p>
              </div>
              <div
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  draft.partnerHtxId === PARTNER_SUPPORT_ID
                    ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {draft.partnerHtxId === PARTNER_SUPPORT_ID && <Check className="h-3 w-3" />}
              </div>
            </button>
          </div>

          {errors.partnerHtxId && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {errors.partnerHtxId}
            </p>
          )}

          {draft.partnerHtxId !== PARTNER_SUPPORT_ID && (
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <PhotoUploadField
                label={`${DRIVER_DOCUMENT_META.htxMembership.label} (không bắt buộc)`}
                guide={DRIVER_DOCUMENT_META.htxMembership.guide}
                value={draft.documents.htxMembership}
                reviewNote={reviewNoteByKey.htxMembership}
                onChange={(url) => updateDoc('htxMembership', url)}
              />
            </div>
          )}
        </Card>
      )}

      {/* STEP 6: XÁC NHẬN */}
      {step === 6 && (
        <div className="flex flex-col gap-3">
          {/* Review Section 1: Dịch vụ */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                1. Dịch vụ đăng ký
              </h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {draft.services.map((s) => (
                <Badge key={s} tone="emerald">
                  {DRIVER_SERVICE_CHOICES.find((c) => c.id === s)?.label || s}
                </Badge>
              ))}
            </div>
          </Card>

          {/* Review Section 2: Thông tin cá nhân */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                2. Thông tin cá nhân
              </h2>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            </div>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Họ và tên</dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-right">
                  {draft.fullName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Số điện thoại</dt>
                <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {draft.phone}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Ngày sinh</dt>
                <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {draft.dateOfBirth}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Khu vực</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {draft.operatingArea}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Địa chỉ</dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-right">
                  {draft.address}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Review Section 3: Giấy tờ cá nhân (che số CCCD) */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                3. Giấy tờ cá nhân
              </h2>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            </div>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Số CCCD</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {maskCccd(draft.cccdNumber)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">GPLX</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  Hạng {draft.licenseClass} · {draft.licenseNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Lý lịch tư pháp</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {draft.documents.criminalRecord
                    ? 'Đã tải lên'
                    : draft.deferCriminalRecord
                    ? 'Bổ sung sau'
                    : 'Chưa có'}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Review Section 4: Phương tiện */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                4. Phương tiện
              </h2>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            </div>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Loại xe</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {VEHICLE_CATEGORY_OPTIONS.find((v) => v.id === draft.vehicleCategory)?.label}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Hãng / dòng xe</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {draft.vehicleBrandModel} ({draft.manufactureYear})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Biển số</dt>
                <dd>
                  <Badge tone="plate">{draft.plateNumber}</Badge>
                </dd>
              </div>
            </dl>
          </Card>

          {/* Review Section 5: Đơn vị đối tác */}
          <Card padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                5. Đơn vị đối tác
              </h2>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              {selectedPartnerName}
            </p>
          </Card>

          {/* Terms Agreement */}
          <Card padding="md" className="border-emerald-200/80 dark:border-emerald-900/60">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="font-display text-sm font-bold">Xác nhận điều khoản kết nối</span>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>CaMauGo chỉ là nền tảng kết nối, không trực tiếp điều hành phương tiện.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Cước chuyến đi do tài xế tự tính theo đồng hồ kiểm định hoặc thỏa thuận trực tiếp với khách.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Cho phép ứng dụng chia sẻ vị trí GPS khi bật chế độ Online để kết nối hành khách gần nhất.</span>
              </li>
            </ul>

            <label className="mt-3.5 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white">
              <input
                type="checkbox"
                checked={draft.agreedTerms}
                onChange={(e) => updateField('agreedTerms', e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"
              />
              <span>
                Tôi xác nhận thông tin đã khai báo là chính xác và đồng ý với các điều khoản trên.
                <span className="ml-0.5 text-rose-600">*</span>
              </span>
            </label>
            {errors.agreedTerms && (
              <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errors.agreedTerms}
              </p>
            )}
          </Card>
        </div>
      )}

      {/* Fixed Bottom Action Bar */}
      <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="md" onClick={handleBack} className="min-h-[48px] px-4">
            Quay lại
          </Button>
          {step < 6 ? (
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={handleNext}
              className="min-h-[48px]"
            >
              Tiếp tục
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              fullWidth
              disabled={submitting}
              onClick={handleSubmitAll}
              className="min-h-[48px]"
            >
              {submitting ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
