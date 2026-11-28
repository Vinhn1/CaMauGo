import React from 'react';
import { Bell, Moon, Sun } from 'lucide-react';

interface TopActionPairProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  tone?: 'on-dark' | 'on-light';
}

export const TopActionPair: React.FC<TopActionPairProps> = ({
  darkMode,
  onToggleDarkMode,
  unreadCount,
  onOpenNotifications,
  tone = 'on-light',
}) => {
  const btnCls =
    tone === 'on-dark'
      ? 'bg-white/15 text-white border border-white/20 hover:bg-white/25 backdrop-blur-xs'
      : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700';

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onToggleDarkMode}
        aria-label={darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
        className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${btnCls}`}
      >
        {darkMode ? (
          <Sun className="h-[18px] w-[18px] text-amber-300" />
        ) : (
          <Moon className="h-[18px] w-[18px]" />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenNotifications}
        aria-label="Mở thông báo"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${btnCls}`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-900 tabular-nums"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
};
