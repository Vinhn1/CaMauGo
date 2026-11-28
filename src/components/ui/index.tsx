import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

// 1. Button
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...props
}) => {
  const variantCls: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-xs',
    accent:
      'bg-amber-500 text-slate-950 hover:bg-amber-400 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 font-bold shadow-xs',
    secondary:
      'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
    outline:
      'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500',
    ghost:
      'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
  };

  const sizeCls: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[38px] px-3 py-1.5 text-xs rounded-lg',
    md: 'min-h-[44px] px-4 py-2 text-sm rounded-xl',
    lg: 'min-h-[52px] px-5 py-2.5 text-base rounded-xl',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50 whitespace-nowrap ${
        variantCls[variant]
      } ${sizeCls[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
};

// 2. Input
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  className = '',
  id,
  ...props
}) => {
  const inputEl = (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
          {leftIcon}
        </span>
      )}
      <input
        id={id}
        {...props}
        className={`min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 ${
          leftIcon ? 'pl-9' : ''
        } ${error ? 'border-rose-500' : ''} ${className}`}
      />
    </div>
  );

  if (!label) return inputEl;
  return (
    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
      <span className="mb-1 block">{label}</span>
      {inputEl}
      {error && <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">{error}</span>}
    </label>
  );
};

// 3. Card
export interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({ children, className = '', padding = 'md' }) => {
  const padMap = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-5',
  };
  return (
    <div
      className={`rounded-2xl border border-slate-100 bg-white shadow-xs dark:border-slate-800/80 dark:bg-slate-900 ${padMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

// 4. BottomSheet (Interactive Snap Handle)
export interface BottomSheetProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  title,
  subtitle,
  children,
  defaultExpanded = true,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div
      data-testid="booking-bottom-sheet"
      className="rounded-t-3xl lg:rounded-2xl border border-slate-200 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900"
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        aria-label={expanded ? 'Thu gọn bảng đặt xe' : 'Mở rộng bảng đặt xe'}
        className="flex w-full flex-col items-center border-b border-slate-100 px-4 pt-2.5 pb-2 text-left dark:border-slate-800"
      >
        <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        {(title || subtitle) && (
          <div className="mt-2 flex w-full items-center justify-between gap-2">
            <div className="min-w-0">
              {title && (
                <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {title}
                </p>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
              )}
            </div>
            <span className="shrink-0 text-slate-400 dark:text-slate-500">
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </span>
          </div>
        )}
      </button>
      {expanded && <div className="p-4">{children}</div>}
    </div>
  );
};

// 5. Chip (Interactive Filter / Quick-Select Button)
export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export const Chip: React.FC<ChipProps> = ({ active = false, className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
      active
        ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-600 hover:bg-emerald-50/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500'
    } ${className}`}
  >
    {children}
  </button>
);

// 6. Tab (Segmented Tab Switcher)
export interface TabItem<T extends string> {
  id: T;
  label: string;
}

export function Tab<T extends string>({
  items,
  value,
  onChange,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div
      className="grid gap-1 rounded-xl bg-slate-200/75 p-1 dark:bg-slate-800"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`min-h-[40px] rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap truncate ${
              active
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

// 7. Badge (Semantic Status & Yellow Commercial Plate)
export interface BadgeProps {
  tone?: 'emerald' | 'amber' | 'rose' | 'neutral' | 'plate';
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', children, className = '' }) => {
  const toneCls: Record<NonNullable<BadgeProps['tone']>, string> = {
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    plate: 'bg-amber-300 text-slate-950 border-amber-500/80 font-mono font-bold',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${toneCls[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

// 8. Avatar
export const Avatar: React.FC<{
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ src, name, size = 'md' }) => {
  const sizeCls = size === 'sm' ? 'h-9 w-9 text-xs' : size === 'lg' ? 'h-14 w-14 text-base' : 'h-12 w-12 text-sm';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  if (!src) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-display font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 ${sizeCls}`}
      >
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      className={`shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700 ${sizeCls}`}
    />
  );
};

// 9. QuickActionTile (4x2 Grid Item)
export const QuickActionTile: React.FC<{
  label: string;
  icon: React.ReactNode;
  accent?: 'emerald' | 'amber' | 'sky' | 'slate';
  highlighted?: boolean;
  badgeText?: string;
  badgeTone?: 'emerald' | 'amber' | 'rose' | 'neutral';
  showRedDot?: boolean;
  onClick: () => void;
}> = ({
  label,
  icon,
  accent = 'emerald',
  highlighted = false,
  badgeText,
  badgeTone = 'emerald',
  showRedDot = false,
  onClick,
}) => {
  const bgMap = {
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  };
  const badgeToneMap = {
    emerald: 'text-emerald-700 dark:text-emerald-300',
    amber: 'text-amber-700 dark:text-amber-300',
    rose: 'text-rose-600 dark:text-rose-400',
    neutral: 'text-slate-500 dark:text-slate-400',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-100 bg-white px-1 py-2 text-center shadow-xs transition-all hover:border-emerald-200 hover:bg-emerald-50/30 active:scale-[0.98] dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-emerald-700 dark:hover:bg-slate-800/70"
    >
      {showRedDot && (
        <span
          aria-label="Cần bổ sung"
          className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"
        />
      )}
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${bgMap[accent]}`}
      >
        {icon}
      </div>
      <span className="max-w-full text-[11px] font-semibold leading-tight tracking-tight text-slate-800 dark:text-slate-100">
        {label}
      </span>
      {badgeText && (
        <span
          className={`max-w-full truncate text-[10px] font-bold leading-none ${badgeToneMap[badgeTone]}`}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
};

// 10. RideCard (Service Selection or Activity Item)
export const RideCard: React.FC<{
  title: string;
  subtitle: string;
  rightTitle: string;
  metaText: string;
  selected?: boolean;
  icon?: React.ReactNode;
  onClick?: () => void;
}> = ({ title, subtitle, rightTitle, metaText, selected = false, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
      selected
        ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
    }`}
  >
    <div className="flex items-center gap-3 min-w-0">
      {icon && (
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            selected
              ? 'bg-emerald-700 text-white dark:bg-emerald-600'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
          {title}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
      </div>
    </div>
    <div className="shrink-0 text-right">
      <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
        {rightTitle}
      </p>
      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">{metaText}</p>
    </div>
  </button>
);
