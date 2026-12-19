import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { HeartCrack, X, Calendar, AlertTriangle, ArrowRight } from 'lucide-react';
import { getWeekdayShort } from '../../utils/cycle';

export default function CycleBreakModal({
  isOpen,
  template,
  cycleStatus,
  isConfirming = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isConfirming) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isConfirming, onCancel]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && template && cycleStatus && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !isConfirming && onCancel()}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cycle-break-modal-title"
            className="bg-gradient-to-br from-[#12172a] via-[#0c1120] to-[#070a14] border border-rose-500/30 p-6 sm:p-7 rounded-[2rem] shadow-2xl shadow-rose-950/40 max-w-md w-full relative overflow-hidden"
          >
            {/* Top warning bar & subtle glow */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500" />
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-rose-500/15 rounded-full blur-[70px] pointer-events-none" />

            {/* Close button */}
            <button
              type="button"
              disabled={isConfirming}
              onClick={onCancel}
              aria-label="Close modal"
              className="absolute top-5 right-5 text-gray-500 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-gray-800/70 disabled:opacity-40 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-start gap-3.5 mb-5 relative z-10 pr-8">
              <div className="w-12 h-12 bg-rose-500/15 rounded-2xl flex items-center justify-center border border-rose-500/30 shadow-inner shrink-0">
                <HeartCrack className="w-6 h-6 text-rose-400" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400 block mb-0.5">
                  Cycle Break Warning
                </span>
                <h3
                  id="cycle-break-modal-title"
                  className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug"
                >
                  Break &ldquo;{template.name}&rdquo; Cycle?
                </h3>
                <p className="text-xs text-gray-400 mt-0.5 font-medium">
                  {cycleStatus.cycle}-day cycle period is still active
                </p>
              </div>
            </div>

            {/* Date comparison cards */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 mb-4 relative z-10">
              <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-3">
                <span className="text-[9px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3 text-gray-400" /> Last Expense
                </span>
                <p className="text-sm font-black font-mono text-gray-100">
                  {cycleStatus.lastPaidDateStr}
                </p>
                <p className="text-[10px] text-gray-500 font-semibold mt-0.5">
                  {getWeekdayShort(cycleStatus.lastPaidDateStr)}
                </p>
              </div>

              <ArrowRight className="w-4 h-4 text-gray-600 shrink-0" />

              <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-3">
                <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3 text-emerald-400" /> Next Allowed
                </span>
                <p className="text-sm font-black font-mono text-emerald-300">
                  {cycleStatus.nextDueDateStr}
                </p>
                <p className="text-[10px] text-emerald-400/70 font-semibold mt-0.5">
                  {getWeekdayShort(cycleStatus.nextDueDateStr)}
                </p>
              </div>
            </div>

            {/* Warning details */}
            <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl p-3.5 mb-5 relative z-10 space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-gray-200 leading-relaxed">
                  You last recorded this expense on{' '}
                  <span className="font-mono font-bold text-white">{cycleStatus.lastPaidDateStr}</span>.
                  Your next allowed date is{' '}
                  <span className="font-mono font-bold text-emerald-300">{cycleStatus.nextDueDateStr}</span>.
                  If you record it on{' '}
                  <span className="font-mono font-bold text-rose-300">{cycleStatus.selectedDateStr}</span>{' '}
                  ({getWeekdayShort(cycleStatus.selectedDateStr)}), you will be{' '}
                  <span className="font-bold text-amber-300">
                    {cycleStatus.daysLeft} day{cycleStatus.daysLeft === 1 ? '' : 's'} early
                  </span>{' '}
                  and the cycle will break!
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-rose-500/15 text-[11px]">
                <span className="text-gray-400 font-semibold">Cycle Breaks Count</span>
                <span className="font-mono font-black text-rose-300 flex items-center gap-1.5">
                  <span>{cycleStatus.breakCount}</span>
                  <ArrowRight className="w-3 h-3 text-rose-500" />
                  <span className="text-rose-200 bg-rose-500/25 px-2 py-0.5 rounded-md border border-rose-500/30">
                    {cycleStatus.breakCount + 1}
                  </span>
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-3 relative z-10">
              <button
                type="button"
                disabled={isConfirming}
                onClick={onCancel}
                className="flex-1 py-3.5 px-4 bg-gray-800/90 hover:bg-gray-700 border border-gray-700/80 text-gray-200 hover:text-white font-bold rounded-xl transition-all text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={onConfirm}
                className="flex-1 py-3.5 px-4 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white font-black rounded-xl transition-all text-xs uppercase tracking-wider shadow-lg shadow-rose-900/40 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isConfirming ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <HeartCrack className="w-4 h-4" />
                    Confirm Break
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
