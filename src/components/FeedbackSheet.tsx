import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, ClipboardList, ImagePlus, Star, X } from 'lucide-react';
import {
  buildSurveyAnswerList,
  getSurveyQuestionsForRole,
  validateSurveyResponses,
} from '../shared/feedbackSurvey';
import type { FeedbackTopic } from '../shared/types';
import { Button } from './ui';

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
  const questions = useMemo(() => getSurveyQuestionsForRole(actorRole), [actorRole]);

  const [stars, setStars] = useState(5);
  const [responses, setResponses] = useState<Record<string, string[]>>({});
  const [missingIds, setMissingIds] = useState<string[]>([]);
  const [otherComment, setOtherComment] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCount, setSubmittedCount] = useState<number>(0);
  const [submittedDone, setSubmittedDone] = useState(false);

  // Reset form selections whenever role changes so Passenger/Driver surveys never bleed into each other
  useEffect(() => {
    setResponses({});
    setMissingIds([]);
    setError(null);
  }, [actorRole]);

  if (!open) return null;

  const answeredQuestionsCount =
    1 + questions.filter((q) => (responses[q.id]?.length ?? 0) > 0).length;
  const totalQuestionCards = 1 + questions.length;

  const selectSingleOption = (questionId: string, option: string) => {
    setResponses((prev) => ({ ...prev, [questionId]: [option] }));
    setMissingIds((prev) => prev.filter((id) => id !== questionId));
    setError(null);
  };

  const toggleMultiOption = (questionId: string, option: string) => {
    setResponses((prev) => {
      const current = prev[questionId] ?? [];
      const exists = current.includes(option);
      const next = exists ? current.filter((o) => o !== option) : [...current, option];
      return { ...prev, [questionId]: next };
    });
    setMissingIds((prev) => prev.filter((id) => id !== questionId));
    setError(null);
  };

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
    setMissingIds([]);
    setResponses({});
    setOtherComment('');
    setScreenshotUrl(undefined);
    setStars(5);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateSurveyResponses(actorRole, responses);
    if (!validation.valid) {
      setMissingIds(validation.missingQuestionIds);
      setError(validation.firstErrorMessage);
      return;
    }

    if (otherComment.trim().length > 500) {
      setError('Ý kiến góp ý khác tối đa 500 ký tự.');
      return;
    }

    const surveyAnswers = buildSurveyAnswerList(actorRole, responses);
    const derivedTopic: FeedbackTopic =
      actorRole === 'DRIVER' ? 'Tính năng' : 'Giao diện';

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stars,
          topic: derivedTopic,
          content: otherComment.trim(),
          surveyAnswers,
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
      setSubmittedCount(surveyAnswers.length);
      setSubmittedDone(true);
      await onSubmitted({ stars, topic: derivedTopic });
    } catch {
      setError('Không thể kết nối máy chủ, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Khảo sát góp ý và đánh giá ứng dụng"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-[#F8FAFC] shadow-2xl dark:bg-slate-950 sm:rounded-3xl"
      >
        {/* Top Sheet Bar */}
        <div className="flex flex-col items-center border-b border-slate-200/80 bg-white px-4 pt-2.5 pb-3 dark:border-slate-800 dark:bg-slate-900">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />
          <div className="mt-2 flex w-full items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                Góp ý & Đánh giá ứng dụng
              </h2>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {actorRole === 'DRIVER'
                  ? 'Phiếu khảo sát dành cho Tài xế'
                  : 'Phiếu khảo sát dành cho Hành khách'}{' '}
                · {answeredQuestionsCount}/{totalQuestionCards} câu
              </p>
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Đóng góp ý"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {submittedDone ? (
          <div className="flex flex-col items-center bg-white px-6 py-8 text-center dark:bg-slate-900">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              Cảm ơn bạn đã gửi phiếu khảo sát!
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              CaMauGo đã ghi nhận đánh giá {stars} sao cùng {submittedCount} câu trả lời khảo sát
              {otherComment.trim() ? ' và ý kiến góp ý riêng của bạn.' : '.'}
            </p>
            <Button fullWidth className="mt-6" onClick={resetAndClose}>
              Đóng
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 py-4">
            <div className="flex flex-col gap-3.5 pb-2">
              {/* Google Form-style Header Intro Card */}
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 border-t-4 border-t-emerald-700 bg-white p-4 shadow-xs dark:border-slate-800 dark:border-t-emerald-500 dark:bg-slate-900">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <ClipboardList className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {actorRole === 'DRIVER'
                        ? 'Khảo sát trải nghiệm Tài xế CaMauGo'
                        : 'Khảo sát trải nghiệm Hành khách CaMauGo'}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Mất chưa tới 1 phút. Chọn đáp án phù hợp hoặc nhập thêm ý kiến bên dưới để chúng tôi cải thiện ứng dụng.
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      * Biểu thị câu hỏi bắt buộc
                    </p>
                  </div>
                </div>
              </div>

              {/* Question 1: Overall Star Satisfaction */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  1. Mức độ hài lòng chung của bạn về CaMauGo <span className="text-rose-600">*</span>
                </p>
                <div className="mt-3 flex items-center gap-1.5">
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
                </div>
                <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {stars}/5 sao · {STAR_LABELS[stars]}
                </p>
              </div>

              {/* Questions 2..5: Role-specific Google Form Radio & Checkbox Cards */}
              {questions.map((q, index) => {
                const selected = responses[q.id] ?? [];
                const isMissing = missingIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors dark:bg-slate-900 ${
                      isMissing
                        ? 'border-rose-400 ring-1 ring-rose-300/60 dark:border-rose-600'
                        : 'border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold leading-snug text-slate-900 dark:text-white">
                      {index + 2}. {q.title}{' '}
                      {q.required && <span className="text-rose-600">*</span>}
                    </p>
                    {q.subtitle && (
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {q.subtitle}
                      </p>
                    )}

                    <div className="mt-3 flex flex-col gap-2">
                      {q.options.map((opt) => {
                        const checked = selected.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            role={q.type === 'single' ? 'radio' : 'checkbox'}
                            aria-checked={checked}
                            onClick={() =>
                              q.type === 'single'
                                ? selectSingleOption(q.id, opt)
                                : toggleMultiOption(q.id, opt)
                            }
                            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                              checked
                                ? 'border-emerald-700 bg-emerald-50/75 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/45 dark:text-emerald-100'
                                : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-emerald-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200'
                            }`}
                          >
                            {q.type === 'single' ? (
                              <span
                                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                                  checked
                                    ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-500'
                                    : 'border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-900'
                                }`}
                              >
                                {checked && <span className="h-2 w-2 rounded-full bg-white" />}
                              </span>
                            ) : (
                              <span
                                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border ${
                                  checked
                                    ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500'
                                    : 'border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-900'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            )}
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {isMissing && (
                      <p className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400" role="alert">
                        Vui lòng chọn 1 đáp án cho câu hỏi này.
                      </p>
                    )}
                  </div>
                );
              })}

              {/* Question 6: Free-text "Ý kiến góp ý khác" + Optional Screenshot */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="cmg-feedback-other"
                    className="text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {questions.length + 2}. Ý kiến góp ý khác (không bắt buộc)
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {otherComment.length}/500
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Nhập thêm đề xuất, lỗi gặp phải hoặc góp ý riêng của bạn
                </p>
                <textarea
                  id="cmg-feedback-other"
                  rows={3}
                  maxLength={500}
                  value={otherComment}
                  onChange={(e) => setOtherComment(e.target.value)}
                  placeholder="Nhập ý kiến góp ý khác tại đây..."
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
                />

                <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Đính kèm ảnh màn hình (tùy chọn)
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
                    <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                      <img
                        src={screenshotUrl}
                        alt="Ảnh đính kèm góp ý"
                        className="max-h-32 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <label className="mt-1.5 flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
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
              </div>

              {error && (
                <p className="px-1 text-xs font-semibold text-rose-600 dark:text-rose-400" role="alert">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" fullWidth disabled={submitting}>
                {submitting ? 'Đang gửi phiếu góp ý...' : 'Gửi khảo sát & góp ý'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
