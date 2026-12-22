import { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Handshake, Wallet } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_WALLET_ID } from '../../hooks/useWallets';
import ExpenseCalendarWidget from './ExpenseCalendarWidget';
import { cn } from '../../lib/utils';

const CustomAreaTooltip = ({ active, payload, formatLKR }) => {
  if (!active || !payload || !payload.length) return null;
  const dateStr = payload[0].payload.date;
  return (
    <div className="bg-[#161B26] border border-white/[0.1] p-3 rounded-xl shadow-2xl shadow-black/50">
      <p className="text-[#94A3B8] text-[11px] font-medium mb-2">{dateStr}</p>
      <div className="space-y-1.5">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2 text-[#CBD5E1]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums" style={{ color: entry.color }}>
              Rs. {formatLKR(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function LentAndSavingsCharts({
  formatCompact,
  formatLKR,
  showCalendar = true,
}) {
  const {
    lentMoney = [],
    savings = [],
    wallets = [],
    totalPendingLent = 0,
  } = useAppContext();

  const [selectedWalletId, setSelectedWalletId] = useState('all');

  const { lentChartData, walletChartData, walletStats, todayFormattedStr } = useMemo(() => {
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    const todayStr = today.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const makeEmptyDays = () => {
      const map = {};
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(currentYear, currentMonth, i);
        const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        map[dateStr] = {
          date: dateStr,
          day: String(i).padStart(2, '0'),
          Lent: 0,
          Received: 0,
          Deposit: 0,
          Withdrawal: 0,
        };
      }
      return map;
    };

    const lentMap = makeEmptyDays();
    lentMoney.forEach((person) => {
      if ((person.debtType || 'lent') !== 'lent' || !Array.isArray(person.history)) return;
      person.history.forEach((item) => {
        const d = new Date(item.date);
        if (Number.isNaN(d.getTime())) return;
        if (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear) return;
        const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        if (!lentMap[dateStr]) return;
        if (item.entryType === 'borrow') lentMap[dateStr].Lent += Number(item.amount) || 0;
        else if (item.entryType === 'payment') lentMap[dateStr].Received += Number(item.amount) || 0;
      });
    });

    // Resolve wallet fallback for legacy records without wallet_id
    const nsbWallet =
      wallets.find((w) => String(w.name || '').toLowerCase().trim() === 'nsb savings') ||
      wallets[0];
    const fallbackId = nsbWallet?.id || DEFAULT_WALLET_ID;
    const validIds = new Set(wallets.map((w) => w.id));

    const walletMap = makeEmptyDays();
    let totalIn = 0;
    let totalOut = 0;
    let monthIn = 0;
    let monthOut = 0;

    savings.forEach((curr) => {
      const targetId =
        curr.wallet_id && validIds.has(curr.wallet_id) ? curr.wallet_id : fallbackId;
      if (selectedWalletId !== 'all' && targetId !== selectedWalletId) return;

      const amt = Number(curr.amount) || 0;
      const isDeposit = curr.type === 'Deposit' || curr.type === 'Initial';
      const isWithdrawal = curr.type === 'Withdrawal';

      if (isDeposit) totalIn += amt;
      else if (isWithdrawal) totalOut += amt;

      const d = curr.date?.toDate ? curr.date.toDate() : new Date(curr.date);
      if (Number.isNaN(d.getTime())) return;
      if (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear) return;

      if (isDeposit) monthIn += amt;
      else if (isWithdrawal) monthOut += amt;

      const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      if (!walletMap[dateStr]) return;
      if (isDeposit) walletMap[dateStr].Deposit += amt;
      else if (isWithdrawal) walletMap[dateStr].Withdrawal += amt;
    });

    const balance = totalIn - totalOut;
    const remainingPct =
      totalIn > 0 ? Math.max(0, Math.min(100, Math.round((balance / totalIn) * 100))) : 0;

    return {
      lentChartData: Object.values(lentMap),
      walletChartData: Object.values(walletMap),
      walletStats: { totalIn, totalOut, balance, monthIn, monthOut, remainingPct },
      todayFormattedStr: todayStr,
    };
  }, [lentMoney, savings, wallets, selectedWalletId]);

  const activeWalletObj =
    selectedWalletId !== 'all' ? wallets.find((w) => w.id === selectedWalletId) : null;

  return (
    <div className={showCalendar ? 'grid grid-cols-1 lg:grid-cols-2 gap-6' : 'w-full'}>
      <div
        className={
          showCalendar
            ? 'flex flex-col gap-6 h-full'
            : 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch'
        }
      >
        {/* Lent Money Trend */}
        <div className="bg-[#111622] p-5 sm:p-6 rounded-2xl border border-white/[0.06] flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-blue-500/15 border border-blue-500/25 rounded-xl flex items-center justify-center text-blue-400 shrink-0">
                <Handshake className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Lent Money Trend</h3>
                <p className="text-[11px] text-[#64748B]">Lent vs Received this month</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-lg font-semibold text-blue-400 tabular-nums block leading-tight">
                Rs. {formatCompact(totalPendingLent)}
              </span>
              <span className="text-[10px] text-[#94A3B8] font-medium uppercase tracking-wider bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20 inline-block mt-1">
                Total Pending
              </span>
            </div>
          </div>

          <div className="w-full h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lentChartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="date"
                  stroke="#64748B"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={20}
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={10}
                  tickFormatter={(val) => formatCompact(val)}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <ReferenceLine x={todayFormattedStr} stroke="#f59e0b" strokeDasharray="3 3" />
                <defs>
                  <linearGradient id="colorLentChart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorReceivedChart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Tooltip content={<CustomAreaTooltip formatLKR={formatLKR} />} />
                <Area
                  type="monotone"
                  dataKey="Lent"
                  stroke="#3b82f6"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#colorLentChart)"
                />
                <Area
                  type="monotone"
                  dataKey="Received"
                  stroke="#a855f7"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#colorReceivedChart)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-[#94A3B8]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> Lent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#a855f7]" /> Received
              </span>
            </div>
            <span className="text-[#64748B]">Current month</span>
          </div>
        </div>

        {/* Wallets Trend (Replaces legacy Savings Trend) */}
        <div className="bg-[#111622] p-5 sm:p-6 rounded-2xl border border-white/[0.06] flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 bg-emerald-500/15 border border-emerald-500/25 rounded-xl flex items-center justify-center text-emerald-400 shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">
                  {activeWalletObj ? `${activeWalletObj.name} Trend` : 'Wallets Trend'}
                </h3>
                <p className="text-[11px] text-[#64748B] truncate">
                  Deposits vs Withdrawals · {walletStats.remainingPct}% left of inflow
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span
                className={cn(
                  'text-lg font-semibold tabular-nums block leading-tight',
                  walletStats.balance < 0 ? 'text-[#F43F5E]' : 'text-emerald-400'
                )}
              >
                Rs. {formatLKR(walletStats.balance)}
              </span>
              <span className="text-[10px] text-[#94A3B8] font-medium uppercase tracking-wider bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 inline-block mt-1">
                {activeWalletObj ? activeWalletObj.account_type : 'All Wallets'}
              </span>
            </div>
          </div>

          {/* Wallet Filter Pills */}
          {wallets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedWalletId('all')}
                className={cn(
                  'h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                  selectedWalletId === 'all'
                    ? 'bg-[#10B981] border-[#10B981] text-white'
                    : 'bg-[#161B26] border-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC]'
                )}
              >
                All Wallets
              </button>
              {wallets.map((w) => {
                const active = selectedWalletId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWalletId(w.id)}
                    className={cn(
                      'h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                      active
                        ? 'bg-[#10B981] border-[#10B981] text-white'
                        : 'bg-[#161B26] border-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC]'
                    )}
                  >
                    {w.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="w-full h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={walletChartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="date"
                  stroke="#64748B"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={20}
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={10}
                  tickFormatter={(val) => formatCompact(val)}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <ReferenceLine x={todayFormattedStr} stroke="#f59e0b" strokeDasharray="3 3" />
                <defs>
                  <linearGradient id="colorDepositChart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorWithdrawalChart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Tooltip content={<CustomAreaTooltip formatLKR={formatLKR} />} />
                <Area
                  type="monotone"
                  dataKey="Deposit"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#colorDepositChart)"
                />
                <Area
                  type="monotone"
                  dataKey="Withdrawal"
                  stroke="#f43f5e"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#colorWithdrawalChart)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] tabular-nums">
            <div className="flex items-center gap-4 text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                In: <strong className="text-[#10B981] font-medium">Rs. {formatLKR(walletStats.totalIn)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
                Out: <strong className="text-[#F43F5E] font-medium">Rs. {formatLKR(walletStats.totalOut)}</strong>
              </span>
            </div>
            <span className="text-[#64748B]">
              This mo: +{formatCompact(walletStats.monthIn)} / -{formatCompact(walletStats.monthOut)}
            </span>
          </div>
        </div>
      </div>

      {showCalendar && (
        <div className="flex flex-col h-full">
          <ExpenseCalendarWidget formatCompact={formatCompact} />
        </div>
      )}
    </div>
  );
}
