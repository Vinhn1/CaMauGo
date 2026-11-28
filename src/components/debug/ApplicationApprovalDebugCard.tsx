import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { ENABLE_APPLICATION_APPROVAL_DEBUG } from '../../config/debugFlags';
import type { DriverApplicationStatus } from '../../shared/types';
import { Card } from '../ui';

interface ApplicationApprovalDebugCardProps {
  currentStatus: DriverApplicationStatus;
  onSimulateStatus: (nextStatus: DriverApplicationStatus) => Promise<void>;
}

const SIMULATE_OPTIONS: { status: DriverApplicationStatus; label: string }[] = [
  { status: 'NOT_REGISTERED', label: 'Chưa đăng ký' },
  { status: 'PENDING_REVIEW', label: 'Chờ duyệt' },
  { status: 'NEEDS_SUPPLEMENT', label: 'Cần bổ sung' },
  { status: 'APPROVED', label: 'Đã duyệt' },
  { status: 'REJECTED', label: 'Bị từ chối' },
];

export const ApplicationApprovalDebugCard: React.FC<ApplicationApprovalDebugCardProps> = ({
  currentStatus,
  onSimulateStatus,
}) => {
  const [busyStatus, setBusyStatus] = useState<DriverApplicationStatus | null>(null);

  if (!ENABLE_APPLICATION_APPROVAL_DEBUG) {
    return null;
  }

  const handleSelect = async (next: DriverApplicationStatus) => {
    setBusyStatus(next);
    try {
      await onSimulateStatus(next);
    } finally {
      setBusyStatus(null);
    }
  };

  return (
    <Card
      padding="sm"
      className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <FlaskConical className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
              Giả lập duyệt hồ sơ (thử nghiệm)
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
              Mô phỏng kết quả từ trang web quản trị riêng để kiểm tra các màn hình.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SIMULATE_OPTIONS.map((opt) => {
            const active = currentStatus === opt.status;
            const isLoading = busyStatus === opt.status;
            return (
              <button
                key={opt.status}
                type="button"
                disabled={busyStatus !== null}
                onClick={() => handleSelect(opt.status)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                  active
                    ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600'
                    : 'border-amber-200/90 bg-white text-slate-700 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {isLoading ? 'Đang cập nhật...' : opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
};
