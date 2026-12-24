import { useMemo, useState, createElement } from 'react';
import {
  RefreshCw,
  TrendingUp,
  TrendingDown,
  RotateCw,
  PieChart,
  Wallet,
  AlertTriangle,
  CalendarClock,
  Target,
} from 'lucide-react';
import CashFlowChart from '../components/dashboard/CashFlowChart';
import SavingsSplitCard from '../components/dashboard/SavingsSplitCard';
import BudgetProgress from '../components/dashboard/BudgetProgress';
import RecentActivityList from '../components/dashboard/RecentActivityList';
import LentAndSavingsCharts from '../components/dashboard/LentAndSavingsCharts';
import ExpenseBreakdownComparison from '../components/dashboard/ExpenseBreakdownComparison';
import ExpenseCalendarWidget from '../components/dashboard/ExpenseCalendarWidget';
import WalletsOverviewCard from '../components/dashboard/WalletsOverviewCard';
import { useAppContext } from '../context/AppContext';
import { DEFAULT_WALLET_ID } from '../hooks/useWallets';
import { getCycleStatus } from '../utils/cycle';
import { cn } from '../lib/utils';

const TIMEFRAMES = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'year', label: 'This Year' },
];

const TIMEFRAME_LABELS = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  lastMonth: 'Previous Month',
  year: 'This Year',
};

const WIDGET_CATEGORIES = [
  { id: 'all', label: 'All Widgets', count: 10 },
  { id: 'financials', label: 'Financials & Cash Flow', count: 4 },
  { id: 'budgets', label: 'Budgets & Spending', count: 4 },
  { id: 'wealth', label: 'Wealth & Debts', count: 2 },
];

const ACCENT_MAP = {
  violet: {
    bar: 'bg-violet-500',
    iconBox: 'bg-violet-500/15 border-violet-500/25 text-violet-300',
    pill: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
  },
  pink: {
    bar: 'bg-pink-500',
    iconBox: 'bg-pink-500/15 border-pink-500/25 text-pink-300',
    pill: 'bg-pink-500/15 text-pink-300 border-pink-500/25',
  },
  cyan: {
    bar: 'bg-cyan-500',
    iconBox: 'bg-cyan-500/15 border-cyan-500/25 text-cyan-300',
    pill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  },
  emerald: {
    bar: 'bg-emerald-500',
    iconBox: 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300',
    pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  },
};

function SectionHeader({ icon, title, subtitle, tag, countLabel, accent = 'violet' }) {
  const styles = ACCENT_MAP[accent] || ACCENT_MAP.violet;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className={cn('w-1 h-7 rounded-full shrink-0', styles.bar)} />
        <div
          className={cn(
            'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0',
            styles.iconBox
          )}
        >
          {createElement(icon, { className: 'w-4 h-4' })}
        </div>
        <div className="min-w-0">
          <h2 className="text-sm sm:text-[15px] font-semibold text-[#F8FAFC] leading-tight truncate">
            {title}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#64748B] mt-0.5 truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span
          className={cn(
            'text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border',
            styles.pill
          )}
        >
          {tag}
        </span>
        <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/[0.04] text-[#94A3B8] border border-white/[0.06] tabular-nums">
          {countLabel}
        </span>
      </div>
    </div>
  );
}

const formatCompactShort = (value) => {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (abs >= 10000) return `${(num / 1000).toFixed(1)}k`;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(num));
};

const formatSyncLabel = (raw) => {
  if (!raw) return 'Synced';
  try {
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return 'Synced';
    const diffMin = Math.floor((Date.now() - dt.getTime()) / 60000);
    if (diffMin < 1) return 'Synced just now';
    if (diffMin < 60) return `Synced ${diffMin}m ago`;
    return `Synced ${dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return 'Synced';
  }
};

const isInPeriod = (dateVal, timeframe, now) => {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return false;
  const curM = now.getMonth();
  const curY = now.getFullYear();

  if (timeframe === 'today') return d.toDateString() === now.toDateString();
  if (timeframe === 'week') {
    const start = new Date(now);
    const day = start.getDay();
    start.setDate(start.getDate() - day + (day === 0 ? -6 : 1));
    start.setHours(0, 0, 0, 0);
    return d >= start && d <= now;
  }
  if (timeframe === 'lastMonth') {
    const m = curM === 0 ? 11 : curM - 1;
    const y = curM === 0 ? curY - 1 : curY;
    return d.getMonth() === m && d.getFullYear() === y;
  }
  if (timeframe === 'year') return d.getFullYear() === curY;
  return d.getMonth() === curM && d.getFullYear() === curY;
};

const isInPrevPeriod = (dateVal, timeframe, now) => {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return false;
  const curM = now.getMonth();
  const curY = now.getFullYear();

  if (timeframe === 'today') {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    return d.toDateString() === yest.toDateString();
  }
  if (timeframe === 'week') {
    const start = new Date(now);
    const day = start.getDay();
    start.setDate(start.getDate() - day + (day === 0 ? -6 : 1) - 7);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return d >= start && d <= end;
  }
  if (timeframe === 'lastMonth') {
    const m = curM - 2 < 0 ? 12 + (curM - 2) : curM - 2;
    const y = curM - 2 < 0 ? curY - 1 : curY;
    return d.getMonth() === m && d.getFullYear() === y;
  }
  if (timeframe === 'year') return d.getFullYear() === curY - 1;
  const pm = curM === 0 ? 11 : curM - 1;
  const py = curM === 0 ? curY - 1 : curY;
  return d.getMonth() === pm && d.getFullYear() === py;
};

const DashboardTab = ({
  transactions = [],
  categories = [],
  templates = [],
  formatLKR,
  onDeleteTransaction,
  undoStack = [],
  isUndoing = false,
  onUndoLastAction,
}) => {
  const {
    totalSavings = 0,
    totalPendingLent = 0,
    lentMoney = [],
    wallets = [],
    savings = [],
    schedules = [],
    thisMonthPlanned = 0,
    setActiveTab,
    isSyncing = false,
    handleSyncPOS,
    syncMetadata,
  } = useAppContext();

  const [timeframe, setTimeframe] = useState('month');
  const [activeCategory, setActiveCategory] = useState('all');

  const walletBars = useMemo(() => {
    const nsbWallet =
      wallets.find((w) => String(w.name || '').toLowerCase().trim() === 'nsb savings') ||
      wallets[0];
    const fallbackId = nsbWallet?.id || DEFAULT_WALLET_ID;

    const map = new Map();
    wallets.forEach((w) => {
      map.set(w.id, { ...w, balance: 0 });
    });

    let total = 0;
    savings.forEach((s) => {
      const amt = Number(s.amount) || 0;
      const isDeposit = s.type === 'Deposit' || s.type === 'Initial';
      const isWithdrawal = s.type === 'Withdrawal';
      const targetId = s.wallet_id && map.has(s.wallet_id) ? s.wallet_id : fallbackId;
      const bucket = map.get(targetId);

      if (bucket) {
        if (isDeposit) bucket.balance += amt;
        else if (isWithdrawal) bucket.balance -= amt;
      }

      if (isDeposit) total += amt;
      else if (isWithdrawal) total -= amt;
    });

    const sorted = Array.from(map.values()).sort((a, b) => b.balance - a.balance);
    const positiveTotal = sorted.reduce((sum, w) => sum + Math.max(0, w.balance), 0);
    const maxBal = sorted.reduce((m, w) => Math.max(m, Math.max(0, w.balance)), 0);

    const WALLET_BAR_COLORS = {
      emerald: { dot: 'bg-emerald-200', fill: 'from-emerald-300 to-white' },
      blue: { dot: 'bg-sky-200', fill: 'from-sky-400 to-sky-100' },
      violet: { dot: 'bg-violet-200', fill: 'from-violet-400 to-violet-100' },
      cyan: { dot: 'bg-cyan-200', fill: 'from-cyan-300 to-white' },
      amber: { dot: 'bg-amber-200', fill: 'from-amber-400 to-amber-100' },
      rose: { dot: 'bg-rose-200', fill: 'from-rose-400 to-rose-100' },
    };

    const items = sorted.map((w, idx) => {
      const posBal = Math.max(0, w.balance);
      const barPct = maxBal > 0 ? Math.max(posBal > 0 ? 6 : 0, Math.round((posBal / maxBal) * 100)) : 0;
      const sharePct = positiveTotal > 0 ? Math.round((posBal / positiveTotal) * 100) : 0;
      const palette = WALLET_BAR_COLORS[w.color] || WALLET_BAR_COLORS.emerald;
      return {
        ...w,
        barPct,
        sharePct,
        dot: palette.dot,
        fill: palette.fill,
        isTop: idx === 0 && w.balance > 0,
      };
    });

    return {
      items,
      total,
      visible: items.slice(0, 4),
      extraCount: Math.max(0, items.length - 4),
    };
  }, [wallets, savings]);

  const scheduleSummary = useMemo(() => {
    const active = (schedules || [])
      .filter((s) => s.status === 'active' && s.nextDate)
      .sort((a, b) => new Date(a.nextDate) - new Date(b.nextDate));

    const next = active[0] || null;
    let nextDateLabel = 'No upcoming';
    let nextRelLabel = '';
    if (next) {
      const nextDt = new Date(next.nextDate);
      if (!Number.isNaN(nextDt.getTime())) {
        nextDateLabel = nextDt.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const dueDay = new Date(nextDt);
        dueDay.setHours(0, 0, 0, 0);
        const diffDays = Math.round((dueDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) nextRelLabel = `${Math.abs(diffDays)}d overdue`;
        else if (diffDays === 0) nextRelLabel = 'Today';
        else if (diffDays === 1) nextRelLabel = 'Tomorrow';
        else nextRelLabel = `In ${diffDays} days`;
      }
    }

    const totalActiveSum = active.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    return {
      activeCount: active.length,
      monthSum: Number(thisMonthPlanned) || 0,
      totalActiveSum,
      next,
      nextDateLabel,
      nextRelLabel,
    };
  }, [schedules, thisMonthPlanned]);

  const stats = useMemo(() => {
    const now = new Date();
    let income = 0;
    let incomeCount = 0;
    let prevIncome = 0;
    let expense = 0;
    let expenseCount = 0;
    let prevExpense = 0;

    transactions.forEach((t) => {
      const amt = Number(t.amount) || 0;
      const isInc = t.type === 'Income' || t.type === 'POS Income';
      if (isInPeriod(t.date, timeframe, now)) {
        if (isInc) {
          income += amt;
          incomeCount += 1;
        } else if (t.type === 'Expense') {
          expense += amt;
          expenseCount += 1;
        }
      } else if (isInPrevPeriod(t.date, timeframe, now)) {
        if (isInc) prevIncome += amt;
        else if (t.type === 'Expense') prevExpense += amt;
      }
    });

    const totalBudget = categories
      .filter((c) => c.target && c.type !== 'Income')
      .reduce((sum, c) => sum + (parseFloat(c.target) || 0), 0);

    const net = income - expense;
    const savedPct = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;
    const maxFlow = Math.max(income, expense, 0);
    const incBarPct = maxFlow > 0 ? Math.max(income > 0 ? 6 : 0, Math.round((income / maxFlow) * 100)) : 0;
    const expBarPct = maxFlow > 0 ? Math.max(expense > 0 ? 6 : 0, Math.round((expense / maxFlow) * 100)) : 0;
    const totalFlow = Math.max(0, income) + Math.max(0, expense);
    const incSharePct = totalFlow > 0 ? Math.round((Math.max(0, income) / totalFlow) * 100) : 0;
    const expSharePct = totalFlow > 0 ? Math.round((Math.max(0, expense) / totalFlow) * 100) : 0;
    const deltaPct =
      prevIncome > 0 ? ((income - prevIncome) / prevIncome) * 100 : null;
    const expDeltaPct =
      prevExpense > 0 ? ((expense - prevExpense) / prevExpense) * 100 : null;
    const budgetPct =
      totalBudget > 0 ? Math.round((expense / totalBudget) * 100) : null;

    const trackedTemplates = (templates || [])
      .filter((tpl) => tpl.trackCycle)
      .map((tpl) => getCycleStatus(tpl));
    const readyCycles = trackedTemplates.filter((s) => s.isGoalReached).length;
    const activeCycles = trackedTemplates.filter((s) => !s.isGoalReached).length;

    const borrowerCount = (lentMoney || []).filter(
      (l) => (l.debtType || 'lent') === 'lent' && l.status !== 'settled'
    ).length;

    const syncLabel = formatSyncLabel(syncMetadata?.lastRunTime);

    return {
      income,
      incomeCount,
      prevIncome,
      expense,
      expenseCount,
      expDeltaPct,
      budgetPct,
      net,
      savedPct,
      incBarPct,
      expBarPct,
      incSharePct,
      expSharePct,
      deltaPct,
      totalBudget,
      readyCycles,
      activeCycles,
      borrowerCount,
      syncLabel,
    };
  }, [transactions, categories, templates, lentMoney, timeframe, syncMetadata]);

  const tfLabel = TIMEFRAME_LABELS[timeframe] || 'This Month';
  const showFinancials = activeCategory === 'all' || activeCategory === 'financials';
  const showBudgets = activeCategory === 'all' || activeCategory === 'budgets';
  const showWealth = activeCategory === 'all' || activeCategory === 'wealth';

  return (
    <div className="space-y-5">
      {/* TOP HEADER ROW */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-tight">
            Financials &amp; Overview
          </h1>
          <p className="text-xs sm:text-[13px] text-[#94A3B8] mt-0.5">
            Real-time cash flow, budgets, savings &amp; spending performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Timeframe Switcher */}
          <div className="bg-[#111622] border border-white/[0.06] rounded-xl p-1 inline-flex items-center gap-0.5 overflow-x-auto no-scrollbar max-w-full">
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={cn(
                    'h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    active
                      ? 'theme-tab-pill-active'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                  )}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>

          {/* Sync Status Pill */}
          <div className="h-9 px-3 rounded-xl bg-[#111622] border border-white/[0.06] inline-flex items-center gap-2 text-xs text-[#34D399] whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            <span>{stats.syncLabel}</span>
          </div>

          {/* Refresh / Sync POS Button */}
          <button
            type="button"
            onClick={() => handleSyncPOS && handleSyncPOS()}
            disabled={isSyncing}
            className="h-9 px-3.5 rounded-xl bg-[#161B26] hover:bg-[#1E2536] border border-white/[0.08] text-[#93C5FD] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
            <span>{isSyncing ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* CATEGORY FILTER PILL BAR */}
      <div className="overflow-x-auto no-scrollbar">
        <div className="bg-[#111622] border border-white/[0.06] rounded-xl p-1 inline-flex items-center gap-1 min-w-max">
          {WIDGET_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'h-8 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer',
                  active
                    ? 'theme-tab-pill-active'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                )}
              >
                <span>{cat.label}</span>
                <span
                  className={cn(
                    'text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums leading-none',
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.05] text-[#64748B]'
                  )}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: FINANCIALS & CASH FLOW */}
      {showFinancials && (
        <section className="space-y-4">
          <SectionHeader
            icon={TrendingUp}
            title="Financials & Cash Flow Overview"
            subtitle="Live income, expenses, lent money, savings trends & dues"
            tag="FINANCIALS"
            countLabel="4 Widgets"
            accent="violet"
          />

          {/* HERO KPI ROW */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
            {/* Violet/Indigo Gradient Card: Period Income + Total Expenses (Filled Bar Rows) */}
            <div className="xl:col-span-4 relative overflow-hidden rounded-2xl p-3.5 sm:p-4 bg-gradient-to-br from-[#8B5CF6] via-[#7C3AED] to-[#6366F1] text-white flex flex-col justify-between">
              <div className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/[0.08]" />
              <div className="pointer-events-none absolute right-10 -bottom-12 w-24 h-24 rounded-full bg-white/[0.06]" />

              <div className="relative flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-medium text-white/95 truncate">
                  {tfLabel} Income &amp; Expenses
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/15 text-white tabular-nums shrink-0">
                  {stats.incomeCount + stats.expenseCount} Entries
                </span>
              </div>

              {(() => {
                const isTie = stats.income === stats.expense;
                const flowRows = [
                  {
                    id: 'income',
                    label: 'Income',
                    amount: stats.income,
                    count: stats.incomeCount,
                    barPct: stats.incBarPct,
                    sharePct: stats.incSharePct,
                    Icon: TrendingUp,
                    iconWrap: 'bg-emerald-300/25 text-emerald-100',
                    fill: 'bg-emerald-400/35 border-r border-emerald-200/40',
                    pctColor: 'text-emerald-100',
                    isHigher: !isTie && stats.income > stats.expense,
                  },
                  {
                    id: 'expense',
                    label: 'Expenses',
                    amount: stats.expense,
                    count: stats.expenseCount,
                    barPct: stats.expBarPct,
                    sharePct: stats.expSharePct,
                    Icon: TrendingDown,
                    iconWrap: 'bg-rose-300/25 text-rose-100',
                    fill: 'bg-rose-400/40 border-r border-rose-200/40',
                    pctColor: 'text-rose-100',
                    isHigher: !isTie && stats.expense > stats.income,
                  },
                ].sort((a, b) => b.amount - a.amount);

                const budgetFillWidth =
                  stats.totalBudget > 0
                    ? Math.min(100, Math.max(stats.expense > 0 ? 4 : 0, stats.budgetPct || 0))
                    : 0;
                const budgetFillTone =
                  (stats.budgetPct || 0) >= 100
                    ? 'bg-rose-400/40 border-r border-rose-200/45'
                    : (stats.budgetPct || 0) >= 80
                    ? 'bg-amber-300/35 border-r border-amber-200/45'
                    : 'bg-sky-300/30 border-r border-sky-200/40';
                const budgetPctTone =
                  (stats.budgetPct || 0) >= 100
                    ? 'text-rose-100'
                    : (stats.budgetPct || 0) >= 80
                    ? 'text-amber-100'
                    : 'text-sky-100';

                return (
                  <div className="relative space-y-1.5">
                    {flowRows.map((row) => {
                      const RowIcon = row.Icon;
                      return (
                        <div
                          key={row.id}
                          title={`${row.label}: Rs. ${formatLKR(row.amount)} (${row.count} entries)`}
                          className={cn(
                            'relative rounded-xl bg-white/[0.10] overflow-hidden border border-white/[0.10] transition-all duration-300',
                            row.isHigher ? 'h-[40px]' : isTie ? 'h-[36px]' : 'h-[32px]'
                          )}
                        >
                          {/* Full-height filled bar background */}
                          <div
                            className={cn(
                              'absolute inset-y-0 left-0 transition-all duration-700 ease-out',
                              row.barPct > 0 && row.fill
                            )}
                            style={{ width: `${row.barPct}%` }}
                          />

                          <div className="relative h-full px-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  'rounded-lg flex items-center justify-center shrink-0',
                                  row.iconWrap,
                                  row.isHigher ? 'w-6 h-6' : 'w-5 h-5'
                                )}
                              >
                                <RowIcon className={row.isHigher ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                              </span>
                              <div className="min-w-0 flex items-baseline gap-1.5">
                                <span
                                  className={cn(
                                    'truncate leading-none',
                                    row.isHigher
                                      ? 'text-xs font-semibold text-white'
                                      : 'text-[11px] font-medium text-white/85'
                                  )}
                                >
                                  {row.label}
                                </span>
                                <span className="text-[9.5px] text-white/65 tabular-nums shrink-0 hidden sm:inline">
                                  {row.count}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                              <span
                                className={cn(
                                  'leading-none',
                                  row.isHigher
                                    ? 'text-[14px] font-bold text-white'
                                    : isTie
                                    ? 'text-[13px] font-bold text-white'
                                    : 'text-xs font-semibold text-white/90'
                                )}
                              >
                                Rs. {formatLKR(row.amount)}
                              </span>
                              <span
                                className={cn(
                                  'text-[10px] font-semibold w-7 text-right',
                                  row.pctColor
                                )}
                              >
                                {row.sharePct}%
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Budget Filled-Bar Row */}
                    {stats.totalBudget > 0 && (
                      <div
                        title={`Monthly Budget: Rs. ${formatLKR(stats.expense)} / Rs. ${formatLKR(stats.totalBudget)}`}
                        className="relative h-[30px] rounded-xl bg-white/[0.08] overflow-hidden border border-white/[0.10]"
                      >
                        <div
                          className={cn(
                            'absolute inset-y-0 left-0 transition-all duration-700 ease-out',
                            budgetFillWidth > 0 && budgetFillTone
                          )}
                          style={{ width: `${budgetFillWidth}%` }}
                        />
                        <div className="relative h-full px-2.5 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-lg bg-amber-300/20 text-amber-100 flex items-center justify-center shrink-0">
                              <Target className="w-3 h-3" />
                            </span>
                            <span className="font-medium text-white/90 truncate leading-none">
                              Budget
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                            <span className="text-[11px] font-semibold text-white/90">
                              Rs. {formatCompactShort(stats.expense)} / {formatCompactShort(stats.totalBudget)}
                            </span>
                            <span className={cn('text-[10px] font-semibold w-8 text-right', budgetPctTone)}>
                              {stats.budgetPct}%
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div
                className={cn(
                  'relative mt-2 rounded-xl px-2.5 py-1.5 border flex items-center justify-between gap-2 text-[10.5px] tabular-nums',
                  stats.net > 0
                    ? 'bg-emerald-400/20 border-emerald-200/30 text-emerald-50'
                    : stats.net < 0
                    ? 'bg-rose-500/25 border-rose-200/30 text-rose-50'
                    : 'bg-white/10 border-white/15 text-white/85'
                )}
                title={`${tfLabel} Net Flow (Income − Expenses)`}
              >
                <span className="font-medium truncate inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full shrink-0',
                      stats.net > 0
                        ? 'bg-emerald-300'
                        : stats.net < 0
                        ? 'bg-rose-300'
                        : 'bg-white/70'
                    )}
                  />
                  <span className="truncate">
                    {stats.net > 0
                      ? `Great! Net +Rs. ${formatLKR(stats.net)}`
                      : stats.net < 0
                      ? `Need more stability · -Rs. ${formatLKR(Math.abs(stats.net))}`
                      : 'Balanced · Net Rs. 0'}
                  </span>
                </span>
                <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md bg-white/15 text-white shrink-0">
                  {stats.net > 0
                    ? `${stats.savedPct}% saved`
                    : stats.net < 0
                    ? 'Watch spend'
                    : 'Even'}
                </span>
              </div>
            </div>

            {/* Emerald/Teal Gradient Card: Bank Accounts & Wallets (Filled Bar Rows) */}
            <div
              onClick={() => setActiveTab && setActiveTab('wallets')}
              className="xl:col-span-4 relative overflow-hidden rounded-2xl p-3.5 sm:p-4 bg-gradient-to-br from-[#059669] via-[#0D9488] to-[#0891B2] text-white flex flex-col justify-between cursor-pointer group"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/[0.08]" />
              <div className="pointer-events-none absolute right-10 -bottom-12 w-24 h-24 rounded-full bg-white/[0.06]" />

              <div className="relative flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-medium text-white/95 truncate">
                  Bank Accounts &amp; Wallets
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white tabular-nums shrink-0">
                  Rs. {formatCompactShort(walletBars.total)}
                </span>
              </div>

              <div className="relative space-y-1.5 flex-1 flex flex-col justify-center">
                {walletBars.visible.length === 0 ? (
                  <p className="text-xs text-white/75 py-3">No bank accounts added yet.</p>
                ) : (
                  walletBars.visible.map((w) => {
                    const initials = String(w.name || 'W')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0] || '')
                      .join('')
                      .toUpperCase();
                    return (
                      <div
                        key={w.id}
                        title={`${w.name}: Rs. ${formatLKR(w.balance)} (${w.sharePct}%)`}
                        className={cn(
                          'relative rounded-xl bg-white/[0.10] overflow-hidden border border-white/[0.10] transition-all duration-300',
                          w.isTop ? 'h-[38px]' : 'h-[31px]'
                        )}
                      >
                        <div
                          className={cn(
                            'absolute inset-y-0 left-0 transition-all duration-700 ease-out',
                            w.barPct > 0 && 'bg-white/22 border-r border-white/35'
                          )}
                          style={{ width: `${w.barPct}%` }}
                        />
                        <div className="relative h-full px-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                'rounded-lg bg-white/20 text-white font-semibold flex items-center justify-center shrink-0 leading-none',
                                w.isTop ? 'w-6 h-6 text-[9.5px]' : 'w-5 h-5 text-[9px]'
                              )}
                            >
                              {initials || 'W'}
                            </span>
                            <span
                              className={cn(
                                'truncate leading-none',
                                w.isTop
                                  ? 'text-xs font-semibold text-white'
                                  : 'text-[11px] font-medium text-white/90'
                              )}
                            >
                              {w.name}
                            </span>
                          </div>

                          <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                            <span
                              className={cn(
                                'leading-none',
                                w.balance < 0
                                  ? 'text-rose-200 font-semibold text-xs'
                                  : w.isTop
                                  ? 'text-[13.5px] font-bold text-white'
                                  : 'text-xs font-semibold text-white/90'
                              )}
                            >
                              Rs. {formatLKR(w.balance)}
                            </span>
                            <span className="text-[10px] font-semibold w-7 text-right text-emerald-100">
                              {w.sharePct}%
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="relative mt-2 flex items-center justify-between gap-2 text-[10.5px] text-white/80 tabular-nums">
                <span className="truncate">
                  {walletBars.items.length} {walletBars.items.length === 1 ? 'account' : 'accounts'}
                  {walletBars.extraCount > 0 ? ` · +${walletBars.extraCount} more` : ''}
                </span>
                <span className="font-medium text-white/95 group-hover:underline shrink-0">
                  Manage →
                </span>
              </div>
            </div>

            {/* Right Column: Schedules Summary + 2 Compact Mini-Cards */}
            <div className="md:col-span-2 xl:col-span-4 flex flex-col gap-3">
              {/* Cyan/Blue Gradient Card: Schedules Sum & Next Payment Date */}
              <div
                onClick={() => setActiveTab && setActiveTab('schedules')}
                className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#22D3EE] via-[#06B6D4] to-[#3B82F6] text-white flex flex-col justify-between cursor-pointer group"
              >
                <div className="pointer-events-none absolute -right-10 -top-10 w-28 h-28 rounded-full bg-white/[0.11]" />
                <div className="pointer-events-none absolute right-8 -bottom-12 w-20 h-20 rounded-full bg-white/[0.08]" />

                <div className="relative flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CalendarClock className="w-3.5 h-3.5 text-white/95 shrink-0" />
                    <span className="text-xs font-medium text-white/95 truncate">
                      Scheduled Payments
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white tabular-nums shrink-0">
                    {scheduleSummary.activeCount} Active
                  </span>
                </div>

                <div className="relative my-2 flex items-baseline gap-1.5">
                  <span className="text-xs font-medium text-white/85">Rs.</span>
                  <span className="text-2xl font-bold tracking-tight tabular-nums leading-none whitespace-nowrap">
                    {formatLKR(scheduleSummary.monthSum)}
                  </span>
                  <span className="text-[10.5px] font-medium text-white/80 ml-1 truncate">
                    this month
                  </span>
                </div>

                <div className="relative flex items-center justify-between gap-2 text-[11px] text-white/90 pt-2 border-t border-white/20">
                  <div className="min-w-0 truncate tabular-nums">
                    <span className="text-white/75">Next: </span>
                    <span className="font-semibold text-white">{scheduleSummary.nextDateLabel}</span>
                    {scheduleSummary.next && (
                      <span className="text-white/80">
                        {' '}· {scheduleSummary.next.description || scheduleSummary.next.category}
                      </span>
                    )}
                  </div>
                  {scheduleSummary.nextRelLabel && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white/20 text-white shrink-0 tabular-nums">
                      {scheduleSummary.nextRelLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* 2 Side-by-Side Dark Compact Mini-Cards */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab && setActiveTab('settings')}
                  className="bg-[#111622] hover:bg-[#161B26] border border-white/[0.06] rounded-2xl p-3.5 flex flex-col justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-pink-500/15 border border-pink-500/25 flex items-center justify-center shrink-0">
                      <RotateCw className="w-3.5 h-3.5 text-pink-400" />
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-300 border border-pink-500/25 tabular-nums shrink-0">
                      {stats.readyCycles} Ready
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F8FAFC] leading-tight truncate">
                      Spending Cycles
                    </p>
                    <p className="text-[10.5px] text-[#94A3B8] mt-0.5 tabular-nums truncate">
                      {stats.activeCycles} active tracking
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab && setActiveTab('lent')}
                  className="bg-[#111622] hover:bg-[#161B26] border border-white/[0.06] rounded-2xl p-3.5 flex flex-col justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25 tabular-nums shrink-0">
                      Rs. {formatCompactShort(totalPendingLent)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F8FAFC] leading-tight truncate">
                      Total Lent Dues
                    </p>
                    <p className="text-[10.5px] text-[#94A3B8] mt-0.5 tabular-nums truncate">
                      {stats.borrowerCount} {stats.borrowerCount === 1 ? 'Borrower' : 'Borrowers'} · Sav: {formatCompactShort(totalSavings)}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* WALLETS OVERVIEW STRIP (Near Top) */}
          <WalletsOverviewCard formatLKR={formatLKR} />

          {/* TREND + HORIZONTAL COMPARE BARS ROW */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <CashFlowChart
              className="xl:col-span-8"
              timeframe={timeframe}
              formatCompact={formatCompactShort}
              formatLKR={formatLKR}
            />
            <SavingsSplitCard
              className="xl:col-span-4"
              income={stats.income}
              expense={stats.expense}
              budgetTarget={stats.totalBudget}
              timeframeLabel={tfLabel}
              formatLKR={formatLKR}
            />
          </div>
        </section>
      )}

      {/* SECTION 2: BUDGETS & SPENDING */}
      {showBudgets && (
        <section className="space-y-4">
          <SectionHeader
            icon={PieChart}
            title="Budgets & Daily Spending"
            subtitle="Category limits, recent activity, calendar & breakdown comparisons"
            tag="BUDGETS"
            countLabel="4 Widgets"
            accent="pink"
          />

          {/* Row 1: Recent Activity (Left) | Monthly Budgets (Right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <RecentActivityList
              className="xl:col-span-7"
              transactions={transactions}
              categories={categories}
              formatLKR={formatLKR}
              onDeleteTransaction={onDeleteTransaction}
              onViewAll={() => setActiveTab && setActiveTab('history')}
              undoStack={undoStack}
              isUndoing={isUndoing}
              onUndoLastAction={onUndoLastAction}
              limit={12}
            />
            <BudgetProgress className="xl:col-span-5" formatLKR={formatLKR} />
          </div>

          {/* Row 2: Expense Breakdown Comparison | Expense Calendar */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-7 min-w-0">
              <ExpenseBreakdownComparison formatCompact={formatCompactShort} formatLKR={formatLKR} />
            </div>
            <div className="xl:col-span-5 min-w-0">
              <ExpenseCalendarWidget formatCompact={formatCompactShort} compact />
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: WEALTH & DEBTS */}
      {showWealth && (
        <section className="space-y-4">
          <SectionHeader
            icon={Wallet}
            title="Wealth, Savings & Debts"
            subtitle="Accumulated savings growth, lent money recovery & borrowing balance"
            tag="WEALTH"
            countLabel="2 Widgets"
            accent="emerald"
          />
          <LentAndSavingsCharts
            formatCompact={formatCompactShort}
            formatLKR={formatLKR}
            showCalendar={false}
          />
        </section>
      )}
    </div>
  );
};

export default DashboardTab;
