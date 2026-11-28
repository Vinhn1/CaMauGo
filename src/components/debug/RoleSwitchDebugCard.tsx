import React from 'react';
import { Car, FlaskConical, User } from 'lucide-react';
import { ENABLE_ROLE_SWITCH_DEBUG } from '../../config/debugFlags';
import { Card } from '../ui';

export type AppRole = 'passenger' | 'driver';

interface RoleSwitchDebugCardProps {
  currentRole: AppRole;
  onSwitchRole?: (nextRole: AppRole) => void;
}

export const RoleSwitchDebugCard: React.FC<RoleSwitchDebugCardProps> = ({
  currentRole,
  onSwitchRole,
}) => {
  if (!ENABLE_ROLE_SWITCH_DEBUG || !onSwitchRole) {
    return null;
  }

  return (
    <Card
      padding="sm"
      className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <FlaskConical className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Chuyển vai trò (thử nghiệm)
          </span>
        </div>

        <div
          role="group"
          aria-label="Chọn vai trò thử nghiệm"
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-amber-200/70 dark:bg-slate-900 dark:border-amber-900/60"
        >
          <button
            type="button"
            onClick={() => {
              if (currentRole !== 'passenger') onSwitchRole('passenger');
            }}
            aria-pressed={currentRole === 'passenger'}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentRole === 'passenger'
                ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span>Hành khách</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentRole !== 'driver') onSwitchRole('driver');
            }}
            aria-pressed={currentRole === 'driver'}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentRole === 'driver'
                ? 'bg-slate-900 text-amber-300 shadow-xs dark:bg-amber-500 dark:text-slate-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Car className="h-3.5 w-3.5" />
            <span>Tài xế</span>
          </button>
        </div>
      </div>
    </Card>
  );
};
