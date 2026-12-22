import { useState, useMemo } from 'react';
import { 
  Target, CheckCircle, PlusCircle, Trash2, X, ListTodo, 
  ArrowRight, Check, Plus, ChevronDown, ChevronUp, Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SelectDropdown from '../components/ui/SelectDropdown';

export default function WishlistTab({ 
  wishlistItems = [], 
  loading, 
  addWishlistItem, 
  completeWishlistItem, 
  deleteWishlistItem,
  addSubItemToWishlist,
  categories = [],
  formatLKR: propFormatLKR
}) {
  const [activeFilter, setActiveFilter] = useState('pending'); // 'all' | 'pending' | 'completed'
  const [newItemName, setNewItemName] = useState('');
  const [newEstimatedCost, setNewEstimatedCost] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddPlan, setShowAddPlan] = useState(false);

  // Inline sub-item addition states
  const [activeSubItemInputId, setActiveSubItemInputId] = useState(null);
  const [inlineSubItemName, setInlineSubItemName] = useState('');
  const [inlineSubItemCost, setInlineSubItemCost] = useState('');

  // Complete Modal states
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completingItem, setCompletingItem] = useState(null);
  const [actualCost, setActualCost] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');

  const formatLKR = propFormatLKR || ((amount) => {
    return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' }).format(amount);
  });

  const pendingItems = useMemo(() => (wishlistItems || []).filter(item => item.status === 'pending'), [wishlistItems]);
  const completedItems = useMemo(() => (wishlistItems || []).filter(item => item.status === 'completed'), [wishlistItems]);
  
  const totalEstimatedPending = useMemo(() => {
    return pendingItems.reduce((acc, curr) => acc + (Number(curr.estimatedCost) || 0), 0);
  }, [pendingItems]);

  const totalActualCompleted = useMemo(() => {
    return completedItems.reduce((acc, curr) => acc + (Number(curr.actualCost) || Number(curr.estimatedCost) || 0), 0);
  }, [completedItems]);

  const totalItemsCount = (wishlistItems || []).length;
  const completionRate = totalItemsCount > 0 ? Math.round((completedItems.length / totalItemsCount) * 100) : 0;

  const displayedItems = useMemo(() => {
    if (activeFilter === 'pending') return pendingItems;
    if (activeFilter === 'completed') return completedItems;
    return wishlistItems || [];
  }, [activeFilter, pendingItems, completedItems, wishlistItems]);

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    
    setIsSubmitting(true);
    const success = await addWishlistItem({
      name: newItemName.trim(),
      estimatedCost: newEstimatedCost ? parseFloat(newEstimatedCost) : null,
      subItems: []
    });

    if (success) {
      setNewItemName('');
      setNewEstimatedCost('');
      setShowAddPlan(false);
    }
    setIsSubmitting(false);
  };

  const handleInlineAddSubItem = async (item) => {
    if (!inlineSubItemName.trim()) return;
    const success = await addSubItemToWishlist(item.id, item.subItems, inlineSubItemName.trim(), inlineSubItemCost);
    if (success) {
      setInlineSubItemName('');
      setInlineSubItemCost('');
      setActiveSubItemInputId(null);
    }
  };

  const handleOpenCompleteModal = (item) => {
    setCompletingItem(item);
    setActualCost(item.estimatedCost ? item.estimatedCost.toString() : '');
    setSelectedCategory(categories?.[0]?.name || '');
    setSelectedSubcategory('');
    setShowCompleteModal(true);
  };

  const handleConfirmComplete = async () => {
    if (!completingItem || !actualCost) return;
    const success = await completeWishlistItem(
      completingItem.id, 
      completingItem, 
      parseFloat(actualCost), 
      selectedCategory, 
      selectedSubcategory
    );
    if (success) {
      setShowCompleteModal(false);
      setCompletingItem(null);
      setActualCost('');
    }
  };

  const activeCategoryObj = useMemo(() => categories.find(c => c.name === selectedCategory), [categories, selectedCategory]);

  if (loading) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin mb-4"></div>
        <p className="text-amber-400 text-sm animate-pulse">Loading Wishlist Goals...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-6">
        
        {/* Full-tab Ambient Glows */}

        {/* 1. TOP 3 SUMMARY CARDS (MATCHING LENT, SAVINGS & SCHEDULES TABS) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          {/* Card 1: Pending Goals */}
          <div 
            onClick={() => setActiveFilter('pending')}
            className={`cursor-pointer bg-[#111622] p-4 sm:p-5 rounded-2xl border ${
              activeFilter === 'pending' ? 'border-amber-500 ring-2 ring-amber-500/30' : 'border-white/[0.06] hover:border-white/[0.08]'
            } relative overflow-hidden transition-all duration-300 group`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-400" /> Pending Goals & Plans
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                {pendingItems.length} In Progress
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              <span className="text-xs text-[#64748B] font-semibold mr-1">Rs.</span>
              {formatLKR(totalEstimatedPending)}
            </h2>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1">
              <span>Total Estimated Cost</span>
              <span className="text-amber-400 font-medium">{pendingItems.length} Unfulfilled</span>
            </div>
          </div>

          {/* Card 2: Completed Goals */}
          <div 
            onClick={() => setActiveFilter('completed')}
            className={`cursor-pointer bg-[#111622] p-4 sm:p-5 rounded-2xl border ${
              activeFilter === 'completed' ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'border-white/[0.06] hover:border-white/[0.08]'
            } relative overflow-hidden transition-all duration-300 group`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Completed Goals
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                {completedItems.length} Achieved
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-emerald-400">
              <span className="text-xs text-[#64748B] font-semibold mr-1">Rs.</span>
              {formatLKR(totalActualCompleted)}
            </h2>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1">
              <span>Actual funds invested</span>
              <span className="text-emerald-400 font-medium">{completedItems.length} Items bought</span>
            </div>
          </div>

          {/* Card 3: Completion Rate & Total Goals */}
          <div 
            onClick={() => setActiveFilter('all')}
            className={`cursor-pointer bg-[#111622] p-4 sm:p-5 rounded-2xl border ${
              activeFilter === 'all' ? 'border-purple-500 ring-2 ring-purple-500/30' : 'border-white/[0.06] hover:border-white/[0.08]'
            } relative overflow-hidden transition-all duration-300 group`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-purple-400" /> Goal Success Rate
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400">
                {totalItemsCount} Total
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-purple-400">
              {completionRate}% <span className="text-xs text-[#64748B] font-semibold uppercase">Achieved</span>
            </h2>
            <div className="w-full h-1.5 bg-[#161B26] rounded-full overflow-hidden mt-2 mb-1">
              <div className="h-full bg-purple-500 rounded-full transition-all duration-1000" style={{ width: `${completionRate}%` }}></div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#64748B]">
              <span>{completedItems.length} of {totalItemsCount} goals completed</span>
              <span className="text-purple-400 font-medium">{pendingItems.length} Remaining</span>
            </div>
          </div>

        </div>

        {/* 2. FILTER TABS & QUICK ADD BAR */}
        <div className="bg-[#111622] p-3 rounded-2xl border border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 relative z-20">
          
          {/* Segment Selector */}
          <div className="flex items-center bg-[#0B0F19] p-1 rounded-xl border border-white/[0.06] w-full sm:w-auto">
            <button
              onClick={() => setActiveFilter('pending')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeFilter === 'pending'
                  ? 'bg-amber-600 text-white '
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#161B26]'
              }`}
            >
              <Target className="w-3.5 h-3.5 text-amber-300" /> In Progress ({pendingItems.length})
            </button>
            <button
              onClick={() => setActiveFilter('completed')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeFilter === 'completed'
                  ? 'bg-emerald-600 text-white '
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#161B26]'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-300" /> Completed ({completedItems.length})
            </button>
            <button
              onClick={() => setActiveFilter('all')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeFilter === 'all'
                  ? 'bg-[#161B26] text-white '
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#161B26]'
              }`}
            >
              All Goals ({totalItemsCount})
            </button>
          </div>

          {/* Quick Add Button */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setShowAddPlan(!showAddPlan)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 text-xs font-bold bg-[#3B82F6] hover:bg-[#2563EB] text-white text-white px-4 py-2.5 rounded-xl  hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{showAddPlan ? 'Close Form' : '+ Add New Wishlist Goal'}</span>
              {showAddPlan ? <ChevronUp className="w-3.5 h-3.5 opacity-70" /> : <ChevronDown className="w-3.5 h-3.5 opacity-70" />}
            </button>
          </div>
        </div>

        {/* 3. COLLAPSIBLE ADD PLAN FORM */}
        <AnimatePresence>
          {showAddPlan && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="relative z-40 overflow-visible"
            >
              <div className="bg-[#111622] p-5 sm:p-6 rounded-2xl border border-white/[0.06] relative z-40 overflow-visible">
                
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.06]">
                  <span className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider">
                    Add Future Goal / Purchase Wishlist
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    Goal Setting
                  </span>
                </div>

                <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                  
                  {/* Name */}
                  <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                    <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider px-1">Goal or Item Name</span>
                    <div className="relative bg-[#0B0F19] rounded-xl border border-white/[0.08] focus-within:border-amber-500 transition-all ">
                      <input 
                        type="text" 
                        required 
                        value={newItemName} 
                        onChange={(e) => setNewItemName(e.target.value)} 
                        className="w-full h-[42px] bg-transparent px-4 text-sm font-bold text-white focus:outline-none placeholder-[#64748B]" 
                        placeholder="e.g. New Laptop, Motorcycle, Japan Trip, Smartwatch" 
                      />
                    </div>
                  </div>

                  {/* Estimated Amount */}
                  <div className="sm:col-span-1 lg:col-span-2 space-y-1">
                    <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider px-1">Estimated Cost (Optional)</span>
                    <div className="relative bg-[#0B0F19] rounded-xl border border-white/[0.08] focus-within:border-amber-500 transition-all ">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] font-bold text-xs">Rs.</span>
                      <input 
                        type="number" 
                        step="0.01" 
                        value={newEstimatedCost} 
                        onChange={(e) => setNewEstimatedCost(e.target.value)} 
                        className="w-full h-[42px] bg-transparent pl-10 pr-3 text-sm font-bold text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="flex gap-2">
                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="w-full h-[42px] bg-[#3B82F6] hover:bg-[#2563EB] text-white text-white font-semibold rounded-xl transition-all  active:scale-[0.98] flex items-center justify-center gap-2 uppercase tracking-wider text-xs"
                    >
                      {isSubmitting ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <Target className="w-4 h-4" /> Save Goal
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4. WISHLIST ITEMS GRID / LIST */}
        <div className="bg-[#111622] rounded-2xl border border-white/[0.06] p-4 md:p-6 relative z-10">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-white/[0.06]">
            <h3 className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest flex items-center gap-2">
              <ListTodo className="w-4 h-4 text-amber-400" />
              {activeFilter === 'pending' && 'In Progress Goals & Plans'}
              {activeFilter === 'completed' && 'Completed & Purchased Goals'}
              {activeFilter === 'all' && 'All Wishlist Goals'}
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#161B26] text-[#CBD5E1]">
                {displayedItems.length}
              </span>
            </h3>
          </div>

          {displayedItems.length === 0 ? (
            <div className="w-full flex flex-col items-center justify-center text-[#64748B] text-sm bg-[#0B0F19] rounded-2xl border border-dashed border-white/[0.06] py-16">
              <Target className="w-14 h-14 text-[#475569] mb-3 opacity-40" />
              <p className="text-base font-bold text-[#94A3B8]">No {activeFilter} goals found.</p>
              <p className="text-xs text-[#64748B] mt-1">Add a new goal above to track your future milestones and aspirations!</p>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence>
                {displayedItems.map((item) => {
                  const isCompleted = item.status === 'completed';

                  return (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                        isCompleted 
                          ? 'bg-[#0B0F19] border-white/[0.06] opacity-75 hover:opacity-100' 
                          : 'bg-[#0B0F19] border-white/[0.06] hover:border-amber-500/30'
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className={`text-base font-semibold ${isCompleted ? 'text-[#CBD5E1] line-through decoration-gray-600' : 'text-white'}`}>
                            {item.name}
                          </h4>
                          <span className={`text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                            isCompleted ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          }`}>
                            {isCompleted ? 'Completed' : 'In Progress'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                          <span className={`text-xs font-bold ${isCompleted ? 'text-[#64748B]' : 'text-emerald-400'}`}>
                            Est. {formatLKR(item.estimatedCost || 0)}
                          </span>
                          {isCompleted && item.actualCost && (
                            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                              <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
                              <span>Actual: {formatLKR(item.actualCost)}</span>
                            </div>
                          )}
                        </div>
                        
                        {/* Sub-items List (for pending items) */}
                        {!isCompleted && (
                          <div className="mt-4 flex flex-col gap-2">
                            {item.subItems?.length > 0 && (
                              <ul className="space-y-1.5 pl-3 border-l-2 border-white/[0.06] relative">
                                {item.subItems.map((sub, i) => (
                                  <li key={i} className="text-xs text-[#CBD5E1] flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                                      {sub.name}
                                    </span>
                                    {sub.estimatedCost ? (
                                      <span className="text-[10px] font-bold text-[#94A3B8] bg-[#111622] px-2 py-0.5 rounded-md border border-white/[0.06]">
                                        {formatLKR(sub.estimatedCost)}
                                      </span>
                                    ) : null}
                                  </li>
                                ))}
                              </ul>
                            )}
                            
                            <button
                              onClick={() => {
                                setActiveSubItemInputId(activeSubItemInputId === item.id ? null : item.id);
                                setInlineSubItemName('');
                                setInlineSubItemCost('');
                              }}
                              className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold text-[#64748B] hover:text-amber-400 transition-colors w-max"
                              title="Add Sub-item"
                            >
                              <div className="p-0.5 rounded border border-dashed border-[#475569]">
                                <Plus className="w-3 h-3" />
                              </div>
                              Add Sub-item (Milestone)
                            </button>
                          </div>
                        )}

                        {activeSubItemInputId === item.id && !isCompleted && (
                          <div className="mt-2 flex items-center gap-2 max-w-[22rem]">
                            <input 
                              type="text"
                              value={inlineSubItemName}
                              onChange={e => setInlineSubItemName(e.target.value)}
                              onKeyPress={e => e.key === 'Enter' && handleInlineAddSubItem(item)}
                              placeholder="Milestone name"
                              className="flex-1 bg-[#111622] border border-white/[0.08] text-[#E2E8F0] text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500 transition-colors min-w-0"
                              autoFocus
                            />
                            <input 
                              type="number"
                              value={inlineSubItemCost}
                              onChange={e => setInlineSubItemCost(e.target.value)}
                              onKeyPress={e => e.key === 'Enter' && handleInlineAddSubItem(item)}
                              placeholder="Cost (Opt)"
                              className="w-24 bg-[#111622] border border-white/[0.08] text-[#E2E8F0] text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500 transition-colors"
                            />
                            <button
                              onClick={() => handleInlineAddSubItem(item)}
                              className="bg-amber-500 hover:bg-amber-400 text-white text-[10px] px-3 py-1.5 rounded-lg font-semibold transition-colors uppercase tracking-wider"
                            >
                              Add
                            </button>
                          </div>
                        )}
                      </div>
                      
                      {/* Action buttons */}
                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <button 
                          onClick={() => deleteWishlistItem(item.id)}
                          className="p-2.5 text-[#64748B] hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-colors"
                          title="Delete Goal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        
                        {!isCompleted && (
                          <button 
                            onClick={() => handleOpenCompleteModal(item)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 hover:border-emerald-500/40 rounded-xl transition-colors font-bold text-xs group/btn"
                          >
                            <CheckCircle className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                            Mark Complete
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

      </div>

      {/* COMPLETION MODAL */}
      <AnimatePresence>
        {showCompleteModal && completingItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#111622] border border-white/[0.08] p-6 md:p-8 rounded-2xl max-w-md w-full relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-[#10B981]"></div>
              
              <button 
                onClick={() => setShowCompleteModal(false)}
                className="absolute top-6 right-6 text-[#64748B] hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="mb-6">
                <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center mb-4 border border-emerald-500/20 ">
                  <CheckCircle className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-xl font-semibold text-white tracking-wide mb-1">Complete Wishlist Goal</h3>
                <p className="text-sm text-[#94A3B8]">"{completingItem.name}" will be logged as an actual expense transaction.</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider pl-1">Actual Purchase Cost</label>
                  <div className="relative bg-[#0B0F19] rounded-xl border border-white/[0.08] focus-within:border-emerald-500 transition-all ">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] font-bold text-sm">Rs.</span>
                    <input 
                      type="number" 
                      step="0.01"
                      required
                      value={actualCost}
                      onChange={e => setActualCost(e.target.value)}
                      className="w-full h-[46px] bg-transparent pl-12 pr-4 text-white font-bold text-base focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      autoFocus
                    />
                  </div>
                  <p className="text-[10px] text-[#64748B] pl-1 uppercase tracking-wider">
                    Original Estimate: {formatLKR(completingItem.estimatedCost || 0)}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider pl-1">Expense Category</label>
                  <SelectDropdown
                    value={selectedCategory}
                    onChange={(val) => {
                      setSelectedCategory(val);
                      setSelectedSubcategory('');
                    }}
                    triggerClassName="bg-[#0B0F19] h-[44px]"
                    placeholder="Select Category"
                    options={categories.map((cat) => ({ value: cat.name, label: cat.name }))}
                  />
                </div>

                {activeCategoryObj && activeCategoryObj.subcategories?.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider pl-1">Subcategory (Optional)</label>
                    <SelectDropdown
                      value={selectedSubcategory}
                      onChange={setSelectedSubcategory}
                      triggerClassName="bg-[#0B0F19] h-[44px]"
                      placeholder="Select Subcategory"
                      options={[
                        { value: '', label: 'None' },
                        ...activeCategoryObj.subcategories.map((sub) => {
                          const label = typeof sub === 'string' ? sub : sub.name;
                          return { value: label, label };
                        }),
                      ]}
                    />
                  </div>
                )}

                <button 
                  onClick={handleConfirmComplete}
                  disabled={!actualCost || !selectedCategory}
                  className="w-full mt-2 bg-[#10B981] hover:bg-[#059669] text-white font-semibold py-3.5 rounded-xl transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-widest text-xs"
                >
                  Confirm & Log Expense
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
