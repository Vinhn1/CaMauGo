import React, { useId, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
} from '../../shared/driverApplication';

interface PhotoUploadFieldProps {
  label: string;
  required?: boolean;
  guide: string;
  value?: string;
  error?: string;
  reviewNote?: string;
  onChange: (dataUrl: string | undefined) => void;
}

/**
 * Đọc, kiểm tra độ phân giải/dung lượng và nén nhẹ ảnh upload để tránh nặng hoặc ảnh quá mờ.
 */
function processUploadedImage(file: File): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  return new Promise((resolve) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      resolve({
        ok: false,
        error: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WEBP.',
      });
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      resolve({
        ok: false,
        error: 'Ảnh vượt quá 5MB. Vui lòng chọn ảnh nhẹ hơn hoặc chụp lại.',
      });
      return;
    }
    if (file.size < 300) {
      resolve({
        ok: false,
        error: 'Tệp ảnh quá nhỏ hoặc bị lỗi, vui lòng chụp ảnh rõ nét hơn.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      resolve({ ok: false, error: 'Không thể đọc tệp ảnh. Vui lòng thử lại.' });
    };
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        resolve({ ok: false, error: 'Không thể đọc tệp ảnh.' });
        return;
      }

      const img = new Image();
      img.onerror = () => {
        resolve({ ok: false, error: 'Tệp tải lên không phải ảnh hợp lệ.' });
      };
      img.onload = () => {
        if (img.naturalWidth < 120 || img.naturalHeight < 120) {
          resolve({
            ok: false,
            error: 'Ảnh quá mờ hoặc độ phân giải quá thấp. Vui lòng chụp rõ hơn.',
          });
          return;
        }

        // Resize to max 1080px to keep upload lightweight while crisp
        const maxSide = 1080;
        let targetW = img.naturalWidth;
        let targetH = img.naturalHeight;
        if (targetW > maxSide || targetH > maxSide) {
          const ratio = Math.min(maxSide / targetW, maxSide / targetH);
          targetW = Math.round(targetW * ratio);
          targetH = Math.round(targetH * ratio);
        }

        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: true, dataUrl: rawUrl });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outputMime = file.type === 'image/png' && file.size < 300_000 ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(outputMime, 0.82);
          resolve({ ok: true, dataUrl: compressed });
        } catch {
          resolve({ ok: true, dataUrl: rawUrl });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const PhotoUploadField: React.FC<PhotoUploadFieldProps> = ({
  label,
  required = false,
  guide,
  value,
  error,
  reviewNote,
  onChange,
}) => {
  const inputId = useId();
  const [localError, setLocalError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    setProcessing(true);
    try {
      const res = await processUploadedImage(file);
      if (!res.ok || !res.dataUrl) {
        setLocalError(res.error || 'Ảnh chưa đạt yêu cầu.');
      } else {
        onChange(res.dataUrl);
      }
    } finally {
      setProcessing(false);
    }
  };

  const displayError = localError || error;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {label}
          {required && <span className="ml-0.5 text-rose-600 dark:text-rose-400">*</span>}
        </span>
        {value && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Đã tải ảnh
          </span>
        )}
      </div>

      {reviewNote && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          Cần bổ sung: {reviewNote}
        </p>
      )}

      {value ? (
        <div
          className={`overflow-hidden rounded-2xl border bg-white dark:bg-slate-900 ${
            displayError
              ? 'border-rose-400 dark:border-rose-700'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="relative h-40 w-full bg-slate-100 dark:bg-slate-800">
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-2.5 dark:border-slate-800">
            <label
              htmlFor={inputId}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{processing ? 'Đang xử lý...' : 'Chụp / chọn lại'}</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onChange(undefined);
              }}
              aria-label={`Xóa ${label}`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={`group relative flex min-h-[124px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
            displayError
              ? 'border-rose-400 bg-rose-50/40 dark:border-rose-700 dark:bg-rose-950/20'
              : 'border-slate-300 bg-slate-50/80 hover:border-emerald-600 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30'
          }`}
        >
          {/* Khung góc hướng dẫn chụp */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 rounded-tl border-t-2 border-l-2 border-emerald-600/50 dark:border-emerald-400/50"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 rounded-tr border-t-2 border-r-2 border-emerald-600/50 dark:border-emerald-400/50"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 rounded-bl border-b-2 border-l-2 border-emerald-600/50 dark:border-emerald-400/50"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-br border-b-2 border-r-2 border-emerald-600/50 dark:border-emerald-400/50"
          />

          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 group-hover:scale-105 transition-transform dark:bg-emerald-950 dark:text-emerald-300">
            <Camera className="h-5 w-5" />
          </div>
          <span className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
            {processing ? 'Đang kiểm tra ảnh...' : 'Chạm để chụp hoặc tải ảnh lên'}
          </span>
          <span className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {guide}
          </span>
        </label>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={`Tải ảnh ${label}`}
        onChange={handleFileChange}
      />

      {displayError && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
};
