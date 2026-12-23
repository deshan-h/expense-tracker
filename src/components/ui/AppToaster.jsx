import toast, { Toaster, resolveValue } from 'react-hot-toast';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  X,
  RotateCw,
  CalendarCheck2,
  TrendingUp,
  BellRing,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    iconWrap: 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400',
    accent: 'bg-emerald-500',
    action: 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/25',
  },
  error: {
    icon: AlertCircle,
    iconWrap: 'bg-rose-500/15 border-rose-500/25 text-rose-400',
    accent: 'bg-rose-500',
    action: 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/25',
  },
  loading: {
    icon: Loader2,
    iconWrap: 'bg-blue-500/15 border-blue-500/25 text-blue-400',
    accent: 'bg-blue-500',
    action: 'bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border-blue-500/25',
  },
  info: {
    icon: Info,
    iconWrap: 'bg-blue-500/15 border-blue-500/25 text-blue-400',
    accent: 'bg-blue-500',
    action: 'bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border-blue-500/25',
  },
  warning: {
    icon: BellRing,
    iconWrap: 'bg-amber-500/15 border-amber-500/25 text-amber-300',
    accent: 'bg-amber-500',
    action: 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-500/25',
  },
  cycle: {
    icon: RotateCw,
    iconWrap: 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400',
    accent: 'bg-emerald-500',
    action: 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/25',
  },
  schedule: {
    icon: CalendarCheck2,
    iconWrap: 'bg-cyan-500/15 border-cyan-500/25 text-cyan-300',
    accent: 'bg-cyan-500',
    action: 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-500/25',
  },
  pos: {
    icon: TrendingUp,
    iconWrap: 'bg-violet-500/15 border-violet-500/25 text-violet-300',
    accent: 'bg-violet-500',
    action: 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border-violet-500/25',
  },
};

/**
 * Show a rich Dark SaaS toast notification with optional action button.
 */
export function showAppToast({
  type = 'info',
  title,
  message,
  actionLabel,
  onAction,
  duration = 5500,
  id,
}) {
  const tone = TONE_MAP[type] || TONE_MAP.info;
  const Icon = tone.icon;

  return toast.custom(
    (t) => (
      <div
        className={cn(
          'relative w-[calc(100vw-2rem)] sm:w-[360px] bg-[#111622] border border-white/[0.1] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden transition-all duration-200',
          t.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95'
        )}
      >
        <div className={cn('absolute left-0 top-0 bottom-0 w-[3px]', tone.accent)} />
        <div className="p-3.5 pl-4 flex items-start gap-3">
          <div
            className={cn(
              'w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5',
              tone.iconWrap
            )}
          >
            <Icon className={cn('w-4 h-4', type === 'loading' && 'animate-spin')} />
          </div>

          <div className="flex-1 min-w-0">
            {title && (
              <p className="text-[13px] font-semibold text-[#F8FAFC] leading-snug truncate">
                {title}
              </p>
            )}
            {message && (
              <p className="text-xs text-[#94A3B8] leading-relaxed mt-0.5 tabular-nums">
                {message}
              </p>
            )}
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={() => {
                  onAction();
                  toast.dismiss(t.id);
                }}
                className={cn(
                  'mt-2.5 h-7 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center transition-colors cursor-pointer',
                  tone.action
                )}
              >
                {actionLabel}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => toast.dismiss(t.id)}
            aria-label="Dismiss"
            className="p-1 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    ),
    { id, duration }
  );
}

/**
 * Custom global Toaster matching the flat Dark SaaS design system.
 * Renders both standard toast.success/error/loading and rich showAppToast cards.
 */
export function AppToaster({ position = 'top-right', topOffset = 72 }) {
  return (
    <Toaster
      position={position}
      gutter={10}
      containerStyle={{ top: topOffset, right: 16, left: 16 }}
      toastOptions={{
        duration: 3800,
        success: { duration: 3500 },
        error: { duration: 4800 },
      }}
    >
      {(t) => {
        if (t.type === 'custom') {
          return resolveValue(t.message, t);
        }

        const tone = TONE_MAP[t.type] || TONE_MAP.info;
        const Icon = tone.icon;

        return (
          <div
            className={cn(
              'relative max-w-[360px] w-fit bg-[#111622] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/55 overflow-hidden transition-all duration-200 flex items-center gap-2.5 pl-3.5 pr-2.5 py-2.5',
              t.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95'
            )}
          >
            <div className={cn('absolute left-0 top-0 bottom-0 w-[3px]', tone.accent)} />
            <div
              className={cn(
                'w-7 h-7 rounded-lg border flex items-center justify-center shrink-0',
                tone.iconWrap
              )}
            >
              <Icon className={cn('w-3.5 h-3.5', t.type === 'loading' && 'animate-spin')} />
            </div>

            <div className="text-[12.5px] font-medium text-[#F8FAFC] leading-snug pr-1 tabular-nums">
              {resolveValue(t.message, t)}
            </div>

            {t.type !== 'loading' && (
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                aria-label="Dismiss"
                className="p-1 rounded-md text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      }}
    </Toaster>
  );
}

export default AppToaster;
