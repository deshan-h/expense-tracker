import { cn } from '../../lib/utils';

export function Card({
  children,
  className,
  title,
  subtitle,
  icon: Icon,
  iconClassName = 'text-[#94A3B8]',
  actions,
  headerClassName,
  bodyClassName,
  noPadding = false,
}) {
  const hasHeader = title || subtitle || Icon || actions;

  return (
    <div
      className={cn(
        'bg-[#111622] border border-white/[0.06] rounded-2xl overflow-hidden',
        className
      )}
    >
      {hasHeader && (
        <div
          className={cn(
            'px-5 sm:px-6 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3',
            headerClassName
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && (
              <div className="w-8 h-8 rounded-full bg-[#161B26] border border-white/[0.06] flex items-center justify-center shrink-0">
                <Icon className={cn('w-4 h-4', iconClassName)} />
              </div>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="text-[15px] font-semibold text-[#F8FAFC] tracking-tight truncate">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-[#94A3B8] truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={cn(!noPadding && (hasHeader ? 'px-5 sm:px-6 pb-5 sm:pb-6' : 'p-5 sm:p-6'), bodyClassName)}>
        {children}
      </div>
    </div>
  );
}

export default Card;
