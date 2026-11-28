import React from 'react';
import { Bell, Car, CheckCheck, ShieldCheck, Star, X } from 'lucide-react';
import type { AppNotification } from '../shared/types';
import { Button } from './ui';

interface NotificationSheetProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
}

export const NotificationSheet: React.FC<NotificationSheetProps> = ({
  open,
  notifications,
  onClose,
  onMarkAllRead,
  onMarkOneRead,
}) => {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const renderIcon = (category: AppNotification['category']) => {
    if (category === 'trip') {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <Car className="h-4 w-4" />
        </div>
      );
    }
    if (category === 'driver_app') {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4" />
        </div>
      );
    }
    if (category === 'feedback') {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
          <Star className="h-4 w-4" />
        </div>
      );
    }
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
        <Bell className="h-4 w-4" />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thông báo CaMauGo"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[82vh] w-full max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl"
      >
        <div className="flex flex-col items-center border-b border-slate-100 px-4 pt-2.5 pb-3 dark:border-slate-800">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />
          <div className="mt-2 flex w-full items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Thông báo
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Đánh dấu đã đọc tất cả</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng thông báo"
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                <Bell className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Chưa có thông báo
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onMarkOneRead(item.id)}
                  className={`flex w-full items-start gap-3 py-3 text-left transition-colors ${
                    !item.read ? 'opacity-100' : 'opacity-75'
                  }`}
                >
                  {renderIcon(item.category)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                        {new Date(item.createdAt).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                  {!item.read && (
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <Button variant="secondary" fullWidth onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
};
