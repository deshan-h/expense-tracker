import { createElement, useMemo } from 'react';
import { ArrowDownLeft, ArrowUpRight, Trash2, Undo2 } from 'lucide-react';
import { getIconComponent } from '../../utils/icons';
import Card from '../ui/Card';

const TxIcon = ({ iconName, isIncome }) => {
  if (!iconName) {
    return isIncome ? (
      <ArrowDownLeft className="w-4 h-4 text-[#10B981]" />
    ) : (
      <ArrowUpRight className="w-4 h-4 text-[#94A3B8]" />
    );
  }
  return createElement(getIconComponent(iconName), {
    className: `w-4 h-4 ${isIncome ? 'text-[#10B981]' : 'text-[#94A3B8]'}`,
  });
};

export function RecentActivityList({
  transactions = [],
  categories = [],
  formatLKR,
  onDeleteTransaction,
  onViewAll,
  undoStack = [],
  isUndoing = false,
  onUndoLastAction,
  limit = 12,
  className,
}) {
  const catIconMap = useMemo(
    () =>
      categories.reduce((acc, c) => {
        acc[c.name] = c.icon;
        return acc;
      }, {}),
    [categories]
  );

  const groupedRows = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const ONE_DAY = 86400000;

    const getDayLabel = (d) => {
      const targetStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const diffDays = Math.round((todayStart - targetStart) / ONE_DAY);
      if (diffDays === 0) return 'Today';
      if (diffDays === 1) return 'Yesterday';
      if (diffDays === 2) return 'Day before yesterday';
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      });
    };

    const slice = transactions.slice(0, limit);
    const map = new Map();

    slice.forEach((t) => {
      const d = new Date(t.date);
      const valid = !Number.isNaN(d.getTime());
      const key = valid
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        : 'unknown';
      const label = valid ? getDayLabel(d) : 'Other';
      const isIncome = t.type === 'Income' || t.type === 'POS Income';
      const amt = Number(t.amount) || 0;

      if (!map.has(key)) {
        map.set(key, { key, label, items: [], net: 0 });
      }
      const group = map.get(key);
      group.items.push(t);
      group.net += isIncome ? amt : -amt;
    });

    return Array.from(map.values());
  }, [transactions, limit]);

  return (
    <Card
      className={className}
      title="Recent Activity"
      actions={
        onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] transition-colors cursor-pointer"
          >
            View all
          </button>
        )
      }
      bodyClassName="pt-0 flex flex-col"
    >
      {/* Undo Bar when recent actions exist */}
      {undoStack.length > 0 && onUndoLastAction && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/20 flex items-center justify-between gap-2">
          <p className="text-xs text-[#CBD5E1] truncate tabular-nums">
            Last: <span className="font-medium text-[#F8FAFC]">{undoStack[0].label}</span> · Rs.{' '}
            {formatLKR(undoStack[0].amount || 0)}
          </p>
          <button
            type="button"
            disabled={isUndoing}
            onClick={onUndoLastAction}
            className="h-7 px-2.5 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/30 text-[#F59E0B] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Undo2 className="w-3 h-3" />
            Undo
          </button>
        </div>
      )}

      {groupedRows.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#64748B]">
          No recent transactions recorded yet.
        </div>
      ) : (
        <div className="space-y-4 max-h-[440px] overflow-y-auto custom-scrollbar pr-1">
          {groupedRows.map((group) => (
            <div key={group.key} className="space-y-1">
              {/* Day Group Header */}
              <div className="flex items-center justify-between gap-2 px-1 py-1.5 border-b border-white/[0.05]">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    {group.label}
                  </span>
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.05] text-[#64748B] tabular-nums leading-none">
                    {group.items.length}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    group.net >= 0 ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {group.net >= 0 ? '+' : '-'}Rs. {formatLKR(Math.abs(group.net))}
                </span>
              </div>

              {/* Group Transactions */}
              <div className="divide-y divide-white/[0.04]">
                {group.items.map((t) => {
                  const isIncome = t.type === 'Income' || t.type === 'POS Income';
                  const isNegativeIncome = isIncome && Number(t.amount) < 0;
                  const title = t.description || t.subcategory || t.category || t.type;
                  const subtitle = t.subcategory ? `${t.category} · ${t.subcategory}` : t.category;
                  const timeStr = new Date(t.date).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={t.id}
                      className="py-2.5 flex items-center justify-between gap-3 group hover:bg-white/[0.02] px-2 -mx-1 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-white/[0.06] ${
                            isIncome ? 'bg-[#10B981]/10' : 'bg-[#161B26]'
                          }`}
                        >
                          <TxIcon iconName={catIconMap[t.category]} isIncome={isIncome} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#F8FAFC] truncate">{title}</p>
                          <p className="text-[11px] text-[#94A3B8] truncate">{subtitle}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p
                            className={`text-[13px] font-semibold tabular-nums ${
                              isIncome && !isNegativeIncome
                                ? 'text-[#10B981]'
                                : isNegativeIncome
                                ? 'text-[#F43F5E]'
                                : 'text-[#F8FAFC]'
                            }`}
                          >
                            {isIncome && !isNegativeIncome ? '+' : '-'}Rs. {formatLKR(Math.abs(Number(t.amount) || 0))}
                          </p>
                          <p className="text-[10px] text-[#64748B] tabular-nums">{timeStr}</p>
                        </div>
                        {onDeleteTransaction && (
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(t.id)}
                            title="Delete transaction"
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-[#64748B] hover:text-[#F43F5E] hover:bg-[#F43F5E]/10 transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default RecentActivityList;
