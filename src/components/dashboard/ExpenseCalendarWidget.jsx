import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  TrendingUp,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { cn } from '../../lib/utils';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const getIntensityStyle = (amount, isFuture) => {
  if (isFuture) {
    return {
      cell: 'bg-[#0E131D]/60 border-white/[0.03] text-[#475569]',
      amountText: 'text-[#475569]',
    };
  }
  if (amount <= 0) {
    return {
      cell: 'bg-[#10B981]/[0.06] border-[#10B981]/20 text-[#CBD5E1] hover:bg-[#10B981]/[0.12]',
      amountText: 'text-[#10B981]',
    };
  }
  if (amount > 10000) {
    return {
      cell: 'bg-[#F43F5E]/15 border-[#F43F5E]/40 text-[#FDA4AF] hover:bg-[#F43F5E]/25',
      amountText: 'text-[#FB7185]',
    };
  }
  if (amount > 5000) {
    return {
      cell: 'bg-orange-500/15 border-orange-500/35 text-orange-200 hover:bg-orange-500/25',
      amountText: 'text-orange-400',
    };
  }
  if (amount >= 1000) {
    return {
      cell: 'bg-[#F59E0B]/12 border-[#F59E0B]/35 text-amber-200 hover:bg-[#F59E0B]/20',
      amountText: 'text-[#FBBF24]',
    };
  }
  return {
    cell: 'bg-[#3B82F6]/12 border-[#3B82F6]/30 text-blue-200 hover:bg-[#3B82F6]/20',
    amountText: 'text-[#60A5FA]',
  };
};

const matchesFilter = (dayObj, filter) => {
  if (!dayObj || filter === 'all') return true;
  if (dayObj.isFuture) return false;
  if (filter === 'none') return dayObj.expense === 0;
  if (filter === 'under1k') return dayObj.expense > 0 && dayObj.expense < 1000;
  if (filter === 'over1k') return dayObj.expense >= 1000;
  if (filter === 'over5k') return dayObj.expense > 5000;
  return true;
};

const ExpenseCalendarWidget = ({ formatCompact, compact = false }) => {
  const { transactions = [], formatLKR } = useAppContext();
  const [monthOffset, setMonthOffset] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedDay, setSelectedDay] = useState(null);

  const fmtLKR = (val) => {
    if (formatLKR) return formatLKR(val);
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0,
    }).format(Math.round(Number(val) || 0));
  };

  const fmtShort = (val) => {
    if (formatCompact) return formatCompact(val);
    const num = Number(val) || 0;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return String(Math.round(num));
  };

  const model = useMemo(() => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const targetMonth = target.getMonth();
    const targetYear = target.getFullYear();
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const firstDayOfMonth = target.getDay(); // 0=Sun..6=Sat
    const padding = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

    const isCurrentMonth =
      targetMonth === now.getMonth() && targetYear === now.getFullYear();
    const isFutureMonth =
      targetYear > now.getFullYear() ||
      (targetYear === now.getFullYear() && targetMonth > now.getMonth());
    const elapsedDays = isFutureMonth
      ? 0
      : isCurrentMonth
      ? now.getDate()
      : daysInMonth;

    // Group expenses by day
    const expenseMap = {};
    transactions.forEach((t) => {
      if (t.type !== 'Expense') return;
      const d = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      if (Number.isNaN(d.getTime())) return;
      if (d.getMonth() !== targetMonth || d.getFullYear() !== targetYear) return;

      const day = d.getDate();
      if (!expenseMap[day]) {
        expenseMap[day] = { total: 0, count: 0, categories: {}, items: [] };
      }
      const amt = Number(t.amount) || 0;
      expenseMap[day].total += amt;
      expenseMap[day].count += 1;

      const cat = t.category || 'Expense';
      if (!expenseMap[day].categories[cat]) {
        expenseMap[day].categories[cat] = [];
      }
      const entry = {
        id: t.id || `${day}-${expenseMap[day].count}`,
        category: cat,
        subcategory: t.subcategory || '',
        description: t.description || '',
        amount: amt,
      };
      expenseMap[day].categories[cat].push(entry);
      expenseMap[day].items.push(entry);
    });

    const cells = [];
    for (let i = 0; i < padding; i++) cells.push(null);

    let noSpendDays = 0;
    let under1kDays = 0;
    let over1kDays = 0;
    let over5kDays = 0;
    let over10kDays = 0;
    let monthTotal = 0;
    let peakDay = null;
    let bestNoSpendStreak = 0;
    let curStreak = 0;
    let activeSpendDays = 0;
    let totalEntries = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const info = expenseMap[d];
      const expense = info?.total || 0;
      const isToday = isCurrentMonth && d === now.getDate();
      const isFuture = isFutureMonth || (isCurrentMonth && d > now.getDate());

      if (!isFuture) {
        monthTotal += expense;
        totalEntries += info?.count || 0;
        if (expense === 0) {
          noSpendDays += 1;
          curStreak += 1;
          if (curStreak > bestNoSpendStreak) bestNoSpendStreak = curStreak;
        } else {
          curStreak = 0;
          activeSpendDays += 1;
          if (expense < 1000) under1kDays += 1;
          else over1kDays += 1;
          if (expense > 5000) over5kDays += 1;
          if (expense > 10000) over10kDays += 1;
        }

        if (expense > 0 && (!peakDay || expense > peakDay.expense)) {
          peakDay = { date: d, expense };
        }
      }

      cells.push({
        date: d,
        expense,
        count: info?.count || 0,
        categories: info?.categories || {},
        items: (info?.items || []).sort((a, b) => b.amount - a.amount),
        isToday,
        isFuture,
      });
    }

    const avgDaily = elapsedDays > 0 ? monthTotal / elapsedDays : 0;
    const avgActiveDay = activeSpendDays > 0 ? monthTotal / activeSpendDays : 0;
    const noSpendPct =
      elapsedDays > 0 ? Math.round((noSpendDays / elapsedDays) * 100) : 0;
    const under1kPct =
      elapsedDays > 0 ? Math.round((under1kDays / elapsedDays) * 100) : 0;

    return {
      monthLabel: target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      compactMonthLabel: `${target.toLocaleDateString('en-US', { month: 'short' })} ${String(targetYear).slice(2)}`,
      shortMonth: target.toLocaleDateString('en-US', { month: 'short' }),
      isCurrentMonth,
      elapsedDays,
      daysInMonth,
      cells,
      noSpendDays,
      noSpendPct,
      under1kDays,
      under1kPct,
      over1kDays,
      over5kDays,
      over10kDays,
      monthTotal,
      totalEntries,
      avgDaily,
      avgActiveDay,
      peakDay,
      bestNoSpendStreak,
      activeSpendDays,
    };
  }, [transactions, monthOffset]);

  const activeDayObj = selectedDay
    ? model.cells.find((c) => c && c.date === selectedDay) || null
    : null;

  const filterOptions = [
    { id: 'all', label: 'All Days', count: model.elapsedDays },
    { id: 'none', label: 'No Expense', count: model.noSpendDays },
    { id: 'under1k', label: '< Rs. 1,000', count: model.under1kDays },
    { id: 'over1k', label: '≥ Rs. 1,000', count: model.over1kDays },
    { id: 'over5k', label: '> Rs. 5,000', count: model.over5kDays },
  ];

  const handleChangeMonth = (delta) => {
    setMonthOffset((m) => m + delta);
    setSelectedDay(null);
  };

  return (
    <div className="bg-[#111622] p-5 sm:p-6 rounded-2xl border border-white/[0.06] flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4 text-rose-400" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-[#F8FAFC] leading-tight">
              Expense Calendar
            </h3>
            <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
              {model.elapsedDays} of {model.daysInMonth} days tracked · {model.totalEntries} entries
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/25 tabular-nums">
            Total: Rs. {fmtLKR(model.monthTotal)}
          </span>

          <div className="inline-flex items-center bg-[#161B26] border border-white/[0.06] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => handleChangeMonth(-1)}
              className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05] transition-colors cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMonthOffset(0);
                setSelectedDay(null);
              }}
              className="px-2 h-6 sm:h-7 text-[11px] sm:text-xs font-medium text-[#F8FAFC] whitespace-nowrap hover:bg-white/[0.04] rounded-md transition-colors cursor-pointer"
              title="Jump to current month"
            >
              {compact ? model.compactMonthLabel : model.monthLabel}
            </button>
            <button
              type="button"
              onClick={() => handleChangeMonth(1)}
              className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05] transition-colors cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats Strip */}
      <div className={cn('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4')}>
        <button
          type="button"
          onClick={() => setActiveFilter((f) => (f === 'none' ? 'all' : 'none'))}
          className={cn(
            'rounded-xl border p-3 text-left transition-colors cursor-pointer',
            activeFilter === 'none'
              ? 'bg-[#10B981]/15 border-[#10B981]/40'
              : 'bg-[#161B26] border-white/[0.06] hover:border-[#10B981]/30'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-[#94A3B8]">No Expense</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
          </div>
          <p className="text-lg font-semibold text-[#10B981] tabular-nums leading-tight mt-1">
            {model.noSpendDays}{' '}
            <span className="text-xs font-normal text-[#94A3B8]">
              {model.noSpendDays === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
            {model.noSpendPct}% · Best streak: {model.bestNoSpendStreak}d
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter((f) => (f === 'under1k' ? 'all' : 'under1k'))}
          className={cn(
            'rounded-xl border p-3 text-left transition-colors cursor-pointer',
            activeFilter === 'under1k'
              ? 'bg-[#3B82F6]/15 border-[#3B82F6]/40'
              : 'bg-[#161B26] border-white/[0.06] hover:border-[#3B82F6]/30'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-[#94A3B8]">Under Rs. 1,000</span>
            <span className="w-2 h-2 rounded-full bg-[#60A5FA]" />
          </div>
          <p className="text-lg font-semibold text-[#60A5FA] tabular-nums leading-tight mt-1">
            {model.under1kDays}{' '}
            <span className="text-xs font-normal text-[#94A3B8]">
              {model.under1kDays === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
            {model.under1kPct}% of elapsed days
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter((f) => (f === 'over1k' ? 'all' : 'over1k'))}
          className={cn(
            'rounded-xl border p-3 text-left transition-colors cursor-pointer',
            activeFilter === 'over1k'
              ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40'
              : 'bg-[#161B26] border-white/[0.06] hover:border-[#F59E0B]/30'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-[#94A3B8]">Rs. 1,000+ Days</span>
            <Flame className="w-3.5 h-3.5 text-[#FBBF24]" />
          </div>
          <p className="text-lg font-semibold text-[#FBBF24] tabular-nums leading-tight mt-1">
            {model.over1kDays}{' '}
            <span className="text-xs font-normal text-[#94A3B8]">
              {model.over1kDays === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
            {model.over5kDays} &gt; 5k · {model.over10kDays} &gt; 10k
          </p>
        </button>

        <div className="rounded-xl border bg-[#161B26] border-white/[0.06] p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-[#94A3B8]">Daily Average</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#A78BFA]" />
          </div>
          <p className="text-lg font-semibold text-[#F8FAFC] tabular-nums leading-tight mt-1">
            Rs. {fmtShort(model.avgDaily)}
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5 tabular-nums truncate">
            {model.peakDay
              ? `Peak: ${model.shortMonth} ${model.peakDay.date} (Rs. ${fmtShort(model.peakDay.expense)})`
              : 'No spend recorded'}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {filterOptions.map((opt) => {
            const active = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveFilter(opt.id)}
                className={cn(
                  'h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
                  active
                    ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                    : 'bg-[#161B26] border-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC]'
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    'text-[10px] px-1 rounded tabular-nums',
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.05] text-[#64748B]'
                  )}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Color Legend */}
        {!compact && (
          <div className="hidden xl:flex items-center gap-2.5 text-[10px] text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[#10B981]/50" /> 0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[#3B82F6]/60" /> &lt;1k
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[#F59E0B]/60" /> 1–5k
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-orange-500/70" /> 5–10k
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[#F43F5E]/70" /> 10k+
            </span>
          </div>
        )}
      </div>

      {/* Calendar Grid */}
      <div className="w-full flex-1 flex flex-col min-h-0">
        <div className="grid grid-cols-7 gap-1.5 mb-2 shrink-0">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="text-center text-[10px] font-semibold text-[#64748B] uppercase tracking-wider py-1"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 flex-1 auto-rows-fr">
          {model.cells.map((dayObj, index) => {
            if (!dayObj) {
              return (
                <div
                  key={`empty-${index}`}
                  className={cn(
                    'rounded-xl bg-white/[0.015] border border-white/[0.02]',
                    compact ? 'min-h-[56px]' : 'min-h-[68px]'
                  )}
                />
              );
            }

            const styles = getIntensityStyle(dayObj.expense, dayObj.isFuture);
            const matched = matchesFilter(dayObj, activeFilter);
            const isSelected = selectedDay === dayObj.date;

            return (
              <button
                key={`day-${dayObj.date}`}
                type="button"
                onClick={() =>
                  setSelectedDay((prev) => (prev === dayObj.date ? null : dayObj.date))
                }
                className={cn(
                  'h-full flex flex-col items-center justify-between rounded-xl border transition-all cursor-pointer',
                  compact ? 'min-h-[56px] p-2' : 'min-h-[68px] p-2.5',
                  styles.cell,
                  dayObj.isToday && 'ring-1 ring-[#8B5CF6] border-[#8B5CF6]/70',
                  isSelected && 'ring-2 ring-[#3B82F6] border-[#3B82F6]',
                  !matched && 'opacity-25'
                )}
              >
                <div className="w-full flex items-center justify-between">
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums leading-none',
                      dayObj.isToday && 'text-[#C4B5FD]'
                    )}
                  >
                    {dayObj.date}
                  </span>
                  {dayObj.count > 0 && (
                    <span className="text-[10px] text-[#94A3B8]/80 tabular-nums leading-none">
                      {dayObj.count}
                    </span>
                  )}
                </div>

                {dayObj.isFuture ? (
                  <span className="text-[10px] text-[#475569] my-auto">—</span>
                ) : dayObj.expense > 0 ? (
                  <span
                    className={cn(
                      'text-[11px] font-semibold tabular-nums leading-none truncate max-w-full',
                      styles.amountText
                    )}
                  >
                    {fmtShort(dayObj.expense)}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-[#10B981]/80 leading-none">
                    Rs. 0
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Inline Breakdown */}
      {activeDayObj ? (
        <div className="rounded-xl bg-[#161B26] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#F8FAFC] tabular-nums">
                {model.shortMonth} {activeDayObj.date} Breakdown
                {activeDayObj.isToday && (
                  <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300">
                    Today
                  </span>
                )}
              </p>
              <p className="text-[11px] text-[#94A3B8] tabular-nums">
                {activeDayObj.isFuture
                  ? 'Upcoming day'
                  : activeDayObj.count === 0
                  ? 'No expenses recorded — great saving day!'
                  : `${activeDayObj.count} ${activeDayObj.count === 1 ? 'expense' : 'expenses'} recorded`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums',
                  activeDayObj.expense > 0
                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                    : 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/25'
                )}
              >
                Rs. {fmtLKR(activeDayObj.expense)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="p-1 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                aria-label="Close breakdown"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {activeDayObj.items.length > 0 && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
              {activeDayObj.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-[#111622] border border-white/[0.04] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-[#F8FAFC] font-medium truncate">
                      {item.description || item.subcategory || item.category}
                    </p>
                    <p className="text-[10px] text-[#64748B] truncate">
                      {item.category}
                      {item.subcategory ? ` · ${item.subcategory}` : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-[#F43F5E] tabular-nums shrink-0">
                    Rs. {fmtLKR(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06] text-[11px] text-[#64748B] tabular-nums">
          <span>
            Active spend avg:{' '}
            <strong className="text-[#CBD5E1] font-medium">
              Rs. {fmtLKR(model.avgActiveDay)}/day
            </strong>{' '}
            ({model.activeSpendDays} days)
          </span>
          <span className="shrink-0">{compact ? 'Click a day for details' : 'Click any day to view detailed expenses'}</span>
        </div>
      )}
    </div>
  );
};

export default ExpenseCalendarWidget;
