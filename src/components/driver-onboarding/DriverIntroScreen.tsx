import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Gauge,
  ShieldCheck,
} from 'lucide-react';
import { Button, Card } from '../ui';
import { SteeringWheelIcon } from './SteeringWheelIcon';

interface DriverIntroScreenProps {
  onStart: () => void;
  onLater: () => void;
}

const BENEFITS = [
  {
    icon: Clock,
    title: 'Tự chủ thời gian',
    desc: 'Chủ động bật Online khi sẵn sàng chạy và tắt Offline bất cứ lúc nào.',
  },
  {
    icon: ShieldCheck,
    title: 'Nhận hoặc bỏ cuốc trong 20 giây',
    desc: 'Toàn quyền quyết định nhận hoặc bỏ qua cuốc xe, không ép cuốc.',
  },
  {
    icon: Gauge,
    title: 'Cước tài xế tự tính',
    desc: 'Tính theo đồng hồ taxi niêm phong hoặc thỏa thuận trực tiếp với hành khách.',
  },
];

const CHECKLIST_ITEMS = [
  'Căn cước công dân (CCCD) gắn chip',
  'Giấy phép lái xe phù hợp loại xe',
  'Giấy đăng ký xe (Cà vẹt)',
  'Bảo hiểm xe còn hạn sử dụng',
  'Ảnh thực tế phương tiện (trước & sau thấy rõ biển số)',
];

export const DriverIntroScreen: React.FC<DriverIntroScreenProps> = ({
  onStart,
  onLater,
}) => {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onLater}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại</span>
        </button>
      </div>

      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-amber-300">
          <SteeringWheelIcon className="h-6 w-6" />
        </div>
        <h1 className="mt-3.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-balance">
          Trở thành tài xế CaMauGo
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/90">
          Kết nối trực tiếp với hành khách nội tỉnh Cà Mau – Bạc Liêu ngay trên Zalo Mini App.
        </p>
      </div>

      {/* 4 Benefits */}
      <Card padding="md" className="flex flex-col gap-3.5">
        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          Quyền lợi dành cho tài xế
        </h2>
        <div className="flex flex-col gap-3">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Checklist: Bạn cần chuẩn bị */}
      <Card padding="md" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Bạn cần chuẩn bị
          </h2>
        </div>

        <ul className="flex flex-col gap-2">
          {CHECKLIST_ITEMS.map((text) => (
            <li
              key={text}
              className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div className="mt-1 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          CaMauGo không thu tiền để duyệt hồ sơ.
        </div>
      </Card>

      {/* Actions */}
      <div className="flex flex-col gap-2.5 pt-1">
        <Button size="lg" variant="primary" fullWidth onClick={onStart}>
          Bắt đầu đăng ký
        </Button>
        <Button size="md" variant="ghost" fullWidth onClick={onLater}>
          Để sau
        </Button>
      </div>
    </div>
  );
};
