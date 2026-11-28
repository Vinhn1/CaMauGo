import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileWarning,
  Info,
  XCircle,
} from 'lucide-react';
import {
  DRIVER_DOCUMENT_META,
  DRIVER_SERVICE_CHOICES,
  PARTNER_SUPPORT_ID,
  getFirstIssueStep,
  getStatusDisplayMeta,
  maskCccd,
} from '../../shared/driverApplication';
import type {
  DocumentReviewStatus,
  DriverApplication,
  DriverApplicationStatus,
  PartnerHTX,
} from '../../shared/types';
import { ApplicationApprovalDebugCard } from '../debug/ApplicationApprovalDebugCard';
import { Badge, Button, Card } from '../ui';

interface DriverApplicationStatusScreenProps {
  application: DriverApplication | null;
  partners: PartnerHTX[];
  onBack: () => void;
  onEditStep: (step: number) => void;
  onStartNewRegistration: () => void;
  onEnterDriverMode: () => void;
  onOpenApprovedGuide: () => void;
  onSimulateStatus: (nextStatus: DriverApplicationStatus) => Promise<void>;
}

function formatDateTime(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const DriverApplicationStatusScreen: React.FC<DriverApplicationStatusScreenProps> = ({
  application,
  partners,
  onBack,
  onEditStep,
  onStartNewRegistration,
  onEnterDriverMode,
  onOpenApprovedGuide,
  onSimulateStatus,
}) => {
  const status: DriverApplicationStatus = application?.status ?? 'NOT_REGISTERED';
  const statusMeta = getStatusDisplayMeta(status);
  const issueDocs = (application?.documentReviews ?? []).filter(
    (d) => d.status === 'NEEDS_SUPPLEMENT'
  );
  const firstFixStep = getFirstIssueStep(application);

  const renderStatusIcon = () => {
    if (status === 'APPROVED') return <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />;
    if (status === 'PENDING_REVIEW') return <Clock className="h-7 w-7 text-amber-600 dark:text-amber-400" />;
    if (status === 'NEEDS_SUPPLEMENT') return <AlertCircle className="h-7 w-7 text-rose-600 dark:text-rose-400" />;
    if (status === 'REJECTED') return <XCircle className="h-7 w-7 text-rose-600 dark:text-rose-400" />;
    return <FileCheck2 className="h-7 w-7 text-slate-600 dark:text-slate-300" />;
  };

  const statusCardToneCls =
    status === 'APPROVED'
      ? 'border-emerald-200 bg-emerald-50/75 dark:border-emerald-800 dark:bg-emerald-950/40'
      : status === 'PENDING_REVIEW'
      ? 'border-amber-200 bg-amber-50/75 dark:border-amber-800 dark:bg-amber-950/35'
      : status === 'NEEDS_SUPPLEMENT' || status === 'REJECTED'
      ? 'border-rose-200 bg-rose-50/75 dark:border-rose-900 dark:bg-rose-950/40'
      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

  const renderDocStatusBadge = (docStatus: DocumentReviewStatus) => {
    if (docStatus === 'APPROVED') return <Badge tone="emerald">Đạt</Badge>;
    if (docStatus === 'NEEDS_SUPPLEMENT') return <Badge tone="rose">Cần bổ sung</Badge>;
    if (docStatus === 'DEFERRED') return <Badge tone="neutral">Bổ sung sau</Badge>;
    return <Badge tone="amber">Chờ xét</Badge>;
  };

  const partnerName = application
    ? application.data.partnerHtxId === PARTNER_SUPPORT_ID
      ? 'Chưa có, cần hỗ trợ'
      : partners.find((p) => p.id === application.data.partnerHtxId)?.shortName || 'HTX đối tác'
    : '—';

  const submittedDone = Boolean(application?.timestamps.submittedAt);
  const reviewingDone =
    status === 'PENDING_REVIEW' ||
    status === 'NEEDS_SUPPLEMENT' ||
    status === 'APPROVED' ||
    status === 'REJECTED';
  const decidedDone =
    status === 'NEEDS_SUPPLEMENT' || status === 'APPROVED' || status === 'REJECTED';

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại</span>
        </button>
        <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Hồ sơ của tôi
        </h1>
        <span className="w-14" aria-hidden="true" />
      </div>

      {/* Large Status Hero Card */}
      <div className={`rounded-2xl border p-4 shadow-xs ${statusCardToneCls}`}>
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/90 shadow-xs dark:bg-slate-900/90">
            {renderStatusIcon()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {statusMeta.title}
              </h2>
              {application && (
                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {application.id}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {statusMeta.subtitle}
            </p>
          </div>
        </div>

        {/* Status-specific CTA inside card */}
        {status === 'NOT_REGISTERED' && (
          <div className="mt-4">
            <Button variant="primary" size="md" fullWidth onClick={onStartNewRegistration}>
              Bắt đầu đăng ký làm tài xế
            </Button>
          </div>
        )}

        {status === 'DRAFT' && application && (
          <div className="mt-4">
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => onEditStep(application.currentStep || 1)}
            >
              Tiếp tục soạn hồ sơ (Bước {application.currentStep || 1}/6)
            </Button>
          </div>
        )}

        {status === 'NEEDS_SUPPLEMENT' && (
          <div className="mt-4 flex flex-col gap-2.5">
            {application?.reviewReason && (
              <div className="rounded-xl bg-white/90 p-3 text-xs text-rose-900 dark:bg-slate-900/90 dark:text-rose-200">
                <p className="font-bold">Lý do cần bổ sung:</p>
                <p className="mt-0.5 leading-relaxed">{application.reviewReason}</p>
              </div>
            )}
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => onEditStep(firstFixStep)}
            >
              Bổ sung hồ sơ ngay
            </Button>
          </div>
        )}

        {status === 'REJECTED' && (
          <div className="mt-4 flex flex-col gap-2.5">
            {application?.reviewReason && (
              <div className="rounded-xl bg-white/90 p-3 text-xs text-rose-900 dark:bg-slate-900/90 dark:text-rose-200">
                <p className="font-bold">Lý do từ chối:</p>
                <p className="mt-0.5 leading-relaxed">{application.reviewReason}</p>
              </div>
            )}
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => onEditStep(firstFixStep)}
            >
              Chỉnh sửa & Nộp lại
            </Button>
          </div>
        )}

        {status === 'APPROVED' && (
          <div className="mt-4 flex flex-col gap-2">
            <Button variant="primary" size="md" fullWidth onClick={onEnterDriverMode}>
              Chuyển sang Chế độ tài xế
            </Button>
            <Button variant="outline" size="sm" fullWidth onClick={onOpenApprovedGuide}>
              Xem hướng dẫn nhanh 3 bước
            </Button>
          </div>
        )}
      </div>

      {/* Review Timeline (Đã nộp -> Đang xét -> Có kết quả) */}
      {application && status !== 'NOT_REGISTERED' && (
        <Card padding="md">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Tiến trình xét duyệt
          </h3>

          <ol className="mt-3 space-y-3">
            <li className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  submittedDone
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                1
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">Đã nộp hồ sơ</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {submittedDone ? formatDateTime(application.timestamps.submittedAt) : 'Chưa gửi'}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  reviewingDone
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                2
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Đang xét duyệt
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {application.timestamps.reviewStartedAt
                    ? formatDateTime(application.timestamps.reviewStartedAt)
                    : 'Đang chờ tiếp nhận'}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  status === 'APPROVED'
                    ? 'bg-emerald-600 text-white'
                    : status === 'NEEDS_SUPPLEMENT' || status === 'REJECTED'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                3
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {status === 'APPROVED'
                    ? 'Có kết quả · Đã duyệt'
                    : status === 'NEEDS_SUPPLEMENT'
                    ? 'Có kết quả · Cần bổ sung'
                    : status === 'REJECTED'
                    ? 'Có kết quả · Bị từ chối'
                    : 'Có kết quả'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {decidedDone
                    ? `${formatDateTime(application.timestamps.decidedAt)}${
                        application.reviewedBy ? ` · ${application.reviewedBy}` : ''
                      }`
                    : 'Đang chờ quản trị viên duyệt'}
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-3.5 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>Thời gian xét duyệt dự kiến 1–2 ngày làm việc.</span>
          </div>
        </Card>
      )}

      {/* Document Checklist */}
      {application && application.documentReviews.length > 0 && (
        <Card padding="md">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Danh sách giấy tờ
            </h3>
            {issueDocs.length > 0 && (
              <Badge tone="rose">{issueDocs.length} mục cần sửa</Badge>
            )}
          </div>

          <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
            {application.documentReviews.map((item) => {
              const meta = DRIVER_DOCUMENT_META[item.key];
              const needsFix = item.status === 'NEEDS_SUPPLEMENT';
              return (
                <div key={item.key} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {needsFix ? (
                        <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                      )}
                      <span className="text-xs font-semibold leading-snug text-slate-900 dark:text-white">
                        {meta.label}
                      </span>
                    </div>
                    {renderDocStatusBadge(item.status)}
                  </div>
                  {item.note && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                      <span className="leading-relaxed">{item.note}</span>
                      <button
                        type="button"
                        onClick={() => onEditStep(meta.step)}
                        className="shrink-0 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                      >
                        Cập nhật
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Summary of submitted info (CCCD masked!) */}
      {application && status !== 'NOT_REGISTERED' && (
        <Card padding="md">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Thông tin đã đăng ký
          </h3>
          <dl className="mt-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Họ và tên</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {application.data.fullName || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Số CCCD</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {maskCccd(application.data.cccdNumber)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Dịch vụ</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {application.data.services
                  .map((s) => DRIVER_SERVICE_CHOICES.find((c) => c.id === s)?.label || s)
                  .join(', ') || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Phương tiện</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {application.data.vehicleBrandModel || '—'}{' '}
                {application.data.plateNumber ? `(${application.data.plateNumber})` : ''}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Đơn vị đối tác</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {partnerName}
              </dd>
            </div>
          </dl>
        </Card>
      )}

      {/* Debug Simulator for testing approval statuses */}
      <ApplicationApprovalDebugCard
        currentStatus={status}
        onSimulateStatus={onSimulateStatus}
      />
    </div>
  );
};
