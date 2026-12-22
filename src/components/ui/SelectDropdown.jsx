import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export function SelectDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  icon: Icon,
  className,
  triggerClassName,
  menuClassName,
  align = 'left',
  size = 'md',
  disabled = false,
  emptyText = 'No options',
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(264, Math.max(48, options.length * 36 + 10));
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuStyle({
      position: 'fixed',
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      left: align === 'right' ? undefined : rect.left,
      right: align === 'right' ? window.innerWidth - rect.right : undefined,
      minWidth: Math.max(rect.width, 160),
      maxWidth: Math.max(rect.width, 280),
      zIndex: 9999,
    });
  }, [align, options.length]);

  useEffect(() => {
    if (!open) return;

    const onOutside = (e) => {
      if (triggerRef.current?.contains(e.target)) return;
      if (menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      updatePosition();
    };

    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const normalized = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selected = normalized.find((o) => String(o.value) === String(value));

  return (
    <div className={cn('relative w-full', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={cn(
          'w-full flex items-center justify-between gap-2 bg-[#161B26] hover:bg-white/[0.06] border border-white/[0.08] rounded-xl text-[#F8FAFC] transition-colors duration-150 focus:outline-none focus:border-[#3B82F6] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-[13px]',
          open && 'border-[#3B82F6]',
          triggerClassName
        )}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {Icon && <Icon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />}
          <span className={cn('truncate', !selected && 'text-[#64748B]')}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'w-3.5 h-3.5 text-[#94A3B8] shrink-0 transition-transform duration-150',
            open && 'rotate-180 text-[#60A5FA]'
          )}
        />
      </button>

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            className={cn(
              'bg-[#111622] border border-white/[0.1] rounded-xl p-1 shadow-xl shadow-black/60 max-h-64 overflow-y-auto custom-scrollbar',
              menuClassName
            )}
          >
            {normalized.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#64748B] text-center">{emptyText}</div>
            ) : (
              normalized.map((opt) => {
                const isActive = String(opt.value) === String(value);
                return (
                  <button
                    key={`${opt.value}-${opt.label}`}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                      isActive
                        ? 'bg-[#3B82F6]/15 text-[#60A5FA] font-medium'
                        : 'text-[#CBD5E1] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isActive && <Check className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

export default SelectDropdown;
