import { useState, useMemo, useCallback, Suspense, lazy } from 'react';
import { LogOut, Bell, X } from 'lucide-react';
import { supabase } from './supabase';

// Auth & Layout Components
import Login from './components/Login';
import TopNavbar from './components/layout/TopNavbar';
import AddExpenseModal from './components/modals/AddExpenseModal';
import Button from './components/ui/Button';

// Utils
import { formatLKR } from './utils/formatters';
import { playSuccessSound } from './utils/sounds';
import toast, { Toaster } from 'react-hot-toast';

// Custom Hooks
import { useAuth } from './hooks/useAuth';
import { useTransactions } from './hooks/useTransactions';
import { useCategories } from './hooks/useCategories';
import { useLentMoney } from './hooks/useLentMoney';
import { usePOSSync } from './hooks/usePOSSync';
import { useSavings } from './hooks/useSavings';
import { useWallets } from './hooks/useWallets';
import { useScheduled } from './hooks/useScheduled';
import { useTemplates } from './hooks/useTemplates';
import { useWishlist } from './hooks/useWishlist';

// Context
import { AuthProvider } from './context/AuthContext';
import { AppProvider } from './context/AppContext';

// Lazy Loaded Pages (Performance Optimization)
const DashboardTab = lazy(() => import('./pages/DashboardTab'));
const AddExpenseTab = lazy(() => import('./pages/AddExpenseTab'));
const HistoryTab = lazy(() => import('./pages/HistoryTab'));
const MoneyLentTab = lazy(() => import('./pages/MoneyLentTab'));
const SettingsTab = lazy(() => import('./pages/SettingsTab'));
const WalletsTab = lazy(() => import('./pages/WalletsTab'));
const WishlistTab = lazy(() => import('./pages/WishlistTab'));
const SchedulesTab = lazy(() => import('./pages/SchedulesTab'));

import { NotificationItem, TabFallback } from './components/ui/NotificationItem';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6', '#06B6D4', '#60A5FA', '#64748B'];

function App() {
  const { user, authLoading } = useAuth();
  const { templates, addTemplate, deleteTemplate, updateTemplate } = useTemplates(user);
  
  // Navigation, Modal & Search State
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  
  // Transaction Form State
  const [type, setType] = useState('Expense');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [amount, setAmount] = useState('');
  const [calcHistory, setCalcHistory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
  const [isTracked, setIsTracked] = useState(true);
  const [undoStack, setUndoStack] = useState([]);
  const [isUndoing, setIsUndoing] = useState(false);

  // Category Form State
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('Folder');
  const [newCategoryType, setNewCategoryType] = useState('Expense');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newSubcategoryNames, setNewSubcategoryNames] = useState({});

  // Money Lent & Borrowed Form & UI State
  const [lentDebtType, setLentDebtType] = useState('lent'); // 'lent' | 'borrowed'
  const [lentType, setLentType] = useState('Family');
  const [lentName, setLentName] = useState('');
  const [lentAmount, setLentAmount] = useState('');
  const [lentDescription, setLentDescription] = useState('');
  const [lentDate, setLentDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [lentDueDate, setLentDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toLocaleDateString('en-CA');
  });
  const [activeLentTab, setActiveLentTab] = useState('Family');

  // Modal States
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Custom Hooks mapped (categories before transactions for 0ms local ID resolution)
  const { categories, addCategory: addCat, deleteCategory: delCat, addSubcategory: addSub, deleteSubcategory: delSub, seedDefaultCategories, DEFAULT_CATEGORIES, updateCategoryTarget } = useCategories(user, setCategory);
  const { transactions, loading: txLoading, addExpense, addIncome, deleteTransaction, updateTransaction } = useTransactions(user, categories);
  const { lentMoney, addLentMoney: addLent, receiveLentPayment: recLent, deleteLentHistoryEntry, clearSettledAccounts } = useLentMoney(user);
  const { syncMetadata, isSyncing, handleSyncPOS } = usePOSSync(user);
  const { savings, addSaving, deleteSaving, updateSaving } = useSavings(user);
  const { wallets, schemaReady: walletsSchemaReady, addWallet, updateWallet, deleteWallet } = useWallets(user);
  const { schedules, pendingAskSchedules, addSchedule, deleteSchedule, approveSchedule, skipSchedule } = useScheduled(user, addExpense);
  const { wishlistItems, loading: wishlistLoading, addWishlistItem, completeWishlistItem, deleteWishlistItem, addSubItemToWishlist } = useWishlist(user, addExpense);

  const handleAddTransaction = useCallback(async (e, overrideDesc = null, overrideAmount = null) => {
    if (e && e.preventDefault) e.preventDefault();
    let finalAmount = overrideAmount !== null ? String(overrideAmount) : amount;
    if (overrideAmount === null && calcHistory) {
      try {
        const expression = (calcHistory + amount).replace(/[^0-9+\-*/.]/g, '');
        if (expression) {
          finalAmount = String(Function('"use strict";return (' + expression + ')')());
          setAmount(finalAmount);
        }
      } catch {
        console.error("Invalid expression");
      }
    }
    if (!finalAmount || isNaN(parseFloat(finalAmount))) return false;
    
    const fullDate = `${date}T${time}`;
    const finalDesc = overrideDesc !== null ? overrideDesc : description;
    const success = await addExpense({ category, subcategory, amount: parseFloat(finalAmount), description: finalDesc, date: fullDate, isTracked });
    
    if (success) {
      setAmount('');
      setCalcHistory('');
      setDescription('');
      setDate(new Date().toLocaleDateString('en-CA'));
      setTime(new Date().toTimeString().slice(0, 5));
      setIsTracked(true);
    }
    return success;
  }, [amount, calcHistory, category, subcategory, description, date, time, isTracked, addExpense]);

  const handleAddIncomeLocal = useCallback(async (e, incomeCategory, overrideDesc = null, overrideAmount = null) => {
    if (e && e.preventDefault) e.preventDefault();
    let finalAmount = overrideAmount !== null ? String(overrideAmount) : amount;
    if (overrideAmount === null && calcHistory) {
      try {
        const expression = (calcHistory + amount).replace(/[^0-9+\-*/.]/g, '');
        if (expression) {
          finalAmount = String(Function('"use strict";return (' + expression + ')')());
          setAmount(finalAmount);
        }
      } catch {
        console.error("Invalid expression");
      }
    }
    if (!finalAmount || isNaN(parseFloat(finalAmount))) return false;
    
    const fullDate = `${date}T${time}`;
    const finalDesc = overrideDesc !== null ? overrideDesc : description;
    const success = await addIncome({ category: incomeCategory, amount: parseFloat(finalAmount), description: finalDesc, date: fullDate });
    
    if (success) {
      setAmount('');
      setCalcHistory('');
      setDescription('');
      setDate(new Date().toLocaleDateString('en-CA'));
      setTime(new Date().toTimeString().slice(0, 5));
    }
    return success;
  }, [amount, calcHistory, description, date, time, addIncome]);

  const pushUndoAction = useCallback((action) => {
    if (!action) return;
    setUndoStack((prev) => [action, ...prev].slice(0, 10));
  }, []);

  const handleDeleteTransactionLocal = useCallback(async (id) => {
    const ok = await deleteTransaction(id);
    if (ok) {
      setUndoStack((prev) => prev.filter((item) => item.transactionId !== id));
    }
    return ok;
  }, [deleteTransaction]);

  const handleUndoLastAction = useCallback(async () => {
    if (isUndoing || undoStack.length === 0) return false;
    const action = undoStack[0];
    setIsUndoing(true);

    try {
      let txOk = true;
      if (action.transactionId) {
        txOk = await deleteTransaction(action.transactionId, { silent: true });
      }
      if (!txOk) return false;

      let templateRestored = false;
      if (action.templateSnapshot?.id) {
        templateRestored = await updateTemplate(action.templateSnapshot.id, {
          lastPaidDate: action.templateSnapshot.prevLastPaidDate,
          cycleBreakCount: action.templateSnapshot.prevBreakCount,
        });
      }

      if (action.createdTemplateId) {
        await deleteTemplate(action.createdTemplateId, { silent: true });
      }

      setUndoStack((prev) => prev.slice(1));
      playSuccessSound();

      const amountText = `Rs. ${formatLKR(action.amount || 0)}`;
      if (action.templateSnapshot && action.templateSnapshot.wasCycleBreak && templateRestored) {
        const lastText = action.templateSnapshot.prevLastPaidDate
          ? `, last: ${action.templateSnapshot.prevLastPaidDate}`
          : '';
        toast.success(
          `Undone! Removed ${amountText} & reverted "${action.templateSnapshot.name}" cycle break (breaks: ${action.templateSnapshot.prevBreakCount}${lastText}).`,
          { duration: 5000, icon: '↩️' }
        );
      } else if (action.templateSnapshot && templateRestored) {
        toast.success(
          `Undone! Removed ${amountText} & restored "${action.templateSnapshot.name}" cycle.`,
          { duration: 4000, icon: '↩️' }
        );
      } else {
        toast.success(
          `Undone! Removed ${amountText}${action.label ? ` (${action.label})` : ''}.`,
          { duration: 3500, icon: '↩️' }
        );
      }
      return true;
    } finally {
      setIsUndoing(false);
    }
  }, [isUndoing, undoStack, deleteTransaction, updateTemplate, deleteTemplate]);

  const handleAddLentMoneyLocal = useCallback(async (e, customDebtType) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!lentAmount || !lentName) return;
    const fullDate = `${lentDate}T00:00:00.000Z`; // Force time to be midnight for lent money
    const debtType = customDebtType || lentDebtType || 'lent';
    const success = await addLent({ 
      type: lentType, 
      name: lentName, 
      amount: parseFloat(lentAmount), 
      description: lentDescription, 
      date: fullDate, 
      dueDate: lentDueDate,
      debtType: debtType
    });
    if (success) {
      setLentAmount('');
      setLentName('');
      setLentDescription('');
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      setLentDueDate(d.toLocaleDateString('en-CA'));
      setLentDate(new Date().toLocaleDateString('en-CA'));
      setActiveLentTab(lentType);
    }
  }, [lentAmount, lentName, lentType, lentDescription, lentDate, lentDueDate, lentDebtType, addLent]);

  const handleAddCategoryLocal = useCallback(async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsAddingCategory(true);
    const success = await addCat(newCategoryName.trim(), newCategoryIcon, newCategoryType);
    if (success) {
      setNewCategoryName('');
      setNewCategoryIcon('Folder');
      setNewCategoryType('Expense');
    }
    setIsAddingCategory(false);
  }, [newCategoryName, newCategoryIcon, newCategoryType, addCat]);

  const handleSubcategoryChange = useCallback((catId, value) => {
    setNewSubcategoryNames(prev => ({ ...prev, [catId]: value }));
  }, []);

  const handleAddSubcategoryLocal = useCallback(async (catId) => {
    const subName = newSubcategoryNames[catId]?.trim();
    if (!subName) return;
    const success = await addSub(catId, subName);
    if (success) {
      setNewSubcategoryNames(prev => ({ ...prev, [catId]: '' }));
    }
  }, [newSubcategoryNames, addSub]);

  // Memoized calculations to optimize rendering
  const totalIncome = useMemo(() => transactions.filter(t => t.type === 'Income').reduce((acc, curr) => acc + curr.amount, 0), [transactions]);
  const totalExpense = useMemo(() => transactions.filter(t => t.type === 'Expense').reduce((acc, curr) => acc + curr.amount, 0), [transactions]);
  const netBalance = useMemo(() => totalIncome - totalExpense, [totalIncome, totalExpense]);

  const expensesByCategory = useMemo(() => transactions.filter(t => t.type === 'Expense').reduce((acc, curr) => {
    acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
    return acc;
  }, {}), [transactions]);

  const chartData = useMemo(() => Object.keys(expensesByCategory).map(key => ({
    name: key,
    value: expensesByCategory[key]
  })), [expensesByCategory]);

  const selectedCatObj = useMemo(() => categories.find(c => c.name === category), [categories, category]);

  const totalPendingLent = useMemo(() => 
    lentMoney.filter(curr => (curr.debtType || 'lent') === 'lent' && curr.status !== 'settled')
      .reduce((acc, curr) => acc + ((curr.totalAmount || 0) - (curr.totalPaid || 0)), 0), 
    [lentMoney]
  );

  const totalPendingBorrowed = useMemo(() => 
    lentMoney.filter(curr => curr.debtType === 'borrowed' && curr.status !== 'settled')
      .reduce((acc, curr) => acc + ((curr.totalAmount || 0) - (curr.totalPaid || 0)), 0), 
    [lentMoney]
  );

  const totalSavings = useMemo(() => savings.reduce((acc, curr) => {
    if (curr.type === 'Deposit' || curr.type === 'Initial') return acc + curr.amount;
    if (curr.type === 'Withdrawal') return acc - curr.amount;
    return acc;
  }, 0), [savings]);

  const thisMonthPlanned = useMemo(() => {
    const activeSchedules = schedules.filter(s => s.status === 'active');
    let estimated = 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    activeSchedules.forEach(schedule => {
      let d = new Date(schedule.nextDate);
      let safetyCounter = 0; 
      while (d <= endOfMonth && safetyCounter < 100) {
        safetyCounter++;
        if (d >= startOfMonth) {
          estimated += schedule.amount;
        }
        if (schedule.frequency === 'Once') break;
        else if (schedule.frequency === 'Daily') d.setDate(d.getDate() + 1);
        else if (schedule.frequency === 'Weekly') d.setDate(d.getDate() + 7);
        else if (schedule.frequency === 'Monthly') d.setMonth(d.getMonth() + 1);
        else if (schedule.frequency === 'Yearly') d.setFullYear(d.getFullYear() + 1);
        else break;
      }
    });
    return estimated;
  }, [schedules]);

  const thisMonthWithdrawals = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    return savings.reduce((acc, curr) => {
      const d = curr.date?.toDate ? curr.date.toDate() : new Date(curr.date);
      if (curr.type === 'Withdrawal' && d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        return acc + curr.amount;
      }
      return acc;
    }, 0);
  }, [savings]);

  const lastSyncTimeStr = useMemo(() => syncMetadata?.lastRunTime || null, [syncMetadata]);

  const openAddModal = useCallback(() => setIsAddModalOpen(true), []);

  const contextValue = useMemo(
    () => ({
      transactions, txLoading, addExpense, addIncome, deleteTransaction, updateTransaction,
      categories, addCat, delCat, addSub, delSub, seedDefaultCategories, DEFAULT_CATEGORIES,
      lentMoney, addLent, recLent, deleteLentHistoryEntry,
      syncMetadata, isSyncing, handleSyncPOS,
      savings, addSaving, deleteSaving, updateSaving,
      wallets, walletsSchemaReady, addWallet, updateWallet, deleteWallet,
      schedules, addSchedule, deleteSchedule,
      wishlistItems, wishlistLoading, addWishlistItem, completeWishlistItem, deleteWishlistItem, addSubItemToWishlist,
      templates, addTemplate, deleteTemplate, updateTemplate,
      formatLKR, COLORS,
      totalIncome, totalExpense, netBalance,
      expensesByCategory, chartData,
      totalPendingLent, totalPendingBorrowed, totalSavings,
      thisMonthPlanned, thisMonthWithdrawals,
      activeTab, setActiveTab,
      onOpenAddModal: openAddModal,
    }),
    [
      transactions, txLoading, addExpense, addIncome, deleteTransaction, updateTransaction,
      categories, addCat, delCat, addSub, delSub, seedDefaultCategories, DEFAULT_CATEGORIES,
      lentMoney, addLent, recLent, deleteLentHistoryEntry,
      syncMetadata, isSyncing, handleSyncPOS,
      savings, addSaving, deleteSaving, updateSaving,
      wallets, walletsSchemaReady, addWallet, updateWallet, deleteWallet,
      schedules, addSchedule, deleteSchedule,
      wishlistItems, wishlistLoading, addWishlistItem, completeWishlistItem, deleteWishlistItem, addSubItemToWishlist,
      templates, addTemplate, deleteTemplate, updateTemplate,
      totalIncome, totalExpense, netBalance,
      expensesByCategory, chartData,
      totalPendingLent, totalPendingBorrowed, totalSavings,
      thisMonthPlanned, thisMonthWithdrawals,
      activeTab, openAddModal,
    ]
  );

  const toastOptions = {
    style: {
      background: '#161B26',
      color: '#F8FAFC',
      borderRadius: '12px',
      border: '1px solid rgba(255,255,255,0.08)',
      fontSize: '13px',
    },
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F19] flex flex-col items-center justify-center font-sans gap-3">
        <div className="w-7 h-7 border-2 border-[#3B82F6]/30 border-t-[#3B82F6] rounded-full animate-spin" />
        <p className="text-[#94A3B8] text-xs font-medium">Verifying access...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="top-center" toastOptions={toastOptions} />
        <Login />
      </>
    );
  }

  if (txLoading && transactions.length === 0) {
    return (
      <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC] flex flex-col items-center justify-center font-sans gap-3">
        <div className="w-7 h-7 border-2 border-[#3B82F6]/30 border-t-[#3B82F6] rounded-full animate-spin" />
        <p className="text-[#94A3B8] text-xs font-medium">Loading Expense Tracker...</p>
      </div>
    );
  }

  const notificationsDropdown = showNotifications && (
    <div className="absolute right-0 top-full mt-2 z-[100] bg-[#111622] border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/60 w-[90vw] max-w-[390px] sm:w-[390px] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#161B26] rounded-full border border-white/[0.06] flex items-center justify-center">
            <Bell className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Notifications</h3>
            <p className="text-[11px] text-[#94A3B8]">Pending scheduled expenses</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowNotifications(false)}
          className="text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] p-1.5 rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 overflow-y-auto custom-scrollbar space-y-2.5 max-h-[60vh]">
        {pendingAskSchedules && pendingAskSchedules.length > 0 ? (
          pendingAskSchedules.map((schedule) => (
            <NotificationItem
              key={schedule.id}
              schedule={schedule}
              skipSchedule={skipSchedule}
              approveSchedule={approveSchedule}
            />
          ))
        ) : (
          <div className="text-center py-8 text-[#64748B] bg-[#161B26]/60 rounded-xl border border-white/[0.05]">
            <Bell className="w-6 h-6 mx-auto mb-2 opacity-40" />
            <p className="text-xs font-medium">No new notifications</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AuthProvider>
      <AppProvider value={contextValue}>
        <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC] flex flex-col font-sans">
          <Toaster position="top-center" toastOptions={toastOptions} />

          <TopNavbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenAddModal={() => setIsAddModalOpen(true)}
            searchQuery={globalSearch}
            onSearchChange={setGlobalSearch}
            notificationCount={pendingAskSchedules?.length || 0}
            notificationsDropdown={notificationsDropdown}
            onToggleNotifications={() => setShowNotifications((s) => !s)}
            userEmail={user?.email || ''}
            onSignOut={() => setShowSignOutModal(true)}
          />

          <main className="flex-1 w-full px-4 sm:px-6 py-5 sm:py-6">
            <Suspense fallback={<TabFallback />}>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  transactions={transactions}
                  schedules={schedules}
                  categories={categories}
                  templates={templates}
                  formatLKR={formatLKR}
                  onOpenAddModal={() => setIsAddModalOpen(true)}
                  onQuickAddTemplate={(tpl) => {
                    setType('Expense');
                    if (tpl.amount) setAmount(String(tpl.amount));
                    if (tpl.category) setCategory(tpl.category);
                    if (tpl.subcategory) setSubcategory(tpl.subcategory);
                    if (tpl.description || tpl.desc) setDescription(tpl.description || tpl.desc);
                    setIsAddModalOpen(true);
                  }}
                  onDeleteTransaction={handleDeleteTransactionLocal}
                  undoStack={undoStack}
                  isUndoing={isUndoing}
                  onUndoLastAction={handleUndoLastAction}
                />
              )}

              {activeTab === 'add' && (
                <AddExpenseTab
                  type={type}
                  setType={setType}
                  category={category}
                  setCategory={setCategory}
                  subcategory={subcategory}
                  setSubcategory={setSubcategory}
                  amount={amount}
                  setAmount={setAmount}
                  calcHistory={calcHistory}
                  setCalcHistory={setCalcHistory}
                  description={description}
                  setDescription={setDescription}
                  date={date}
                  setDate={setDate}
                  time={time}
                  setTime={setTime}
                  isTracked={isTracked}
                  setIsTracked={setIsTracked}
                  handleAddTransaction={handleAddTransaction}
                  handleAddIncome={handleAddIncomeLocal}
                  handleSyncPOS={handleSyncPOS}
                  isSyncing={isSyncing}
                  lastSyncTimeStr={lastSyncTimeStr}
                  categories={categories}
                  selectedCatObj={selectedCatObj}
                  newSubcategoryNames={newSubcategoryNames}
                  handleSubcategoryChange={handleSubcategoryChange}
                  handleAddSubcategory={handleAddSubcategoryLocal}
                  templates={templates}
                  addTemplate={addTemplate}
                  updateTemplate={updateTemplate}
                  transactions={transactions}
                  formatLKR={formatLKR}
                  handleDeleteTransaction={handleDeleteTransactionLocal}
                  addSchedule={addSchedule}
                  undoStack={undoStack}
                  isUndoing={isUndoing}
                  onPushUndo={pushUndoAction}
                  onUndoLastAction={handleUndoLastAction}
                />
              )}

              {activeTab === 'history' && (
                <HistoryTab
                  transactions={transactions}
                  lentMoney={lentMoney}
                  savings={savings}
                  wallets={wallets}
                  formatLKR={formatLKR}
                  handleDeleteTransaction={handleDeleteTransactionLocal}
                  handleDeleteLentHistoryEntry={deleteLentHistoryEntry}
                  deleteSaving={deleteSaving}
                  updateTransaction={updateTransaction}
                  updateSaving={updateSaving}
                  categories={categories}
                  schedules={schedules}
                  deleteSchedule={deleteSchedule}
                  addExpense={addExpense}
                />
              )}

              {activeTab === 'lent' && (
                <MoneyLentTab
                  lentDebtType={lentDebtType}
                  setLentDebtType={setLentDebtType}
                  lentType={lentType}
                  setLentType={setLentType}
                  lentName={lentName}
                  setLentName={setLentName}
                  lentAmount={lentAmount}
                  setLentAmount={setLentAmount}
                  lentDescription={lentDescription}
                  setLentDescription={setLentDescription}
                  lentDate={lentDate}
                  setLentDate={setLentDate}
                  lentDueDate={lentDueDate}
                  setLentDueDate={setLentDueDate}
                  handleAddLentMoney={handleAddLentMoneyLocal}
                  handleAddLentInline={addLent}
                  handleReceiveLentPayment={recLent}
                  formatLKR={formatLKR}
                  handleDeleteTransaction={deleteTransaction}
                  activeLentTab={activeLentTab}
                  setActiveLentTab={setActiveLentTab}
                  lentMoney={lentMoney}
                  totalPendingLent={totalPendingLent}
                  totalPendingBorrowed={totalPendingBorrowed}
                  handleDeleteLentHistoryEntry={deleteLentHistoryEntry}
                  handleClearSettledAccounts={clearSettledAccounts}
                />
              )}

              {activeTab === 'schedules' && (
                <SchedulesTab
                  schedules={schedules}
                  addSchedule={addSchedule}
                  deleteSchedule={deleteSchedule}
                  formatLKR={formatLKR}
                  categories={categories}
                  templates={templates}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsTab
                  categories={categories}
                  handleAddCategory={handleAddCategoryLocal}
                  newCategoryName={newCategoryName}
                  setNewCategoryName={setNewCategoryName}
                  newCategoryIcon={newCategoryIcon}
                  setNewCategoryIcon={setNewCategoryIcon}
                  newCategoryType={newCategoryType}
                  setNewCategoryType={setNewCategoryType}
                  isAddingCategory={isAddingCategory}
                  seedDefaultCategories={seedDefaultCategories}
                  handleDeleteCategory={delCat}
                  handleDeleteSubcategory={delSub}
                  newSubcategoryNames={newSubcategoryNames}
                  handleSubcategoryChange={handleSubcategoryChange}
                  handleAddSubcategory={handleAddSubcategoryLocal}
                  updateCategoryTarget={updateCategoryTarget}
                  transactions={transactions}
                  templates={templates}
                  deleteTemplate={deleteTemplate}
                  updateTemplate={updateTemplate}
                />
              )}

              {(activeTab === 'wallets' || activeTab === 'savings') && (
                <WalletsTab
                  wallets={wallets}
                  schemaReady={walletsSchemaReady}
                  addWallet={addWallet}
                  updateWallet={updateWallet}
                  deleteWallet={deleteWallet}
                  savings={savings}
                  addSaving={addSaving}
                  deleteSaving={deleteSaving}
                  formatLKR={formatLKR}
                />
              )}

              {activeTab === 'wishlist' && (
                <WishlistTab
                  wishlistItems={wishlistItems}
                  loading={wishlistLoading}
                  addWishlistItem={addWishlistItem}
                  completeWishlistItem={completeWishlistItem}
                  deleteWishlistItem={deleteWishlistItem}
                  addSubItemToWishlist={addSubItemToWishlist}
                  categories={categories}
                  formatLKR={formatLKR}
                />
              )}
            </Suspense>
          </main>

          <footer className="border-t border-white/[0.06] py-5 px-4 sm:px-6">
            <div className="w-full flex items-center justify-between text-xs text-[#64748B]">
              <span>Expense Tracker · Personal Finance</span>
              <span>Developed by Desh</span>
            </div>
          </footer>

          {/* Responsive Add Expense Modal (Desktop) / Bottom Sheet (Mobile) */}
          <AddExpenseModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            categories={categories}
            templates={templates}
            handleAddTransaction={handleAddTransaction}
            handleAddIncome={handleAddIncomeLocal}
            updateTemplate={updateTemplate}
            formatLKR={formatLKR}
            onPushUndo={pushUndoAction}
            type={type}
            setType={setType}
            category={category}
            setCategory={setCategory}
            subcategory={subcategory}
            setSubcategory={setSubcategory}
            amount={amount}
            setAmount={setAmount}
            description={description}
            setDescription={setDescription}
            date={date}
            setDate={setDate}
            time={time}
            setTime={setTime}
          />

          {/* Sign Out Modal */}
          {showSignOutModal && (
            <div
              onClick={() => setShowSignOutModal(false)}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#111622] border border-white/[0.08] rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl shadow-black/50"
              >
                <div className="px-5 py-4 border-b border-white/[0.06] flex items-center gap-3">
                  <div className="w-9 h-9 bg-[#F43F5E]/12 rounded-full flex items-center justify-center border border-[#F43F5E]/25 shrink-0">
                    <LogOut className="w-4 h-4 text-[#F43F5E]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">Sign Out</h3>
                    <p className="text-xs text-[#94A3B8]">Confirm ending your session</p>
                  </div>
                </div>
                <div className="p-5 space-y-5">
                  <p className="text-sm text-[#CBD5E1]">
                    Are you sure you want to sign out of your account?
                  </p>
                  <div className="flex gap-2.5">
                    <Button
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setShowSignOutModal(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="dangerSolid"
                      className="flex-1"
                      icon={LogOut}
                      onClick={() => {
                        setShowSignOutModal(false);
                        supabase.auth.signOut();
                      }}
                    >
                      Sign Out
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </AppProvider>
    </AuthProvider>
  );
}

export default App;
