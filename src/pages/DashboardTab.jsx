import { useMemo, useState, createElement } from 'react';
import {
  RefreshCw,
  TrendingUp,
  RotateCw,
  PieChart,
  Wallet,
  AlertTriangle,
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
    netBalance = 0,
    totalSavings = 0,
    totalPendingLent = 0,
    lentMoney = [],
    setActiveTab,
    isSyncing = false,
    handleSyncPOS,
    syncMetadata,
  } = useAppContext();

  const [timeframe, setTimeframe] = useState('month');
  const [activeCategory, setActiveCategory] = useState('all');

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
            {/* Violet/Indigo Gradient Card: Period Income */}
            <div className="xl:col-span-3 relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#8B5CF6] via-[#7C3AED] to-[#6366F1] text-white flex flex-col justify-between min-h-[142px]">
              <div className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/[0.09]" />
              <div className="pointer-events-none absolute right-5 -bottom-12 w-24 h-24 rounded-full bg-white/[0.07]" />

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-medium text-white/90 truncate">
                    {tfLabel} Income
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-white shrink-0">
                    Income
                  </span>
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/15 text-white tabular-nums shrink-0">
                  {stats.incomeCount} {stats.incomeCount === 1 ? 'Entry' : 'Entries'}
                </span>
              </div>

              <div className="relative my-3 flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-white/80">Rs.</span>
                <span className="text-2xl 2xl:text-[28px] font-bold tracking-tight tabular-nums leading-none whitespace-nowrap">
                  {formatLKR(stats.income)}
                </span>
              </div>

              <p className="relative text-xs text-white/80 tabular-nums truncate">
                {stats.deltaPct !== null
                  ? `${stats.deltaPct >= 0 ? '↑ +' : '↓ '}${stats.deltaPct.toFixed(1)}% vs previous period`
                  : `Balance: Rs. ${formatCompactShort(netBalance)}`}
              </p>
            </div>

            {/* Rose/Pink Gradient Card: Period Total Expenses */}
            <div className="xl:col-span-3 relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#F43F5E] via-[#E11D48] to-[#EC4899] text-white flex flex-col justify-between min-h-[142px]">
              <div className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/[0.1]" />
              <div className="pointer-events-none absolute right-6 -bottom-12 w-24 h-24 rounded-full bg-white/[0.08]" />

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-medium text-white/95 truncate">
                    Total Expenses
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0">
                    Exp
                  </span>
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/20 text-white tabular-nums shrink-0">
                  {stats.expenseCount} {stats.expenseCount === 1 ? 'Entry' : 'Entries'}
                </span>
              </div>

              <div className="relative my-3 flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-white/85">Rs.</span>
                <span className="text-2xl 2xl:text-[28px] font-bold tracking-tight tabular-nums leading-none whitespace-nowrap">
                  {formatLKR(stats.expense)}
                </span>
              </div>

              <p className="relative text-xs text-white/85 tabular-nums truncate">
                {stats.budgetPct !== null
                  ? `${stats.budgetPct}% of monthly budget`
                  : stats.expDeltaPct !== null
                  ? `${stats.expDeltaPct >= 0 ? '↑ +' : '↓ '}${stats.expDeltaPct.toFixed(1)}% vs previous period`
                  : `${tfLabel} outflow`}
              </p>
            </div>

            {/* Cyan/Blue Gradient Card: Period Net Flow */}
            <div className="xl:col-span-3 relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#22D3EE] via-[#06B6D4] to-[#3B82F6] text-white flex flex-col justify-between min-h-[142px]">
              <div className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/[0.11]" />
              <div className="pointer-events-none absolute right-8 -bottom-12 w-24 h-24 rounded-full bg-white/[0.08]" />

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-medium text-white/95 truncate">
                    {tfLabel} Net Flow
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0">
                    Net
                  </span>
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/20 text-white tabular-nums shrink-0">
                  {stats.savedPct}% Saved
                </span>
              </div>

              <div className="relative my-3 flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-white/85">Rs.</span>
                <span className="text-2xl 2xl:text-[28px] font-bold tracking-tight tabular-nums leading-none whitespace-nowrap">
                  {stats.net < 0 ? `-${formatLKR(Math.abs(stats.net))}` : formatLKR(stats.net)}
                </span>
              </div>

              <p className="relative text-xs text-white/85 tabular-nums truncate">
                Balance: Rs. {formatCompactShort(netBalance)}
              </p>
            </div>

            {/* 2 Stacked Dark Compact Mini-Cards */}
            <div className="xl:col-span-3 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('settings')}
                className="flex-1 bg-[#111622] hover:bg-[#161B26] border border-white/[0.06] rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/25 flex items-center justify-center shrink-0">
                    <RotateCw className="w-4 h-4 text-pink-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC] leading-tight truncate">
                      Spending Cycles
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5 tabular-nums">
                      {stats.activeCycles} active tracking
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-pink-500/15 text-pink-300 border border-pink-500/25 tabular-nums shrink-0">
                  {stats.readyCycles} Ready
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('lent')}
                className="flex-1 bg-[#111622] hover:bg-[#161B26] border border-white/[0.06] rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC] leading-tight truncate">
                      Total Lent Dues
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5 tabular-nums">
                      {stats.borrowerCount} {stats.borrowerCount === 1 ? 'Borrower' : 'Borrowers'} · Savings: Rs. {formatCompactShort(totalSavings)}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25 tabular-nums shrink-0">
                  Rs. {formatCompactShort(totalPendingLent)}
                </span>
              </button>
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
