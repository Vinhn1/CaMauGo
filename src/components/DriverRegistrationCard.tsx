import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileCheck2, ShieldCheck, Upload } from 'lucide-react';
import type { DriverProfile, PartnerHTX } from '../shared/types';
import { Button, Card, Input } from './ui';

export const DRIVER_DOC_SLOTS: { key: keyof DriverProfile['documents']; label: string; sampleUrl: string }[] = [
  { key: 'cccdUrl', label: 'CCCD gắn chip (2 mặt)', sampleUrl: '/src/assets/images/driver_avatar_minh_1795827353484.jpg' },
  { key: 'licenseB2Url', label: 'GPLX hạng B2 trở lên', sampleUrl: '/src/assets/images/driver_avatar_bao_1795827353328.jpg' },
  { key: 'registrationUrl', label: 'Giấy đăng ký xe', sampleUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg' },
  { key: 'inspectionUrl', label: 'Đăng kiểm kinh doanh', sampleUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg' },
  { key: 'insuranceUrl', label: 'Bảo hiểm TNDS bắt buộc', sampleUrl: '/src/assets/images/taxi_digital_meter_1795827355073.jpg' },
  { key: 'taxiBadgePhotoUrl', label: 'Ảnh xe có phù hiệu XE TAXI', sampleUrl: '/src/assets/images/camau_taxi_vehicle_1795827354847.jpg' },
  { key: 'taximeterPhotoUrl', label: 'Ảnh đồng hồ taxi', sampleUrl: '/src/assets/images/taxi_digital_meter_1795827355073.jpg' },
];

interface DriverRegistrationCardProps {
  partners: PartnerHTX[];
  onRefreshState: () => Promise<void>;
  onRegistered?: (driver: DriverProfile) => void;
  title?: string;
  subtitle?: string;
}

export const DriverRegistrationCard: React.FC<DriverRegistrationCardProps> = ({
  partners,
  onRefreshState,
  onRegistered,
  title = 'Đăng ký làm tài xế',
  subtitle = 'Dành cho tài xế taxi biển vàng HTX hoặc xe máy đối tác tại Cà Mau – Bạc Liêu. Hồ sơ được duyệt 2 lớp.',
}) => {
  const [open, setOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regHtxId, setRegHtxId] = useState(partners[0]?.id || 'htx-cm');
  const [regLicenseNum, setRegLicenseNum] = useState('');
  const [regLicenseClass, setRegLicenseClass] = useState<'B2' | 'C' | 'D' | 'E'>('B2');
  const [regPlate, setRegPlate] = useState('');
  const [regModel, setRegModel] = useState('Toyota Vios');
  const [regSeats, setRegSeats] = useState<2 | 4 | 7>(4);
  const [regDocs, setRegDocs] = useState<Record<string, string>>({
    cccdUrl: DRIVER_DOC_SLOTS[0].sampleUrl,
    licenseB2Url: DRIVER_DOC_SLOTS[1].sampleUrl,
    registrationUrl: DRIVER_DOC_SLOTS[2].sampleUrl,
    inspectionUrl: DRIVER_DOC_SLOTS[3].sampleUrl,
    insuranceUrl: DRIVER_DOC_SLOTS[4].sampleUrl,
    taxiBadgePhotoUrl: DRIVER_DOC_SLOTS[5].sampleUrl,
    taximeterPhotoUrl: DRIVER_DOC_SLOTS[6].sampleUrl,
  });
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  const handleFileChange = (slotKey: string, fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRegDocs((prev) => ({ ...prev, [slotKey]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    if (!regName.trim() || !regPhone.trim() || !regLicenseNum.trim() || !regPlate.trim()) {
      setRegError('Vui lòng nhập đầy đủ họ tên, SĐT, số GPLX và biển số xe.');
      return;
    }

    setRegSubmitting(true);
    try {
      const res = await fetch('/api/drivers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          phone: regPhone,
          htxId: regHtxId,
          licenseNumber: regLicenseNum,
          licenseClass: regLicenseClass,
          plateNumber: regPlate,
          vehicleModel: regModel,
          seats: regSeats,
          documents: regDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(data.error || 'Đăng ký hồ sơ thất bại.');
      } else {
        setRegSuccess(
          `Đã nộp hồ sơ tài xế ${data.driver.name} (${data.driver.plateNumber}). Đang chờ Quản trị viên & HTX duyệt 2 lớp!`
        );
        setRegName('');
        setRegPhone('');
        setRegLicenseNum('');
        setRegPlate('');
        await onRefreshState();
        onRegistered?.(data.driver);
      }
    } finally {
      setRegSubmitting(false);
    }
  };

  return (
    <Card padding="md">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <span className="shrink-0 text-slate-400">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {regSuccess && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {regSuccess}
        </div>
      )}

      {open && (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Họ và tên tài xế"
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="VD: Huỳnh Minh Tuấn"
            />
            <Input
              label="Số điện thoại Zalo"
              type="tel"
              required
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="091xxxxxxx"
            />
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="mb-1 block">HTX / Hãng taxi trực thuộc</span>
              <select
                value={regHtxId}
                onChange={(e) => setRegHtxId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Input
                  label="Số GPLX"
                  type="text"
                  required
                  value={regLicenseNum}
                  onChange={(e) => setRegLicenseNum(e.target.value)}
                  placeholder="690201..."
                />
              </div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="mb-1 block">Hạng</span>
                <select
                  value={regLicenseClass}
                  onChange={(e) => setRegLicenseClass(e.target.value as 'B2' | 'C' | 'D' | 'E')}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="B2">B2</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                  <option value="E">E</option>
                </select>
              </label>
            </div>
            <Input
              label="Biển số xe"
              type="text"
              required
              value={regPlate}
              onChange={(e) => setRegPlate(e.target.value)}
              placeholder="69E-009.12"
              className="font-mono uppercase"
            />
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Input
                  label="Dòng xe"
                  type="text"
                  required
                  value={regModel}
                  onChange={(e) => setRegModel(e.target.value)}
                />
              </div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="mb-1 block">Loại xe</span>
                <select
                  value={regSeats}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRegSeats(v === 7 ? 7 : v === 2 ? 2 : 4);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value={2}>Xe máy</option>
                  <option value={4}>4 chỗ</option>
                  <option value={7}>7 chỗ</option>
                </select>
              </label>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Bộ ảnh giấy tờ pháp lý bắt buộc (7 mục)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DRIVER_DOC_SLOTS.map((slot) => (
                <label
                  key={slot.key}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-800/80"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                      {slot.label}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
                    <Upload className="h-3 w-3" />
                    Đính kèm
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(slot.key, e.target.files)}
                  />
                </label>
              ))}
            </div>
          </div>

          {regError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {regError}
            </p>
          )}

          <Button type="submit" size="md" fullWidth disabled={regSubmitting}>
            {regSubmitting ? 'Đang tải hồ sơ...' : 'Nộp hồ sơ trực tuyến'}
          </Button>
        </form>
      )}
    </Card>
  );
};
