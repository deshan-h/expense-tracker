import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
} from 'recharts';
import { useAppContext } from '../../context/AppContext';

export default function YearlyOverviewChart({ formatCompact, formatLKR }) {
  const { transactions = [], lentMoney = [], savings = [] } = useAppContext();

  const { currentYear, yearlyOverviewData, totalIncome, totalExpense, totalNet } = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();

    const data = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(year, i, 1);
      return {
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        Income: 0,
        Expense: 0,
        Lent: 0,
        Savings: 0,
      };
    });

    let inc = 0;
    let exp = 0;

    transactions.forEach((t) => {
      const td = new Date(t.date);
      if (td.getFullYear() === year) {
        const m = td.getMonth();
        const amt = Number(t.amount) || 0;
        if (t.type === 'Income' || t.type === 'POS Income') {
          data[m].Income += amt;
          inc += amt;
        } else if (t.type === 'Expense') {
          data[m].Expense += amt;
          exp += amt;
        }
      }
    });

    lentMoney.forEach((person) => {
      if ((person.debtType || 'lent') !== 'lent') return;
      if (Array.isArray(person.history) && person.history.length > 0) {
        person.history.forEach((item) => {
          if (item.entryType !== 'borrow') return;
          const td = new Date(item.date);
          if (!Number.isNaN(td.getTime()) && td.getFullYear() === year) {
            data[td.getMonth()].Lent += Number(item.amount) || 0;
          }
        });
      } else {
        const td = new Date(person.date || person.created_at);
        if (!Number.isNaN(td.getTime()) && td.getFullYear() === year) {
          data[td.getMonth()].Lent += Number(person.totalAmount || person.amount) || 0;
        }
      }
    });

    savings.forEach((t) => {
      const td = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      if (!Number.isNaN(td.getTime()) && td.getFullYear() === year) {
        if (t.type === 'Deposit' || t.type === 'Initial') {
          data[td.getMonth()].Savings += Number(t.amount) || 0;
        }
      }
    });

    return {
      currentYear: year,
      yearlyOverviewData: data,
      totalIncome: inc,
      totalExpense: exp,
      totalNet: inc - exp,
    };
  }, [transactions, lentMoney, savings]);

  const fmt = (val) => {
    if (formatCompact) return formatCompact(val);
    if (formatLKR) return formatLKR(val);
    return String(val);
  };

  return (
    <div className="bg-[#111622] p-5 sm:p-6 rounded-2xl border border-white/[0.06] flex flex-col h-full min-h-[340px]">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold text-[#F8FAFC] tracking-tight">
              Monthly Overview ({currentYear})
            </h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25">
              Annual
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>
              Income: <strong className="text-[#60A5FA] font-semibold">Rs. {fmt(totalIncome)}</strong>
            </span>
            <span className="text-[#475569]">•</span>
            <span>
              Expenses: <strong className="text-[#EC4899] font-semibold">Rs. {fmt(totalExpense)}</strong>
            </span>
            <span className="text-[#475569]">•</span>
            <span>
              Net:{' '}
              <strong
                className={`font-semibold ${
                  totalNet >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }`}
              >
                Rs. {fmt(totalNet)}
              </strong>
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
            Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#EC4899]" />
            Expense
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#06B6D4]" />
            Lent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#A855F7]" />
            Savings
          </span>
        </div>
      </div>

      <div className="w-full h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={yearlyOverviewData} margin={{ top: 10, right: 6, left: -12, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="month"
              stroke="#64748B"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#64748B"
              fontSize={11}
              tickFormatter={(val) =>
                val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`
              }
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.03)' }}
              formatter={(value) => `Rs. ${formatLKR ? formatLKR(value) : value}`}
              contentStyle={{
                backgroundColor: '#161B26',
                borderColor: 'rgba(255,255,255,0.1)',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#F8FAFC',
              }}
              itemStyle={{ color: '#CBD5E1' }}
            />
            <Bar dataKey="Income" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="Expense" fill="#EC4899" radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="Lent" fill="#06B6D4" radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="Savings" fill="#A855F7" radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
