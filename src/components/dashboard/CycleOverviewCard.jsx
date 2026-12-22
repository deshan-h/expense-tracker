import { useMemo } from 'react';
import { Bookmark, CheckCircle2, AlertTriangle, Plus } from 'lucide-react';
import { getCycleStatus } from '../../utils/cycle';
import Card from '../ui/Card';
import { cn } from '../../lib/utils';

export function CycleOverviewCard({
  templates = [],
  formatLKR,
  onQuickAdd,
  onManageTemplates,
  className,
}) {
  const { items, readyCount, activeCount, totalBreaks } = useMemo(() => {
    const tracked = (templates || [])
      .filter((tpl) => tpl.trackCycle)
      .map((tpl) => ({
        ...tpl,
        status: getCycleStatus(tpl),
      }))
      .sort((a, b) => {
        // Ready items first, then closest due date
        if (a.status.isGoalReached !== b.status.isGoalReached) {
          return a.status.isGoalReached ? -1 : 1;
        }
        return a.status.daysLeft - b.status.daysLeft;
      });

    return {
      items: tracked,
      readyCount: tracked.filter((i) => i.status.isGoalReached).length,
      activeCount: tracked.filter((i) => !i.status.isGoalReached).length,
      totalBreaks: tracked.reduce((sum, i) => sum + (i.status.breakCount || 0), 0),
    };
  }, [templates]);

  return (
    <Card
      className={cn('flex flex-col', className)}
      title="Spending Cycles"
      subtitle="Track renewal windows & discipline"
      actions={
        onManageTemplates && (
          <button
            type="button"
            onClick={onManageTemplates}
            className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] transition-colors cursor-pointer"
          >
            Manage
          </button>
        )
      }
      bodyClassName="flex-1 flex flex-col gap-4 pt-0"
    >
      {/* Compact 3-Stat Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#161B26] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] text-[#94A3B8] block">Ready Now</span>
          <span className="text-lg font-semibold text-[#10B981] tabular-nums mt-0.5 block">
            {readyCount}
          </span>
        </div>
        <div className="bg-[#161B26] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] text-[#94A3B8] block">Active</span>
          <span className="text-lg font-semibold text-[#F8FAFC] tabular-nums mt-0.5 block">
            {activeCount}
          </span>
        </div>
        <div className="bg-[#161B26] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[11px] text-[#94A3B8] block">Breaks</span>
          <span
            className={cn(
              'text-lg font-semibold tabular-nums mt-0.5 block',
              totalBreaks > 0 ? 'text-[#F43F5E]' : 'text-[#10B981]'
            )}
          >
            {totalBreaks}
          </span>
        </div>
      </div>

      {/* Tracked Cycles List */}
      {items.length === 0 ? (
        <div className="flex-1 py-8 text-center rounded-xl border border-dashed border-white/[0.08] flex flex-col items-center justify-center gap-2">
          <Bookmark className="w-5 h-5 text-[#64748B]" />
          <p className="text-xs font-medium text-[#94A3B8]">No cycle-tracked templates yet</p>
          <p className="text-[11px] text-[#64748B] max-w-[220px]">
            Enable cycle tracking in Settings → Templates to monitor spending discipline.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
          {items.map((item) => {
            const st = item.status;
            const isReady = st.isGoalReached;
            const breaks = st.breakCount || 0;

            return (
              <div
                key={item.id}
                className={cn(
                  'rounded-xl p-3 border transition-colors flex flex-col gap-2',
                  isReady
                    ? 'bg-[#10B981]/8 border-[#10B981]/25'
                    : 'bg-[#161B26]/70 border-white/[0.06]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isReady ? (
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F8FAFC] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#64748B] tabular-nums truncate">
                        {item.amount ? `Rs. ${formatLKR(item.amount)} · ` : ''}
                        Next: {st.nextDueDateStr}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {breaks > 0 && (
                      <span
                        className="text-[10px] font-medium text-[#F43F5E] bg-[#F43F5E]/12 border border-[#F43F5E]/25 px-1.5 py-0.5 rounded-md tabular-nums inline-flex items-center gap-1"
                        title={`${breaks} early cycle break${breaks === 1 ? '' : 's'}`}
                      >
                        <AlertTriangle className="w-2.5 h-2.5" />
                        {breaks}
                      </span>
                    )}
                    {onQuickAdd && (
                      <button
                        type="button"
                        onClick={() => onQuickAdd(item)}
                        title={isReady ? 'Spend now' : 'Log expense'}
                        className={cn(
                          'h-6 px-2 rounded-md text-[10px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer',
                          isReady
                            ? 'bg-[#10B981]/20 hover:bg-[#10B981]/30 text-[#10B981]'
                            : 'bg-white/[0.06] hover:bg-white/[0.1] text-[#CBD5E1]'
                        )}
                      >
                        <Plus className="w-2.5 h-2.5" />
                        Log
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        isReady ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                      )}
                      style={{ width: `${st.progressPct}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-[10px] font-medium tabular-nums whitespace-nowrap',
                      isReady ? 'text-[#10B981]' : 'text-[#94A3B8]'
                    )}
                  >
                    {isReady ? 'Ready' : `${st.daysLeft}d left`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default CycleOverviewCard;
