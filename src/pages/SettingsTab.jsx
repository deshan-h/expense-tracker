import React, { useState } from 'react';
import {
  Palette,
  FolderTree,
  Bookmark,
  Wallet,
  Database,
  ArrowRight,
  ArrowLeft,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Edit2,
  Check,
  RotateCw,
  RotateCcw,
  RefreshCw,
  Scale,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AVAILABLE_ICONS, getIconComponent, getIconColor } from '../utils/icons';
import {
  COLOR_PRESETS,
  THEME_PRESETS,
  loadTheme,
  saveTheme,
  resetTheme,
} from '../utils/theme';
import { fetchPOSProfitForRange } from '../utils/posSync';
import { useAppContext } from '../context/AppContext';
import { supabase } from '../supabase';
import DateTimePicker from '../components/ui/DateTimePicker';
import SelectDropdown from '../components/ui/SelectDropdown';
import { cn } from '../lib/utils';

const SettingsTab = ({
  handleAddCategory,
  newCategoryName,
  setNewCategoryName,
  newCategoryIcon,
  setNewCategoryIcon,
  newCategoryType,
  setNewCategoryType,
  isAddingCategory,
  seedDefaultCategories,
  categories = [],
  handleDeleteCategory,
  handleDeleteSubcategory,
  newSubcategoryNames,
  handleSubcategoryChange,
  handleAddSubcategory,
  updateCategoryTarget,
  transactions = [],
  templates = [],
  deleteTemplate,
  updateTemplate,
}) => {
  const { wallets = [], setActiveTab: setAppTab, addIncome, formatLKR } = useAppContext() || {};

  // 'hub' | 'appearance' | 'categories' | 'templates' | 'diagnostics'
  const [activeSection, setActiveSection] = useState('hub');

  // Theme state
  const [theme, setTheme] = useState(() => loadTheme());

  // Category state
  const [isIconSelectorOpen, setIsIconSelectorOpen] = useState(false);
  const [editingTargetId, setEditingTargetId] = useState(null);
  const [editTargetValue, setEditTargetValue] = useState('');

  // Template state
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    amount: '',
    category: '',
    subcategory: '',
    description: '',
    trackCycle: false,
    cycleDays: '30',
    lastPaidDate: '',
    cycleBreakCount: '0',
  });

  // Diagnostics state
  const [isTestingDb, setIsTestingDb] = useState(false);
  const [dbLatency, setDbLatency] = useState(null);
  const [dbStatus, setDbStatus] = useState('idle'); // 'idle' | 'ok' | 'error'

  // POS Reconciliation state
  const [reconcilePeriod, setReconcilePeriod] = useState('month'); // 'month' | 'lastMonth' | 'year' | 'all'
  const [isCheckingPos, setIsCheckingPos] = useState(false);
  const [isApplyingAdj, setIsApplyingAdj] = useState(false);
  const [reconcileResult, setReconcileResult] = useState(null);

  const fmtRs = (val) => {
    const abs = Math.abs(Number(val) || 0);
    if (formatLKR) return formatLKR(abs);
    return abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };

  const getPeriodBounds = (periodId) => {
    const now = new Date();
    const curM = now.getMonth();
    const curY = now.getFullYear();

    if (periodId === 'month') {
      return {
        label: 'This Month',
        startIso: new Date(curY, curM, 1, 0, 0, 0, 0).toISOString(),
        endIso: now.toISOString(),
        adjDate: now.toISOString(),
      };
    }
    if (periodId === 'lastMonth') {
      const lm = curM === 0 ? 11 : curM - 1;
      const ly = curM === 0 ? curY - 1 : curY;
      const end = new Date(ly, lm + 1, 0, 23, 59, 59, 999);
      return {
        label: end.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        startIso: new Date(ly, lm, 1, 0, 0, 0, 0).toISOString(),
        endIso: end.toISOString(),
        adjDate: end.toISOString(),
      };
    }
    if (periodId === 'year') {
      return {
        label: `Year ${curY}`,
        startIso: new Date(curY, 0, 1, 0, 0, 0, 0).toISOString(),
        endIso: now.toISOString(),
        adjDate: now.toISOString(),
      };
    }
    return {
      label: 'All Time',
      startIso: null,
      endIso: null,
      adjDate: now.toISOString(),
    };
  };

  const handleCheckReconciliation = async (overridePeriod = null) => {
    const periodId = overridePeriod || reconcilePeriod;
    setIsCheckingPos(true);
    setReconcileResult(null);

    try {
      const bounds = getPeriodBounds(periodId);
      const posRes = await fetchPOSProfitForRange(bounds.startIso, bounds.endIso);
      if (!posRes.success) {
        toast.error(posRes.error || 'Failed to fetch POS sales.');
        return;
      }

      const startMs = bounds.startIso ? new Date(bounds.startIso).getTime() : -Infinity;
      const endMs = bounds.endIso ? new Date(bounds.endIso).getTime() : Infinity;

      const matchedTx = (transactions || []).filter((t) => {
        if (t.type !== 'Income' && t.type !== 'POS Income') return false;
        const dMs = new Date(t.date).getTime();
        if (Number.isNaN(dMs) || dMs < startMs || dMs > endMs) return false;
        const desc = String(t.description || '').toLowerCase();
        const sub = String(t.subcategory || '').toLowerCase();
        return Boolean(t.pos_latest_timestamp) || desc.includes('pos') || sub.includes('pos');
      });

      const recordedSum = Math.round(
        matchedTx.reduce((sum, t) => sum + (Number(t.amount) || 0), 0) * 100
      ) / 100;

      const diff = Math.round((posRes.sum - recordedSum) * 100) / 100;

      setReconcileResult({
        periodId,
        label: bounds.label,
        adjDate: bounds.adjDate,
        posSum: posRes.sum,
        salesIncome: posRes.salesIncome,
        expensesTotal: posRes.expensesTotal,
        expenseCount: posRes.expenseCount,
        posCount: posRes.count,
        repairCount: posRes.repairCount,
        skippedCreditCount: posRes.skippedCreditCount,
        recordedSum,
        recordedCount: matchedTx.length,
        diff,
      });
    } catch (err) {
      console.error(err);
      toast.error('Reconciliation check failed.');
    } finally {
      setIsCheckingPos(false);
    }
  };

  const handleApplyAdjustment = async () => {
    if (!reconcileResult || Math.abs(reconcileResult.diff) < 0.01 || !addIncome) return;
    setIsApplyingAdj(true);
    try {
      const signLabel = reconcileResult.diff > 0 ? '+' : '-';
      const ok = await addIncome({
        category: 'Business',
        subcategory: 'POS Batch Sync',
        amount: reconcileResult.diff,
        description: `POS Income Reconciliation Adjustment (${reconcileResult.label}, ${signLabel}Rs. ${fmtRs(reconcileResult.diff)})`,
        date: reconcileResult.adjDate,
      });

      if (ok) {
        toast.success(`Adjustment (${signLabel}Rs. ${fmtRs(reconcileResult.diff)}) recorded!`);
        setReconcileResult((prev) =>
          prev
            ? {
                ...prev,
                recordedSum: Math.round((prev.recordedSum + prev.diff) * 100) / 100,
                recordedCount: prev.recordedCount + 1,
                diff: 0,
              }
            : null
        );
      }
    } finally {
      setIsApplyingAdj(false);
    }
  };

  const handleThemeChange = (patch) => {
    const next = { ...theme, ...patch };
    setTheme(saveTheme(next));
  };

  const handleResetTheme = () => {
    setTheme(resetTheme());
    toast.success('Theme reset to default Ocean Blue!');
  };

  const handleEditClick = (tpl) => {
    setEditingTemplateId(tpl.id);
    setEditFormData({
      name: tpl.name || '',
      amount: tpl.amount || '',
      category: tpl.category || '',
      subcategory: tpl.subcategory || '',
      description: tpl.description || tpl.desc || '',
      trackCycle: Boolean(tpl.trackCycle),
      cycleDays: tpl.cycleDays ? String(tpl.cycleDays) : '30',
      lastPaidDate: tpl.lastPaidDate || '',
      cycleBreakCount: tpl.cycleBreakCount !== undefined ? String(tpl.cycleBreakCount) : '0',
    });
  };

  const handleSaveEdit = async (id) => {
    if (!editFormData.name.trim() || !editFormData.category) return;
    await updateTemplate(id, {
      name: editFormData.name,
      amount: editFormData.amount,
      category: editFormData.category,
      subcategory: editFormData.subcategory,
      description: editFormData.description,
      trackCycle: editFormData.trackCycle,
      cycleDays: editFormData.trackCycle ? Number(editFormData.cycleDays) || 30 : null,
      lastPaidDate: editFormData.trackCycle
        ? editFormData.lastPaidDate || new Date().toLocaleDateString('en-CA')
        : null,
      cycleBreakCount: Number(editFormData.cycleBreakCount) || 0,
    });
    setEditingTemplateId(null);
  };

  const handleTestDatabase = async () => {
    setIsTestingDb(true);
    setDbStatus('idle');
    const t0 = performance.now();
    try {
      const { error } = await supabase.from('categories').select('id', { head: true, count: 'exact' });
      if (error) throw error;
      setDbLatency(Math.round(performance.now() - t0));
      setDbStatus('ok');
      toast.success('Supabase connection healthy!');
    } catch (err) {
      console.error(err);
      setDbStatus('error');
      toast.error('Connection test failed.');
    } finally {
      setIsTestingDb(false);
    }
  };

  const handleClearCache = async () => {
    try {
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      toast.success('PWA cache cleared! Reloading...');
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast.error('Failed to clear cache.');
    }
  };

  const hubCards = [
    {
      id: 'appearance',
      title: 'Appearance & Theme',
      desc: 'Customize primary button color, active tab accent & live UI theme presets.',
      badge: 'Live Theme',
      icon: Palette,
      bannerBg: 'bg-violet-500/[0.12]',
      iconBox: 'bg-violet-500/20 border-violet-400/30 text-violet-300',
      linkText: 'text-violet-300',
      onClick: () => setActiveSection('appearance'),
    },
    {
      id: 'categories',
      title: 'Categories & Budgets',
      desc: 'Manage expense and income categories, monthly spending limits & subcategories.',
      badge: `${categories.length} Categories`,
      icon: FolderTree,
      bannerBg: 'bg-blue-500/[0.12]',
      iconBox: 'bg-blue-500/20 border-blue-400/30 text-blue-300',
      linkText: 'text-blue-300',
      onClick: () => setActiveSection('categories'),
    },
    {
      id: 'templates',
      title: 'Expense Templates',
      desc: 'Configure recurring quick-add templates, default amounts & cycle tracking days.',
      badge: `${templates.length} Templates`,
      icon: Bookmark,
      bannerBg: 'bg-cyan-500/[0.12]',
      iconBox: 'bg-cyan-500/20 border-cyan-400/30 text-cyan-300',
      linkText: 'text-cyan-300',
      onClick: () => setActiveSection('templates'),
    },
    {
      id: 'wallets',
      title: 'Wallets & Accounts',
      desc: 'Manage bank accounts, NSB Savings, cash wallets & live account balances.',
      badge: `${wallets.length} ${wallets.length === 1 ? 'Wallet' : 'Wallets'}`,
      icon: Wallet,
      bannerBg: 'bg-emerald-500/[0.12]',
      iconBox: 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300',
      linkText: 'text-emerald-300',
      onClick: () => setAppTab && setAppTab('wallets'),
    },
    {
      id: 'diagnostics',
      title: 'Data & Diagnostics',
      desc: 'Test Supabase latency, view synced record counts & clear PWA browser cache.',
      badge: 'System',
      icon: Database,
      bannerBg: 'bg-rose-500/[0.12]',
      iconBox: 'bg-rose-500/20 border-rose-400/30 text-rose-300',
      linkText: 'text-rose-300',
      onClick: () => setActiveSection('diagnostics'),
    },
  ];

  const iconToRender = newCategoryIcon ? getIconComponent(newCategoryIcon) : null;
  const selectedIconColors = newCategoryIcon
    ? getIconColor(newCategoryIcon)
    : { bg: 'bg-[#161B26]', color: 'text-[#94A3B8]' };

  // =========================================================================
  // MAIN HUB VIEW (Matches Reference Screenshot)
  // =========================================================================
  if (activeSection === 'hub') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-tight">
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Configure appearance, categories, expense templates, wallets, and system diagnostics
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {hubCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="group bg-[#111622] hover:bg-[#141A28] border border-white/[0.06] hover:border-white/[0.14] rounded-2xl p-3 text-left flex flex-col gap-3.5 transition-colors cursor-pointer"
              >
                {/* Tinted Top Banner */}
                <div
                  className={cn(
                    'relative h-28 w-full rounded-xl border border-white/[0.05] flex items-center justify-center',
                    card.bannerBg
                  )}
                >
                  <span className="absolute top-2.5 right-2.5 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#0B0F19]/65 text-[#CBD5E1] border border-white/[0.08] tabular-nums">
                    {card.badge}
                  </span>
                  <div
                    className={cn(
                      'w-11 h-11 rounded-xl border flex items-center justify-center transition-transform duration-200 group-hover:scale-105',
                      card.iconBox
                    )}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                {/* Text Body */}
                <div className="px-1.5 pb-1.5 flex-1 flex flex-col">
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">{card.title}</h3>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed flex-1">{card.desc}</p>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-medium mt-3 group-hover:gap-1.5 transition-all',
                      card.linkText
                    )}
                  >
                    Open <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Back Bar helper for sub-views
  const renderBackHeader = (title, subtitle, icon, accentClass) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setActiveSection('hub')}
          className="h-9 px-3 rounded-xl bg-[#111622] hover:bg-[#161B26] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <div
          className={cn(
            'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
            accentClass
          )}
        >
          {React.createElement(icon, { className: 'w-4 h-4' })}
        </div>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-[#F8FAFC] tracking-tight truncate">
            {title}
          </h1>
          <p className="text-xs text-[#94A3B8] truncate">{subtitle}</p>
        </div>
      </div>
    </div>
  );

  // =========================================================================
  // SUB-VIEW 1: APPEARANCE & THEME
  // =========================================================================
  if (activeSection === 'appearance') {
    return (
      <div className="space-y-5">
        {renderBackHeader(
          'Appearance & Theme',
          'Customize primary button color & active navigation tab accent live',
          Palette,
          'bg-violet-500/15 border-violet-500/25 text-violet-300'
        )}

        {/* Live Preview Card */}
        <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Live Preview</h3>
              <p className="text-[11px] text-[#64748B]">
                Changes apply immediately across the entire app and save automatically
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetTheme}
              className="h-8 px-3 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          </div>

          <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            {/* Mock Top Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center theme-tab-active">
                Dashboard
              </span>
              <span className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center text-[#94A3B8]">
                Transactions
              </span>
              <span className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center text-[#94A3B8]">
                Wallets
              </span>
              <span className="h-7 px-3 rounded-lg text-xs font-medium inline-flex items-center theme-tab-pill-active ml-1">
                This Month
              </span>
            </div>

            {/* Mock Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="h-9 px-3.5 rounded-lg bg-[#161B26] border border-white/[0.08] text-xs font-medium text-[#CBD5E1]"
              >
                Secondary
              </button>
              <button
                type="button"
                className="h-9 px-4 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-medium text-white transition-colors"
              >
                + Primary Button
              </button>
            </div>
          </div>
        </div>

        {/* Color Pickers Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Button Color */}
          <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Primary Button Color</h3>
                <p className="text-[11px] text-[#64748B]">
                  Applies to + Add Expense, Save &amp; primary actions
                </p>
              </div>
              <span className="text-xs font-medium text-[#CBD5E1] bg-[#161B26] border border-white/[0.08] px-2.5 py-1 rounded-lg tabular-nums">
                {theme.buttonColor.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {COLOR_PRESETS.map((c) => {
                const active = theme.buttonColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={`btn-${c.hex}`}
                    type="button"
                    onClick={() => handleThemeChange({ buttonColor: c.hex })}
                    className={cn(
                      'h-9 px-3 rounded-xl border inline-flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#161B26] border-white/30 text-[#F8FAFC]'
                        : 'bg-[#0B0F19] border-white/[0.06] text-[#94A3B8] hover:border-white/[0.15]'
                    )}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                    {active && <Check className="w-3 h-3 text-[#F8FAFC]" />}
                  </button>
                );
              })}

              <label className="h-9 px-3 rounded-xl border border-white/[0.08] bg-[#0B0F19] hover:border-white/[0.2] inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="color"
                  value={theme.buttonColor}
                  onChange={(e) => handleThemeChange({ buttonColor: e.target.value })}
                  className="w-4 h-4 rounded bg-transparent border-0 cursor-pointer"
                />
                Custom
              </label>
            </div>
          </div>

          {/* Tab Accent Color */}
          <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Active Tab Color</h3>
                <p className="text-[11px] text-[#64748B]">
                  Applies to top navbar active tabs, timeframe &amp; widget pills
                </p>
              </div>
              <span className="text-xs font-medium text-[#CBD5E1] bg-[#161B26] border border-white/[0.08] px-2.5 py-1 rounded-lg tabular-nums">
                {theme.tabColor.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {COLOR_PRESETS.map((c) => {
                const active = theme.tabColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={`tab-${c.hex}`}
                    type="button"
                    onClick={() => handleThemeChange({ tabColor: c.hex })}
                    className={cn(
                      'h-9 px-3 rounded-xl border inline-flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#161B26] border-white/30 text-[#F8FAFC]'
                        : 'bg-[#0B0F19] border-white/[0.06] text-[#94A3B8] hover:border-white/[0.15]'
                    )}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                    {active && <Check className="w-3 h-3 text-[#F8FAFC]" />}
                  </button>
                );
              })}

              <label className="h-9 px-3 rounded-xl border border-white/[0.08] bg-[#0B0F19] hover:border-white/[0.2] inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="color"
                  value={theme.tabColor}
                  onChange={(e) => handleThemeChange({ tabColor: e.target.value })}
                  className="w-4 h-4 rounded bg-transparent border-0 cursor-pointer"
                />
                Custom
              </label>
            </div>
          </div>
        </div>

        {/* One-Click Theme Presets */}
        <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Quick Theme Presets</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const isSelected =
                theme.buttonColor.toLowerCase() === preset.buttonColor.toLowerCase() &&
                theme.tabColor.toLowerCase() === preset.tabColor.toLowerCase();
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleThemeChange(preset)}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-colors cursor-pointer space-y-2',
                    isSelected
                      ? 'bg-[#161B26] border-white/30'
                      : 'bg-[#0B0F19] border-white/[0.06] hover:border-white/[0.14]'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-full"
                      style={{ backgroundColor: preset.buttonColor }}
                    />
                    <span
                      className="w-5 h-5 rounded-full -ml-2 ring-2 ring-[#0B0F19]"
                      style={{ backgroundColor: preset.tabColor }}
                    />
                  </div>
                  <p className="text-xs font-medium text-[#F8FAFC] truncate">{preset.name}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEW 2: CATEGORIES & BUDGETS
  // =========================================================================
  if (activeSection === 'categories') {
    return (
      <div className="space-y-5">
        {renderBackHeader(
          'Categories & Budgets',
          'Add categories, set monthly spending limits & organize subcategories',
          FolderTree,
          'bg-blue-500/15 border-blue-500/25 text-blue-300'
        )}

        <form
          onSubmit={handleAddCategory}
          className="bg-[#111622] p-5 rounded-2xl border border-white/[0.06] space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-2">
              Create New Category
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex bg-[#0B0F19] p-1 border border-white/[0.06] rounded-xl overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setNewCategoryType('Expense')}
                  className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    newCategoryType === 'Expense'
                      ? 'bg-[#F43F5E] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setNewCategoryType('Income')}
                  className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    newCategoryType === 'Income'
                      ? 'bg-[#10B981] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Income
                </button>
              </div>

              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Category Name (e.g. Groceries)"
                className="w-full sm:flex-1 h-10 bg-[#0B0F19] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6] transition-colors placeholder-[#64748B]"
              />

              <button
                type="button"
                onClick={() => setIsIconSelectorOpen(!isIconSelectorOpen)}
                className="flex items-center justify-between w-full sm:w-48 h-10 bg-[#0B0F19] border border-white/[0.08] rounded-xl px-3.5 text-[#F8FAFC] hover:border-white/[0.14] transition-colors shrink-0 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  {iconToRender ? (
                    <div className={`p-1 rounded-md ${selectedIconColors.bg} shrink-0`}>
                      {React.createElement(iconToRender, {
                        className: `w-4 h-4 ${selectedIconColors.color}`,
                      })}
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-md bg-[#161B26] border border-dashed border-white/[0.1] flex items-center justify-center text-[#64748B] font-medium shrink-0 text-xs">
                      ?
                    </div>
                  )}
                  <span className="font-medium text-xs truncate">
                    {newCategoryIcon || 'Select icon'}
                  </span>
                </div>
                {isIconSelectorOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0 ml-2" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0 ml-2" />
                )}
              </button>

              <button
                type="submit"
                disabled={isAddingCategory || !newCategoryName.trim()}
                className="w-full sm:w-auto h-10 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium text-xs px-5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                Save Category
              </button>
            </div>
          </div>

          <div
            className={`transition-all duration-300 overflow-hidden ${
              isIconSelectorOpen ? 'max-h-[400px] opacity-100' : 'max-h-0 opacity-0'
            }`}
          >
            <div className="bg-[#0B0F19] p-4 rounded-2xl border border-white/[0.06] mt-2">
              <div className="grid grid-cols-8 sm:grid-cols-12 md:grid-cols-16 gap-1.5 sm:gap-2 max-h-[200px] overflow-y-auto p-1.5 pr-2 custom-scrollbar">
                {AVAILABLE_ICONS.map((iconObj) => {
                  const IconComponent = getIconComponent(iconObj.name);
                  const isSelected = newCategoryIcon === iconObj.name;
                  return (
                    <button
                      key={iconObj.name}
                      type="button"
                      onClick={() => {
                        setNewCategoryIcon(iconObj.name);
                        setIsIconSelectorOpen(false);
                      }}
                      className={`p-1.5 sm:p-2 rounded-xl flex flex-col items-center justify-center transition-colors border cursor-pointer ${
                        isSelected
                          ? 'bg-[#161B26] border-[#3B82F6] ring-1 ring-[#3B82F6]/40'
                          : 'bg-[#161B26] border-white/[0.06] hover:border-white/[0.14]'
                      } ${!isSelected && iconObj.bg} ${!isSelected && iconObj.color}`}
                      title={iconObj.name}
                    >
                      <IconComponent
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isSelected ? iconObj.color : ''}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </form>

        {categories.length === 0 ? (
          <div className="text-center py-16 bg-[#111622] border border-dashed border-white/[0.08] rounded-2xl">
            <p className="text-[#94A3B8] text-sm mb-5 font-medium">
              Your workspace is clean. Create some categories to start.
            </p>
            <button
              onClick={seedDefaultCategories}
              className="h-9 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium text-xs px-5 rounded-xl transition-colors cursor-pointer"
            >
              Load Starter Categories
            </button>
          </div>
        ) : (
          <div className="bg-[#111622] rounded-2xl border border-white/[0.06] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="bg-[#0B0F19] border-b border-white/[0.06]">
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[25%]">
                      Category
                    </th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[25%]">
                      Monthly Target
                    </th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[40%]">
                      Subcategories
                    </th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold text-right w-[10%]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {categories.map((cat) => {
                    const CatIcon = getIconComponent(cat.icon);
                    const iconColors = getIconColor(cat.icon);
                    const now = new Date();
                    const spentThisMonth = transactions
                      .filter((t) => t.type === 'Expense' && t.category === cat.name)
                      .filter((t) => {
                        const td = new Date(t.date);
                        return (
                          td.getMonth() === now.getMonth() &&
                          td.getFullYear() === now.getFullYear()
                        );
                      })
                      .reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
                    const isOverBudget = cat.target && spentThisMonth > cat.target;

                    return (
                      <tr key={cat.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="px-6 py-4 align-top">
                          <div className="flex items-center gap-3 mt-1">
                            <div className={`p-2.5 rounded-xl ${iconColors.bg} border border-white/[0.08]`}>
                              <CatIcon className={`w-5 h-5 ${iconColors.color}`} />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[#F8FAFC] font-semibold text-sm">{cat.name}</span>
                              <span
                                className={`text-[9px] uppercase font-bold tracking-widest mt-1 w-fit px-2 py-0.5 rounded-md border ${
                                  cat.type === 'Income'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                }`}
                              >
                                {cat.type || 'Expense'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 align-top">
                          {cat.type === 'Income' ? (
                            <span className="text-[#64748B] text-xs mt-2 block">N/A</span>
                          ) : editingTargetId === cat.id ? (
                            <div className="flex gap-2 bg-[#0B0F19] p-1.5 rounded-xl border border-[#3B82F6]">
                              <input
                                type="number"
                                value={editTargetValue}
                                onChange={(e) => setEditTargetValue(e.target.value)}
                                placeholder="Target amount..."
                                className="w-full bg-transparent px-2 text-sm text-[#F8FAFC] focus:outline-none placeholder-[#64748B] min-w-0 font-semibold tabular-nums"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    updateCategoryTarget(cat.id, editTargetValue);
                                    setEditingTargetId(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingTargetId(null);
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  updateCategoryTarget(cat.id, editTargetValue);
                                  setEditingTargetId(null);
                                }}
                                className="text-[#60A5FA] hover:text-blue-300 px-2 shrink-0 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTargetId(null)}
                                className="text-[#64748B] hover:text-[#94A3B8] px-2 shrink-0 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div
                              className="flex flex-col gap-1.5 group/target cursor-pointer w-full p-2 -ml-2 rounded-xl hover:bg-[#161B26] transition-colors"
                              onClick={() => {
                                setEditingTargetId(cat.id);
                                setEditTargetValue(cat.target ? cat.target.toString() : '');
                              }}
                            >
                              {cat.target ? (
                                <>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[#F8FAFC] font-semibold tabular-nums text-sm">
                                      Rs. {parseFloat(cat.target).toLocaleString('en-US')}
                                    </span>
                                    <Edit2 className="w-3 h-3 text-[#64748B] opacity-0 group-hover/target:opacity-100 transition-opacity" />
                                  </div>
                                  <div className="flex flex-col gap-1 w-full max-w-[200px]">
                                    <div className="flex justify-between items-center text-[11px]">
                                      <span className={isOverBudget ? 'text-[#F43F5E] font-semibold' : 'text-[#94A3B8]'}>
                                        Spent: Rs. {spentThisMonth.toLocaleString('en-US')}
                                      </span>
                                      <span className={`tabular-nums font-semibold ${isOverBudget ? 'text-[#F43F5E]' : 'text-[#94A3B8]'}`}>
                                        {Math.round((spentThisMonth / cat.target) * 100)}%
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all duration-300 ${isOverBudget ? 'bg-[#F43F5E]' : 'bg-[#3B82F6]'}`}
                                        style={{ width: `${Math.min((spentThisMonth / cat.target) * 100, 100)}%` }}
                                      />
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <span className="text-[#94A3B8] text-[11px] tabular-nums">
                                    Spent: Rs. {spentThisMonth.toLocaleString('en-US')}
                                  </span>
                                  <span className="text-[#64748B] text-xs inline-flex items-center gap-1.5">
                                    Click to set target <Edit2 className="w-3 h-3 opacity-0 group-hover/target:opacity-100" />
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 align-top">
                          <div className="flex flex-col gap-3">
                            {cat.subcategories && cat.subcategories.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {cat.subcategories.map((sub) => (
                                  <div
                                    key={sub}
                                    className="flex items-center gap-1.5 bg-[#161B26] border border-white/[0.06] px-2.5 py-1 rounded-lg text-xs font-medium text-[#CBD5E1]"
                                  >
                                    <span>{sub}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubcategory(cat.id, sub)}
                                      className="text-[#64748B] hover:text-[#F43F5E] transition-colors ml-0.5 hover:bg-rose-500/10 rounded p-0.5 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[#64748B] text-xs mt-1">No subcategories</span>
                            )}
                            <div className="flex gap-2 bg-[#0B0F19] p-1 rounded-xl border border-white/[0.08] focus-within:border-[#3B82F6] transition-colors max-w-sm">
                              <input
                                type="text"
                                value={newSubcategoryNames[cat.id] || ''}
                                onChange={(e) => handleSubcategoryChange(cat.id, e.target.value)}
                                placeholder="New subcategory..."
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddSubcategory(cat.id);
                                  }
                                }}
                                className="flex-1 bg-transparent px-2.5 text-xs text-[#F8FAFC] focus:outline-none placeholder-[#64748B]"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddSubcategory(cat.id)}
                                disabled={!newSubcategoryNames[cat.id]?.trim()}
                                className="bg-[#161B26] hover:bg-[#3B82F6] text-[#CBD5E1] hover:text-white px-3 py-1 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 align-top text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="p-2 text-[#64748B] hover:text-[#F43F5E] hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer inline-flex mt-1"
                            title="Delete Category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEW 3: EXPENSE TEMPLATES
  // =========================================================================
  if (activeSection === 'templates') {
    return (
      <div className="space-y-5">
        {renderBackHeader(
          'Expense Templates',
          'Configure recurring quick templates & cycle tracking periods',
          Bookmark,
          'bg-cyan-500/15 border-cyan-500/25 text-cyan-300'
        )}

        {!templates || templates.length === 0 ? (
          <div className="bg-[#111622] border border-dashed border-white/[0.08] rounded-2xl p-12 text-center">
            <p className="text-[#94A3B8] text-sm font-medium">
              No templates saved yet. Save templates when adding a new expense.
            </p>
          </div>
        ) : (
          <div className="bg-[#111622] rounded-2xl border border-white/[0.06] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-[#0B0F19] border-b border-white/[0.06]">
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[22%]">Template Name</th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[18%]">Category</th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[14%]">Amount</th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[18%]">Cycle Tracking</th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold w-[18%]">Description</th>
                    <th className="px-6 py-4 text-[10px] uppercase tracking-widest text-[#94A3B8] font-semibold text-right w-[10%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {templates.map((tpl) => {
                    if (editingTemplateId === tpl.id) {
                      const selectedCat = categories.find((c) => c.name === editFormData.category);
                      return (
                        <tr key={tpl.id} className="bg-[#0B0F19]">
                          <td colSpan="6" className="p-4 sm:p-6">
                            <div className="bg-[#111622] border border-cyan-500/35 rounded-2xl p-5 space-y-4">
                              <div className="flex items-center gap-2">
                                <Bookmark className="w-4 h-4 text-cyan-400" />
                                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                                  Edit Template: {tpl.name}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Template Name</label>
                                  <input
                                    type="text"
                                    value={editFormData.name}
                                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                    className="w-full h-10 bg-[#0B0F19] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Amount (Optional)</label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={editFormData.amount}
                                    onChange={(e) =>
                                      setEditFormData({ ...editFormData, amount: e.target.value.replace(/[^0-9.]/g, '') })
                                    }
                                    className="w-full h-10 bg-[#0B0F19] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] tabular-nums font-semibold focus:outline-none focus:border-[#3B82F6]"
                                    placeholder="0.00"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Category</label>
                                  <SelectDropdown
                                    value={editFormData.category}
                                    onChange={(val) => setEditFormData({ ...editFormData, category: val, subcategory: '' })}
                                    triggerClassName="bg-[#0B0F19]"
                                    placeholder="Select Category"
                                    options={categories.map((c) => ({ value: c.name, label: c.name }))}
                                  />
                                </div>
                                {selectedCat && selectedCat.subcategories?.length > 0 ? (
                                  <div>
                                    <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Subcategory</label>
                                    <SelectDropdown
                                      value={editFormData.subcategory}
                                      onChange={(val) => setEditFormData({ ...editFormData, subcategory: val })}
                                      triggerClassName="bg-[#0B0F19]"
                                      placeholder="General"
                                      options={[
                                        { value: '', label: 'General' },
                                        ...selectedCat.subcategories.map((s) => ({ value: s, label: s })),
                                      ]}
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Description (Optional)</label>
                                    <input
                                      type="text"
                                      value={editFormData.description}
                                      onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                                      className="w-full h-10 bg-[#0B0F19] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]"
                                      placeholder="e.g. Monthly Wifi Bill"
                                    />
                                  </div>
                                )}

                                <div className="md:col-span-2 bg-[#0B0F19] p-4 rounded-xl border border-white/[0.06]">
                                  <div
                                    className="flex items-center justify-between cursor-pointer"
                                    onClick={() => setEditFormData({ ...editFormData, trackCycle: !editFormData.trackCycle })}
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <RotateCw className={`w-4 h-4 ${editFormData.trackCycle ? 'text-[#10B981]' : 'text-[#94A3B8]'}`} />
                                      <div>
                                        <span className="text-xs font-semibold text-[#F8FAFC]">Track Renewal / Cycle</span>
                                        <p className="text-[10px] text-[#64748B]">Show progress bar in Add Expense templates</p>
                                      </div>
                                    </div>
                                    <div className={`w-10 h-6 rounded-full p-1 transition-colors ${editFormData.trackCycle ? 'bg-[#10B981]' : 'bg-[#161B26]'}`}>
                                      <div className={`bg-white w-4 h-4 rounded-full transition-transform ${editFormData.trackCycle ? 'translate-x-4' : 'translate-x-0'}`} />
                                    </div>
                                  </div>

                                  {editFormData.trackCycle && (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 mt-3 border-t border-white/[0.06]">
                                      <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                          <label className="text-[11px] text-[#94A3B8] font-medium">Cycle Days</label>
                                          <div className="flex gap-1">
                                            {['7', '14', '30', '60'].map((d) => (
                                              <button
                                                key={d}
                                                type="button"
                                                onClick={() => setEditFormData({ ...editFormData, cycleDays: d })}
                                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md cursor-pointer ${
                                                  editFormData.cycleDays === d
                                                    ? 'bg-[#10B981] text-white'
                                                    : 'bg-[#161B26] text-[#94A3B8] hover:text-[#F8FAFC]'
                                                }`}
                                              >
                                                {d}d
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                        <input
                                          type="number"
                                          min="1"
                                          max="365"
                                          value={editFormData.cycleDays}
                                          onChange={(e) => setEditFormData({ ...editFormData, cycleDays: e.target.value })}
                                          className="w-full h-10 bg-[#111622] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#10B981]"
                                        />
                                      </div>
                                      <div>
                                        <label className="text-[11px] text-[#94A3B8] font-medium mb-1.5 block">Last Paid Date</label>
                                        <DateTimePicker
                                          date={editFormData.lastPaidDate || new Date().toLocaleDateString('en-CA')}
                                          setDate={(newDate) => setEditFormData({ ...editFormData, lastPaidDate: newDate })}
                                          hideTime={true}
                                        />
                                      </div>
                                      <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                          <label className="text-[11px] text-[#94A3B8] font-medium">Cycle Breaks</label>
                                          {Number(editFormData.cycleBreakCount) > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => setEditFormData({ ...editFormData, cycleBreakCount: '0' })}
                                              className="text-[10px] text-[#F43F5E] hover:underline cursor-pointer"
                                            >
                                              Reset
                                            </button>
                                          )}
                                        </div>
                                        <input
                                          type="number"
                                          min="0"
                                          value={editFormData.cycleBreakCount}
                                          onChange={(e) => setEditFormData({ ...editFormData, cycleBreakCount: e.target.value })}
                                          className="w-full h-10 bg-[#111622] border border-white/[0.08] rounded-xl px-3.5 text-sm text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#10B981]"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
                                <button
                                  type="button"
                                  onClick={() => setEditingTemplateId(null)}
                                  className="h-9 px-4 bg-[#161B26] hover:bg-white/[0.08] text-[#CBD5E1] rounded-xl text-xs font-medium border border-white/[0.08] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(tpl.id)}
                                  disabled={!editFormData.name.trim() || !editFormData.category}
                                  className="h-9 px-5 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-xl text-xs font-medium disabled:opacity-40 cursor-pointer"
                                >
                                  Save Changes
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={tpl.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-4 align-middle">
                          <span className="font-semibold text-[#F8FAFC] text-sm">{tpl.name}</span>
                        </td>
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="bg-[#161B26] border border-white/[0.06] px-2.5 py-1 rounded-lg text-xs font-medium text-[#CBD5E1]">
                              {tpl.category}
                            </span>
                            {tpl.subcategory && (
                              <span className="bg-white/[0.04] border border-white/[0.05] px-2.5 py-1 rounded-lg text-xs text-[#94A3B8]">
                                {tpl.subcategory}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 align-middle">
                          {tpl.amount ? (
                            <span className="text-violet-300 font-semibold tabular-nums text-sm">
                              Rs. {tpl.amount}
                            </span>
                          ) : (
                            <span className="text-[#64748B] text-xs">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 align-middle">
                          {tpl.trackCycle ? (
                            <div className="flex flex-col gap-1">
                              <span className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg text-xs text-[#10B981] font-medium w-fit tabular-nums">
                                <RotateCw className="w-3 h-3 shrink-0" />
                                {tpl.cycleDays || 30} days
                              </span>
                              {tpl.cycleBreakCount > 0 && (
                                <span className="text-[10px] text-[#F43F5E] font-medium tabular-nums">
                                  {tpl.cycleBreakCount} break{tpl.cycleBreakCount > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#64748B] text-xs">Off</span>
                          )}
                        </td>
                        <td className="px-6 py-4 align-middle">
                          <span className="text-[#94A3B8] text-xs">
                            {tpl.description || tpl.desc || '-'}
                          </span>
                        </td>
                        <td className="px-6 py-4 align-middle text-right">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditClick(tpl)}
                              className="p-2 text-[#94A3B8] hover:text-[#60A5FA] hover:bg-blue-500/10 rounded-xl transition-colors cursor-pointer"
                              title="Edit Template"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTemplate(tpl.id)}
                              className="p-2 text-[#94A3B8] hover:text-[#F43F5E] hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                              title="Delete Template"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEW 4: DATA & DIAGNOSTICS
  // =========================================================================
  return (
    <div className="space-y-5">
      {renderBackHeader(
        'Data & Diagnostics',
        'Check Supabase connection health, synced counts & manage PWA cache',
        Database,
        'bg-rose-500/15 border-rose-500/25 text-rose-300'
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Transactions', value: transactions.length },
          { label: 'Categories', value: categories.length },
          { label: 'Templates', value: templates.length },
          { label: 'Wallets', value: wallets.length },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[#111622] border border-white/[0.06] rounded-2xl p-4"
          >
            <p className="text-xs text-[#94A3B8]">{item.label}</p>
            <p className="text-2xl font-semibold text-[#F8FAFC] tabular-nums mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Supabase Latency Check</h3>
            <p className="text-xs text-[#94A3B8] mt-1">
              Verify live database connectivity and measure query response time.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span
              className={cn(
                'text-xs font-medium tabular-nums',
                dbStatus === 'ok'
                  ? 'text-[#10B981]'
                  : dbStatus === 'error'
                  ? 'text-[#F43F5E]'
                  : 'text-[#64748B]'
              )}
            >
              {dbStatus === 'ok'
                ? `Connected · ${dbLatency} ms`
                : dbStatus === 'error'
                ? 'Connection failed'
                : 'Not tested yet'}
            </span>
            <button
              type="button"
              onClick={handleTestDatabase}
              disabled={isTestingDb}
              className="h-9 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isTestingDb && 'animate-spin')} />
              Test Connection
            </button>
          </div>
        </div>

        <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">PWA Browser Cache</h3>
            <p className="text-xs text-[#94A3B8] mt-1">
              Clear cached app shell &amp; service workers to pull the latest icons and updates.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[#64748B]">Expense Tracker · v1.0</span>
            <button
              type="button"
              onClick={handleClearCache}
              className="h-9 px-4 rounded-xl bg-[#161B26] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/30 text-xs font-medium text-[#CBD5E1] hover:text-rose-300 cursor-pointer"
            >
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>

      {/* POS Income Reconciliation (Single Adjustment Entry) */}
      <div className="bg-[#111622] border border-white/[0.06] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center text-cyan-300 shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                POS Income Reconciliation
              </h3>
              <p className="text-[11px] text-[#94A3B8]">
                Compare desh-digital-hub True Net Profit vs recorded POS Income &amp; post one adjustment entry
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-1 inline-flex items-center gap-0.5">
              {[
                { id: 'month', label: 'This Month' },
                { id: 'lastMonth', label: 'Last Month' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All Time' },
              ].map((p) => {
                const active = reconcilePeriod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setReconcilePeriod(p.id);
                      setReconcileResult(null);
                    }}
                    className={cn(
                      'h-7 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                      active
                        ? 'theme-tab-pill-active'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleCheckReconciliation()}
              disabled={isCheckingPos}
              className="h-9 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isCheckingPos && 'animate-spin')} />
              {isCheckingPos ? 'Checking...' : 'Check Difference'}
            </button>
          </div>
        </div>

        {reconcileResult && (
          <div className="space-y-4 pt-3 border-t border-white/[0.06]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-4">
                <p className="text-[11px] text-[#94A3B8]">
                  POS Real Net Profit
                </p>
                <p className="text-xl font-semibold text-[#F8FAFC] tabular-nums mt-1">
                  {reconcileResult.posSum < 0 ? '-' : ''}Rs. {fmtRs(reconcileResult.posSum)}
                </p>
                <p className="text-[10px] text-[#64748B] mt-1 tabular-nums">
                  Inc: Rs. {fmtRs(reconcileResult.salesIncome)} − Shop Exp: Rs. {fmtRs(reconcileResult.expensesTotal)} ({reconcileResult.expenseCount})
                </p>
                <p className="text-[10px] text-[#475569] mt-0.5 tabular-nums">
                  {reconcileResult.posCount} sales · {reconcileResult.repairCount} repairs · {reconcileResult.skippedCreditCount} credits skipped
                </p>
              </div>

              <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-4">
                <p className="text-[11px] text-[#94A3B8]">
                  Recorded in Expense Tracker
                </p>
                <p className="text-xl font-semibold text-[#F8FAFC] tabular-nums mt-1">
                  {reconcileResult.recordedSum < 0 ? '-' : ''}Rs. {fmtRs(reconcileResult.recordedSum)}
                </p>
                <p className="text-[10px] text-[#64748B] mt-1 tabular-nums">
                  {reconcileResult.recordedCount} POS income entries ({reconcileResult.label})
                </p>
              </div>

              <div className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-4">
                <p className="text-[11px] text-[#94A3B8]">Difference (Adjustment)</p>
                <p
                  className={cn(
                    'text-xl font-semibold tabular-nums mt-1',
                    Math.abs(reconcileResult.diff) < 0.01
                      ? 'text-[#10B981]'
                      : reconcileResult.diff > 0
                      ? 'text-[#10B981]'
                      : 'text-[#F43F5E]'
                  )}
                >
                  {Math.abs(reconcileResult.diff) < 0.01
                    ? 'Rs. 0 (Matched)'
                    : `${reconcileResult.diff > 0 ? '+' : '-'}Rs. ${fmtRs(reconcileResult.diff)}`}
                </p>
                <p className="text-[10px] text-[#64748B] mt-1">
                  {Math.abs(reconcileResult.diff) < 0.01
                    ? 'Both totals match 100%!'
                    : reconcileResult.diff > 0
                    ? 'POS is higher — add positive adjustment'
                    : 'Tracker is higher — add negative adjustment'}
                </p>
              </div>
            </div>

            {Math.abs(reconcileResult.diff) >= 0.01 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#161B26]/60 border border-white/[0.06] rounded-xl p-3.5">
                <p className="text-xs text-[#CBD5E1]">
                  Creates <strong>1 single adjustment record</strong> under{' '}
                  <span className="text-[#F8FAFC] font-medium">Business / POS Batch Sync</span> without modifying any past entries.
                </p>
                <button
                  type="button"
                  disabled={isApplyingAdj}
                  onClick={handleApplyAdjustment}
                  className={cn(
                    'h-9 px-4 rounded-xl text-xs font-semibold text-white whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60',
                    reconcileResult.diff > 0
                      ? 'bg-[#10B981] hover:bg-[#059669]'
                      : 'bg-[#F43F5E] hover:bg-[#E11D48]'
                  )}
                >
                  <Check className="w-3.5 h-3.5" />
                  {isApplyingAdj
                    ? 'Applying...'
                    : `Add ${reconcileResult.diff > 0 ? '+' : '-'}Rs. ${fmtRs(reconcileResult.diff)} Adjustment`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsTab;
