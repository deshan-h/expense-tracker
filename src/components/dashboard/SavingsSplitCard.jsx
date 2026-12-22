import Card from '../ui/Card';

export function SavingsSplitCard({
  income = 0,
  expense = 0,
  budgetTarget = 0,
  timeframeLabel = 'This Month',
  formatLKR,
  className,
}) {
  const safeIncome = Math.max(0, Number(income) || 0);
  const safeExpense = Math.max(0, Number(expense) || 0);
  const net = safeIncome - safeExpense;

  const totalFlow = safeIncome + safeExpense;
  const maxBase = Math.max(safeIncome, safeExpense, 1);

  const incomePct = totalFlow > 0 ? Math.round((safeIncome / maxBase) * 100) : 0;
  const expensePct = totalFlow > 0 ? Math.round((safeExpense / maxBase) * 100) : 0;

  const hasGoal = budgetTarget > 0;
  const budgetPct = hasGoal ? Math.round((safeExpense / budgetTarget) * 100) : 0;
  const budgetBarWidth = Math.min(100, Math.max(0, budgetPct));
  const isOverBudget = budgetPct >= 100;
  const isNearBudget = !isOverBudget && budgetPct >= 80;

  const budgetBarColor = isOverBudget
    ? 'bg-[#F43F5E]'
    : isNearBudget
    ? 'bg-[#F59E0B]'
    : 'bg-[#3B82F6]';
  const budgetPctColor = isOverBudget
    ? 'text-[#F43F5E]'
    : isNearBudget
    ? 'text-[#F59E0B]'
    : 'text-[#94A3B8]';

  const spendVsIncomePct =
    safeIncome > 0 ? Math.round((safeExpense / safeIncome) * 100) : safeExpense > 0 ? 100 : 0;

  return (
    <Card
      className={className}
      bodyClassName="p-5 sm:p-6 flex flex-col justify-between h-full gap-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[15px] font-semibold text-[#F8FAFC] truncate">
            Income vs Expenses
          </h3>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25 shrink-0">
            Compare
          </span>
        </div>
        <span className="text-xs text-[#64748B] shrink-0">{timeframeLabel}</span>
      </div>

      {/* Horizontal Bars */}
      <div className="space-y-5 flex-1 flex flex-col justify-center">
        {/* Income Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#F8FAFC] truncate">Income</span>
            <span className="tabular-nums shrink-0 text-[#94A3B8]">
              <span className="font-semibold text-[#F8FAFC]">
                Rs. {formatLKR(safeIncome)}
              </span>
              {' / '}
              <span>Rs. {formatLKR(totalFlow > 0 ? maxBase : 0)}</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-white/[0.06] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${incomePct}%` }}
              />
            </div>
            <span className="text-xs font-semibold tabular-nums w-10 text-right text-[#10B981]">
              {incomePct}%
            </span>
          </div>
        </div>

        {/* Expenses Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#F8FAFC] truncate">Expenses</span>
            <span className="tabular-nums shrink-0 text-[#94A3B8]">
              <span className="font-semibold text-[#F8FAFC]">
                Rs. {formatLKR(safeExpense)}
              </span>
              {' / '}
              <span>Rs. {formatLKR(totalFlow > 0 ? maxBase : 0)}</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-white/[0.06] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F43F5E] transition-all duration-300"
                style={{ width: `${expensePct}%` }}
              />
            </div>
            <span className="text-xs font-semibold tabular-nums w-10 text-right text-[#F43F5E]">
              {expensePct}%
            </span>
          </div>
        </div>

        {/* Optional Monthly Budget Limit Bar */}
        {hasGoal && (
          <div className="space-y-2 pt-3 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#94A3B8] truncate">Monthly Budget</span>
              <span className="tabular-nums shrink-0 text-[#94A3B8]">
                <span className="font-semibold text-[#F8FAFC]">
                  Rs. {formatLKR(safeExpense)}
                </span>
                {' / '}
                <span>Rs. {formatLKR(budgetTarget)}</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${budgetBarColor}`}
                  style={{ width: `${budgetBarWidth}%` }}
                />
              </div>
              <span className={`text-[11px] font-semibold tabular-nums w-10 text-right ${budgetPctColor}`}>
                {budgetPct}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer Summary */}
      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06] text-xs">
        <span className="text-[#94A3B8]">
          {net >= 0 ? 'Net Surplus' : 'Over Income'}
          <span className="text-[#64748B] ml-1.5 tabular-nums">
            ({spendVsIncomePct}% of income spent)
          </span>
        </span>
        <span
          className={`font-semibold tabular-nums shrink-0 ${
            net >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
          }`}
        >
          {net >= 0 ? '+' : '-'}Rs. {formatLKR(Math.abs(net))}
        </span>
      </div>
    </Card>
  );
}

export default SavingsSplitCard;
