import React, { useState } from 'react';
import { CheckCircle2, ImagePlus, Star, X } from 'lucide-react';
import { FEEDBACK_TOPICS } from '../shared/services';
import type { FeedbackTopic } from '../shared/types';
import { Button, Chip } from './ui';

interface FeedbackSheetProps {
  open: boolean;
  actorRole: 'PASSENGER' | 'DRIVER';
  actorName: string;
  onClose: () => void;
  onSubmitted: (payload: { stars: number; topic: FeedbackTopic }) => Promise<void> | void;
}

const STAR_LABELS: Record<number, string> = {
  1: 'Cần cải thiện nhiều',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Rất hài lòng',
};

export const FeedbackSheet: React.FC<FeedbackSheetProps> = ({
  open,
  actorRole,
  actorName,
  onClose,
  onSubmitted,
}) => {
  const [stars, setStars] = useState(5);
  const [topic, setTopic] = useState<FeedbackTopic>('Giao diện');
  const [content, setContent] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedDone, setSubmittedDone] = useState(false);

  if (!open) return null;

  const handleFileChange = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetAndClose = () => {
    setSubmittedDone(false);
    setError(null);
    setContent('');
    setScreenshotUrl(undefined);
    setStars(5);
    setTopic('Giao diện');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (content.trim().length > 500) {
      setError('Nội dung góp ý tối đa 500 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stars,
          topic,
          content: content.trim(),
          screenshotUrl,
          actorRole,
          actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể gửi góp ý, vui lòng thử lại.');
        return;
      }
      setSubmittedDone(true);
      await onSubmitted({ stars, topic });
    } catch {
      setError('Không thể kết nối máy chủ, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Góp ý và đánh giá ứng dụng"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl"
      >
        <div className="flex flex-col items-center border-b border-slate-100 px-4 pt-2.5 pb-3 dark:border-slate-800">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />
          <div className="mt-2 flex w-full items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Góp ý & Đánh giá ứng dụng
            </h2>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Đóng góp ý"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {submittedDone ? (
          <div className="flex flex-col items-center px-6 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              Cảm ơn bạn đã góp ý!
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Đánh giá {stars} sao ({topic}) của bạn đã được ghi nhận để cải thiện CaMauGo ngày càng tốt hơn.
            </p>
            <Button fullWidth className="mt-6" onClick={resetAndClose}>
              Đóng
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 py-4">
            <div className="flex flex-col gap-4">
              {/* 1-5 Star Selector */}
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Mức độ hài lòng của bạn
                </p>
                <div className="mt-2 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((val) => {
                    const active = val <= stars;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStars(val)}
                        aria-label={`Đánh giá ${val} sao`}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform active:scale-95 ${
                          active
                            ? 'bg-amber-50 text-amber-500 scale-105 dark:bg-amber-950/50'
                            : 'bg-slate-100 text-slate-300 dark:bg-slate-800 dark:text-slate-600'
                        }`}
                      >
                        <Star className={`h-6 w-6 ${active ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    );
                  })}
                  <span className="ml-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {STAR_LABELS[stars]}
                  </span>
                </div>
              </div>

              {/* Topic Chips */}
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Chủ đề góp ý
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FEEDBACK_TOPICS.map((item) => (
                    <Chip
                      key={item}
                      active={topic === item}
                      onClick={() => setTopic(item)}
                    >
                      {item}
                    </Chip>
                  ))}
                </div>
              </div>

              {/* Content Textarea */}
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="cmg-feedback-content"
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Nội dung chi tiết
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {content.length}/500
                  </span>
                </div>
                <textarea
                  id="cmg-feedback-content"
                  rows={3}
                  maxLength={500}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Chia sẻ điều bạn thích hoặc điều cần cải thiện..."
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
                />
              </div>

              {/* Optional Screenshot */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Ảnh màn hình (không bắt buộc)
                  </span>
                  {screenshotUrl && (
                    <button
                      type="button"
                      onClick={() => setScreenshotUrl(undefined)}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400"
                    >
                      Xóa ảnh
                    </button>
                  )}
                </div>

                {screenshotUrl ? (
                  <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                    <img
                      src={screenshotUrl}
                      alt="Ảnh đính kèm góp ý"
                      className="max-h-36 w-full object-cover"
                    />
                  </div>
                ) : (
                  <label className="mt-1.5 flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                    <ImagePlus className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <span>Chọn ảnh từ thiết bị</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files)}
                    />
                  </label>
                )}
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" fullWidth disabled={submitting}>
                {submitting ? 'Đang gửi góp ý...' : 'Gửi góp ý'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
