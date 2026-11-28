import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Car,
  FileCheck2,
  ShieldCheck,
} from 'lucide-react';
import { formatMaskedZaloPhone } from '../../shared/services';
import type { DriverProfile } from '../../shared/types';
import { Avatar, Badge, Card } from '../ui';

interface DriverVehicleProfileViewProps {
  activeDriver: DriverProfile;
  allDrivers: DriverProfile[];
  onSelectDriver: (driverId: string) => void;
  onBack: () => void;
}

type VehicleProfileSubTab = 'vehicle' | 'documents';

export const DriverVehicleProfileView: React.FC<DriverVehicleProfileViewProps> = ({
  activeDriver,
  allDrivers,
  onSelectDriver,
  onBack,
}) => {
  const [subTab, setSubTab] = useState<VehicleProfileSubTab>('vehicle');

  const statusTone =
    activeDriver.verificationStatus === 'APPROVED'
      ? 'emerald'
      : activeDriver.verificationStatus === 'PENDING_VERIFICATION'
      ? 'amber'
      : 'rose';

  const statusLabel =
    activeDriver.verificationStatus === 'APPROVED'
      ? 'Đã xác minh'
      : activeDriver.verificationStatus === 'PENDING_VERIFICATION'
      ? 'Chờ duyệt'
      : 'Bị từ chối';

  const seatLabel =
    activeDriver.seats === 2 ? 'Xe máy' : `Ô tô ${activeDriver.seats} chỗ`;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Tài khoản</span>
        </button>
        <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Phương tiện & Hồ sơ
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      {/* Compact Emerald Summary Header */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 p-4 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <Avatar src={activeDriver.avatarUrl} name={activeDriver.name} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-display text-sm font-bold text-white truncate">
                {activeDriver.name}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                <BadgeCheck className="h-3 w-3" />
                {statusLabel}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone="plate">{activeDriver.plateNumber}</Badge>
              <span className="text-xs text-emerald-100/90 truncate">
                {activeDriver.htxName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Segmented Tabs: Phương tiện | Hồ sơ & Giấy tờ */}
      <div
        role="tablist"
        aria-label="Phân mục phương tiện và hồ sơ"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'vehicle'}
          onClick={() => setSubTab('vehicle')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'vehicle'
              ? 'bg-white text-emerald-800 shadow-xs dark:bg-emerald-950/80 dark:text-emerald-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Car className="h-4 w-4" />
          <span>Phương tiện</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'documents'}
          onClick={() => setSubTab('documents')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'documents'
              ? 'bg-white text-emerald-800 shadow-xs dark:bg-emerald-950/80 dark:text-emerald-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <FileCheck2 className="h-4 w-4" />
          <span>Hồ sơ & Giấy tờ</span>
        </button>
      </div>

      {/* TAB A: PHƯƠNG TIỆN */}
      {subTab === 'vehicle' && (
        <div className="flex flex-col gap-3.5">
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Thông tin xe đăng ký
              </h2>
              <Badge tone={statusTone}>{statusLabel}</Badge>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800">
              <img
                src={activeDriver.documents.taxiBadgePhotoUrl}
                alt={`Ảnh phương tiện ${activeDriver.vehicleModel}`}
                referrerPolicy="no-referrer"
                className="h-36 w-full object-cover"
              />
            </div>

            <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Dòng xe</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {activeDriver.vehicleModel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Phân loại</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{seatLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Biển kiểm soát</dt>
                <dd>
                  <Badge tone="plate">{activeDriver.plateNumber}</Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Đơn vị / HTX</dt>
                <dd className="flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                  <Building2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{activeDriver.htxName}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Khu vực đăng ký</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {activeDriver.plateNumber.startsWith('94') ? 'Bạc Liêu' : 'Cà Mau'}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Switch Active Vehicle / Demo Profile */}
          {allDrivers.length > 1 && (
            <Card padding="md">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                <span className="mb-1.5 block font-display text-sm font-bold text-slate-900 dark:text-white">
                  Đổi xe hoạt động
                </span>
                <select
                  aria-label="Chọn phương tiện hoạt động"
                  value={activeDriver.id}
                  onChange={(e) => onSelectDriver(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {allDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.vehicleModel} ({d.plateNumber})
                    </option>
                  ))}
                </select>
              </label>
            </Card>
          )}
        </div>
      )}

      {/* TAB B: HỒ SƠ & GIẤY TỜ */}
      {subTab === 'documents' && (
        <div className="flex flex-col gap-3.5">
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Thông tin tài xế
              </h2>
              <Badge tone={statusTone}>{statusLabel}</Badge>
            </div>
            <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Họ và tên</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {activeDriver.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Số điện thoại</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatMaskedZaloPhone(activeDriver.phone)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Hạng GPLX</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  Hạng {activeDriver.licenseClass}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">HTX xác nhận</dt>
                <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {activeDriver.htxName}
                </dd>
              </div>
            </dl>
          </Card>

          <Card padding="md" className="flex flex-col gap-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Bộ giấy tờ đã xác thực
            </h2>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800">
                <img
                  src={activeDriver.documents.taxiBadgePhotoUrl}
                  alt="Phù hiệu và ảnh xe"
                  referrerPolicy="no-referrer"
                  className="h-20 w-full object-cover"
                />
                <p className="bg-slate-50 px-2 py-1.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                  Xe & Phù hiệu
                </p>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800">
                <img
                  src={activeDriver.documents.taximeterPhotoUrl}
                  alt="Đồng hồ niêm phong"
                  referrerPolicy="no-referrer"
                  className="h-20 w-full object-cover"
                />
                <p className="bg-slate-50 px-2 py-1.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                  Đồng hồ xe
                </p>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800">
                <img
                  src={activeDriver.documents.cccdUrl}
                  alt="CCCD và GPLX"
                  referrerPolicy="no-referrer"
                  className="h-20 w-full object-cover"
                />
                <p className="bg-slate-50 px-2 py-1.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 truncate">
                  CCCD & GPLX
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-emerald-50/80 p-3 text-xs text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <p className="leading-relaxed">
                Hồ sơ được xét duyệt 2 lớp bởi HTX và quản trị viên. Mọi thông tin CCCD, GPLX được bảo mật theo Luật 91/2025/QH15.
              </p>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
