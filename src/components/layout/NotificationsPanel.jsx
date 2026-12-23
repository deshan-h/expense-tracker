import { useEffect, useRef } from 'react';
import {
  Bell,
  X,
  CheckCheck,
  Trash2,
  RotateCw,
  CalendarCheck2,
  TrendingUp,
  BellRing,
  Info,
} from 'lucide-react';
import { NotificationItem } from '../ui/NotificationItem';
import { cn } from '../../lib/utils';

const KIND_STYLES = {
  cycle: {
    icon: RotateCw,
    wrap: 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400',
    action: 'text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/25',
  },
  schedule: {
    icon: CalendarCheck2,
    wrap: 'bg-cyan-500/15 border-cyan-500/25 text-cyan-300',
    action: 'text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/25',
  },
  pos: {
    icon: TrendingUp,
    wrap: 'bg-violet-500/15 border-violet-500/25 text-violet-300',
    action: 'text-violet-200 bg-violet-500/10 hover:bg-violet-500/20 border-violet-500/25',
  },
  warning: {
    icon: BellRing,
    wrap: 'bg-amber-500/15 border-amber-500/25 text-amber-300',
    action: 'text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/25',
  },
  info: {
    icon: Info,
    wrap: 'bg-blue-500/15 border-blue-500/25 text-blue-400',
    action: 'text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/25',
  },
};

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  return `${diffDay}d ago`;
}

export function NotificationsPanel({
  isOpen,
  onClose,
  pendingAskSchedules = [],
  skipSchedule,
  approveSchedule,
  notifications = [],
  unreadCount = 0,
  onMarkAsRead,
  onMarkAllRead,
  onDismiss,
  onClearAll,
  onOpenAddModal,
  onQuickAddTemplate,
  onSelectTab,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        // Ignore click directly on the bell button (it toggles itself)
        if (e.target.closest?.('[aria-label="Notifications"]')) return;
        onClose();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasPending = pendingAskSchedules.length > 0;
  const hasAlerts = notifications.length > 0;

  const handleAction = (item) => {
    onMarkAsRead?.(item.id);
    if (item.actionType === 'open_add') {
      onOpenAddModal?.();
    } else if (item.actionType === 'quick_template' && item.actionPayload) {
      onQuickAddTemplate?.(item.actionPayload);
    } else if (item.actionType === 'tab' && item.actionPayload) {
      onSelectTab?.(item.actionPayload);
    }
    onClose();
  };

  return (
    <div
      ref={panelRef}
      className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-[70px] sm:top-full sm:mt-2 z-[100] bg-[#111622] border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/65 sm:w-[400px] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 bg-[#161B26] rounded-xl border border-white/[0.06] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#3B82F6]/20 text-[#93C5FD] tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#64748B] truncate">
              Cycles, auto-pay, POS sync &amp; reminders
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              title="Mark all as read"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
            </button>
          )}
          {hasAlerts && (
            <button
              type="button"
              onClick={onClearAll}
              title="Clear all alerts"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F43F5E] hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3 overflow-y-auto custom-scrollbar space-y-3 max-h-[68vh]">
        {/* Section 1: Pending Schedule Approvals */}
        {hasPending && (
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] px-1">
              Action Required ({pendingAskSchedules.length})
            </p>
            {pendingAskSchedules.map((schedule) => (
              <NotificationItem
                key={schedule.id}
                schedule={schedule}
                skipSchedule={skipSchedule}
                approveSchedule={approveSchedule}
              />
            ))}
          </div>
        )}

        {/* Section 2: Recent Alerts */}
        {hasAlerts && (
          <div className="space-y-1.5">
            {hasPending && (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] px-1 pt-1">
                Recent Alerts ({notifications.length})
              </p>
            )}
            {notifications.map((item) => {
              const style = KIND_STYLES[item.kind] || KIND_STYLES.info;
              const Icon = style.icon;
              return (
                <div
                  key={item.id}
                  onClick={() => !item.read && onMarkAsRead?.(item.id)}
                  className={cn(
                    'group relative rounded-xl border p-3 flex items-start gap-3 transition-colors',
                    item.read
                      ? 'bg-[#161B26]/55 border-white/[0.05] hover:border-white/[0.1]'
                      : 'bg-[#161B26] border-white/[0.1] hover:border-white/[0.16] cursor-pointer'
                  )}
                >
                  <div
                    className={cn(
                      'w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5',
                      style.wrap
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          'text-xs font-semibold leading-snug truncate',
                          item.read ? 'text-[#CBD5E1]' : 'text-[#F8FAFC]'
                        )}
                      >
                        {item.title}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!item.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
                        )}
                        <span className="text-[10px] text-[#64748B] tabular-nums whitespace-nowrap">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#94A3B8] leading-relaxed mt-0.5 tabular-nums">
                      {item.message}
                    </p>

                    {item.actionLabel && item.actionType && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAction(item);
                        }}
                        className={cn(
                          'mt-2 h-6 px-2.5 rounded-md border text-[10.5px] font-semibold inline-flex items-center transition-colors cursor-pointer',
                          style.action
                        )}
                      >
                        {item.actionLabel}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismiss?.(item.id);
                    }}
                    title="Dismiss"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-all shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {!hasPending && !hasAlerts && (
          <div className="text-center py-10 text-[#64748B] bg-[#161B26]/50 rounded-xl border border-white/[0.05]">
            <Bell className="w-6 h-6 mx-auto mb-2 opacity-40" />
            <p className="text-xs font-medium text-[#94A3B8]">All caught up</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Cycle alerts, auto-pay, POS sync &amp; reminders will appear here
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsPanel;
