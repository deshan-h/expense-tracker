import { cn } from '../../lib/utils';

export function KpiCard({
  label,
  value,
  subtext,
  subtextTone = 'muted',
  prefix = 'Rs. ',
  valueClassName = 'text-[#F8FAFC]',
  className,
  onClick,
}) {
  const toneClasses = {
    positive: 'text-[#10B981]',
    negative: 'text-[#F43F5E]',
    warning: 'text-[#F59E0B]',
    muted: 'text-[#94A3B8]',
  };

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-[#111622] border border-white/[0.06] rounded-2xl p-5 flex flex-col justify-between gap-2 transition-colors duration-150',
        onClick && 'cursor-pointer hover:border-white/[0.12]',
        className
      )}
    >
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p
        className={cn(
          'text-xl sm:text-2xl font-semibold tracking-tight tabular-nums truncate',
          valueClassName
        )}
      >
        {prefix && <span className="text-[#94A3B8] font-medium mr-1">{prefix}</span>}
        {value}
      </p>
      {subtext && (
        <p className={cn('text-xs tabular-nums truncate', toneClasses[subtextTone] || toneClasses.muted)}>
          {subtext}
        </p>
      )}
    </div>
  );
}

export default KpiCard;
