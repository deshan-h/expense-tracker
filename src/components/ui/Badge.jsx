import { cn } from '../../lib/utils';

const TONE_MAP = {
  blue: 'text-[#60A5FA] bg-[#3B82F6]/12 border-[#3B82F6]/20',
  emerald: 'text-[#10B981] bg-[#10B981]/12 border-[#10B981]/20',
  amber: 'text-[#F59E0B] bg-[#F59E0B]/12 border-[#F59E0B]/20',
  rose: 'text-[#F43F5E] bg-[#F43F5E]/12 border-[#F43F5E]/20',
  purple: 'text-[#A78BFA] bg-[#8B5CF6]/12 border-[#8B5CF6]/20',
  cyan: 'text-[#22D3EE] bg-[#06B6D4]/12 border-[#06B6D4]/20',
  slate: 'text-[#CBD5E1] bg-white/[0.04] border-white/[0.08]',
};

const DOT_MAP = {
  blue: 'bg-[#3B82F6]',
  emerald: 'bg-[#10B981]',
  amber: 'bg-[#F59E0B]',
  rose: 'bg-[#F43F5E]',
  purple: 'bg-[#8B5CF6]',
  cyan: 'bg-[#06B6D4]',
  slate: 'bg-[#94A3B8]',
};

export function Badge({ children, tone = 'slate', dot = false, className, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-full border whitespace-nowrap leading-4 tabular-nums',
        TONE_MAP[tone] || TONE_MAP.slate,
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', DOT_MAP[tone] || DOT_MAP.slate)} />
      )}
      {children}
    </span>
  );
}

export default Badge;
