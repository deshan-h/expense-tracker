import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  ReferenceDot,
} from 'recharts';
import { useAppContext } from '../../context/AppContext';
import Card from '../ui/Card';
import { cn } from '../../lib/utils';

const CustomTrendTooltip = ({ active, payload, formatLKR }) => {
  if (!active || !payload || !payload.length) return null;
  const dateStr = payload[0].payload.date;
  return (
    <div className="bg-[#161B26] border border-white/[0.1] p-3 rounded-xl shadow-2xl shadow-black/50">
      <p className="text-[11px] font-medium text-[#94A3B8] mb-2">{dateStr}</p>
      <div className="space-y-1.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2 text-[#CBD5E1]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-[#F8FAFC]">
              Rs. {formatLKR(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const PeakLabel = ({ viewBox, valueText }) => {
  if (!viewBox) return null;
  const { x, y } = viewBox;
  return (
    <g transform={`translate(${x}, ${Math.max(18, y - 24)})`}>
      <rect x={-50} y={-12} width={100} height={22} rx={11} fill="#7C3AED" />
      <text x={0} y={3} textAnchor="middle" fill="#F8FAFC" fontSize={10} fontWeight={600}>
        {valueText}
      </text>
    </g>
  );
};

const TIMEFRAME_LABELS = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  lastMonth: 'Previous Month',
  year: 'This Year',
};

const SERIES_CONFIG = [
  { key: 'Income', label: 'Income', color: '#60A5FA', dashed: false },
  { key: 'Expenses', label: 'Expenses', color: '#EC4899', dashed: true },
  { key: 'Lent', label: 'Lent', color: '#22D3EE', dashed: true },
  { key: 'Savings', label: 'Savings', color: '#10B981', dashed: false },
];

export default function CashFlowChart({
  formatCompact,
  formatLKR,
  timeframe = 'month',
  className,
}) {
  const { transactions = [], lentMoney = [], savings = [] } = useAppContext();
  const [visible, setVisible] = useState({
    Income: true,
    Expenses: true,
    Lent: true,
    Savings: true,
  });

  const toggleSeries = (key) => {
    setVisible((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one series stays visible
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  const { chartData, totals, incomeCount, peakPoint } = useMemo(() => {
    const now = new Date();
    const curM = now.getMonth();
    const curY = now.getFullYear();

    let buckets = [];
    let addToBucket;

    if (timeframe === 'year') {
      buckets = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(curY, i, 1);
        return {
          key: `${curY}-${i}`,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          date: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          Income: 0,
          Expenses: 0,
          Lent: 0,
          Savings: 0,
        };
      });
      addToBucket = (dateVal) => {
        const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
        if (Number.isNaN(d.getTime()) || d.getFullYear() !== curY) return null;
        return buckets[d.getMonth()] || null;
      };
    } else if (timeframe === 'week') {
      const start = new Date(now);
      const day = start.getDay();
      start.setDate(start.getDate() - day + (day === 0 ? -6 : 1));
      start.setHours(0, 0, 0, 0);

      buckets = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return {
          key: d.toDateString(),
          label: d.toLocaleDateString('en-US', { weekday: 'short' }),
          date: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
          Income: 0,
          Expenses: 0,
          Lent: 0,
          Savings: 0,
        };
      });
      const map = new Map(buckets.map((b) => [b.key, b]));
      addToBucket = (dateVal) => {
        const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
        if (Number.isNaN(d.getTime())) return null;
        return map.get(d.toDateString()) || null;
      };
    } else if (timeframe === 'today') {
      buckets = Array.from({ length: 24 }, (_, h) => ({
        key: h,
        label: String(h).padStart(2, '0'),
        date: `${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${String(h).padStart(2, '0')}:00`,
        Income: 0,
        Expenses: 0,
        Lent: 0,
        Savings: 0,
      }));
      addToBucket = (dateVal) => {
        const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
        if (Number.isNaN(d.getTime()) || d.toDateString() !== now.toDateString()) return null;
        return buckets[d.getHours()] || null;
      };
    } else {
      const isLast = timeframe === 'lastMonth';
      const targetM = isLast ? (curM === 0 ? 11 : curM - 1) : curM;
      const targetY = isLast ? (curM === 0 ? curY - 1 : curY) : curY;
      const days = new Date(targetY, targetM + 1, 0).getDate();

      buckets = Array.from({ length: days }, (_, i) => {
        const d = new Date(targetY, targetM, i + 1);
        return {
          key: i + 1,
          label: String(i + 1).padStart(2, '0'),
          date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          Income: 0,
          Expenses: 0,
          Lent: 0,
          Savings: 0,
        };
      });
      addToBucket = (dateVal) => {
        const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
        if (Number.isNaN(d.getTime())) return null;
        if (d.getMonth() !== targetM || d.getFullYear() !== targetY) return null;
        return buckets[d.getDate() - 1] || null;
      };
    }

    const sums = { Income: 0, Expenses: 0, Lent: 0, Savings: 0 };
    let incCount = 0;

    transactions.forEach((t) => {
      const b = addToBucket(t.date);
      if (!b) return;
      const amt = Number(t.amount) || 0;
      if (t.type === 'Income' || t.type === 'POS Income') {
        b.Income += amt;
        sums.Income += amt;
        incCount += 1;
      } else if (t.type === 'Expense') {
        b.Expenses += amt;
        sums.Expenses += amt;
      }
    });

    lentMoney.forEach((person) => {
      if ((person.debtType || 'lent') !== 'lent') return;
      if (Array.isArray(person.history) && person.history.length > 0) {
        person.history.forEach((item) => {
          if (item.entryType !== 'borrow') return;
          const b = addToBucket(item.date);
          if (!b) return;
          const amt = Number(item.amount) || 0;
          b.Lent += amt;
          sums.Lent += amt;
        });
      } else {
        const b = addToBucket(person.date || person.created_at);
        if (!b) return;
        const amt = Number(person.totalAmount || person.amount) || 0;
        b.Lent += amt;
        sums.Lent += amt;
      }
    });

    savings.forEach((s) => {
      if (s.type !== 'Deposit' && s.type !== 'Initial') return;
      const b = addToBucket(s.date);
      if (!b) return;
      const amt = Number(s.amount) || 0;
      b.Savings += amt;
      sums.Savings += amt;
    });

    let peak = null;
    const checkSeries = visible.Income
      ? ['Income']
      : ['Expenses', 'Savings', 'Lent'].filter((k) => visible[k]);

    checkSeries.forEach((key) => {
      buckets.forEach((b) => {
        if (b[key] > 0 && (!peak || b[key] > peak.value)) {
          peak = { label: b.label, value: b[key], key };
        }
      });
    });

    return {
      chartData: buckets,
      totals: sums,
      incomeCount: incCount,
      peakPoint: peak,
    };
  }, [transactions, lentMoney, savings, timeframe, visible]);

  const tfLabel = TIMEFRAME_LABELS[timeframe] || 'This Month';
  const peakText = peakPoint
    ? `Peak · Rs. ${
        peakPoint.value >= 1000
          ? `${(peakPoint.value / 1000).toFixed(1)}k`
          : Math.round(peakPoint.value)
      }`
    : '';

  return (
    <Card className={className} bodyClassName="p-5 sm:p-6 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-[#F8FAFC]">
              Income, Expenses, Lent &amp; Savings Trends
            </h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
              Cash Flow
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.04] text-[#94A3B8] border border-white/[0.06]">
              {tfLabel}
            </span>
          </div>
          <span className="text-[11px] text-[#64748B]">Click series to toggle</span>
        </div>

        {/* Toggleable Series Pills with Inline Totals */}
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          {SERIES_CONFIG.map((s) => {
            const isOn = visible[s.key];
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={cn(
                  'h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                  isOn
                    ? 'bg-[#161B26] border-white/[0.09] text-[#F8FAFC]'
                    : 'bg-transparent border-white/[0.05] text-[#64748B] opacity-55 hover:opacity-80'
                )}
              >
                <span
                  className={cn('w-3.5 inline-block', s.dashed ? 'border-t-2 border-dotted' : 'h-0.5 rounded-full')}
                  style={s.dashed ? { borderColor: s.color } : { backgroundColor: s.color }}
                />
                <span className="text-[#94A3B8]">{s.label}</span>
                <span className="font-semibold" style={{ color: isOn ? s.color : '#64748B' }}>
                  Rs. {formatCompact(totals[s.key])}
                </span>
                {s.key === 'Income' && (
                  <span className="text-[10px] text-[#64748B]">({incomeCount})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Smooth Multi-Line Chart */}
      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 28, right: 14, left: -14, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              stroke="#64748B"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              minTickGap={12}
            />
            <YAxis
              stroke="#64748B"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`)}
            />
            <Tooltip content={<CustomTrendTooltip formatLKR={formatLKR} />} />
            {visible.Income && (
              <Line
                type="monotone"
                dataKey="Income"
                stroke="#60A5FA"
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 5, fill: '#60A5FA', stroke: '#F8FAFC', strokeWidth: 2 }}
              />
            )}
            {visible.Expenses && (
              <Line
                type="monotone"
                dataKey="Expenses"
                stroke="#EC4899"
                strokeWidth={2}
                strokeDasharray="3 4"
                dot={false}
                activeDot={{ r: 4, fill: '#EC4899', stroke: '#F8FAFC', strokeWidth: 1.5 }}
              />
            )}
            {visible.Lent && (
              <Line
                type="monotone"
                dataKey="Lent"
                stroke="#22D3EE"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{ r: 4, fill: '#22D3EE', stroke: '#F8FAFC', strokeWidth: 1.5 }}
              />
            )}
            {visible.Savings && (
              <Line
                type="monotone"
                dataKey="Savings"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#10B981', stroke: '#F8FAFC', strokeWidth: 1.5 }}
              />
            )}
            {peakPoint && (
              <ReferenceDot
                x={peakPoint.label}
                y={peakPoint.value}
                r={5}
                fill="#22D3EE"
                stroke="#F8FAFC"
                strokeWidth={2}
                label={<PeakLabel valueText={peakText} />}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
