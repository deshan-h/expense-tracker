import { useState, useMemo, useEffect } from 'react';
import { 
  Trash2, 
  Search, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  ChevronsUpDown,
  ArrowUpDown, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  ArrowRightLeft, 
  Handshake, 
  PiggyBank, 
  History, 
  Pencil, 
  X, 
  Plus, 
  SlidersHorizontal, 
  Bookmark, 
  Wallet, 
  LayoutGrid, 
  Tag, 
  Info,
  RotateCcw,
  Check
} from 'lucide-react';
import SelectDropdown from '../components/ui/SelectDropdown';

const HistoryTab = ({ 
  transactions, 
  lentMoney,
  savings,
  wallets = [],
  formatLKR, 
  handleDeleteTransaction,
  handleDeleteLentHistoryEntry,
  deleteSaving,
  updateTransaction,
  updateSaving,
  addExpense,
  categories
}) => {
  // Month Navigator State
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth()); // 0-11
  const [isAllTime, setIsAllTime] = useState(false);
  const [showMonthDropdown, setShowMonthDropdown] = useState(false);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('Newest');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(searchQuery), 180);
    return () => clearTimeout(id);
  }, [searchQuery]); 
  const [filterSource, setFilterSource] = useState('All'); // Accounts: All, transaction, saving, lent
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterSubcategory, setFilterSubcategory] = useState('All');
  const [recordType, setRecordType] = useState('All'); // All, Expense, Income, Deposit, Withdrawal, Lent (Borrow), Lent (Payment)
  const [amountRange, setAmountRange] = useState({ min: '', max: '' });

  // Mobile sidebar collapse toggle
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Presets state
  const [savedPresets, setSavedPresets] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('expense_tracker_record_filters') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedPreset, setSelectedPreset] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Edit / Add Modal State
  const [editingRecord, setEditingRecord] = useState(null);

  // Reset pagination on filter changes (React state adjustment pattern)
  const filterKey = `${searchQuery}_${filterSource}_${recordType}_${sortBy}_${filterCategory}_${filterSubcategory}_${amountRange}_${selectedYear}_${selectedMonth}_${isAllTime}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setCurrentPage(1);
  }

  // Handle Preset Save
  const handleSavePreset = () => {
    const name = window.prompt('Enter a name for this filter preset:');
    if (!name || !name.trim()) return;
    const cleanName = name.trim();
    const newPreset = {
      id: Date.now().toString(),
      name: cleanName,
      searchQuery,
      sortBy,
      filterSource,
      filterCategory,
      filterSubcategory,
      recordType,
      amountRange
    };
    const updated = [...savedPresets.filter(p => p.name !== cleanName), newPreset];
    setSavedPresets(updated);
    setSelectedPreset(cleanName);
    try {
      localStorage.setItem('expense_tracker_record_filters', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
    setSaveSuccessMsg('Preset saved!');
    setTimeout(() => setSaveSuccessMsg(''), 2500);
  };

  const handleSelectPreset = (presetName) => {
    setSelectedPreset(presetName);
    if (!presetName) return;
    const p = savedPresets.find(item => item.name === presetName);
    if (p) {
      if (p.searchQuery !== undefined) setSearchQuery(p.searchQuery);
      if (p.sortBy !== undefined) setSortBy(p.sortBy);
      if (p.filterSource !== undefined) setFilterSource(p.filterSource);
      if (p.filterCategory !== undefined) setFilterCategory(p.filterCategory);
      if (p.filterSubcategory !== undefined) setFilterSubcategory(p.filterSubcategory);
      if (p.recordType !== undefined) setRecordType(p.recordType);
      if (p.amountRange !== undefined) setAmountRange(p.amountRange);
    }
  };

  // Reset All Filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setSortBy('Newest');
    setFilterSource('All');
    setFilterCategory('All');
    setFilterSubcategory('All');
    setRecordType('All');
    setAmountRange({ min: '', max: '' });
    setSelectedPreset('');
    setIsAllTime(false);
    setSelectedYear(today.getFullYear());
    setSelectedMonth(today.getMonth());
  };

  // Month navigation helpers
  const isCurrentMonth = !isAllTime && selectedYear === today.getFullYear() && selectedMonth === today.getMonth();

  const currentMonthLabel = useMemo(() => {
    if (isAllTime) return 'All time';
    if (isCurrentMonth) return 'This month';
    const d = new Date(selectedYear, selectedMonth, 1);
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [isAllTime, isCurrentMonth, selectedYear, selectedMonth]);

  const handlePrevMonth = () => {
    setIsAllTime(false);
    if (selectedMonth === 0) {
      setSelectedYear(prev => prev - 1);
      setSelectedMonth(11);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    setIsAllTime(false);
    if (selectedMonth === 11) {
      setSelectedYear(prev => prev + 1);
      setSelectedMonth(0);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  // Normalize Data
  const allHistory = useMemo(() => {
    let combined = [];

    // Transactions
    if (transactions) {
      combined = combined.concat(transactions.map(t => ({
        id: t.id,
        source: 'transaction',
        type: t.type, // 'Expense', 'Income', 'POS Income'
        amount: t.amount,
        title: t.description || '-',
        category: t.category,
        subcategory: t.subcategory || '-',
        date: t.date,
        originalRecord: t
      })));
    }

    // Savings / Wallets
    if (savings) {
      const wMap = new Map((wallets || []).map(w => [w.id, w.name]));
      combined = combined.concat(savings.map(s => ({
        id: s.id,
        source: 'saving',
        type: s.type, // 'Deposit', 'Withdrawal'
        amount: s.amount,
        title: s.description || '-',
        category: wMap.get(s.wallet_id) || 'NSB Savings',
        subcategory: s.type,
        date: s.date,
        originalRecord: s
      })));
    }

    // Lent & Borrowed Money
    if (lentMoney) {
      lentMoney.forEach(person => {
        const isBorrowed = person.debtType === 'borrowed';
        if (person.history && person.history.length > 0) {
          person.history.forEach(h => {
            if (h.entryType === 'borrow') {
              combined.push({
                id: h.id,
                source: isBorrowed ? 'debt_borrow' : 'lent',
                type: isBorrowed ? 'Debt (Borrowed)' : 'Lent (Borrow)',
                amount: h.amount,
                title: h.description || (isBorrowed ? `Borrowed from ${person.name}` : `Lent to ${person.name}`),
                category: isBorrowed ? 'Money Borrowed' : 'Money Lent',
                subcategory: person.type,
                date: h.date,
                originalRecord: { ...h, parentLentId: person.id, personName: person.name, debtType: person.debtType || 'lent' }
              });
            } else if (h.entryType === 'payment') {
              combined.push({
                id: h.id,
                source: isBorrowed ? 'debt_repayment' : 'lent_payment',
                type: isBorrowed ? 'Debt (Repaid)' : 'Lent (Payment)',
                amount: h.amount,
                title: isBorrowed ? `Repaid to ${person.name}` : `Payment from ${person.name}`,
                category: isBorrowed ? 'Debt Repayment' : 'Lent Repayment',
                subcategory: person.type,
                date: h.date,
                originalRecord: { ...h, parentLentId: person.id, personName: person.name, debtType: person.debtType || 'lent' }
              });
            }
          });
        }
      });
    }

    return combined;
  }, [transactions, savings, wallets, lentMoney]);

  // Apply Filters
  const filteredAndSortedHistory = useMemo(() => {
    return allHistory
      .filter(record => {
        // Month filter
        if (!isAllTime) {
          const recDate = new Date(record.date);
          if (recDate.getFullYear() !== selectedYear || recDate.getMonth() !== selectedMonth) {
            return false;
          }
        }

        // Search query
        const searchLower = debouncedSearch.toLowerCase();
        if (searchLower) {
          const matchesSearch = 
            (record.title && record.title.toLowerCase().includes(searchLower)) || 
            (record.category && record.category.toLowerCase().includes(searchLower)) ||
            (record.subcategory && record.subcategory.toLowerCase().includes(searchLower)) ||
            (record.type && record.type.toLowerCase().includes(searchLower)) ||
            (record.originalRecord?.personName && record.originalRecord.personName.toLowerCase().includes(searchLower));
          if (!matchesSearch) return false;
        }

        // Account (source) filter
        if (filterSource !== 'All') {
          if (filterSource === 'lent' && (record.source !== 'lent' && record.source !== 'lent_payment')) return false;
          if (filterSource === 'borrowed' && (record.source !== 'debt_borrow' && record.source !== 'debt_repayment')) return false;
          if (filterSource !== 'lent' && filterSource !== 'borrowed' && record.source !== filterSource) return false;
        }

        // Record type filter
        if (recordType !== 'All') {
          if (recordType === 'Expense' && (record.source !== 'transaction' || record.type !== 'Expense')) return false;
          if (recordType === 'Income' && (record.source !== 'transaction' || (record.type !== 'Income' && record.type !== 'POS Income'))) return false;
          if (recordType === 'Deposit' && (record.source !== 'saving' || record.type !== 'Deposit')) return false;
          if (recordType === 'Withdrawal' && (record.source !== 'saving' || record.type !== 'Withdrawal')) return false;
          if (recordType === 'Lent (Borrow)' && record.source !== 'lent') return false;
          if (recordType === 'Lent (Payment)' && record.source !== 'lent_payment') return false;
          if (recordType === 'Debt (Borrowed)' && record.source !== 'debt_borrow') return false;
          if (recordType === 'Debt (Repaid)' && record.source !== 'debt_repayment') return false;
        }

        // Category filter
        const recordCat = record.category || record.originalRecord?.category;
        if (filterCategory !== 'All' && recordCat !== filterCategory) {
          return false;
        }

        // Subcategory / Labels filter
        const recordSubcat = record.subcategory || record.originalRecord?.subcategory;
        if (filterSubcategory !== 'All' && recordSubcat !== filterSubcategory) {
          return false;
        }

        // Amount range filter
        const minVal = parseFloat(amountRange.min);
        const maxVal = parseFloat(amountRange.max);
        if (!isNaN(minVal) && minVal > 0 && record.amount < minVal) {
          return false;
        }
        if (!isNaN(maxVal) && maxVal > 0 && record.amount > maxVal) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'Newest') return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (sortBy === 'Oldest') return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (sortBy === 'Highest') return b.amount - a.amount;
        if (sortBy === 'Lowest') return a.amount - b.amount;
        return 0;
      });
  }, [allHistory, isAllTime, selectedYear, selectedMonth, debouncedSearch, filterSource, recordType, filterCategory, filterSubcategory, amountRange, sortBy]);

  // Labels options based on selected category or all categories
  const availableLabels = useMemo(() => {
    if (filterCategory !== 'All') {
      const cat = categories?.find(c => c.name === filterCategory);
      return cat?.subcategories || [];
    }
    const allSubs = new Set();
    categories?.forEach(cat => {
      cat.subcategories?.forEach(sub => allSubs.add(sub));
    });
    return Array.from(allSubs);
  }, [categories, filterCategory]);

  const getSourceIcon = (source, type) => {
    if (source === 'transaction') {
      if (type === 'Expense') return <ArrowDownCircle className="w-4 h-4 text-rose-500" />;
      if (type === 'Income' || type === 'POS Income') return <ArrowUpCircle className="w-4 h-4 text-emerald-500" />;
    }
    if (source === 'saving') {
      return <PiggyBank className="w-4 h-4 text-pink-500" />;
    }
    if (source === 'lent') {
      return <Handshake className="w-4 h-4 text-blue-500" />;
    }
    if (source === 'lent_payment') {
      return <ArrowUpCircle className="w-4 h-4 text-emerald-500" />;
    }
    if (source === 'debt_borrow') {
      return <Handshake className="w-4 h-4 text-rose-500" />;
    }
    if (source === 'debt_repayment') {
      return <ArrowDownCircle className="w-4 h-4 text-emerald-500" />;
    }
    return <History className="w-4 h-4 text-[#64748B]" />;
  };

  const getAmountColor = (source, type, amount = 0) => {
    if (source === 'transaction') {
      if (type === 'Expense') return 'text-rose-400';
      if (type === 'Income' || type === 'POS Income') {
        return Number(amount) < 0 ? 'text-rose-400' : 'text-emerald-400';
      }
    }
    if (source === 'saving') {
      if (type === 'Deposit') return 'text-emerald-400';
      if (type === 'Withdrawal') return 'text-rose-400';
    }
    if (source === 'lent') return 'text-rose-400';
    if (source === 'lent_payment') return 'text-emerald-400';
    if (source === 'debt_borrow') return 'text-rose-400';
    if (source === 'debt_repayment') return 'text-emerald-400';
    return 'text-[#94A3B8]';
  };

  const getAmountPrefix = (source, type, amount = 0) => {
    if (source === 'transaction') {
      if (type === 'Expense') return '-';
      if (type === 'Income' || type === 'POS Income') {
        return Number(amount) < 0 ? '-' : '+';
      }
    }
    if (source === 'saving') {
      if (type === 'Deposit') return '+';
      if (type === 'Withdrawal') return '-';
    }
    if (source === 'lent') return '-';
    if (source === 'lent_payment') return '+';
    if (source === 'debt_borrow') return '+';
    if (source === 'debt_repayment') return '-';
    return '';
  };

  const handleDelete = (record) => {
    if (record.source === 'transaction') {
      handleDeleteTransaction(record.id);
    } else if (record.source === 'saving') {
      deleteSaving(record.id);
    } else if (record.source === 'lent' || record.source === 'lent_payment' || record.source === 'debt_borrow' || record.source === 'debt_repayment') {
      if (handleDeleteLentHistoryEntry) {
        handleDeleteLentHistoryEntry(record.originalRecord.parentLentId, record.id);
      }
    }
  };

  const handleSaveEdit = async (record, updatedData) => {
    if (record.isNew) {
      if (addExpense) {
        await addExpense({
          category: updatedData.category || 'General',
          subcategory: updatedData.subcategory || '',
          amount: updatedData.amount,
          description: updatedData.description,
          date: updatedData.date ? `${updatedData.date}T${new Date().toTimeString().slice(0, 5)}` : new Date().toISOString()
        });
      }
      setEditingRecord(null);
      return;
    }

    let success = false;
    if (record.source === 'transaction' && updateTransaction) {
      success = await updateTransaction(record.id, updatedData);
    } else if (record.source === 'saving' && updateSaving) {
      success = await updateSaving(record.id, updatedData);
    } else if (record.source === 'lent' || record.source === 'lent_payment') {
      alert("Editing lent history directly is not supported yet.");
      success = false;
    }

    if (success) {
      setEditingRecord(null);
    }
  };

  const totalPages = Math.ceil(filteredAndSortedHistory.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, totalPages > 0 ? totalPages : 1);
  const currentRecords = filteredAndSortedHistory.slice(
    (safeCurrentPage - 1) * itemsPerPage,
    safeCurrentPage * itemsPerPage
  );

  return (
    <div className="space-y-5">
      {/* Page Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-tight">
            Transactions Ledger
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Search, filter, edit &amp; audit expenses, income, wallets and debt records
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-9 px-3 rounded-xl bg-[#111622] hover:bg-[#161B26] border border-white/[0.08] text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => setEditingRecord({
              isNew: true,
              source: 'transaction',
              type: 'Expense',
              amount: '',
              description: '',
              category: categories?.[0]?.name || '',
              subcategory: '',
              date: new Date().toISOString()
            })}
            className="h-9 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Quick Record
          </button>
        </div>
      </div>

      <div className="space-y-5">
        {/* Mobile Filter Toggle Button */}
        <div className="md:hidden flex items-center justify-between p-3 mb-3 bg-[#111622] rounded-2xl border border-white/[0.06]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Filters</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 font-medium border border-blue-500/25 tabular-nums">
              {filteredAndSortedHistory.length}
            </span>
          </div>
          <button 
            onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161B26] hover:bg-white/[0.08] text-[#E2E8F0] text-xs font-medium rounded-lg border border-white/[0.08] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#60A5FA]" />
            {isMobileFilterOpen ? 'Hide Filters' : 'Show Filters'}
          </button>
        </div>

        {/* 2-COLUMN LAYOUT: SIDEBAR (FILTERS) + MAIN (RECORDS) */}
        <div className="flex flex-col md:flex-row items-start gap-5">

          {/* ======================================================== */}
          {/* LEFT SIDEBAR: FILTERS PANEL */}
          {/* ======================================================== */}
          <aside className={`w-full md:w-[300px] lg:w-[320px] shrink-0 bg-[#111622] p-4 sm:p-5 rounded-2xl border border-white/[0.06] ${isMobileFilterOpen ? 'block' : 'hidden md:block'}`}>
            
            {/* Header: Filters */}
            <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold text-[#F8FAFC] inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#60A5FA]" />
                Filters
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.05] text-[#94A3B8] tabular-nums">
                {filteredAndSortedHistory.length} matched
              </span>
            </div>

            {/* Filter Fields Form */}
            <div className="space-y-4 pt-4">

              {/* 0. Period / Month Navigator */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] block mb-1.5">Period</label>
                <div className="flex items-center justify-between gap-1.5 bg-[#0B0F19] p-1 rounded-xl border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    title="Previous month"
                    className="w-8 h-8 flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="relative flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setShowMonthDropdown(!showMonthDropdown)}
                      className="w-full h-8 flex items-center justify-between gap-1.5 px-2.5 bg-[#161B26] hover:bg-white/[0.06] border border-white/[0.06] rounded-lg text-xs font-medium text-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <span className="truncate">{currentMonthLabel}</span>
                      <ChevronsUpDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    </button>

                    {showMonthDropdown && (
                      <div className="absolute top-full mt-1.5 left-0 right-0 z-50 bg-[#111622] border border-white/[0.08] rounded-xl p-1.5 shadow-xl shadow-black/50">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAllTime(false);
                            setSelectedYear(today.getFullYear());
                            setSelectedMonth(today.getMonth());
                            setShowMonthDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${isCurrentMonth ? 'bg-[#3B82F6]/15 text-[#60A5FA]' : 'text-[#CBD5E1] hover:bg-white/[0.05]'}`}
                        >
                          <span>This month</span>
                          {isCurrentMonth && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAllTime(true);
                            setShowMonthDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${isAllTime ? 'bg-[#3B82F6]/15 text-[#60A5FA]' : 'text-[#CBD5E1] hover:bg-white/[0.05]'}`}
                        >
                          <span>All time</span>
                          {isAllTime && <Check className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    title="Next month"
                    className="w-8 h-8 flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 1. My Filter Preset Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#94A3B8] flex items-center gap-1.5">
                    My filter
                    <span title="Save or load your favorite filter combinations" className="cursor-help text-[#64748B] hover:text-[#CBD5E1]">
                      <Info className="w-3.5 h-3.5" />
                    </span>
                  </label>
                  {saveSuccessMsg && (
                    <span className="text-[10px] text-emerald-400 font-bold animate-pulse">{saveSuccessMsg}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <SelectDropdown
                    value={selectedPreset}
                    onChange={handleSelectPreset}
                    icon={Filter}
                    placeholder="Select filter"
                    className="flex-1 min-w-0"
                    options={[
                      { value: '', label: 'Select filter' },
                      ...savedPresets.map((preset) => ({
                        value: preset.name,
                        label: preset.name,
                      })),
                    ]}
                  />
                  <button
                    onClick={handleSavePreset}
                    title="Save current filters as preset"
                    className="p-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 text-emerald-400 border border-emerald-500/30 rounded-xl transition-all cursor-pointer shrink-0"
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 2. Search */}
              <div>
                <label className="text-xs font-semibold text-[#94A3B8] mb-1.5 block">Search</label>
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#161B26] rounded-xl border border-white/[0.08] pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Sort by */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] mb-1.5 block">Sort by</label>
                <SelectDropdown
                  value={sortBy}
                  onChange={setSortBy}
                  icon={ArrowUpDown}
                  options={[
                    { value: 'Newest', label: 'Time (newest first)' },
                    { value: 'Oldest', label: 'Time (oldest first)' },
                    { value: 'Highest', label: 'Amount (highest first)' },
                    { value: 'Lowest', label: 'Amount (lowest first)' },
                  ]}
                />
              </div>

              {/* 4. Accounts (Source) */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] mb-1.5 block">Accounts</label>
                <SelectDropdown
                  value={filterSource}
                  onChange={setFilterSource}
                  icon={Wallet}
                  options={[
                    { value: 'All', label: 'All accounts' },
                    { value: 'transaction', label: 'Regular Transactions' },
                    { value: 'saving', label: 'Wallets' },
                    { value: 'lent', label: 'Money Lent (Receivables)' },
                    { value: 'borrowed', label: 'Money Borrowed (Debts)' },
                  ]}
                />
              </div>

              {/* 5. Categories */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] mb-1.5 block">Categories</label>
                <SelectDropdown
                  value={filterCategory}
                  onChange={(val) => {
                    setFilterCategory(val);
                    setFilterSubcategory('All');
                  }}
                  icon={LayoutGrid}
                  options={[
                    { value: 'All', label: 'All categories' },
                    ...(categories?.map((cat) => ({ value: cat.name, label: cat.name })) || []),
                  ]}
                />
              </div>

              {/* 6. Labels */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] mb-1.5 block">Labels</label>
                <SelectDropdown
                  value={filterSubcategory}
                  onChange={setFilterSubcategory}
                  icon={Tag}
                  options={[
                    { value: 'All', label: 'All' },
                    ...availableLabels.map((label) => ({ value: label, label })),
                  ]}
                />
              </div>

              {/* 7. Record types */}
              <div>
                <label className="text-xs font-medium text-[#94A3B8] mb-1.5 block">Record types</label>
                <SelectDropdown
                  value={recordType}
                  onChange={setRecordType}
                  icon={ArrowRightLeft}
                  options={[
                    { value: 'All', label: 'All Record types' },
                    { value: 'Expense', label: 'Expense' },
                    { value: 'Income', label: 'Income' },
                    { value: 'Deposit', label: 'Deposit (Wallets)' },
                    { value: 'Withdrawal', label: 'Withdrawal (Wallets)' },
                    { value: 'Lent (Borrow)', label: 'Lent (Borrow)' },
                    { value: 'Lent (Payment)', label: 'Lent (Payment)' },
                    { value: 'Debt (Borrowed)', label: 'Debt (Borrowed)' },
                    { value: 'Debt (Repaid)', label: 'Debt Repayment (Paid)' },
                  ]}
                />
              </div>

              {/* 8. Amount Range */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[#94A3B8] mb-0.5">
                  <span>Amount range</span>
                  <span className="text-[11px] text-[#64748B]">LKR</span>
                </div>
                <p className="text-[10px] text-[#64748B] mb-2 leading-tight">
                  Absolute amount in referential currency
                </p>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#94A3B8] mb-1 px-1">
                  <span>LKR {amountRange.min ? formatLKR(amountRange.min) : 0}</span>
                  <span>LKR {amountRange.max ? formatLKR(amountRange.max) : 0}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="0"
                    value={amountRange.min}
                    onChange={(e) => setAmountRange({ ...amountRange, min: e.target.value })}
                    className="w-full bg-[#161B26] rounded-xl border border-white/[0.08] px-3 py-2 text-xs font-medium text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-emerald-500 transition-colors text-center"
                  />
                  <input
                    type="number"
                    placeholder="0"
                    value={amountRange.max}
                    onChange={(e) => setAmountRange({ ...amountRange, max: e.target.value })}
                    className="w-full bg-[#161B26] rounded-xl border border-white/[0.08] px-3 py-2 text-xs font-medium text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-emerald-500 transition-colors text-center"
                  />
                </div>
              </div>

              {/* 9. Reset Filter Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-full py-2 px-4 rounded-xl border border-[#3B82F6]/40 hover:border-[#3B82F6] text-[#60A5FA] hover:bg-[#3B82F6]/10 text-xs font-medium transition-colors text-center cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>

            </div>
          </aside>

          {/* ======================================================== */}
          {/* RIGHT MAIN AREA: RECORDS LIST */}
          {/* ======================================================== */}
          <main className="flex-1 min-w-0 w-full flex flex-col">

            {/* CONTENT AREA: EMPTY STATE OR RECORDS LIST */}
            {filteredAndSortedHistory.length === 0 ? (
              /* EMPTY STATE (Matching screenshot exactly) */
              <div className="flex flex-col items-center justify-center min-h-[420px] text-center p-8 bg-[#111622] rounded-2xl border border-dashed border-white/[0.08]">
                <p className="text-[#94A3B8] text-sm max-w-md">
                  No records match the current filter combination.
                </p>
              </div>
            ) : (
              /* RECORDS CONTAINER */
              <div className="bg-[#111622] rounded-2xl border border-white/[0.06] overflow-hidden flex flex-col">
                
                {/* Header Stats Bar */}
                <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06] bg-[#0B0F19]/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#94A3B8]">Filtered Records</span>
                    <span className="text-[11px] font-semibold text-[#60A5FA] bg-blue-500/15 px-2 py-0.5 rounded-md border border-blue-500/25 tabular-nums">
                      {filteredAndSortedHistory.length}
                    </span>
                  </div>
                  <div className="text-xs text-[#64748B] tabular-nums">
                    Showing {(safeCurrentPage - 1) * itemsPerPage + 1}–{Math.min(safeCurrentPage * itemsPerPage, filteredAndSortedHistory.length)}
                  </div>
                </div>

                {/* Table View */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-[#64748B] bg-[#0B0F19]">
                        <th className="px-5 py-3 font-bold">Date & Time</th>
                        <th className="px-4 py-3 font-bold">Type</th>
                        <th className="px-4 py-3 font-bold">Category</th>
                        <th className="px-4 py-3 font-bold">Label</th>
                        <th className="px-4 py-3 font-bold">Description</th>
                        <th className="px-5 py-3 font-bold text-right">Amount</th>
                        <th className="px-4 py-3 font-bold text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {currentRecords.map((record) => (
                        <tr key={record.id} className="hover:bg-white/[0.025] transition-colors group">
                          
                          {/* Date & Time */}
                          <td className="px-5 py-3">
                            <div className="flex flex-col tabular-nums">
                              <span className="text-xs font-medium text-[#E2E8F0]">
                                {new Date(record.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                              <span className="text-[10px] text-[#64748B] mt-0.5">
                                {new Date(record.date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                              </span>
                            </div>
                          </td>

                          {/* Type */}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                              record.source === 'transaction' && record.type === 'Expense' ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25' : 
                              (record.source === 'transaction' && (record.type === 'Income' || record.type === 'POS Income') ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25' :
                              (record.source === 'saving' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25' : 
                              (record.source === 'lent_payment' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25' : 'bg-blue-500/15 text-blue-300 border border-blue-500/25')))
                            }`}>
                              {getSourceIcon(record.source, record.type)}
                              {record.type}
                            </span>
                          </td>

                          {/* Category */}
                          <td className="px-4 py-3">
                            {record.category ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#161B26] text-[#CBD5E1] border border-white/[0.06]">
                                {record.category}
                              </span>
                            ) : (
                              <span className="text-[#64748B] text-xs">-</span>
                            )}
                          </td>

                          {/* Label / Subcategory */}
                          <td className="px-4 py-3">
                            {record.subcategory && record.subcategory !== '-' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-white/[0.04] text-[#94A3B8] border border-white/[0.05]">
                                {record.subcategory}
                              </span>
                            ) : (
                              <span className="text-[#64748B] text-xs">-</span>
                            )}
                          </td>

                          {/* Description */}
                          <td className="px-4 py-3 max-w-[280px] truncate">
                            <span className="font-medium text-[#E2E8F0] text-xs sm:text-sm">
                              {record.title}
                            </span>
                          </td>

                          {/* Amount */}
                          <td className="px-5 py-3 text-right">
                            <p className={`font-semibold text-sm tabular-nums ${getAmountColor(record.source, record.type, record.amount)}`}>
                              {getAmountPrefix(record.source, record.type, record.amount)}Rs. {formatLKR(Math.abs(Number(record.amount) || 0))}
                            </p>
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button 
                                className="p-1.5 text-[#94A3B8] hover:text-blue-400 hover:bg-blue-400/10 rounded-lg transition-colors cursor-pointer" 
                                title="Edit Record"
                                onClick={() => setEditingRecord(record)}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDelete(record)} 
                                className="p-1.5 text-[#94A3B8] hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-colors cursor-pointer" 
                                title="Delete Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/[0.06] bg-[#0B0F19]/60">
                    <span className="text-xs text-[#64748B] tabular-nums">
                      Page {safeCurrentPage} of {totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} 
                        disabled={safeCurrentPage === 1}
                        className="h-8 px-3 rounded-lg bg-[#161B26] text-[#CBD5E1] text-xs font-medium border border-white/[0.08] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Prev
                      </button>
                      <div className="flex items-center justify-center min-w-[28px] font-semibold text-[#F8FAFC] text-xs tabular-nums">
                        {safeCurrentPage}
                      </div>
                      <button 
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} 
                        disabled={safeCurrentPage === totalPages}
                        className="h-8 px-3 rounded-lg bg-[#161B26] text-[#CBD5E1] text-xs font-medium border border-white/[0.08] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

              </div>
            )}

          </main>

        </div>
      </div>
      
      {/* Edit or Quick Add Record Modal */}
      {editingRecord && (
        <EditRecordModal 
          record={editingRecord} 
          onClose={() => setEditingRecord(null)} 
          onSave={handleSaveEdit}
          categories={categories}
        />
      )}
    </div>
  );
};

const EditRecordModal = ({ record, onClose, onSave, categories }) => {
  const isNew = record?.isNew;
  const [date, setDate] = useState(record?.date ? new Date(record.date).toLocaleDateString('en-CA') : new Date().toLocaleDateString('en-CA'));
  const [amount, setAmount] = useState(record?.amount || '');
  const [description, setDescription] = useState(record?.originalRecord?.description || record?.title || record?.originalRecord?.name || '');
  
  // For transactions
  const [category, setCategory] = useState(record?.originalRecord?.category || record?.category || (categories?.[0]?.name || ''));
  const [subcategory, setSubcategory] = useState(record?.originalRecord?.subcategory || record?.subcategory || '');
  const [type, setType] = useState(record?.originalRecord?.type || record?.type || 'Expense');
  
  // For Lent Money
  const [name, setName] = useState(record?.originalRecord?.name || record?.originalRecord?.personName || '');

  if (!record) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (!amount || isNaN(parseFloat(amount))) return;
    const updatedData = {
      date,
      amount: parseFloat(amount),
      description,
      type,
      category,
      subcategory,
      name
    };
    onSave(record, updatedData);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-6 w-full max-w-md relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-[#94A3B8] hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-bold text-[#F8FAFC] mb-6 flex items-center gap-2">
          {isNew ? <Plus className="w-5 h-5 text-emerald-400" /> : <Pencil className="w-5 h-5 text-blue-400" />}
          {isNew ? 'Add New Record' : 'Edit Record'}
        </h2>
        <form onSubmit={handleSave} className="space-y-4">
           {/* Date & Amount */}
           <div className="grid grid-cols-2 gap-4">
             <div>
               <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Date</label>
               <input type="date" value={date} onChange={e => setDate(e.target.value)} required className="w-full bg-[#0B0F19] rounded-xl border border-white/[0.08] px-3 py-2 text-sm text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#3B82F6]" />
             </div>
             <div>
               <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Amount (LKR)</label>
               <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required placeholder="0.00" className="w-full bg-[#0B0F19] rounded-xl border border-white/[0.08] px-3 py-2 text-sm text-[#F8FAFC] tabular-nums focus:outline-none focus:border-[#3B82F6]" />
             </div>
           </div>
           
           {/* Transaction specific */}
           {(isNew || record.source === 'transaction') && (
             <>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                   <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Type</label>
                   <SelectDropdown
                     value={type}
                     onChange={setType}
                     triggerClassName="bg-[#0B0F19]"
                     options={['Expense', 'Income']}
                   />
                 </div>
                 <div>
                   <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Category</label>
                   <SelectDropdown
                     value={category}
                     onChange={(val) => { setCategory(val); setSubcategory(''); }}
                     triggerClassName="bg-[#0B0F19]"
                     placeholder="Select..."
                     options={categories?.map((c) => ({ value: c.name, label: c.name })) || []}
                   />
                 </div>
               </div>
               {category && (
                 <div>
                   <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Subcategory / Label</label>
                   <SelectDropdown
                     value={subcategory}
                     onChange={setSubcategory}
                     triggerClassName="bg-[#0B0F19]"
                     placeholder="None"
                     options={[
                       { value: '', label: 'None' },
                       ...(categories?.find((c) => c.name === category)?.subcategories?.map((sub) => ({ value: sub, label: sub })) || []),
                     ]}
                   />
                 </div>
               )}
             </>
           )}

           {/* Wallet / Savings specific */}
           {!isNew && record.source === 'saving' && (
             <div>
               <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Type</label>
               <SelectDropdown
                 value={type}
                 onChange={setType}
                 triggerClassName="bg-[#0B0F19]"
                 options={['Deposit', 'Withdrawal']}
               />
             </div>
           )}
           
           {/* Lent Money specific */}
           {!isNew && record.source === 'lent' && (
             <div className="grid grid-cols-2 gap-4">
               <div>
                 <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Type</label>
                 <SelectDropdown
                   value={type}
                   onChange={setType}
                   triggerClassName="bg-[#0B0F19]"
                   options={['Family', 'Friend', 'Other']}
                 />
               </div>
               <div>
                 <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Name</label>
                 <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-[#0B0F19] rounded-xl border border-white/[0.08] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]" />
               </div>
             </div>
           )}

           {/* Description for all except lent_payment */}
           {(isNew || record.source !== 'lent_payment') && (
             <div>
               <label className="text-xs font-medium text-[#94A3B8] mb-1 block">Description</label>
               <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="Description or note" className="w-full bg-[#0B0F19] rounded-xl border border-white/[0.08] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]" />
             </div>
           )}

           <button type="submit" className="w-full h-10 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium text-sm rounded-xl transition-colors mt-2 cursor-pointer">
             {isNew ? 'Create Record' : 'Save Changes'}
           </button>
        </form>
      </div>
    </div>
  );
};

export default HistoryTab;
