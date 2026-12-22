import { useState, useEffect, useMemo, useRef, createElement } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Check,
  Paperclip,
  Tag,
  Wallet,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  Plus,
  Maximize2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getIconComponent, getIconColor } from '../../utils/icons';
import { getCycleStatus, findMatchingTrackedTemplate } from '../../utils/cycle';
import { useAppContext } from '../../context/AppContext';
import DateTimePicker from '../ui/DateTimePicker';
import SelectDropdown from '../ui/SelectDropdown';
import CycleBreakModal from '../ui/CycleBreakModal';
import { cn } from '../../lib/utils';

const CategoryIcon = ({ iconName, className }) =>
  createElement(getIconComponent(iconName), { className });

// Safe recursive-descent arithmetic evaluator (no eval / new Function)
const safeEvalMath = (raw) => {
  const normalized = String(raw || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, '');
  if (!normalized || !/^[0-9+\-*/().]+$/.test(normalized)) return null;

  let pos = 0;
  const parseExpr = () => {
    let val = parseTerm();
    while (pos < normalized.length && (normalized[pos] === '+' || normalized[pos] === '-')) {
      const op = normalized[pos++];
      const right = parseTerm();
      if (val === null || right === null) return null;
      val = op === '+' ? val + right : val - right;
    }
    return val;
  };
  const parseTerm = () => {
    let val = parseFactor();
    while (pos < normalized.length && (normalized[pos] === '*' || normalized[pos] === '/')) {
      const op = normalized[pos++];
      const right = parseFactor();
      if (val === null || right === null) return null;
      if (op === '/' && right === 0) return null;
      val = op === '*' ? val * right : val / right;
    }
    return val;
  };
  const parseFactor = () => {
    if (normalized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (normalized[pos] === '-') {
      pos++;
      const f = parseFactor();
      return f === null ? null : -f;
    }
    if (normalized[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (normalized[pos] !== ')') return null;
      pos++;
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < normalized.length && (/[0-9]/.test(normalized[pos]) || normalized[pos] === '.')) {
      if (normalized[pos] === '.') {
        if (hasDot) return null;
        hasDot = true;
      }
      pos++;
    }
    if (pos === start) return null;
    const num = parseFloat(normalized.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  };

  const result = parseExpr();
  if (pos !== normalized.length || result === null || !Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
};

const hasMathOperator = (val) => /[+\-*/×÷−()]/.test(String(val || ''));

const CALC_KEYS = ['+', '−', '×', '÷', '(', ')'];

export function AddExpenseModal({
  isOpen,
  onClose,
  categories = [],
  templates = [],
  handleAddTransaction,
  handleAddIncome,
  updateTemplate,
  formatLKR,
  onPushUndo,
  // Shared form state from App
  type,
  setType,
  category,
  setCategory,
  subcategory,
  setSubcategory,
  amount,
  setAmount,
  description,
  setDescription,
  date,
  setDate,
  time,
  setTime,
}) {
  const { wallets = [], addSub, setActiveTab } = useAppContext() || {};
  const [account, setAccount] = useState('Cash');
  // Local state isolates keystrokes from App.jsx so Dashboard & charts never re-render while typing
  const [localAmount, setLocalAmount] = useState('');
  const [localDescription, setLocalDescription] = useState('');
  const [catView, setCatView] = useState('main'); // 'main' | 'sub'
  const [isAddingSub, setIsAddingSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [isSavingSub, setIsSavingSub] = useState(false);
  const subInputRef = useRef(null);

  const accountOptions = useMemo(() => {
    const opts = [{ value: 'Cash', label: 'Cash' }];
    (wallets || []).forEach((w) => {
      if (!w?.name) return;
      if (String(w.name).trim().toLowerCase() === 'cash') return;
      opts.push({
        value: w.name,
        label: w.bank_name ? `${w.name} (${w.bank_name})` : w.name,
      });
    });
    return opts;
  }, [wallets]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [showTags, setShowTags] = useState(false);
  const [tags, setTags] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savingMode, setSavingMode] = useState('close'); // 'close' | 'new'
  const [pendingCycleBreak, setPendingCycleBreak] = useState(null);
  const [isConfirmingBreak, setIsConfirmingBreak] = useState(false);
  const amountInputRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !pendingCycleBreak && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    const raf = requestAnimationFrame(() => {
      amountInputRef.current?.focus();
    });
    return () => {
      window.removeEventListener('keydown', handleEsc);
      cancelAnimationFrame(raf);
    };
  }, [isOpen, onClose, pendingCycleBreak, isSaving]);

  // Reset drill-down state & sync local inputs when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setLocalAmount(amount ? String(amount) : '');
      setLocalDescription(description || '');
    } else {
      setCatView('main');
      setIsAddingSub(false);
      setNewSubName('');
    }
    // Only sync on open/close transition so typing stays 100% isolated in local state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const isMathExpr = hasMathOperator(localAmount);
  const calcPreview = useMemo(() => {
    if (!hasMathOperator(localAmount)) return null;
    return safeEvalMath(localAmount);
  }, [localAmount]);

  const evaluateAmountNow = () => {
    if (!hasMathOperator(localAmount)) return parseFloat(localAmount);
    const evaluated = safeEvalMath(localAmount);
    if (evaluated !== null && evaluated >= 0) {
      setLocalAmount(String(evaluated));
      return evaluated;
    }
    return NaN;
  };

  const appendCalcKey = (key) => {
    const op = key === '−' ? '-' : key === '×' ? '*' : key === '÷' ? '/' : key;
    setLocalAmount((prev) => `${prev || ''}${op}`);
    amountInputRef.current?.focus();
  };

  const isIncome = type === 'Income';
  const isTransfer = type === 'Transfer';

  const currentCategories = useMemo(() => {
    if (isIncome) return categories.filter((c) => c.type === 'Income');
    return categories.filter((c) => !c.type || c.type === 'Expense');
  }, [categories, isIncome]);

  const selectedCatObj = useMemo(
    () => categories.find((c) => c.name === category),
    [categories, category]
  );

  const handleAddNewSubcategory = async () => {
    const trimmed = newSubName.trim();
    if (!trimmed || !selectedCatObj?.id || !addSub || isSavingSub) return;
    setIsSavingSub(true);
    try {
      const ok = await addSub(selectedCatObj.id, trimmed);
      if (ok) {
        setSubcategory(trimmed);
        setNewSubName('');
        setIsAddingSub(false);
      }
    } finally {
      setIsSavingSub(false);
    }
  };

  const sortedTemplates = useMemo(() => {
    return [...(templates || [])]
      .map((tpl) => ({
        ...tpl,
        _cycleStatus: getCycleStatus(tpl),
      }))
      .sort((a, b) => {
        const aReady = a._cycleStatus?.isGoalReached ? 1 : 0;
        const bReady = b._cycleStatus?.isGoalReached ? 1 : 0;
        if (aReady !== bReady) return bReady - aReady;
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [templates]);

  const handleTypeSwitch = (nextType) => {
    if (nextType === type) return;
    setType(nextType);
    setCategory('');
    setSubcategory('');
    setSelectedTemplateId(null);
  };

  const handleSelectTemplate = (tpl) => {
    if (tpl.amount) setLocalAmount(String(tpl.amount));
    if (tpl.category) setCategory(tpl.category);
    if (tpl.subcategory) setSubcategory(tpl.subcategory);
    if (tpl.description || tpl.desc) setLocalDescription(tpl.description || tpl.desc);
    setSelectedTemplateId(tpl.id);
    if (type !== 'Expense') setType('Expense');
  };

  const buildNoteWithMeta = () => {
    const base = (localDescription || '').trim();
    const parts = [];
    if (base) parts.push(base);
    if (tags.trim()) parts.push(`[${tags.trim()}]`);
    if (receiptName) parts.push(`(Receipt: ${receiptName})`);
    return parts.join(' ');
  };

  const finalizeTrackedTemplateUpdate = async (matchedTpl, cycleStatus, isBreak) => {
    if (!matchedTpl || !updateTemplate || cycleStatus.isPastBeforeLastPaid) return false;
    const newBreakCount = isBreak ? cycleStatus.breakCount + 1 : cycleStatus.breakCount;
    const ok = await updateTemplate(matchedTpl.id, {
      lastPaidDate: cycleStatus.selectedDateStr,
      cycleBreakCount: newBreakCount,
    });
    if (ok && isBreak) {
      toast.error(
        `Cycle broken for "${matchedTpl.name}"! Next allowed was ${cycleStatus.nextDueDateStr} (${cycleStatus.daysLeft}d early). Total breaks: ${newBreakCount}`,
        { duration: 5000 }
      );
    } else if (ok && cycleStatus.hasLastPaid && cycleStatus.isGoalReached) {
      toast.success(`Cycle completed for "${matchedTpl.name}"!`, { duration: 3000 });
    }
    return ok;
  };

  const resetLocalMeta = () => {
    setSelectedTemplateId(null);
    setTags('');
    setShowTags(false);
    setReceiptName('');
    setLocalAmount('');
    setLocalDescription('');
    if (setAmount) setAmount('');
    if (setDescription) setDescription('');
  };

  const pushUndo = ({ result, txType, txAmount, txCategory, txSubcategory, txDesc, matchedTpl, cycleStatus, wasCycleBreak, templateUpdated }) => {
    if (!onPushUndo) return;
    onPushUndo({
      transactionId: result && typeof result === 'object' ? result.id : null,
      type: txType,
      label: txSubcategory ? `${txCategory} / ${txSubcategory}` : (txCategory || txDesc || txType),
      amount: txAmount,
      templateSnapshot:
        templateUpdated && matchedTpl && cycleStatus
          ? {
              id: matchedTpl.id,
              name: matchedTpl.name,
              prevLastPaidDate: matchedTpl.lastPaidDate || null,
              prevBreakCount: cycleStatus.breakCount,
              wasCycleBreak,
            }
          : null,
      timestamp: Date.now(),
    });
  };

  const handleConfirmCycleBreak = async () => {
    if (!pendingCycleBreak) return;
    setIsConfirmingBreak(true);
    try {
      const txAmount = pendingCycleBreak.numericAmount || parseFloat(localAmount) || 0;
      const finalNote = buildNoteWithMeta();
      const { template: matchedTpl, cycleStatus, keepOpen } = pendingCycleBreak;
      const result = await handleAddTransaction(null, finalNote || null, txAmount);
      if (result) {
        const templateUpdated = await finalizeTrackedTemplateUpdate(matchedTpl, cycleStatus, true);
        pushUndo({
          result,
          txType: 'Expense',
          txAmount,
          txCategory: category,
          txSubcategory: subcategory,
          txDesc: finalNote,
          matchedTpl,
          cycleStatus,
          wasCycleBreak: true,
          templateUpdated,
        });
        resetLocalMeta();
        setPendingCycleBreak(null);
        if (keepOpen) {
          setCatView('main');
          setIsAddingSub(false);
          setNewSubName('');
          requestAnimationFrame(() => amountInputRef.current?.focus());
        } else {
          onClose();
        }
      }
    } finally {
      setIsConfirmingBreak(false);
    }
  };

  const finishAfterSave = (keepOpen) => {
    resetLocalMeta();
    if (keepOpen) {
      setCatView('main');
      setIsAddingSub(false);
      setNewSubName('');
      requestAnimationFrame(() => amountInputRef.current?.focus());
    } else {
      onClose();
    }
  };

  const submitEntry = async (e, keepOpen = false) => {
    if (e && e.preventDefault) e.preventDefault();
    const numericAmount = evaluateAmountNow();
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      toast.error(isMathExpr ? 'Invalid calculation expression' : 'Please enter a valid amount');
      return;
    }

    const finalNote = buildNoteWithMeta();

    if (isTransfer) {
      toast('Transfer saved as expense entry.');
    }

    if (isIncome) {
      setSavingMode(keepOpen ? 'new' : 'close');
      setIsSaving(true);
      try {
        const result = handleAddIncome
          ? await handleAddIncome(e, category || 'Other', finalNote || null, numericAmount)
          : false;
        if (result) {
          pushUndo({
            result,
            txType: 'Income',
            txAmount: numericAmount,
            txCategory: category || 'Other',
            txSubcategory: '',
            txDesc: finalNote,
          });
          finishAfterSave(keepOpen);
        }
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Expense (or Transfer recorded under expense) — check cycle break
    const matchedTpl = findMatchingTrackedTemplate({
      templates,
      selectedTemplateId,
      type: 'Expense',
      category,
      subcategory,
      description: localDescription,
    });
    const cycleStatus = matchedTpl ? getCycleStatus(matchedTpl, date) : null;

    if (matchedTpl && cycleStatus?.isEarlyBreak) {
      setPendingCycleBreak({ template: matchedTpl, cycleStatus, numericAmount, keepOpen });
      return;
    }

    setSavingMode(keepOpen ? 'new' : 'close');
    setIsSaving(true);
    try {
      const result = await handleAddTransaction(e, finalNote || null, numericAmount);
      if (result) {
        let templateUpdated = false;
        if (matchedTpl && cycleStatus) {
          templateUpdated = await finalizeTrackedTemplateUpdate(matchedTpl, cycleStatus, false);
        }
        pushUndo({
          result,
          txType: 'Expense',
          txAmount: numericAmount,
          txCategory: category,
          txSubcategory: subcategory,
          txDesc: finalNote,
          matchedTpl,
          cycleStatus,
          wasCycleBreak: false,
          templateUpdated,
        });
        finishAfterSave(keepOpen);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = (e) => submitEntry(e, false);

  if (typeof document === 'undefined') return null;

  const modalTitle = isIncome
    ? 'Add New Income'
    : isTransfer
    ? 'New Transfer'
    : 'Add New Expense';

  const saveLabel = isIncome
    ? 'Save Income'
    : isTransfer
    ? 'Save Transfer'
    : 'Save Expense';

  return createPortal(
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => !isSaving && onClose()}
            className="fixed inset-0 z-[100] bg-black/55 flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.17, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              className="w-full sm:w-[75vw] sm:max-w-[1120px] h-full bg-[#111622] border-l border-white/[0.08] flex flex-col will-change-transform"
            >
              {/* Sticky Header */}
              <div className="px-5 sm:px-6 h-16 border-b border-white/[0.06] flex items-center justify-between shrink-0 bg-[#111622]">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#F8FAFC] tracking-tight">
                    {modalTitle}
                  </h2>
                  <p className="text-[11px] text-[#94A3B8]">
                    Quick entry · changes sync immediately
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (setActiveTab) setActiveTab('add');
                      onClose();
                    }}
                    className="h-8 px-3 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Open Full Expense Workspace"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Full Workspace</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="w-8 h-8 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5 custom-scrollbar">
                  {/* Top Full-Width Quick Templates Strip */}
                  {!isIncome && sortedTemplates.length > 0 && (
                    <div className="bg-[#161B26]/60 border border-white/[0.06] rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#94A3B8]">Quick Templates</span>
                          <span className="text-[11px] tabular-nums text-[#64748B] bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-full">
                            {sortedTemplates.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAllTemplates((s) => !s)}
                          className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>{showAllTemplates ? 'Collapse' : 'Show all'}</span>
                          <ChevronDown
                            className={cn(
                              'w-3.5 h-3.5 transition-transform duration-200',
                              showAllTemplates && 'rotate-180'
                            )}
                          />
                        </button>
                      </div>

                      <div
                        className={cn(
                          'gap-2.5',
                          showAllTemplates
                            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar'
                            : 'flex items-stretch overflow-x-auto no-scrollbar pb-1'
                        )}
                      >
                        {sortedTemplates.map((tpl) => {
                          const active = selectedTemplateId === tpl.id;
                          const st = tpl._cycleStatus;
                          const isReady = Boolean(st?.isGoalReached);
                          const breakCount = st?.breakCount || 0;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => handleSelectTemplate(tpl)}
                              className={cn(
                                'rounded-xl p-3 border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer tabular-nums',
                                !showAllTemplates && 'min-w-[205px] w-[205px] sm:w-[220px] shrink-0',
                                active
                                  ? 'bg-[#3B82F6]/12 border-[#3B82F6]/60 text-[#F8FAFC]'
                                  : isReady
                                  ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#F8FAFC] hover:bg-[#10B981]/15'
                                  : 'bg-[#111622] border-white/[0.06] text-[#CBD5E1] hover:border-white/[0.14]'
                              )}
                            >
                              {/* Title & Amount */}
                              <div className="flex items-start justify-between gap-2 w-full">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span
                                    className={cn(
                                      'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border',
                                      isReady
                                        ? 'bg-[#10B981]/15 border-[#10B981]/30 text-[#10B981]'
                                        : 'bg-[#161B26] border-white/[0.06] text-[#94A3B8]'
                                    )}
                                  >
                                    <Bookmark className="w-3 h-3" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                                      {tpl.name}
                                    </p>
                                    <p className="text-[11px] text-[#94A3B8] truncate">
                                      {tpl.amount ? `Rs. ${formatLKR(tpl.amount)}` : (tpl.subcategory || tpl.category || 'Template')}
                                    </p>
                                  </div>
                                </div>

                                {st && (
                                  <span
                                    className={cn(
                                      'text-[10px] font-medium px-1.5 py-0.5 rounded-md border shrink-0 whitespace-nowrap',
                                      breakCount > 0
                                        ? 'bg-[#F43F5E]/12 text-[#F43F5E] border-[#F43F5E]/25'
                                        : 'bg-white/[0.04] text-[#94A3B8] border-white/[0.06]'
                                    )}
                                    title={`${breakCount} cycle break${breakCount === 1 ? '' : 's'}`}
                                  >
                                    {breakCount} {breakCount === 1 ? 'break' : 'breaks'}
                                  </span>
                                )}
                              </div>

                              {/* Cycle Progress & Dates */}
                              {st ? (
                                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className={isReady ? 'text-[#10B981] font-medium' : 'text-[#94A3B8]'}>
                                      {isReady ? 'You Can Spend Now' : `${st.daysPassed}d / ${st.cycle}d`}
                                    </span>
                                    <span className="text-[#64748B]">
                                      {isReady ? `+${st.daysPassed - st.cycle}d` : `${st.daysLeft}d left`}
                                    </span>
                                  </div>
                                  <div className="w-full h-1 bg-white/[0.08] rounded-full overflow-hidden">
                                    <div
                                      className={cn(
                                        'h-full rounded-full transition-all duration-300',
                                        isReady ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                                      )}
                                      style={{ width: `${st.progressPct}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                                    <span>Last: {st.lastPaidDateStr}</span>
                                    <span className={isReady ? 'text-[#10B981]' : 'text-[#94A3B8]'}>
                                      Next: {st.nextDueDateStr}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div className="pt-2 border-t border-white/[0.06] text-[10px] text-[#64748B] truncate">
                                  {tpl.category || 'Uncategorized'}
                                  {tpl.subcategory ? ` · ${tpl.subcategory}` : ''}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Balanced Equal-Height 2-Column Workspace */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                    {/* Left Card: Amount, Date, Payment, Note */}
                    <div className="bg-[#161B26]/40 border border-white/[0.06] rounded-2xl p-5 flex flex-col gap-4">
                      {/* Segmented Type Toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#94A3B8]">Type</span>
                        <div className="inline-flex bg-[#0B0F19] border border-white/[0.06] rounded-full p-1">
                          {['Expense', 'Income', 'Transfer'].map((t) => {
                            const active = type === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => handleTypeSwitch(t)}
                                className={cn(
                                  'px-3.5 h-7 rounded-full text-xs font-medium transition-colors cursor-pointer',
                                  active && t === 'Expense' && 'bg-[#F43F5E] text-[#F8FAFC]',
                                  active && t === 'Income' && 'bg-[#10B981] text-[#0B0F19]',
                                  active && t === 'Transfer' && 'bg-[#3B82F6] text-[#F8FAFC]',
                                  !active && 'text-[#94A3B8] hover:text-[#F8FAFC]'
                                )}
                              >
                                {t}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Calculator-Enabled Amount Input */}
                      <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl px-4 py-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-medium text-[#94A3B8]">
                            Amount (LKR)
                          </label>
                          {isMathExpr && calcPreview !== null && (
                            <button
                              type="button"
                              onClick={evaluateAmountNow}
                              className="text-[11px] font-semibold text-[#10B981] bg-[#10B981]/12 border border-[#10B981]/30 px-2 py-0.5 rounded-full tabular-nums cursor-pointer hover:bg-[#10B981]/20 transition-colors"
                              title="Click to apply result"
                            >
                              = Rs. {formatLKR(calcPreview)}
                            </button>
                          )}
                          {isMathExpr && calcPreview === null && (
                            <span className="text-[10px] text-[#F59E0B]">Keep typing…</span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-2xl font-semibold text-[#64748B] tabular-nums shrink-0">
                            Rs.
                          </span>
                          <input
                            ref={amountInputRef}
                            type="text"
                            inputMode="text"
                            required
                            value={localAmount}
                            onChange={(e) => {
                              const cleaned = e.target.value
                                .replace(/×/g, '*')
                                .replace(/÷/g, '/')
                                .replace(/−/g, '-')
                                .replace(/[^0-9+\-*/().]/g, '');
                              setLocalAmount(cleaned);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isMathExpr) {
                                e.preventDefault();
                                evaluateAmountNow();
                              }
                            }}
                            placeholder="0.00 or 450+120"
                            className="w-full min-w-0 bg-transparent text-3xl font-semibold text-[#F8FAFC] placeholder-[#475569] tabular-nums focus:outline-none caret-[#3B82F6]"
                          />
                        </div>

                        {/* Compact Quick Calculator Keys */}
                        <div className="flex items-center gap-1.5 pt-1 border-t border-white/[0.05]">
                          {CALC_KEYS.map((key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => appendCalcKey(key)}
                              className="h-7 flex-1 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.06] text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                            >
                              {key}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={evaluateAmountNow}
                            disabled={!isMathExpr || calcPreview === null}
                            className="h-7 px-3 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-xs font-semibold text-white transition-colors cursor-pointer"
                          >
                            =
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalAmount('');
                              amountInputRef.current?.focus();
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#161B26] hover:bg-rose-500/15 border border-white/[0.06] text-[11px] font-medium text-[#94A3B8] hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            C
                          </button>
                        </div>
                      </div>

                      {/* Full-width Date & Time (never truncates) */}
                      <div>
                        <label className="text-xs font-medium text-[#94A3B8] block mb-1.5">
                          Date &amp; Time
                        </label>
                        <DateTimePicker date={date} setDate={setDate} time={time} setTime={setTime} />
                      </div>

                      {/* Full-width Account (Cash + Wallets) */}
                      <div>
                        <label className="text-xs font-medium text-[#94A3B8] block mb-1.5">
                          Account
                        </label>
                        <SelectDropdown
                          value={account}
                          onChange={setAccount}
                          options={accountOptions}
                          icon={Wallet}
                        />
                      </div>

                      {/* Note & Optional Triggers */}
                      <div className="space-y-2.5 mt-auto">
                        <div>
                          <label className="text-xs font-medium text-[#94A3B8] block mb-1.5">
                            What was this {type.toLowerCase()} for?
                          </label>
                          <input
                            type="text"
                            value={localDescription}
                            onChange={(e) => setLocalDescription(e.target.value)}
                            placeholder="Lunch with friends at Cafe"
                            className="w-full h-10 px-3.5 bg-[#0B0F19] border border-white/[0.08] rounded-xl text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]/60 transition-colors"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/*,.pdf"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) setReceiptName(file.name);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className={cn(
                              'h-7 px-2.5 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                              receiptName
                                ? 'bg-[#10B981]/12 text-[#10B981] border-[#10B981]/30'
                                : 'bg-[#0B0F19] text-[#94A3B8] border-white/[0.06] hover:text-[#F8FAFC]'
                            )}
                          >
                            <Paperclip className="w-3 h-3" />
                            {receiptName ? receiptName.slice(0, 18) : 'Add Receipt'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowTags((s) => !s)}
                            className={cn(
                              'h-7 px-2.5 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                              showTags || tags
                                ? 'bg-[#3B82F6]/12 text-[#60A5FA] border-[#3B82F6]/30'
                                : 'bg-[#0B0F19] text-[#94A3B8] border-white/[0.06] hover:text-[#F8FAFC]'
                            )}
                          >
                            <Tag className="w-3 h-3" />
                            Add Tags
                          </button>
                        </div>

                        {showTags && (
                          <input
                            type="text"
                            value={tags}
                            onChange={(e) => setTags(e.target.value)}
                            placeholder="e.g. work, food, recurring"
                            className="w-full h-9 px-3 bg-[#0B0F19] border border-white/[0.08] rounded-xl text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]/60"
                          />
                        )}
                      </div>
                    </div>

                    {/* Right Card: Drill-Down Categories -> Subcategories */}
                    <div className="bg-[#161B26]/40 border border-white/[0.06] rounded-2xl p-5 flex flex-col gap-4">
                      {!isIncome && catView === 'sub' && selectedCatObj ? (
                        /* LEVEL 2: Subcategories inside selected Category */
                        <div className="flex flex-col gap-4 flex-1">
                          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => {
                                setCatView('main');
                                setIsAddingSub(false);
                                setNewSubName('');
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[#0B0F19] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              Categories
                            </button>

                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={cn(
                                  'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                                  getIconColor(selectedCatObj.icon).bg
                                )}
                              >
                                <CategoryIcon
                                  iconName={selectedCatObj.icon}
                                  className={cn('w-3.5 h-3.5', getIconColor(selectedCatObj.icon).color)}
                                />
                              </div>
                              <span className="text-sm font-semibold text-[#F8FAFC] truncate">
                                {selectedCatObj.name}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <p className="text-xs font-medium text-[#94A3B8]">
                              Select Subcategory
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSubcategory('')}
                                className={cn(
                                  'h-8 px-3.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                                  subcategory === ''
                                    ? 'bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/40'
                                    : 'bg-[#0B0F19] text-[#94A3B8] border-white/[0.06] hover:text-[#F8FAFC]'
                                )}
                              >
                                General
                              </button>

                              {(selectedCatObj.subcategories || []).map((sub) => (
                                <button
                                  key={sub}
                                  type="button"
                                  onClick={() => setSubcategory(sub)}
                                  className={cn(
                                    'h-8 px-3.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                                    subcategory === sub
                                      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                                      : 'bg-[#0B0F19] text-[#CBD5E1] border-white/[0.06] hover:border-white/[0.16] hover:text-[#F8FAFC]'
                                  )}
                                >
                                  {sub}
                                </button>
                              ))}

                              {/* Inline + Add Subcategory Chip */}
                              {isAddingSub ? (
                                <div className="h-8 pl-3 pr-1 rounded-full bg-[#0B0F19] border border-[#3B82F6]/60 inline-flex items-center gap-1.5">
                                  <input
                                    ref={subInputRef}
                                    type="text"
                                    autoFocus
                                    value={newSubName}
                                    onChange={(e) => setNewSubName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddNewSubcategory();
                                      } else if (e.key === 'Escape') {
                                        setIsAddingSub(false);
                                        setNewSubName('');
                                      }
                                    }}
                                    placeholder="New subcategory..."
                                    className="w-32 bg-transparent text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={!newSubName.trim() || isSavingSub}
                                    onClick={handleAddNewSubcategory}
                                    className="w-6 h-6 rounded-full bg-[#10B981] hover:bg-[#059669] disabled:opacity-40 flex items-center justify-center text-white cursor-pointer"
                                    title="Add subcategory"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsAddingSub(false);
                                      setNewSubName('');
                                    }}
                                    className="w-6 h-6 rounded-full hover:bg-white/[0.08] flex items-center justify-center text-[#94A3B8] cursor-pointer"
                                    title="Cancel"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsAddingSub(true);
                                    requestAnimationFrame(() => subInputRef.current?.focus());
                                  }}
                                  className="h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap border border-dashed border-[#3B82F6]/50 bg-[#3B82F6]/[0.06] text-[#60A5FA] hover:bg-[#3B82F6]/15 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* LEVEL 1: Main Categories Grid */
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#94A3B8]">
                              {isIncome ? 'Income Category' : 'Category'}
                            </span>
                            <span className="text-[11px] text-[#64748B] tabular-nums">
                              {currentCategories.length} options
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2.5">
                            {currentCategories.map((c) => {
                              const iconColors = getIconColor(c.icon);
                              const active = category === c.name;
                              const subCount = c.subcategories?.length || 0;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    setCategory(c.name);
                                    setSubcategory('');
                                    setSelectedTemplateId(null);
                                    if (!isIncome) {
                                      setCatView('sub');
                                    }
                                  }}
                                  className={cn(
                                    'relative h-[68px] px-3 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer',
                                    active
                                      ? 'bg-[#3B82F6]/10 border-[#3B82F6]/60 text-[#F8FAFC]'
                                      : 'bg-[#0B0F19] border-white/[0.06] text-[#CBD5E1] hover:border-white/[0.14]'
                                  )}
                                >
                                  {active ? (
                                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#3B82F6] flex items-center justify-center">
                                      <Check className="w-2.5 h-2.5 text-[#F8FAFC]" />
                                    </span>
                                  ) : (
                                    !isIncome &&
                                    subCount > 0 && (
                                      <span className="absolute top-1.5 right-1.5 text-[9px] font-semibold text-[#64748B] bg-white/[0.05] px-1.5 py-0.5 rounded tabular-nums">
                                        {subCount}
                                      </span>
                                    )
                                  )}
                                  <div
                                    className={cn(
                                      'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                                      iconColors.bg
                                    )}
                                  >
                                    <CategoryIcon
                                      iconName={c.icon}
                                      className={cn('w-4 h-4', iconColors.color)}
                                    />
                                  </div>
                                  <span className="text-xs font-medium leading-tight truncate pr-4">
                                    {c.name}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {/* Bottom Selection Summary */}
                      <div className="mt-auto pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#94A3B8] truncate">
                          {category ? (
                            <>
                              Selected:{' '}
                              <span className="text-[#F8FAFC] font-medium">
                                {category}
                                {subcategory ? ` / ${subcategory}` : ''}
                              </span>
                            </>
                          ) : (
                            'Select a category to continue'
                          )}
                        </span>
                        {(() => {
                          const matched =
                            !isIncome &&
                            findMatchingTrackedTemplate({
                              templates,
                              selectedTemplateId,
                              type: 'Expense',
                              category,
                              subcategory,
                              description: localDescription,
                            });
                          const st = matched ? getCycleStatus(matched, date) : null;
                          if (!st) return null;
                          if (st.isEarlyBreak) {
                            return (
                              <span className="text-[11px] font-medium text-[#F59E0B] bg-[#F59E0B]/12 border border-[#F59E0B]/30 px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                                Next: {st.nextDueDateStr}
                              </span>
                            );
                          }
                          if (st.isGoalReached) {
                            return (
                              <span className="text-[11px] font-medium text-[#10B981] bg-[#10B981]/12 border border-[#10B981]/30 px-2 py-0.5 rounded-full whitespace-nowrap">
                                Ready to spend
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sticky Footer Actions */}
                <div className="px-5 sm:px-6 py-4 border-t border-white/[0.06] bg-[#0F1420] flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={onClose}
                    className="h-10 px-4 sm:flex-1 rounded-xl bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-[#CBD5E1] hover:text-[#F8FAFC] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={(e) => submitEntry(e, true)}
                    className="h-10 px-4 flex-1 sm:flex-[1.2] rounded-xl bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.12] text-sm font-medium text-[#F8FAFC] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isSaving && savingMode === 'new' && (
                      <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    )}
                    <Plus className="w-4 h-4 shrink-0" />
                    {isSaving && savingMode === 'new' ? 'Saving...' : 'Save & Add New'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className={cn(
                      'w-full sm:w-auto sm:flex-[1.4] h-10 rounded-xl text-sm font-semibold text-[#F8FAFC] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap',
                      isIncome
                        ? 'bg-[#10B981] hover:bg-[#059669] text-[#0B0F19]'
                        : 'bg-[#3B82F6] hover:bg-[#2563EB]'
                    )}
                  >
                    {isSaving && savingMode === 'close' && (
                      <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    )}
                    {isSaving && savingMode === 'close' ? 'Saving...' : saveLabel}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CycleBreakModal
        isOpen={Boolean(pendingCycleBreak)}
        template={pendingCycleBreak?.template}
        cycleStatus={pendingCycleBreak?.cycleStatus}
        isConfirming={isConfirmingBreak}
        onConfirm={handleConfirmCycleBreak}
        onCancel={() => !isConfirmingBreak && setPendingCycleBreak(null)}
      />
    </>,
    document.body
  );
}

export default AddExpenseModal;
