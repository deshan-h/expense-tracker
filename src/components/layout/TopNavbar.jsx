import { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Handshake,
  Wallet,
  Target,
  CalendarClock,
  Search,
  Bell,
  Plus,
  Settings,
  LogOut,
  ChevronDown,
  ReceiptText,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'history', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'lent', label: 'Lent & Borrowed', icon: Handshake },
  { id: 'wallets', label: 'Wallets', icon: Wallet },
  { id: 'wishlist', label: 'Wishlist', icon: Target },
  { id: 'schedules', label: 'Schedules', icon: CalendarClock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'history', label: 'Transactions' },
  { id: 'lent', label: 'Lent & Borrowed' },
  { id: 'wallets', label: 'Wallets' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'schedules', label: 'Schedules' },
  { id: 'settings', label: 'Settings' },
];

export function TopNavbar({
  activeTab,
  onSelectTab,
  onOpenAddModal,
  searchQuery = '',
  onSearchChange,
  notificationCount = 0,
  notificationsDropdown,
  onToggleNotifications,
  userEmail = '',
  onSignOut,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    if (profileOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleEsc);
      };
    }
  }, [profileOpen]);

  const userName = userEmail ? userEmail.split('@')[0] : 'Account';
  const initials = userName.slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-40 bg-[#0B0F19]/95 backdrop-blur-md border-b border-white/[0.06]">
      {/* Primary Bar */}
      <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer focus:outline-none"
        >
          <img
            src="/logo.png"
            alt="Expense Tracker"
            className="w-8 h-8 rounded-lg object-cover border border-white/[0.08] shrink-0"
          />
          <span className="text-[15px] font-semibold text-[#F8FAFC] tracking-tight whitespace-nowrap">
            Expense Tracker
          </span>
        </button>

        {/* Center: Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-1 min-w-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={cn(
                  'h-9 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer',
                  isActive
                    ? 'theme-tab-active'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Search + Bell + Profile + Add Button */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Desktop Search */}
          <div className="hidden xl:flex items-center relative w-52">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                if (onSearchChange) onSearchChange(e.target.value);
                if (e.target.value && activeTab !== 'history') {
                  onSelectTab('history');
                }
              }}
              placeholder="Search transactions..."
              className="w-full h-9 pl-8 pr-3 bg-[#111622] border border-white/[0.08] rounded-lg text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]/60 transition-colors"
            />
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={onToggleNotifications}
              aria-label="Notifications"
              className="relative h-9 w-9 rounded-lg bg-[#111622] hover:bg-[#161B26] border border-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F43F5E] text-[#F8FAFC] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                  {notificationCount}
                </span>
              )}
            </button>
            {notificationsDropdown}
          </div>

          {/* Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="h-9 pl-1.5 pr-2 rounded-lg bg-[#111622] hover:bg-[#161B26] border border-white/[0.08] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="w-6 h-6 rounded-md bg-[#3B82F6]/15 text-[#60A5FA] text-[11px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-[#E2E8F0] max-w-[96px] truncate">
                {userName}
              </span>
              <ChevronDown className="hidden sm:inline w-3.5 h-3.5 text-[#64748B]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-[#111622] border border-white/[0.08] rounded-xl py-1.5 shadow-2xl shadow-black/50 z-50">
                <div className="px-3 py-2 border-b border-white/[0.06]">
                  <p className="text-xs font-semibold text-[#F8FAFC] truncate">{userName}</p>
                  {userEmail && (
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">{userEmail}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectTab('add');
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.05] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ReceiptText className="w-3.5 h-3.5 text-[#94A3B8]" />
                  Full Expense Workspace
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectTab('settings');
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.05] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#94A3B8]" />
                  Settings
                </button>

                <div className="my-1 border-t border-white/[0.06]" />

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#F43F5E] hover:bg-[#F43F5E]/10 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>

          {/* Primary Add Button */}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="h-9 px-3 sm:px-3.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-[#F8FAFC] text-xs sm:text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Add Expense</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>

      {/* Mobile Scrollable Tab Strip */}
      <div className="lg:hidden border-t border-white/[0.05]">
        <div className="flex items-center gap-1.5 px-4 py-2 overflow-x-auto no-scrollbar">
          {MOBILE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={cn(
                  'h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border',
                  isActive
                    ? 'theme-tab-active border-white/[0.12]'
                    : 'bg-[#111622] text-[#94A3B8] border-white/[0.06] hover:text-[#F8FAFC]'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}

export default TopNavbar;
