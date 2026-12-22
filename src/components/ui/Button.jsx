import { forwardRef } from 'react';
import { cn } from '../../lib/utils';

const VARIANT_MAP = {
  primary: 'bg-[#3B82F6] hover:bg-[#2563EB] text-[#F8FAFC] border border-transparent',
  secondary: 'bg-[#161B26] hover:bg-white/[0.08] text-[#F8FAFC] border border-white/[0.08]',
  outline: 'bg-transparent hover:bg-white/[0.04] text-[#CBD5E1] hover:text-[#F8FAFC] border border-white/[0.08]',
  danger: 'bg-[#F43F5E]/12 hover:bg-[#F43F5E]/20 text-[#F43F5E] border border-[#F43F5E]/25',
  dangerSolid: 'bg-[#F43F5E] hover:bg-[#E11D48] text-[#F8FAFC] border border-transparent',
  success: 'bg-[#10B981]/12 hover:bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/25',
  successSolid: 'bg-[#10B981] hover:bg-[#059669] text-[#F8FAFC] border border-transparent',
  ghost: 'bg-transparent hover:bg-white/[0.05] text-[#94A3B8] hover:text-[#F8FAFC] border border-transparent',
};

const SIZE_MAP = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm gap-2 rounded-xl',
  icon: 'h-8 w-8 p-0 rounded-lg',
  iconMd: 'h-9 w-9 p-0 rounded-lg',
};

export const Button = forwardRef(
  (
    {
      children,
      variant = 'secondary',
      size = 'md',
      icon: Icon,
      iconRight: IconRight,
      loading = false,
      disabled = false,
      className,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          'inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0',
          VARIANT_MAP[variant] || VARIANT_MAP.secondary,
          SIZE_MAP[size] || SIZE_MAP.md,
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin shrink-0" />
        ) : (
          Icon && <Icon className="w-4 h-4 shrink-0" />
        )}
        {children}
        {!loading && IconRight && <IconRight className="w-4 h-4 shrink-0" />}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
