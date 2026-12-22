import { useMemo } from 'react';
import { Wallet, ArrowUpRight, Banknote } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_WALLET_ID } from '../../hooks/useWallets';
import { cn } from '../../lib/utils';

const COLOR_MAP = {
  emerald: {
    avatarBg: 'bg-emerald-500/15',
    avatarText: 'text-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    bar: 'bg-[#10B981]',
  },
  blue: {
    avatarBg: 'bg-blue-500/15',
    avatarText: 'text-blue-400',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    bar: 'bg-[#3B82F6]',
  },
  violet: {
    avatarBg: 'bg-violet-500/15',
    avatarText: 'text-violet-400',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
    bar: 'bg-[#8B5CF6]',
  },
  cyan: {
    avatarBg: 'bg-cyan-500/15',
    avatarText: 'text-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    bar: 'bg-[#06B6D4]',
  },
  amber: {
    avatarBg: 'bg-amber-500/15',
    avatarText: 'text-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
    bar: 'bg-[#F59E0B]',
  },
  rose: {
    avatarBg: 'bg-rose-500/15',
    avatarText: 'text-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
    bar: 'bg-[#F43F5E]',
  },
};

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

export function WalletsOverviewCard({ formatLKR, className }) {
  const { wallets = [], savings = [], setActiveTab } = useAppContext();

  const { enrichedWallets, totalBalance } = useMemo(() => {
    const nsbWallet =
      wallets.find((w) => String(w.name || '').toLowerCase().trim() === 'nsb savings') ||
      wallets[0];
    const fallbackId = nsbWallet?.id || DEFAULT_WALLET_ID;

    const map = new Map();
    wallets.forEach((w) => {
      map.set(w.id, {
        ...w,
        balance: 0,
        totalIn: 0,
        totalOut: 0,
        count: 0,
      });
    });

    let net = 0;
    savings.forEach((s) => {
      const amt = Number(s.amount) || 0;
      const isDeposit = s.type === 'Deposit' || s.type === 'Initial';
      const isWithdrawal = s.type === 'Withdrawal';
      const targetId = s.wallet_id && map.has(s.wallet_id) ? s.wallet_id : fallbackId;
      const bucket = map.get(targetId);

      if (bucket) {
        bucket.count += 1;
        if (isDeposit) {
          bucket.totalIn += amt;
          bucket.balance += amt;
        } else if (isWithdrawal) {
          bucket.totalOut += amt;
          bucket.balance -= amt;
        }
      }

      if (isDeposit) net += amt;
      else if (isWithdrawal) net -= amt;
    });

    const list = Array.from(map.values()).sort((a, b) => b.balance - a.balance);

    return {
      enrichedWallets: list,
      totalBalance: net,
    };
  }, [wallets, savings]);

  const openWalletsTab = () => {
    if (setActiveTab) setActiveTab('wallets');
  };

  return (
    <div
      className={cn(
        'bg-[#111622] border border-white/[0.06] rounded-2xl p-4 sm:p-5 space-y-4',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold text-[#F8FAFC] leading-tight truncate">
                Wallets &amp; Bank Accounts
              </h3>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shrink-0">
                {enrichedWallets.length} {enrichedWallets.length === 1 ? 'Account' : 'Accounts'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Live balances across your saved bank accounts &amp; cash wallets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="h-8 px-3 rounded-lg bg-[#161B26] border border-white/[0.06] inline-flex items-center gap-1.5 text-xs tabular-nums">
            <span className="text-[#94A3B8]">Total:</span>
            <span
              className={cn(
                'font-semibold',
                totalBalance < 0 ? 'text-[#F43F5E]' : 'text-[#10B981]'
              )}
            >
              Rs. {formatLKR(totalBalance)}
            </span>
          </div>
          <button
            type="button"
            onClick={openWalletsTab}
            className="h-8 px-3 rounded-lg bg-[#161B26] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Manage</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Wallets Responsive Grid */}
      {enrichedWallets.length === 0 ? (
        <div className="py-6 text-center rounded-xl border border-dashed border-white/[0.08]">
          <p className="text-xs text-[#94A3B8]">No wallets added yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {enrichedWallets.map((w) => {
            const theme = COLOR_MAP[w.color] || COLOR_MAP.emerald;
            const remainingPct =
              w.totalIn > 0
                ? Math.max(0, Math.min(100, Math.round((w.balance / w.totalIn) * 100)))
                : 0;

            return (
              <button
                key={w.id}
                type="button"
                onClick={openWalletsTab}
                className="bg-[#161B26] hover:bg-[#1B2230] border border-white/[0.06] hover:border-white/[0.12] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0',
                        theme.avatarBg,
                        theme.avatarText
                      )}
                    >
                      {w.account_type === 'Cash' ? (
                        <Banknote className="w-4 h-4" />
                      ) : (
                        getInitials(w.name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-semibold text-[#F8FAFC] truncate">
                        {w.name}
                      </p>
                      <p className="text-[10px] text-[#64748B] truncate tabular-nums">
                        {w.bank_name || w.account_type || 'Account'}
                        {w.account_number ? ` · ${maskAccount(w.account_number)}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full border shrink-0',
                      theme.badge
                    )}
                  >
                    {w.account_type === 'Fixed Deposit' ? 'FD' : w.account_type}
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={cn(
                        'text-lg font-semibold tabular-nums leading-none',
                        w.balance < 0 ? 'text-[#F43F5E]' : 'text-[#F8FAFC]'
                      )}
                    >
                      <span className="text-[11px] font-normal text-[#64748B] mr-1">Rs.</span>
                      {formatLKR(w.balance)}
                    </span>
                    <span className="text-[10px] text-[#94A3B8] tabular-nums">{remainingPct}% left</span>
                  </div>

                  <div className="w-full h-1 bg-white/[0.06] rounded-full overflow-hidden mt-2">
                    <div
                      className={cn('h-full rounded-full transition-all duration-300', theme.bar)}
                      style={{ width: `${remainingPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#64748B] mt-2 tabular-nums">
                    <span>
                      In: <strong className="text-[#10B981] font-medium">{formatLKR(w.totalIn)}</strong>
                    </span>
                    <span>
                      Out: <strong className="text-[#F43F5E] font-medium">{formatLKR(w.totalOut)}</strong>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default WalletsOverviewCard;
