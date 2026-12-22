import { useMemo } from 'react';
import { useAppContext } from '../../context/AppContext';
import Card from '../ui/Card';

export function BudgetProgress({ formatLKR, className }) {
  const { transactions = [], categories = [] } = useAppContext();

  const { monthLabel, budgetRows } = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const rows = categories
      .filter((c) => c.target && c.type !== 'Income')
      .map((cat) => {
        const spent = transactions
          .filter((t) => t.type === 'Expense' && t.category === cat.name)
          .filter((t) => {
            const d = new Date(t.date);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          })
          .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

        const limit = parseFloat(cat.target) || 0;
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        return { id: cat.id, name: cat.name, spent, limit, pct };
      })
      .sort((a, b) => b.pct - a.pct);

    return {
      monthLabel: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      budgetRows: rows,
    };
  }, [categories, transactions]);

  return (
    <Card className={className} title="Monthly Budgets" subtitle={monthLabel}>
      {budgetRows.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-white/[0.08]">
          <p className="text-xs font-medium text-[#94A3B8]">No category budgets set yet</p>
          <p className="text-[11px] text-[#64748B] mt-1">
            Add monthly limits in Settings to track progress here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {budgetRows.map((row) => {
            const barWidth = Math.min(100, Math.max(0, row.pct));
            const isOver = row.pct >= 100;
            const isNear = !isOver && row.pct >= 80;
            const barColor = isOver
              ? 'bg-[#F43F5E]'
              : isNear
              ? 'bg-[#F59E0B]'
              : 'bg-[#3B82F6]';
            const pctColor = isOver
              ? 'text-[#F43F5E]'
              : isNear
              ? 'text-[#F59E0B]'
              : 'text-[#94A3B8]';

            return (
              <div key={row.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#F8FAFC] truncate">{row.name}</span>
                  <span className="tabular-nums shrink-0 text-[#94A3B8]">
                    <span className="font-medium text-[#F8FAFC]">
                      Rs. {formatLKR(row.spent)}
                    </span>
                    {' / '}
                    <span>Rs. {formatLKR(row.limit)}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <span className={`text-[11px] font-medium tabular-nums w-9 text-right ${pctColor}`}>
                    {row.pct}%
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

export default BudgetProgress;
