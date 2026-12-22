import { useState, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Minus,
  History,
  Trash2,
  X,
  Download,
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  ArrowDownLeft,
  Pencil,
  Landmark,
  Banknote,
  Copy,
  Check,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import toast from 'react-hot-toast';
import DateTimePicker from '../components/ui/DateTimePicker';
import SelectDropdown from '../components/ui/SelectDropdown';
import { DEFAULT_WALLET_ID } from '../hooks/useWallets';
import { cn } from '../lib/utils';

const ACCOUNT_TYPES = ['Savings', 'Current', 'Fixed Deposit', 'Cash', 'Digital Wallet'];

const COLOR_THEMES = {
  emerald: {
    label: 'Emerald',
    swatch: 'bg-[#10B981]',
    avatarBg: 'bg-emerald-500/15',
    avatarText: 'text-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    bar: 'bg-[#10B981]',
    border: 'border-emerald-500/25',
  },
  blue: {
    label: 'Blue',
    swatch: 'bg-[#3B82F6]',
    avatarBg: 'bg-blue-500/15',
    avatarText: 'text-blue-400',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    bar: 'bg-[#3B82F6]',
    border: 'border-blue-500/25',
  },
  violet: {
    label: 'Violet',
    swatch: 'bg-[#8B5CF6]',
    avatarBg: 'bg-violet-500/15',
    avatarText: 'text-violet-400',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
    bar: 'bg-[#8B5CF6]',
    border: 'border-violet-500/25',
  },
  cyan: {
    label: 'Cyan',
    swatch: 'bg-[#06B6D4]',
    avatarBg: 'bg-cyan-500/15',
    avatarText: 'text-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    bar: 'bg-[#06B6D4]',
    border: 'border-cyan-500/25',
  },
  amber: {
    label: 'Amber',
    swatch: 'bg-[#F59E0B]',
    avatarBg: 'bg-amber-500/15',
    avatarText: 'text-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
    bar: 'bg-[#F59E0B]',
    border: 'border-amber-500/25',
  },
  rose: {
    label: 'Rose',
    swatch: 'bg-[#F43F5E]',
    avatarBg: 'bg-rose-500/15',
    avatarText: 'text-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
    bar: 'bg-[#F43F5E]',
    border: 'border-rose-500/25',
  },
};

const MIGRATION_SQL = `CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  bank_name text DEFAULT '',
  account_number text DEFAULT '',
  account_type text NOT NULL DEFAULT 'Savings',
  color text NOT NULL DEFAULT 'emerald',
  notes text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_name_lower
  ON public.wallets (lower(trim(name)));

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'wallets' AND policyname = 'Allow authenticated full access to wallets'
  ) THEN
    CREATE POLICY "Allow authenticated full access to wallets"
      ON public.wallets FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

ALTER TABLE public.savings
  ADD COLUMN IF NOT EXISTS wallet_id uuid REFERENCES public.wallets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_savings_wallet_id ON public.savings (wallet_id);

DO $$
DECLARE v_nsb_id uuid;
BEGIN
  SELECT id INTO v_nsb_id FROM public.wallets WHERE lower(trim(name)) = 'nsb savings' LIMIT 1;
  IF v_nsb_id IS NULL THEN
    INSERT INTO public.wallets (name, bank_name, account_number, account_type, color, notes)
    VALUES ('NSB Savings', 'NSB', '', 'Savings', 'emerald', 'Default wallet for existing savings records')
    RETURNING id INTO v_nsb_id;
  END IF;
  UPDATE public.savings SET wallet_id = v_nsb_id WHERE wallet_id IS NULL;
END $$;`;

const getInitials = (name) => {
  if (!name) return 'W';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

const maskAccount = (num) => {
  const clean = String(num || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return clean;
  return `•••• ${clean.slice(-4)}`;
};

const getFilterGroup = (accountType) => {
  if (accountType === 'Savings') return 'savings';
  if (accountType === 'Current' || accountType === 'Fixed Deposit') return 'bank';
  return 'other';
};

const WalletsTab = ({
  wallets = [],
  schemaReady = true,
  addWallet,
  updateWallet,
  deleteWallet,
  savings = [],
  addSaving,
  deleteSaving,
  formatLKR,
}) => {
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'savings' | 'bank' | 'other'
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [editingWallet, setEditingWallet] = useState(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Add / Edit Wallet Form State
  const [walletName, setWalletName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState('Savings');
  const [walletColor, setWalletColor] = useState('emerald');
  const [initialBalance, setInitialBalance] = useState('');
  const [walletNotes, setWalletNotes] = useState('');

  // Inline Deposit/Withdraw State (matching MoneyLentTab)
  const [activeCardId, setActiveCardId] = useState(null);
  const [actionType, setActionType] = useState('Deposit'); // 'Deposit' | 'Withdrawal'
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [txTime, setTxTime] = useState(() => new Date().toTimeString().slice(0, 5));

  // History Modal State
  const [historyWalletId, setHistoryWalletId] = useState(null);
  const [deleteTargetWallet, setDeleteTargetWallet] = useState(null);

  // Compute enriched wallets with records & balances
  const { enrichedWallets, summary, walletMap } = useMemo(() => {
    const now = new Date();
    const curM = now.getMonth();
    const curY = now.getFullYear();

    // Find default NSB wallet id for unlinked legacy records
    const nsbWallet =
      wallets.find((w) => String(w.name || '').toLowerCase().trim() === 'nsb savings') ||
      wallets[0];
    const fallbackId = nsbWallet?.id || DEFAULT_WALLET_ID;

    const map = new Map();
    wallets.forEach((w) => {
      map.set(w.id, {
        ...w,
        records: [],
        totalDeposited: 0,
        totalWithdrawn: 0,
        balance: 0,
        depositCount: 0,
        withdrawalCount: 0,
      });
    });

    let allDeposited = 0;
    let allWithdrawn = 0;
    let thisMonthIn = 0;
    let thisMonthOut = 0;

    savings.forEach((s) => {
      const amt = Number(s.amount) || 0;
      const isDeposit = s.type === 'Deposit' || s.type === 'Initial';
      const isWithdrawal = s.type === 'Withdrawal';

      const targetId = s.wallet_id && map.has(s.wallet_id) ? s.wallet_id : fallbackId;
      const bucket = map.get(targetId);

      if (bucket) {
        bucket.records.push(s);
        if (isDeposit) {
          bucket.totalDeposited += amt;
          bucket.balance += amt;
          bucket.depositCount += 1;
        } else if (isWithdrawal) {
          bucket.totalWithdrawn += amt;
          bucket.balance -= amt;
          bucket.withdrawalCount += 1;
        }
      }

      if (isDeposit) allDeposited += amt;
      else if (isWithdrawal) allWithdrawn += amt;

      const d = new Date(s.date);
      if (d.getMonth() === curM && d.getFullYear() === curY) {
        if (isDeposit) thisMonthIn += amt;
        else if (isWithdrawal) thisMonthOut += amt;
      }
    });

    const list = Array.from(map.values())
      .map((w) => ({
        ...w,
        records: w.records.sort((a, b) => new Date(b.date) - new Date(a.date)),
      }))
      .sort((a, b) => b.balance - a.balance);

    const totalBalance = allDeposited - allWithdrawn;

    return {
      enrichedWallets: list,
      walletMap: map,
      summary: {
        totalBalance,
        allDeposited,
        allWithdrawn,
        thisMonthIn,
        thisMonthOut,
        thisMonthNet: thisMonthIn - thisMonthOut,
        depositCount: savings.filter((s) => s.type === 'Deposit' || s.type === 'Initial').length,
        withdrawalCount: savings.filter((s) => s.type === 'Withdrawal').length,
        walletCount: list.length,
        savingsCount: list.filter((w) => getFilterGroup(w.account_type) === 'savings').length,
        bankCount: list.filter((w) => getFilterGroup(w.account_type) === 'bank').length,
        otherCount: list.filter((w) => getFilterGroup(w.account_type) === 'other').length,
      },
    };
  }, [wallets, savings]);

  const filteredWallets = useMemo(() => {
    if (activeFilter === 'all') return enrichedWallets;
    return enrichedWallets.filter((w) => getFilterGroup(w.account_type) === activeFilter);
  }, [enrichedWallets, activeFilter]);

  const historyWallet = historyWalletId
    ? enrichedWallets.find((w) => w.id === historyWalletId) || null
    : null;

  const recentRecords = useMemo(() => {
    const nsb =
      wallets.find((w) => String(w.name || '').toLowerCase().trim() === 'nsb savings') ||
      wallets[0];
    return [...savings]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10)
      .map((s) => {
        const w = (s.wallet_id && walletMap.get(s.wallet_id)) || nsb;
        return {
          ...s,
          walletName: w?.name || 'NSB Savings',
          walletColor: w?.color || 'emerald',
        };
      });
  }, [savings, walletMap, wallets]);

  const resetWalletForm = () => {
    setEditingWallet(null);
    setWalletName('');
    setBankName('');
    setAccountNumber('');
    setAccountType('Savings');
    setWalletColor('emerald');
    setInitialBalance('');
    setWalletNotes('');
  };

  const openEditWallet = (wallet) => {
    setEditingWallet(wallet);
    setWalletName(wallet.name || '');
    setBankName(wallet.bank_name || '');
    setAccountNumber(wallet.account_number || '');
    setAccountType(wallet.account_type || 'Savings');
    setWalletColor(wallet.color || 'emerald');
    setInitialBalance('');
    setWalletNotes(wallet.notes || '');
    setShowWalletForm(true);
  };

  const handleWalletSubmit = async (e) => {
    e.preventDefault();
    if (!walletName.trim()) return;

    if (editingWallet) {
      const ok = await updateWallet(editingWallet.id, {
        name: walletName,
        bank_name: bankName,
        account_number: accountNumber,
        account_type: accountType,
        color: walletColor,
        notes: walletNotes,
      });
      if (ok) {
        resetWalletForm();
        setShowWalletForm(false);
      }
    } else {
      const created = await addWallet({
        name: walletName,
        bank_name: bankName,
        account_number: accountNumber,
        account_type: accountType,
        color: walletColor,
        notes: walletNotes,
      });
      if (created) {
        const initAmt = parseFloat(initialBalance);
        if (!Number.isNaN(initAmt) && initAmt > 0) {
          await addSaving({
            type: 'Initial',
            amount: initAmt,
            description: `Opening balance for ${created.name}`,
            date: new Date().toISOString(),
            wallet_id: created.id,
          });
        }
        resetWalletForm();
        setShowWalletForm(false);
      }
    }
  };

  const toggleInlineAction = (walletId, type) => {
    if (activeCardId === walletId && actionType === type) {
      setActiveCardId(null);
      return;
    }
    setActiveCardId(walletId);
    setActionType(type);
    setTxAmount('');
    setTxDesc('');
    setTxDate(new Date().toLocaleDateString('en-CA'));
    setTxTime(new Date().toTimeString().slice(0, 5));
  };

  const handleInlineTxSubmit = async (e, wallet) => {
    e.preventDefault();
    const amt = parseFloat(txAmount);
    if (Number.isNaN(amt) || amt <= 0) return;

    const ok = await addSaving({
      type: actionType,
      amount: amt,
      description:
        txDesc.trim() ||
        (actionType === 'Deposit' ? `Deposit to ${wallet.name}` : `Withdrawal from ${wallet.name}`),
      date: `${txDate}T${txTime}`,
      wallet_id: wallet.id,
    });

    if (ok) {
      setActiveCardId(null);
      setTxAmount('');
      setTxDesc('');
    }
  };

  const handleCopySQL = async () => {
    try {
      await navigator.clipboard.writeText(MIGRATION_SQL);
      setSqlCopied(true);
      toast.success('SQL copied! Paste it in Supabase SQL Editor.');
      setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      toast.error('Could not copy SQL.');
    }
  };

  const handleDownloadPDF = (wallet) => {
    if (!wallet) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`${wallet.name} — Wallet Statement`, 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(
      `Bank: ${wallet.bank_name || '-'}  |  Type: ${wallet.account_type || 'Savings'}  |  Account: ${wallet.account_number || '-'}`,
      14,
      28
    );
    doc.text(
      `Balance: Rs. ${formatLKR(wallet.balance)}  |  Deposited: Rs. ${formatLKR(wallet.totalDeposited)}  |  Withdrawn: Rs. ${formatLKR(wallet.totalWithdrawn)}`,
      14,
      35
    );

    const rows = wallet.records.map((r) => [
      new Date(r.date).toLocaleDateString(),
      r.type,
      r.description || '-',
      `${r.type === 'Withdrawal' ? '-' : '+'}Rs. ${formatLKR(r.amount)}`,
    ]);

    autoTable(doc, {
      startY: 42,
      head: [['Date', 'Type', 'Description', 'Amount']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
    });

    doc.save(`${wallet.name.replace(/\s+/g, '_')}_Statement.pdf`);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-tight">
            Wallets &amp; Bank Accounts
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Track balances, deposits &amp; withdrawals across all your accounts
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showWalletForm && !editingWallet) {
              setShowWalletForm(false);
            } else {
              resetWalletForm();
              setShowWalletForm(true);
            }
          }}
          className="h-9 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{showWalletForm && !editingWallet ? 'Close Form' : 'Add Wallet'}</span>
        </button>
      </div>

      {/* Schema Setup Notice (Shown only until SQL migration is applied) */}
      {!schemaReady && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-amber-200">
                Supabase `wallets` table setup required
              </p>
              <p className="text-[11px] sm:text-xs text-amber-200/80 mt-0.5">
                All existing records are currently shown under <strong>NSB Savings</strong>. Run the SQL migration in Supabase SQL Editor to enable creating &amp; editing multiple bank wallets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopySQL}
            className="h-8 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {sqlCopied ? 'Copied!' : 'Copy SQL'}
          </button>
        </div>
      )}

      {/* 1. TOP 3 SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => setActiveFilter('all')}
          className={cn(
            'cursor-pointer bg-[#111622] p-5 rounded-2xl border transition-colors',
            activeFilter === 'all'
              ? 'border-[#3B82F6]/60'
              : 'border-white/[0.06] hover:border-white/[0.12]'
          )}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#94A3B8] inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#60A5FA]" />
              Total Balance
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25 tabular-nums">
              {summary.walletCount} {summary.walletCount === 1 ? 'Wallet' : 'Wallets'}
            </span>
          </div>
          <h2 className="text-2xl font-semibold text-[#F8FAFC] tabular-nums">
            <span className="text-xs text-[#64748B] font-medium mr-1">Rs.</span>
            {formatLKR(summary.totalBalance)}
          </h2>
          <p
            className={cn(
              'text-[11px] mt-1 tabular-nums',
              summary.thisMonthNet >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
            )}
          >
            {summary.thisMonthNet >= 0 ? '+' : '-'}Rs. {formatLKR(Math.abs(summary.thisMonthNet))} net this month
          </p>
        </div>

        <div className="bg-[#111622] p-5 rounded-2xl border border-white/[0.06]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#94A3B8] inline-flex items-center gap-1.5">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#10B981]" />
              Total Deposited
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 tabular-nums">
              {summary.depositCount} Entries
            </span>
          </div>
          <h2 className="text-2xl font-semibold text-[#10B981] tabular-nums">
            <span className="text-xs text-[#64748B] font-medium mr-1">Rs.</span>
            {formatLKR(summary.allDeposited)}
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-1 tabular-nums">
            +Rs. {formatLKR(summary.thisMonthIn)} this month
          </p>
        </div>

        <div className="bg-[#111622] p-5 rounded-2xl border border-white/[0.06]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#94A3B8] inline-flex items-center gap-1.5">
              <ArrowDownLeft className="w-3.5 h-3.5 text-[#F43F5E]" />
              Total Withdrawn
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25 tabular-nums">
              {summary.withdrawalCount} Entries
            </span>
          </div>
          <h2 className="text-2xl font-semibold text-[#F43F5E] tabular-nums">
            <span className="text-xs text-[#64748B] font-medium mr-1">Rs.</span>
            {formatLKR(summary.allWithdrawn)}
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-1 tabular-nums">
            -Rs. {formatLKR(summary.thisMonthOut)} this month
          </p>
        </div>
      </div>

      {/* 2. FILTER BAR */}
      <div className="bg-[#111622] p-2.5 rounded-2xl border border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Wallets', count: summary.walletCount },
            { id: 'savings', label: 'Savings', count: summary.savingsCount },
            { id: 'bank', label: 'Bank Accounts', count: summary.bankCount },
            { id: 'other', label: 'Cash & Digital', count: summary.otherCount },
          ].map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={cn(
                  'h-8 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                  active
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-md tabular-nums leading-none',
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.05] text-[#64748B]'
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            resetWalletForm();
            setShowWalletForm((s) => !s);
          }}
          className="h-8 px-3 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-[#CBD5E1] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#60A5FA]" />
          <span>New Wallet</span>
          {showWalletForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* 3. COLLAPSIBLE ADD / EDIT WALLET FORM */}
      <AnimatePresence>
        {showWalletForm && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <form
              onSubmit={handleWalletSubmit}
              className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    {editingWallet ? `Edit Wallet: ${editingWallet.name}` : 'Create New Wallet'}
                  </h3>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Add bank account details and optionally set an opening balance
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetWalletForm();
                    setShowWalletForm(false);
                  }}
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#94A3B8]">Wallet Name *</label>
                  <input
                    type="text"
                    required
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    placeholder="e.g. BOC Current, Sampath Savings"
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#94A3B8]">Bank / Provider</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. NSB, BOC, Commercial, Cash"
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#94A3B8]">Account Number (Optional)</label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="e.g. 100234567890"
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] text-sm text-[#F8FAFC] placeholder-[#64748B] tabular-nums focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#94A3B8]">Account Type</label>
                  <SelectDropdown
                    value={accountType}
                    onChange={setAccountType}
                    options={ACCOUNT_TYPES}
                    triggerClassName="bg-[#0B0F19]"
                  />
                </div>

                {!editingWallet && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#94A3B8]">
                      Initial Balance (Optional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                        Rs.
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={initialBalance}
                        onChange={(e) => setInitialBalance(e.target.value.replace(/[^0-9.]/g, ''))}
                        placeholder="0.00"
                        className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] text-sm text-[#F8FAFC] placeholder-[#64748B] tabular-nums focus:outline-none focus:border-[#3B82F6]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#94A3B8]">Color Theme</label>
                  <div className="h-10 px-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] flex items-center gap-2.5">
                    {Object.entries(COLOR_THEMES).map(([key, c]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setWalletColor(key)}
                        className={cn(
                          'w-5 h-5 rounded-full transition-transform cursor-pointer',
                          c.swatch,
                          walletColor === key ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0B0F19] scale-110' : 'opacity-65 hover:opacity-100'
                        )}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>

                <div className={cn('space-y-1', editingWallet ? 'sm:col-span-2' : 'sm:col-span-2 lg:col-span-3')}>
                  <label className="text-[11px] font-medium text-[#94A3B8]">Notes (Optional)</label>
                  <input
                    type="text"
                    value={walletNotes}
                    onChange={(e) => setWalletNotes(e.target.value)}
                    placeholder="Branch, purpose, card info notes..."
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0F19] border border-white/[0.08] text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetWalletForm();
                    setShowWalletForm(false);
                  }}
                  className="h-9 px-4 rounded-xl bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-medium text-white cursor-pointer"
                >
                  {editingWallet ? 'Save Changes' : 'Create Wallet'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. WALLET CARDS GRID (Lent & Borrowed Card Architecture) */}
      {filteredWallets.length === 0 ? (
        <div className="bg-[#111622] border border-dashed border-white/[0.08] rounded-2xl py-14 text-center">
          <Landmark className="w-10 h-10 text-[#475569] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#CBD5E1]">No wallets in this category</p>
          <p className="text-xs text-[#64748B] mt-1">Click &quot;Add Wallet&quot; to create your first account.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredWallets.map((wallet) => {
            const theme = COLOR_THEMES[wallet.color] || COLOR_THEMES.emerald;
            const remainingPct =
              wallet.totalDeposited > 0
                ? Math.max(0, Math.min(100, Math.round((wallet.balance / wallet.totalDeposited) * 100)))
                : 0;
            const isExpanded = activeCardId === wallet.id;

            return (
              <div
                key={wallet.id}
                className={cn(
                  'bg-[#111622] rounded-2xl border flex flex-col transition-colors',
                  isExpanded
                    ? actionType === 'Deposit'
                      ? 'border-[#10B981]/50'
                      : 'border-[#F43F5E]/50'
                    : 'border-white/[0.06] hover:border-white/[0.12]'
                )}
              >
                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'w-11 h-11 rounded-xl flex items-center justify-center font-semibold text-sm shrink-0',
                          theme.avatarBg,
                          theme.avatarText
                        )}
                      >
                        {wallet.account_type === 'Cash' ? (
                          <Banknote className="w-5 h-5" />
                        ) : (
                          getInitials(wallet.name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-[15px] font-semibold text-[#F8FAFC] truncate">
                            {wallet.name}
                          </h3>
                          <span
                            className={cn(
                              'text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border shrink-0',
                              theme.badge
                            )}
                          >
                            {wallet.account_type}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] truncate tabular-nums mt-0.5">
                          {wallet.bank_name || 'Personal Account'}
                          {wallet.account_number ? ` · ${maskAccount(wallet.account_number)}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setHistoryWalletId(wallet.id)}
                        className="p-1.5 rounded-lg bg-[#161B26] hover:bg-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                        title="View History & PDF"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      {schemaReady && !wallet.isFallback && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditWallet(wallet)}
                            className="p-1.5 rounded-lg bg-[#161B26] hover:bg-white/[0.08] text-[#94A3B8] hover:text-[#60A5FA] transition-colors cursor-pointer"
                            title="Edit Wallet"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetWallet(wallet)}
                            className="p-1.5 rounded-lg bg-[#161B26] hover:bg-rose-500/15 text-[#94A3B8] hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete Wallet"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Balance + Share Bar */}
                  <div className="mt-auto">
                    <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">
                      Current Balance
                    </span>
                    <div className="flex items-baseline justify-between gap-2 mt-0.5">
                      <span
                        className={cn(
                          'text-2xl font-semibold tabular-nums',
                          wallet.balance < 0 ? 'text-[#F43F5E]' : 'text-[#F8FAFC]'
                        )}
                      >
                        <span className="text-xs text-[#64748B] mr-1">Rs.</span>
                        {formatLKR(wallet.balance)}
                      </span>
                      <span className="text-[11px] text-[#94A3B8] tabular-nums">
                        {remainingPct}% left
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden mt-3 mb-2">
                      <div
                        className={cn('h-full rounded-full transition-all duration-300', theme.bar)}
                        style={{ width: `${remainingPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                      <span>
                        In: <strong className="text-[#10B981] font-medium">Rs. {formatLKR(wallet.totalDeposited)}</strong>
                      </span>
                      <span>
                        Out: <strong className="text-[#F43F5E] font-medium">Rs. {formatLKR(wallet.totalWithdrawn)}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons (Deposit | Withdraw) */}
                <div className="flex border-t border-white/[0.06] bg-[#161B26]/60 rounded-b-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleInlineAction(wallet.id, 'Deposit')}
                    className={cn(
                      'flex-1 py-3 flex items-center justify-center gap-1.5 text-xs font-semibold border-r border-white/[0.06] transition-colors cursor-pointer',
                      isExpanded && actionType === 'Deposit'
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : 'text-[#10B981]/80 hover:text-[#10B981] hover:bg-white/[0.03]'
                    )}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleInlineAction(wallet.id, 'Withdrawal')}
                    className={cn(
                      'flex-1 py-3 flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      isExpanded && actionType === 'Withdrawal'
                        ? 'bg-[#F43F5E]/20 text-[#F43F5E]'
                        : 'text-[#F43F5E]/80 hover:text-[#F43F5E] hover:bg-white/[0.03]'
                    )}
                  >
                    <Minus className="w-3.5 h-3.5" />
                    Withdraw
                  </button>
                </div>

                {/* Inline Deposit / Withdrawal Form Expansion */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="border-t border-white/[0.06] bg-[#0B0F19] rounded-b-2xl overflow-visible"
                    >
                      <form onSubmit={(e) => handleInlineTxSubmit(e, wallet)} className="p-4 space-y-3">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                            Rs.
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            required
                            autoFocus
                            value={txAmount}
                            onChange={(e) => setTxAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                            placeholder="0.00"
                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#111622] border border-white/[0.08] text-sm font-semibold text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#3B82F6]"
                          />
                        </div>

                        <input
                          type="text"
                          value={txDesc}
                          onChange={(e) => setTxDesc(e.target.value)}
                          placeholder="Description (Optional)"
                          className="w-full h-9 px-3 rounded-xl bg-[#111622] border border-white/[0.08] text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                        />

                        <DateTimePicker
                          date={txDate}
                          setDate={setTxDate}
                          time={txTime}
                          setTime={setTxTime}
                          hideTime={true}
                        />

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveCardId(null)}
                            className="h-9 px-3 rounded-xl bg-[#161B26] border border-white/[0.08] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className={cn(
                              'flex-1 h-9 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer',
                              actionType === 'Deposit'
                                ? 'bg-[#10B981] hover:bg-[#059669]'
                                : 'bg-[#F43F5E] hover:bg-[#E11D48]'
                            )}
                          >
                            Confirm {actionType === 'Deposit' ? 'Deposit' : 'Withdrawal'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. RECENT ACTIVITY ACROSS ALL WALLETS */}
      <div className="bg-[#111622] rounded-2xl border border-white/[0.06] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Recent Wallet Activity</h3>
          <span className="text-[11px] text-[#64748B] tabular-nums">
            Latest {recentRecords.length} of {savings.length}
          </span>
        </div>

        {recentRecords.length === 0 ? (
          <p className="text-xs text-[#64748B] py-8 text-center">No wallet transactions recorded yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {recentRecords.map((r) => {
              const isWithdrawal = r.type === 'Withdrawal';
              const wTheme = COLOR_THEMES[r.walletColor] || COLOR_THEMES.emerald;
              return (
                <div
                  key={r.id}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
                        isWithdrawal ? 'bg-rose-500/15 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'
                      )}
                    >
                      {isWithdrawal ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs sm:text-sm font-medium text-[#F8FAFC] truncate">
                          {r.description || r.type}
                        </p>
                        <span
                          className={cn(
                            'text-[9px] font-semibold px-1.5 py-0.5 rounded-full border shrink-0',
                            wTheme.badge
                          )}
                        >
                          {r.walletName}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        {new Date(r.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        · {r.type}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        'text-xs sm:text-sm font-semibold tabular-nums',
                        isWithdrawal ? 'text-[#F43F5E]' : 'text-[#10B981]'
                      )}
                    >
                      {isWithdrawal ? '-' : '+'}Rs. {formatLKR(r.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteSaving(r.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                      title="Delete Record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. WALLET HISTORY MODAL */}
      <AnimatePresence>
        {historyWallet && (
          <div
            onClick={() => setHistoryWalletId(null)}
            className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#111622] border border-white/[0.08] rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="p-5 border-b border-white/[0.06] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#F8FAFC] truncate">
                    {historyWallet.name} — History
                  </h3>
                  <p className="text-xs text-[#94A3B8] tabular-nums mt-0.5">
                    {historyWallet.bank_name || 'Account'}
                    {historyWallet.account_number ? ` · ${historyWallet.account_number}` : ''} · Balance: Rs.{' '}
                    {formatLKR(historyWallet.balance)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadPDF(historyWallet)}
                    className="h-8 px-3 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryWalletId(null)}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 overflow-y-auto custom-scrollbar space-y-2.5 flex-1">
                {historyWallet.records.length === 0 ? (
                  <p className="text-xs text-[#64748B] text-center py-10">No records in this wallet yet.</p>
                ) : (
                  historyWallet.records.map((r) => {
                    const isWithdrawal = r.type === 'Withdrawal';
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 bg-[#161B26] border border-white/[0.05] rounded-xl px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-[#F8FAFC] truncate">
                            {r.description || r.type}
                          </p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {new Date(r.date).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}{' '}
                            · {r.type}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={cn(
                              'text-xs sm:text-sm font-semibold tabular-nums',
                              isWithdrawal ? 'text-[#F43F5E]' : 'text-[#10B981]'
                            )}
                          >
                            {isWithdrawal ? '-' : '+'}Rs. {formatLKR(r.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteSaving(r.id)}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. DELETE WALLET CONFIRMATION MODAL */}
      <AnimatePresence>
        {deleteTargetWallet && (
          <div
            onClick={() => setDeleteTargetWallet(null)}
            className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#111622] border border-white/[0.08] rounded-2xl w-full max-w-sm p-5 space-y-4"
            >
              <div>
                <h3 className="text-base font-semibold text-[#F8FAFC]">Delete Wallet?</h3>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Remove <strong>{deleteTargetWallet.name}</strong>? Existing records linked to it will stay safe and fall back to NSB Savings (not deleted).
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTargetWallet(null)}
                  className="h-9 px-4 rounded-xl bg-[#161B26] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteWallet(deleteTargetWallet.id);
                    setDeleteTargetWallet(null);
                  }}
                  className="h-9 px-4 rounded-xl bg-[#F43F5E] hover:bg-[#E11D48] text-xs font-semibold text-white cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default WalletsTab;
